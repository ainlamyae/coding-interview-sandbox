/* Rotary selector: a knob with one position per label, at the given angles (0 = straight up).
   Click a label, click the knob to step to the next position, drag the knob, or use the arrow keys
   (an arrow selects the position on its side; with none there, right and up step on, left and down back).
   Calls onChange(index) whenever the position changes. */
export function initDial(knob, labels, angles, onChange) {
  const dial = knob.parentElement;
  let value = -1, rot = 0;
  labels.forEach((l, i) => {
    l.style.setProperty("--a", angles[i] + "deg");
    const tick = document.createElement("span");
    tick.className = "dial-tick";
    tick.style.setProperty("--a", angles[i] + "deg");
    dial.insertBefore(tick, knob);
  });
  const ticks = [...dial.querySelectorAll(".dial-tick")];

  // degrees from angle a to angle b the short way round, clockwise when they are opposite
  const turn = (a, b) => 180 - (((180 - (b - a)) % 360) + 360) % 360;
  function rotate(a) {
    rot += turn(rot, a);
    knob.style.setProperty("--rot", rot + "deg");
  }

  function set(i) {
    i = Math.max(0, Math.min(angles.length - 1, i));
    knob.classList.remove("dragging");
    rotate(angles[i]);   // also snaps back after a drag
    labels.forEach((l, j) => l.classList.toggle("active", j === i));
    ticks.forEach((t, j) => t.classList.toggle("active", j === i));
    knob.setAttribute("aria-valuenow", i);
    knob.setAttribute("aria-valuetext", labels[i].textContent);
    if (i !== value) { value = i; onChange(i); }
  }

  // angle of the pointer around the knob's centre, in degrees clockwise from straight up
  const angleAt = (e) => {
    const r = knob.getBoundingClientRect();
    return Math.atan2(e.clientX - (r.left + r.width / 2), (r.top + r.height / 2) - e.clientY) * 180 / Math.PI;
  };

  knob.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    knob.focus();
    knob.setPointerCapture(e.pointerId);
    const x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      moved = true;
      knob.classList.add("dragging");
      rotate(angleAt(ev));
    };
    const up = (ev) => {
      knob.removeEventListener("pointermove", move);
      knob.removeEventListener("pointerup", up);
      knob.removeEventListener("pointercancel", up);
      if (!moved) { set((value + 1) % angles.length); return; }   // a plain click steps on
      const a = angleAt(ev);
      let best = 0;
      angles.forEach((g, j) => { if (Math.abs(turn(a, g)) < Math.abs(turn(a, angles[best]))) best = j; });
      set(best);
    };
    knob.addEventListener("pointermove", move);
    knob.addEventListener("pointerup", up);
    knob.addEventListener("pointercancel", up);
  });

  knob.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const side = angles.indexOf({ ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: -90 }[e.key]);
      set(side >= 0 ? side : value + step);
    }
    else if (e.key === "Home") { e.preventDefault(); set(0); }
    else if (e.key === "End") { e.preventDefault(); set(angles.length - 1); }
  });
  labels.forEach((l, j) => l.addEventListener("click", () => { set(j); knob.focus(); }));

  // the first position is set without the turning animation
  knob.style.transition = "none";
  set(0);
  void knob.offsetWidth;
  knob.style.transition = "";
  return { get value() { return value; } };
}
