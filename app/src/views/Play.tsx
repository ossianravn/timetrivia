import { useLayoutEffect, type CSSProperties } from "react";
import type { Lang } from "@timetrivia/shared";
import { cardLine, COPY } from "../copy.ts";
import { HUE, rgba } from "../garden/flora.ts";
import type { Game, View } from "../play/game.ts";
import { Icon } from "../ui/Icon.tsx";
import { Numeral } from "../ui/Line.tsx";
import { Tap } from "../ui/Tap.tsx";

interface Props { game: Game; view: View; lang: Lang; leaving: boolean; onHome: () => void }

/** What lies over the garden during a run, at its end, and while looking back. */
export function Play({ game, view, lang, leaving, onHome }: Props) {
  const t = COPY[lang];
  const { words, end, walking } = view;
  useLayoutEffect(() => game.arrange());
  const playing = view.place === "play";
  // The end takes a moment to arrive, and a tap meant to skip the last card must not land on it.
  const once = (then: () => void) => () => { if (game.settled()) then(); };

  return (
    <main className={`column play ${leaving ? "leaving" : ""} ${walking ? "walking" : ""}`} inert={leaving}>
      <div className="words" ref={(el) => { game.parts.words = el; }}>
        {words && (
          <article key={`${words.card.id}/${words.told}`} className={words.told ? "told" : "asked"} style={{ "--light": rgba(HUE[words.card.category].light, 1) } as CSSProperties}>
            <p className="kind">{t.decks[words.card.category]}</p>
            <h2>{words.card[lang].title} <em>{words.card[lang].marks}</em></h2>
            <p className="clue">{words.told ? words.card[lang].fact : words.card[lang].clue}</p>
          </article>
        )}
      </div>

      {playing && (
        <>
          <button type="button" className="bud" aria-label={t.place} onClick={(e) => { if (e.detail === 0) void game.commit(); }} />
          <p key={view.nudges} className={`hint ${view.hold ? "on" : ""} ${view.nudges ? "again" : ""}`} aria-hidden="true">{t.hold}</p>
          <header className="over-run" ref={(el) => { game.parts.top = el; }}>
            <Tap className="icon" aria-label={t.leave} onTap={onHome}><Icon name="close" /></Tap>
            <div className="score">
              {view.score > 0 && <Numeral key={`score/${view.score}`} value={view.score} height={27} weight={1.7} />}
              <span className="reader">{view.score} {t.placed}. {t.lives(view.lives)}</span>
              {view.row >= 3 && <small key={`row/${view.row}`}>{t.inRow(view.row)}</small>}
            </div>
          </header>
          <div className="reader">
            <Tap onTap={() => game.step(-1)}>{t.earlier}</Tap>
            <Tap onTap={() => game.step(1)}>{t.later}</Tap>
            <h2>{t.plant}</h2>
            <ol>{view.timeline.map(({ card }) => <li key={card.id}>{cardLine(card, lang)}</li>)}</ol>
          </div>
        </>
      )}

      {end && (
        <section className="end" inert={walking} style={{ "--wait": `${Math.min(1400, 500 + view.timeline.length * 25)}ms` } as CSSProperties} ref={(el) => { game.parts.end = el; }}>
          <Numeral value={end.score} height={84} weight={3.1} />
          <p><span className="reader">{end.score} </span>{t.placed}</p>
          <p className="note">{end.deckDone ? t.deckDone : end.newBest ? t.newBest : `${t.best} ${end.best}`}</p>
          <div className="acts">
            <Tap className="main" onTap={once(() => game.enter({ fresh: true }))}>{t.playAgain}</Tap>
            <Tap onTap={once(onHome)}>{t.home}</Tap>
          </div>
        </section>
      )}
      {walking && <Tap className="pill out" onTap={game.showWhole}>{t.whole}</Tap>}
      <p className="reader" aria-live="polite">{view.said}</p>
    </main>
  );
}
