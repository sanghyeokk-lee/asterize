// YouTube listens on the same page, so what begins on our part is kept from it.
function draggable({ inside, holder, grab, move, drop, ...on }) {
  let mine = false;
  let from = null;
  let moved = false;
  function end(keep) {
    if (!from) return;
    from = null;
    drop(keep, moved);
  }
  const drag = {
    pointerdown(e) {
      moved = false;
      if (grab(e)) from = { x: e.clientX, y: e.clientY };
    },
    pointermove(e) {
      if (!e.buttons) mine = false;
      if (!(e.buttons & 1)) return end(moved);
      if (!from) return;
      const [x, y] = [e.clientX - from.x, e.clientY - from.y];
      if (!moved && Math.hypot(x, y) < 4) return;
      from = { x: e.clientX, y: e.clientY };
      move(x, y, e);
      if (!moved) holder().setPointerCapture(e.pointerId);
      moved = true;
    },
    pointerup() { end(true); },
    pointercancel() { end(false); },
    lostpointercapture() { end(true); },
  };
  function hear(e) {
    if (!e.isTrusted) return;
    if (e.type === 'pointerdown') mine = inside(e);
    // Enter and Space send a click without a pointerdown.
    if (!mine && !(e.type === 'click' && inside(e))) return;
    if (e.type !== 'pointermove') e.stopImmediatePropagation();
    if (drag[e.type]) drag[e.type](e);
    else if (!moved) on[e.type]?.(e);
    if (!/^pointer(up|cancel)$/.test(e.type)) return;
    setTimeout(() => {
      mine = !!from;
      moved = false;
    });
  }
  const heard = [...Object.keys(drag), 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu'];
  for (const type of heard) window.addEventListener(type, hear, true);
}
