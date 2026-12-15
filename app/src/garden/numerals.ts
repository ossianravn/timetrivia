// The game's own numerals: each digit is one unbroken line, so a year can grow into place the way a
// tendril does. No font file. A digit sits in a box 140 units high. The views draw the same lines as
// SVG (ui/Line.tsx).

export interface Glyph { path: string; width: number }

export const DIGITS: Record<string, Glyph> = {
  0: { path: "M52 4 C20 4 8 36 8 70 C8 106 21 136 50 136 C79 136 92 106 92 70 C92 36 80 4 52 4", width: 100 },
  1: { path: "M10 36 C26 30 38 20 43 4 C44 48 43 92 43 136", width: 56 },
  2: { path: "M12 40 C12 17 28 4 50 4 C73 4 87 18 87 40 C87 74 44 98 10 134 C34 126 62 141 93 129", width: 100 },
  3: { path: "M13 22 C21 9 35 4 49 4 C71 4 83 17 83 35 C83 55 66 65 42 66 C72 66 90 79 90 101 C90 123 72 136 48 136 C29 136 15 129 7 113", width: 97 },
  4: { path: "M71 136 C70 96 71 50 71 4 C55 42 31 74 6 98 C34 93 66 96 97 95", width: 102 },
  5: { path: "M83 5 C64 8 46 7 28 6 C26 26 22 44 17 63 C27 54 39 50 51 50 C76 50 90 68 90 92 C90 120 70 136 46 136 C28 136 14 128 7 114", width: 98 },
  6: { path: "M77 5 C43 18 9 52 9 94 C9 120 26 136 50 136 C74 136 91 120 91 96 C91 72 74 58 52 58 C32 58 14 71 10 91", width: 100 },
  7: { path: "M8 8 C34 3 62 10 90 6 C65 44 45 88 38 136", width: 94 },
  8: { path: "M50 66 C28 61 16 50 16 34 C16 16 30 4 50 4 C70 4 84 16 84 34 C84 51 69 60 50 66 C26 74 8 83 8 104 C8 124 26 136 50 136 C74 136 92 124 92 104 C92 83 74 72 50 66", width: 100 },
  9: { path: "M24 135 C57 122 91 88 91 46 C91 20 74 4 50 4 C26 4 9 20 9 44 C9 68 26 82 48 82 C68 82 86 69 90 49", width: 100 },
};
export const GLYPH_GAP = 22;

interface Ready { path: Path2D; width: number; length: number }
const ready: Record<string, Ready> = {};
function digit(d: string): Ready {
  return (ready[d] ??= (() => {
    const { path, width } = DIGITS[d];
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", path);
    return { path: new Path2D(path), width, length: el.getTotalLength() };
  })());
}

/** How wide a number is when drawn `h` high. */
export const numberWidth = (num: string, h: number) => ([...num].reduce((w, d) => w + DIGITS[d].width + GLYPH_GAP, -GLYPH_GAP) * h) / 140;

export interface NumberLook { grow?: number; weight?: number; color?: string; alpha?: number; glow?: number }

/**
 * Draws a number with its top left at x, y. `grow` (0 to 1) is how much of it has grown; the digits
 * follow one another. `weight` is the line's width in pixels.
 */
export function drawNumber(c: CanvasRenderingContext2D, num: string, x: number, y: number, h: number, { grow = 1, weight = 2, color = "255,255,255", alpha = 1, glow = 1 }: NumberLook = {}) {
  const k = h / 140;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = "round";
  c.lineJoin = "round";
  [...num].forEach((ch, i) => {
    const d = digit(ch);
    const p = Math.max(0, Math.min(1, (grow * (num.length + 1.4)) / 2.4 - i / 2.4));
    if (p > 0) {
      c.setLineDash(p < 1 ? [d.length * p, d.length * 2] : []);
      if (glow) {
        for (const [w, a] of [[7, 0.022], [5, 0.03], [3.2, 0.05], [2, 0.1]]) {
          c.strokeStyle = `rgba(${color},${a * alpha * glow})`;
          c.lineWidth = (weight * w) / k;
          c.stroke(d.path);
        }
      }
      c.strokeStyle = `rgba(${color},${alpha})`;
      c.lineWidth = weight / k;
      c.stroke(d.path);
    }
    c.translate(d.width + GLYPH_GAP, 0);
  });
  c.restore();
}
