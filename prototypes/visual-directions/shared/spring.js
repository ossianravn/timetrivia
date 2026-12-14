// PROTOTYPE. A small spring, a pointer-velocity tracker and momentum helpers, so a gesture can be
// grabbed mid-flight and let go with its own speed. A spring is given as damping (1 = no overshoot)
// and response (seconds), the two-number form Apple uses. Carried over from the Wassup prototypes.

export function spring({ from = 0, to = 0, velocity = 0, response = 0.4, damping = 1, onUpdate, onDone, eps = 0.4 }) {
  let x = from;
  let v = velocity;
  let target = to;
  let raf = 0;
  let last = 0;
  let stopped = false;
  const k = (2 * Math.PI / response) ** 2;
  const c = (4 * Math.PI * damping) / response;
  if (reduced()) {
    onUpdate?.(to, 0);
    onDone?.();
    return { stop() {}, value: to, velocity: 0 };
  }
  function frame(t) {
    if (stopped) return;
    const dt = Math.min(0.032, last ? (t - last) / 1000 : 0.016);
    last = t;
    const h = dt / 4;
    for (let i = 0; i < 4; i++) {
      v += (-k * (x - target) - c * v) * h;
      x += v * h;
    }
    if (Math.abs(x - target) < eps && Math.abs(v) < eps * 12) {
      x = target;
      stopped = true;
      onUpdate?.(x, 0);
      onDone?.();
      return;
    }
    onUpdate?.(x, v);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); },
    get value() { return x; },
    get velocity() { return v; },
    set target(t) { target = t; },
  };
}

// Velocity from the last few pointer positions, in px/s.
export function tracker() {
  const pts = [];
  return {
    add(x, y) {
      pts.push({ x, y, t: performance.now() });
      while (pts.length > 6) pts.shift();
    },
    velocity() {
      if (pts.length < 2) return { x: 0, y: 0 };
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (performance.now() - b.t > 90) return { x: 0, y: 0 };
      const dt = (b.t - a.t) / 1000 || 0.016;
      return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    },
  };
}

// Where a flick would come to rest.
export const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
// Resistance past a boundary.
export const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
// Movement is reduced when the device asks for it, or when it is switched off in the prototype's bar.
export const reduced = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 120) : ms));

// Move an element from where it was to where it now is (first, last, invert, play).
// Call `measure()` before the change, make the change, then `play()`.
export function flip(els, { duration = 420, easing = 'cubic-bezier(0.2, 0.9, 0.25, 1)' } = {}) {
  const list = [...els];
  const first = new Map(list.map((el) => [el, el.getBoundingClientRect()]));
  return () => Promise.all(list.map((el) => {
    if (!el.isConnected) return null;
    const a = first.get(el);
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (!dx && !dy) return null;
    if (reduced()) return el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 160 }).finished;
    return el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration, easing }).finished;
  }));
}
