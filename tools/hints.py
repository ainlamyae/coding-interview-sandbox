"""Adds NeetCode's hints to the challenge files, as the practice page shows them.

    python -I tools/hints.py            download the hints and write them
    python -I tools/hints.py --check    only report what would change

The hints are the ones at the top of a problem's page on neetcode.io, e.g.
https://neetcode.io/solutions/stone-game-ii. They come from NeetCode's repository on GitHub, under
the MIT license (see LICENSE-NEETCODE). Each file in data/challenges/ gets "hints", a list of
texts, just before its "solutions"; nothing else in it changes. Running it again brings the hints up
to date. A problem NeetCode has no hints for is reported and left as it is. Afterwards raise the
release in index.html and run tools/validate.py --data.
"""
import argparse
import html
import io
import json
import pathlib
import re
import sys
import tarfile
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARCHIVE = "https://codeload.github.com/neetcode-gh/leetcode/tar.gz/refs/heads/main"

# LeetCode's slug, which names our files, and NeetCode's where it is another one
NEETCODE_NAMES = dict(line.split() for line in """
contains-duplicate duplicate-integer
valid-anagram is-anagram
two-sum two-integer-sum
group-anagrams anagram-groups
top-k-frequent-elements top-k-elements-in-list
encode-and-decode-strings string-encode-and-decode
product-of-array-except-self products-of-array-discluding-self
valid-palindrome is-palindrome
two-sum-ii-input-array-is-sorted two-integer-sum-ii
3sum three-integer-sum
container-with-most-water max-water-container
best-time-to-buy-and-sell-stock buy-and-sell-crypto
longest-substring-without-repeating-characters longest-substring-without-duplicates
longest-repeating-character-replacement longest-repeating-substring-with-replacement
permutation-in-string permutation-string
minimum-window-substring minimum-window-with-characters
valid-parentheses validate-parentheses
min-stack minimum-stack
search-a-2d-matrix search-2d-matrix
koko-eating-bananas eating-bananas
search-in-rotated-sorted-array find-target-in-rotated-sorted-array
reverse-linked-list reverse-a-linked-list
merge-two-sorted-lists merge-two-sorted-linked-lists
linked-list-cycle linked-list-cycle-detection
reorder-list reorder-linked-list
remove-nth-node-from-end-of-list remove-node-from-end-of-linked-list
copy-list-with-random-pointer copy-linked-list-with-random-pointer
find-the-duplicate-number find-duplicate-integer
merge-k-sorted-lists merge-k-sorted-linked-lists
invert-binary-tree invert-a-binary-tree
maximum-depth-of-binary-tree depth-of-binary-tree
diameter-of-binary-tree binary-tree-diameter
same-tree same-binary-tree
subtree-of-another-tree subtree-of-a-binary-tree
lowest-common-ancestor-of-a-binary-search-tree lowest-common-ancestor-in-binary-search-tree
binary-tree-level-order-traversal level-order-traversal-of-binary-tree
validate-binary-search-tree valid-binary-search-tree
kth-smallest-element-in-a-bst kth-smallest-integer-in-bst
construct-binary-tree-from-preorder-and-inorder-traversal binary-tree-from-preorder-and-inorder-traversal
kth-largest-element-in-a-stream kth-largest-integer-in-a-stream
task-scheduler task-scheduling
design-twitter design-twitter-feed
find-median-from-data-stream find-median-in-a-data-stream
combination-sum combination-target-sum
combination-sum-ii combination-target-sum-ii
word-search search-for-word
letter-combinations-of-a-phone-number combinations-of-a-phone-number
implement-trie-prefix-tree implement-prefix-tree
design-add-and-search-words-data-structure design-word-search-data-structure
word-search-ii search-for-word-ii
number-of-islands count-number-of-islands
walls-and-gates islands-and-treasure
rotting-oranges rotting-fruit
graph-valid-tree valid-tree
number-of-connected-components-in-an-undirected-graph count-connected-components
reconstruct-itinerary reconstruct-flight-path
min-cost-to-connect-all-points min-cost-to-connect-points
alien-dictionary foreign-dictionary
cheapest-flights-within-k-stops cheapest-flight-path
unique-paths count-paths
best-time-to-buy-and-sell-stock-with-cooldown buy-and-sell-crypto-with-cooldown
longest-increasing-path-in-a-matrix longest-increasing-path-in-matrix
distinct-subsequences count-subsequences
merge-triplets-to-form-target-triplet merge-triplets-to-form-target
insert-interval insert-new-interval
meeting-rooms meeting-schedule
meeting-rooms-ii meeting-schedule-ii
minimum-interval-to-include-each-query minimum-interval-including-query
rotate-image rotate-matrix
set-matrix-zeroes set-zeroes-in-matrix
happy-number non-cyclical-number
powx-n pow-x-n
detect-squares count-squares
number-of-1-bits number-of-one-bits
""".strip().splitlines())


def download():
    """NeetCode's hint files: {name: text}."""
    print("Downloading NeetCode's repository (about 7 MB)...")
    with urllib.request.urlopen(ARCHIVE, timeout=60) as res:
        data = io.BytesIO(res.read())
    files = {}
    with tarfile.open(fileobj=data) as tar:   # read in memory; nothing is extracted to disk
        for member in tar:
            match = re.fullmatch(r"[^/]+/hints/([^/]+)\.md", member.name)
            if match and member.isfile():
                files[match[1]] = tar.extractfile(member).read().decode("utf-8")
    if not files:
        sys.exit("No hints found in the repository; has it been reorganized?")
    return files


def parse(text):
    """The hints of one file, in order, with code between backticks as in our statements."""
    hints = []
    for title, body in re.findall(r"<summary>(.*?)</summary>(.*?)</details>", text, re.S):
        if not re.fullmatch(r"\s*Hint \d+\s*", title):
            continue   # "Recommended Time & Space Complexity"
        body = re.sub(r"</?code>", "`", body)
        body = html.unescape(re.sub(r"</?(?:p|br)\s*/?>", " ", body))
        hints.append(" ".join(body.split()))
    return hints


def problem_with(hints):
    if not hints:
        return "no hints found"
    for i, hint in enumerate(hints, 1):
        if not hint or hint.count("`") % 2 or re.search(r"</?[a-z]+[ >]", re.sub(r"`[^`]*`", "", hint)):
            return "hint %d is not in the expected form: %s" % (i, hint[:80])
    return None


def put(text, hints):
    """The challenge file's text with these hints, in the file's own layout."""
    newline = "\r\n" if "\r\n" in text else "\n"
    text = re.sub(r'^  "hints": \[.*?^  \],\r?\n', "", text, flags=re.S | re.M)
    lines = ['  "hints": ['] + ["    " + json.dumps(h, ensure_ascii=False) + "," for h in hints] + ["  ],", ""]
    lines[-3] = lines[-3].rstrip(",")
    place = re.search(r'^  "(?:solutions|testcases)": \[', text, re.M)
    return text[:place.start()] + newline.join(lines) + text[place.start():]


def main():
    parser = argparse.ArgumentParser(description="Add NeetCode's hints to the challenge files.")
    parser.add_argument("--check", action="store_true", help="only report what would change")
    check = parser.parse_args().check
    files, changed, count, skipped = download(), 0, 0, 0
    for path in sorted((ROOT / "data" / "challenges").glob("*.json")):
        name = NEETCODE_NAMES.get(path.stem, path.stem)
        hints = parse(files.get(name, ""))
        trouble = problem_with(hints)
        if trouble:
            print("SKIP   %s: %s" % (path.stem, trouble))
            skipped += 1
            continue
        old = path.read_bytes().decode("utf-8")
        new = put(old, hints)
        before, after = json.loads(old), json.loads(new)
        before.pop("hints", None)
        if after.pop("hints") != hints or after != before:
            sys.exit("%s would change in more than its hints; nothing was written to it." % path.name)
        count += len(hints)
        if new != old:
            changed += 1
            if not check:
                path.write_bytes(new.encode("utf-8"))
    print("%d hints; %d files %s, %d skipped" % (count, changed, "would change" if check else "changed", skipped))
    sys.exit(1 if skipped else 0)


if __name__ == "__main__":
    main()
