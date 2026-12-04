// A cursor in the accent colour: a dot that sits on the pointer and a ring that trails it, growing over things you
// can click. Only for a mouse: touch and pen keep their own behaviour, and the system cursor stays until the mouse
// first moves, so it never vanishes before this one appears.
(function () {
  if (!window.matchMedia || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  var CLICKABLE = "a, button, summary, label, [role='button'], [role='radio'], .pointing";
  var SOLID = ".button:not(.ghost), .pill";
  var root = document.documentElement;
  var still = matchMedia("(prefers-reduced-motion: reduce)");

  var dot = document.createElement("div");
  var ring = document.createElement("div");
  dot.className = "cursor-dot";
  ring.className = "cursor-ring";
  dot.setAttribute("aria-hidden", "true");
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);
  document.body.appendChild(dot);

  var x = 0, y = 0;   // where the mouse is
  var rx = 0, ry = 0; // where the ring is
  var frame = 0;

  function place(el, px, py) { el.style.transform = "translate3d(" + px + "px," + py + "px,0)"; }

  // The ring closes a fifth of the gap each frame, then stops asking for frames once it has caught up.
  function follow() {
    rx += (x - rx) * 0.2;
    ry += (y - ry) * 0.2;
    if (Math.abs(x - rx) < 0.1 && Math.abs(y - ry) < 0.1) { rx = x; ry = y; frame = 0; }
    else frame = requestAnimationFrame(follow);
    place(ring, rx, ry);
  }

  document.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") { root.classList.remove("custom-cursor"); return; }
    x = e.clientX; y = e.clientY;
    if (!root.classList.contains("custom-cursor")) {
      rx = x; ry = y; // start on the pointer rather than flying in from the corner
      root.classList.add("custom-cursor");
    }
    root.classList.remove("cursor-away");
    place(dot, x, y);
    if (still.matches) { rx = x; ry = y; place(ring, x, y); }
    else if (!frame) frame = requestAnimationFrame(follow);
    // Within one element the target doesn't change, but what's under the pointer can: the hero's canvas marks the
    // stage .pointing while a device is under it.
    hover(e.target);
  }, { passive: true });

  function hover(target) {
    var t = target && target.closest ? target : document.body;
    ring.classList.toggle("hover", !!t.closest(CLICKABLE));
    // On a solid accent button an accent cursor would vanish, so it takes the button's text colour there.
    var onAccent = !!t.closest(SOLID);
    ring.classList.toggle("on-accent", onAccent);
    dot.classList.toggle("on-accent", onAccent);
  }
  document.addEventListener("pointerover", function (e) { hover(e.target); }, { passive: true });

  document.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") ring.classList.add("down"); });
  document.addEventListener("pointerup", function () { ring.classList.remove("down"); });

  // Hide it when the mouse leaves the window, rather than leaving it stuck at the edge.
  document.addEventListener("mouseout", function (e) { if (!e.relatedTarget) root.classList.add("cursor-away"); });
})();
