import { useLayoutEffect, useMemo, type CSSProperties } from "react";
import { COPY } from "../copy.ts";
import { bestOf, keptRun, type Settings } from "../device.ts";
import { HOME_PLANT, type Game, type View } from "../play/game.ts";
import { Icon } from "../ui/Icon.tsx";
import { Wordmark } from "../ui/Line.tsx";
import { Tap } from "../ui/Tap.tsx";

interface Props {
  game: Game;
  view: View;
  settings: Settings;
  change: (some: Partial<Settings>) => void;
  leaving: boolean;
  onPlay: (anew: boolean) => void;
  onSettings: () => void;
}

/** Home: one plant with a flower for each deck. Touching a flower chooses it, and the button plays it. */
export function Home({ game, view, settings, change, leaving, onPlay, onSettings }: Props) {
  const t = COPY[settings.lang];
  const { deck } = settings;
  const kept = useMemo(() => keptRun(deck), [deck]);
  useLayoutEffect(() => game.arrange());

  return (
    <main className={`column home ${leaving ? "leaving" : ""}`} inert={leaving}>
      <header ref={(el) => { game.parts.top = el; }}>
        <h1><Wordmark height={34} weight={1.9} /><span className="reader">TimeTrivia</span></h1>
        <div className="corner">
          <Tap className="icon" aria-label={t.sound} aria-pressed={settings.sound} onTap={() => change({ sound: !settings.sound })}><Icon name={settings.sound ? "soundOn" : "soundOff"} /></Tap>
          <Tap className="icon" aria-label={t.settings} onTap={onSettings}><Icon name="settings" /></Tap>
        </div>
      </header>

      <fieldset className="decks">
        <legend className="reader">{t.chooseDeck}</legend>
        {[...view.names.entries()].reverse().map(([i, { x, y, side }]) => {
          const own = HOME_PLANT[i];
          const best = bestOf(own);
          const apart = Math.abs(view.names[0].y - view.names[1].y);
          return (
            <label key={own} className={side > 0 ? "name before" : "name after"} style={{ top: y - apart / 2, height: apart, "--x": `${x}px` } as CSSProperties}>
              <input type="radio" name="deck" checked={own === deck} onChange={() => change({ deck: own })} />
              <span>
                <b>{t.decks[own]}</b>
                {best > 0 && <small>{t.best} {best}</small>}
              </span>
            </label>
          );
        })}
      </fieldset>

      <footer ref={(el) => { game.parts.actions = el; }}>
        <div className="acts">
          <Tap className="main" onTap={() => onPlay(false)}>{kept ? t.goOn : t.play}</Tap>
          {kept && <Tap onTap={() => onPlay(true)}>{t.newRun}</Tap>}
        </div>
      </footer>
    </main>
  );
}
