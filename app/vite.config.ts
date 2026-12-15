import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { playable, type BankCard } from "@timetrivia/shared";
import { defineConfig, type Plugin } from "vite";

const BANK = new URL("../content/cards.jsonl", import.meta.url);

// Which cards are dealt (CARD-5). Until the cards page exists nobody can keep a card, so those still
// waiting to be read are dealt too. "review" goes from this list when Ossian has read the bank.
const DEALT: BankCard["status"][] = ["kept", "review"];

/** `import { CARDS } from "virtual:cards"`: the bank, with only what a run needs, built into the app. */
function cards(): Plugin {
  const id = "\0virtual:cards";
  return {
    name: "cards",
    resolveId: (source) => (source === "virtual:cards" ? id : undefined),
    load(asked) {
      if (asked !== id) return;
      this.addWatchFile(BANK.pathname.replace(/^\/(\w:)/, "$1"));
      const bank = readFileSync(BANK, "utf8").trim().split("\n").map((line) => JSON.parse(line) as BankCard);
      return `export const CARDS = ${JSON.stringify(bank.filter((card) => DEALT.includes(card.status)).map(playable))};`;
    },
  };
}

export default defineConfig({
  plugins: [react(), cards()],
  // Relative, so the same build also runs from a folder that is not the top of its address.
  base: process.env.PREVIEW ? "./" : "/",
  define: { __PREVIEW__: JSON.stringify(Boolean(process.env.PREVIEW)) },
  build: { outDir: process.env.PREVIEW ? "../dist/preview" : "dist", emptyOutDir: true },
});
