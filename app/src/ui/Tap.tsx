import type { ComponentProps, PointerEvent } from "react";

const inside = (e: PointerEvent<HTMLButtonElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12;
};

/**
 * A button that answers the finger lifting. Chromium swallows the click of a tap that follows a flick,
 * so anything on the play screen reads the pointer; a click counts only when it came without one, from
 * a key or a screen reader. `data-ui` keeps the garden's own gestures off it.
 */
export function Tap({ onTap, ...rest }: { onTap: () => void } & Omit<ComponentProps<"button">, "onClick" | "onPointerDown" | "onPointerUp">) {
  return (
    <button
      type="button"
      data-ui=""
      {...rest}
      onPointerDown={(e) => { if (e.button === 0) e.currentTarget.dataset.pressed = ""; }}
      onPointerUp={(e) => { if ("pressed" in e.currentTarget.dataset && inside(e)) onTap(); delete e.currentTarget.dataset.pressed; }}
      onPointerCancel={(e) => { delete e.currentTarget.dataset.pressed; }}
      onClick={(e) => { if (e.detail === 0) onTap(); }}
    />
  );
}
