// PROTOTYPE. A tap read from the pointer itself: down and up in one place. A browser drops the
// `click` of a tap that follows a flick, so nothing the player taps may wait for it.

let last = 0;

/** True for the click a browser still sends after a tap that has been answered already. */
export const justTapped = () => performance.now() - last < 600;

/** Calls fn when el is tapped. `ready` is asked as the finger lands; a tap it turns down does nothing. */
export function onTap(el, fn, ready = () => true) {
  let down = null;
  el.addEventListener('pointerdown', (e) => {
    down = e.isPrimary && e.button === 0 && ready() ? { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target } : null;
  });
  el.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    last = performance.now();
    if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    // What was under the finger may have been redrawn while it was down: that tap was for the old screen.
    if (d.target.isConnected) fn(e);
  });
  // A finger that starts to scroll ends here, so scrolling never counts as a tap.
  el.addEventListener('pointercancel', () => { down = null; });
  // A keyboard or a screen reader presses a button with `click` alone.
  el.addEventListener('click', (e) => { if (!justTapped()) fn(e); });
}
