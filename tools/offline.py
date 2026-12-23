"""Makes the app work with no Internet connection.

    python -I tools/offline.py download              once, with Internet: fetch everything
    python -I tools/offline.py serve                 any time, no Internet needed: open the app
    python -I tools/offline.py status                what is downloaded and what is missing

download puts all of it in offline/, which git ignores:
    offline/vendor/<host>/...   CodeMirror and Pyodide, copied from their CDNs
    offline/videos/<slug>.mp4   the YouTube video of each problem in data/manifest.json, named like
                                its challenge file: two-sum.mp4 for data/challenges/two-sum.json
    offline/venv/               yt-dlp, the YouTube downloader, kept apart from your Python
It can be stopped and run again at any time: files already there are skipped. It needs ffmpeg,
and Node.js or Deno, which yt-dlp uses to read YouTube's pages.

serve changes no file of the site. It replaces the CDN addresses with the local copies while
sending index.html and the Python worker, and points the video buttons at the local videos. The
NeetCode and LeetCode buttons and the Ask AI menu are left out, as they need Internet. A video that is not
downloaded yet opens on YouTube instead.
"""
import argparse
import concurrent.futures
import functools
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OFFLINE = ROOT / "offline"
VENDOR = OFFLINE / "vendor"
VIDEOS = OFFLINE / "videos"
VENV = OFFLINE / "venv"
WORKER = ROOT / "assets" / "js" / "workers" / "pyodide-worker.js"

CDN = re.compile(r"https://(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)/")
CDN_FILE = re.compile(CDN.pattern + r"[^\"'\s]+")
PRECONNECT = re.compile(r'<link rel="preconnect"[^>]*>\n?')
# what Pyodide loads for the standard library alone; the harness uses no other package
PYODIDE_FILES = ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json")


def read(path):
    return path.read_text(encoding="utf-8")


def vendor_urls():
    """Every CDN file the page and its worker load, read from the sources so versions always agree."""
    urls = [m.group(0) for m in CDN_FILE.finditer(read(ROOT / "index.html"))]
    base = CDN_FILE.search(read(WORKER))
    if not urls or not base:
        sys.exit("No CDN address found in index.html or pyodide-worker.js; update tools/offline.py.")
    return urls + [base.group(0) + name for name in PYODIDE_FILES]


def vendor_path(url):
    return VENDOR / url.split("://", 1)[1]


def video_ids():
    """{problem slug: YouTube id}, in the manifest's order."""
    problems = json.loads(read(ROOT / "data" / "manifest.json"))["problems"]
    return {p["slug"]: p["youtube"] for p in problems if p.get("youtube")}


def video_path(slug):
    return VIDEOS / (slug + ".mp4")


def missing():
    return ([u for u in vendor_urls() if not vendor_path(u).is_file()],
            [v for v in video_ids() if not video_path(v).is_file()])


# ---------- download ----------

def fetch(url):
    path = vendor_path(url)
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + ".part")
    with urllib.request.urlopen(url, timeout=60) as res, open(part, "wb") as out:
        shutil.copyfileobj(res, out)
    part.replace(path)   # only a complete file gets the final name


def install_ytdlp():
    python = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)
    # always the newest: YouTube changes often, and an old yt-dlp stops working
    subprocess.run([str(python), "-m", "pip", "install", "-q", "--disable-pip-version-check",
                    "-U", "yt-dlp[default]"], check=True)
    return python


def fetch_video(python, slug, args):
    target = video_path(slug)
    h = args.height
    cmd = [str(python), "-m", "yt_dlp", "--ignore-config", "--no-playlist", "--quiet", "--no-warnings",
           "--js-runtimes", "deno", "--js-runtimes", "node",
           # H.264 and AAC in an mp4 play in every browser; the small sound track (about 48 kbps) is
           # enough for speech, and the normal one would be larger than the picture
           "-f", f"bv[height<={h}][vcodec^=avc1]+(ba[ext=m4a][language^=?en][abr<=64]/ba[ext=m4a][language^=?en])",
           # bv, not bv*: that one also takes YouTube's ready-made mp4 with sound (format 18), which
           # can be dubbed in another language and often stops half-way
           "--merge-output-format", "mp4", "--retries", "10",
           "--sleep-interval", "1", "--max-sleep-interval", "4",   # gentle on YouTube
           "--print", "after_move:%(duration)s",
           "-o", str(target.with_suffix("")).replace("%", "%%") + ".%(ext)s"]
    if args.cookies_from_browser:
        cmd += ["--cookies-from-browser", args.cookies_from_browser]
    error = ""
    for pause in (0, 15, 45):   # YouTube refuses a download now and then (HTTP 403); a new link works
        time.sleep(pause)
        run = subprocess.run(cmd + ["--", f"https://www.youtube.com/watch?v={video_ids()[slug]}"],
                             capture_output=True, text=True, encoding="utf-8", errors="replace")
        if run.returncode == 0 and target.is_file():
            if is_whole(target, float(run.stdout.split()[-1])):
                return None
            target.unlink()
            error = "the file was cut short"
        else:
            error = (run.stderr.strip().splitlines() or ["no mp4 was produced"])[-1]
    return error


def is_whole(file, seconds):
    """Whether the picture and the sound both last as long as YouTube says the video does."""
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=duration", "-of", "csv=p=0", str(file)],
                         capture_output=True, text=True).stdout.split()
    return len(out) == 2 and all(abs(float(d) - seconds) < 5 for d in out)


def download(args):
    urls, videos = missing()
    for url in urls:
        print("Fetching", url, flush=True)
        fetch(url)
    print("Editor and Python: ready.", flush=True)
    if args.first:
        problems = json.loads(read(ROOT / "data" / "manifest.json"))["problems"]
        first = {p["slug"] for p in problems if p["category"] == args.first}
        if not first:
            sys.exit("Unknown category. Use one of: " + ", ".join(dict.fromkeys(p["category"] for p in problems)))
        videos.sort(key=lambda slug: slug not in first)   # stable: the rest keeps its order
    if args.limit is not None:
        videos = videos[:args.limit]
    if args.no_videos or not videos:
        return status(args)

    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is needed to join video and sound. On Windows: winget install Gyan.FFmpeg")
    if not (shutil.which("node") or shutil.which("deno")):
        sys.exit("Node.js or Deno is needed by yt-dlp. On Windows: winget install OpenJS.NodeJS")
    python = install_ytdlp()
    VIDEOS.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {len(videos)} videos, {args.jobs} at a time. Ctrl+C stops; run again to continue.", flush=True)
    pool = concurrent.futures.ThreadPoolExecutor(args.jobs)
    jobs = {pool.submit(fetch_video, python, v, args): v for v in videos}
    failed = 0
    try:
        for n, job in enumerate(concurrent.futures.as_completed(jobs), 1):
            error = job.result()
            failed += bool(error)
            print(f"[{n}/{len(videos)}] {jobs[job]} {'FAILED: ' + error if error else 'ok'}", flush=True)
    except KeyboardInterrupt:
        print("Stopping…")
        pool.shutdown(cancel_futures=True)
        return 1
    if failed:
        print(f"{failed} failed. Run the command again to retry them. If YouTube asks to confirm you are\n"
              "not a bot, wait a while, or add: --cookies-from-browser firefox")
    return status(args)


def status(args):
    urls, videos = missing()
    total = len(video_ids())
    size = sum(video_path(v).stat().st_size for v in video_ids() if v not in videos) / 1e9
    print(f"Editor and Python: {'ready' if not urls else str(len(urls)) + ' files missing'}")
    print(f"Videos: {total - len(videos)} of {total} ({size:.1f} GB)")
    if videos:
        print("Missing videos:", "; ".join(videos))
    return 1 if urls or videos else 0


# ---------- serve ----------

def localize(text):
    """The page's or the worker's source with every CDN address replaced by the local copy's."""
    return CDN.sub(r"/offline/vendor/\1/", PRECONNECT.sub("", text))


def offline_manifest():
    data = json.loads(read(ROOT / "data" / "manifest.json"))
    data["links"] = [{**link, "url": "/offline/videos/{slug}.mp4"}
                     for link in data["links"] if link["key"] == "youtube"]
    data["ai"] = []   # the Ask AI sites need Internet
    return json.dumps(data, ensure_ascii=False)


REWRITTEN = {
    "/": ("text/html", lambda: localize(read(ROOT / "index.html"))),
    "/index.html": ("text/html", lambda: localize(read(ROOT / "index.html"))),
    "/assets/js/workers/pyodide-worker.js": ("text/javascript", lambda: localize(read(WORKER))),
    "/data/manifest.json": ("application/json", offline_manifest),
}


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    # fixed here, because on Windows the registry can give .js a type browsers refuse
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
                      ".wasm": "application/wasm", ".mp4": "video/mp4", ".svg": "image/svg+xml",
                      ".webmanifest": "application/manifest+json"}
    remaining = None   # bytes left to send of a requested range

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def handle(self):
        try:
            super().handle()
        except ConnectionError:   # normal: the browser closed a connection it no longer needs
            pass

    def log_message(self, *args):
        pass

    def send_head(self):
        self.remaining = None
        path = self.path.split("?", 1)[0]
        if path in REWRITTEN:
            return self.send_text(*REWRITTEN[path])
        if path.startswith("/offline/videos/"):
            return self.send_video(path)
        return super().send_head()

    def send_text(self, kind, make):
        body = make().encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_video(self, path):
        """A video, whole or the range asked for: without ranges a browser cannot skip ahead."""
        slug = urllib.parse.unquote(path.removeprefix("/offline/videos/")).removesuffix(".mp4")
        videos = video_ids()
        if slug not in videos:
            return self.send_error(404)
        file = video_path(slug)
        if not file.is_file():
            self.send_response(302)
            self.send_header("Location", "https://www.youtube.com/watch?v=" + videos[slug])
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        size = file.stat().st_size
        start, end = 0, size - 1
        asked = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        partial = bool(asked and (asked[1] or asked[2]))
        if partial:
            if asked[1]:
                start = int(asked[1])
                end = min(int(asked[2]), end) if asked[2] else end
            else:                                    # the last N bytes
                start = max(0, size - int(asked[2]))
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
        self.send_response(206 if partial else 200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        if partial:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        source = open(file, "rb")
        source.seek(start)
        self.remaining = end - start + 1
        return source

    def copyfile(self, source, outputfile):
        try:
            if self.remaining is None:
                return super().copyfile(source, outputfile)
            while self.remaining > 0:
                chunk = source.read(min(256 * 1024, self.remaining))
                if not chunk:
                    break
                outputfile.write(chunk)
                self.remaining -= len(chunk)
        except ConnectionError:   # normal: the browser drops a video request when you skip ahead
            self.close_connection = True


def serve(args):
    urls, videos = missing()
    if urls:
        sys.exit("The editor and Python are not downloaded yet. With Internet, run:\n"
                 "    python -I tools/offline.py download")
    if videos:
        print(f"{len(videos)} videos are not downloaded; their buttons open YouTube.")
    handler = functools.partial(Handler, directory=str(ROOT))
    try:   # this computer only, not the network
        server = http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as e:
        sys.exit(f"Port {args.port} cannot be used ({e}). Try: serve --port {args.port + 1}")
    address = f"http://localhost:{args.port}/"
    print(f"The app is at {address} (Ctrl+C stops it)", flush=True)
    if not args.no_browser:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


def main():
    parser = argparse.ArgumentParser(description="Use the app with no Internet connection.")
    commands = parser.add_subparsers(dest="command", required=True)
    d = commands.add_parser("download", help="fetch everything (needs Internet)")
    d.add_argument("--height", type=int, default=480, help="largest video height (default 480)")
    d.add_argument("--jobs", type=int, default=2, help="videos downloaded at the same time (default 2)")
    d.add_argument("--limit", type=int, help="fetch at most this many videos now")
    d.add_argument("--first", metavar="CATEGORY", help="start with this category, e.g. graphs")
    d.add_argument("--no-videos", action="store_true", help="only the editor and Python")
    d.add_argument("--cookies-from-browser", metavar="BROWSER", help="use that browser's YouTube sign-in")
    d.set_defaults(run=download)
    s = commands.add_parser("serve", help="open the app (no Internet needed)")
    s.add_argument("--port", type=int, default=8765)
    s.add_argument("--no-browser", action="store_true", help="do not open the browser")
    s.set_defaults(run=serve)
    commands.add_parser("status", help="what is downloaded").set_defaults(run=status)
    args = parser.parse_args()
    sys.exit(args.run(args))


if __name__ == "__main__":
    main()
