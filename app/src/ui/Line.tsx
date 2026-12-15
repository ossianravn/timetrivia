import type { CSSProperties } from "react";
import { DIGITS, GLYPH_GAP, type Glyph } from "../garden/numerals.ts";

/** The letters of the name, in the same one-line hand as the numerals (garden/numerals.ts). */
const LETTERS: Record<string, Glyph> = {
  T: { path: "M4 16 C26 4 70 4 100 10 C78 4 56 8 53 34 C51 68 52 100 50 136", width: 88 },
  i: { path: "M13 60 C15 86 12 106 16 122 C19 133 27 137 35 131 M13 31 L13.4 31.6", width: 36 },
  m: { path: "M10 60 C13 84 12 110 11 136 C11 98 21 58 43 58 C61 58 61 80 60 136 C60 98 70 58 92 58 C112 58 110 84 110 114 C110 130 117 138 128 131", width: 128 },
  e: { path: "M12 99 C42 99 79 93 77 75 C75 61 60 56 48 56 C25 56 10 73 10 97 C10 121 25 136 49 136 C63 136 74 130 82 119", width: 84 },
  r: { path: "M11 60 C14 86 13 112 12 136 C12 98 21 60 50 59 C57 59 61 62 64 67", width: 62 },
  v: { path: "M5 60 C16 88 26 112 36 136 C46 112 56 86 66 59", width: 70 },
  a: { path: "M78 72 C70 61 59 56 47 56 C25 56 10 73 10 97 C10 121 25 136 44 136 C64 136 76 118 79 64 C77 92 75 112 80 124 C83 134 91 137 99 131", width: 98 },
};

interface LineProps { glyphs: Glyph[]; gap: number; height: number; weight: number; className?: string }

/** Text as lines that grow into place, with the same glow as in the garden. */
function Line({ glyphs, gap, height, weight, className = "" }: LineProps) {
  const pad = 24;
  let x = 0;
  const placed = glyphs.map((glyph) => { const at = x; x += glyph.width + gap; return { glyph, at }; });
  const width = x - gap + pad * 2;
  const k = height / 140;
  return (
    <svg className={`line ${className}`} viewBox={`${-pad} ${-pad} ${width} ${140 + pad * 2}`} width={width * k} height={(140 + pad * 2) * k} style={{ margin: -pad * k }} aria-hidden="true">
      {placed.map(({ glyph, at }, i) => (
        <g key={i} transform={`translate(${at} 0)`} style={{ "--i": i } as CSSProperties}>
          {[[7, 0.03], [4.4, 0.05], [2.4, 0.12], [1, 1]].map(([wide, alpha]) => <path key={wide} d={glyph.path} pathLength={1} strokeWidth={(weight * wide) / k} strokeOpacity={alpha} />)}
        </g>
      ))}
    </svg>
  );
}

export const Numeral = ({ value, ...rest }: { value: number; height: number; weight: number; className?: string }) => <Line glyphs={[...String(value)].map((d) => DIGITS[d])} gap={GLYPH_GAP} {...rest} />;

export const Wordmark = ({ height, weight }: { height: number; weight: number }) => <Line className="wordmark" glyphs={[..."TimeTrivia"].map((letter) => LETTERS[letter])} gap={7} height={height} weight={weight} />;
