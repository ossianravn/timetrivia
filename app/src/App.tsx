import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "wouter";
import { COPY } from "./copy.ts";
import { readSettings, writeSettings, type Settings } from "./device.ts";
import { createGame, type Game } from "./play/game.ts";
import { createSound } from "./play/sound.ts";
import { Home } from "./views/Home.tsx";
import { Play } from "./views/Play.tsx";
import { SettingsSheet } from "./views/SettingsSheet.tsx";

/** One garden for the whole app. The address says where in it the player is; the views lie over it. */
export function App() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [settings, setSettings] = useState(readSettings);
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    const made = createGame(root.current!, canvas.current!, createSound(), readSettings());
    setGame(made);
    window.game = made; // for looking at it from a script
    return made.stop;
  }, []);

  useEffect(() => {
    document.documentElement.lang = settings.lang;
    document.documentElement.dataset.motion = settings.movement ? "on" : "off";
    game?.use(settings);
  }, [game, settings]);
  const change = (some: Partial<Settings>) => setSettings((now) => { const next = { ...now, ...some }; writeSettings(next); return next; });

  return (
    <div className="garden" ref={root}>
      <canvas ref={canvas} />
      {game && <Views game={game} settings={settings} change={change} />}
    </div>
  );
}

function Views({ game, settings, change }: { game: Game; settings: Settings; change: (some: Partial<Settings>) => void }) {
  const view = useSyncExternalStore(game.subscribe, () => game.view);
  const [path, go] = useLocation();
  const [open, setOpen] = useState(false);
  const there = path === "/play" ? "play" : "home";
  const here = useRef<string>(null);
  const fresh = useRef(false);
  const t = COPY[settings.lang];

  useEffect(() => {
    if (here.current === there) return;
    const atOnce = here.current === null;
    here.current = there;
    if (there === "play") game.enter({ fresh: fresh.current, atOnce }); else game.goHome(atOnce);
    fresh.current = false;
  }, [game, there]);

  return (
    <>
      {view.place === "home"
        ? <Home game={game} view={view} settings={settings} change={change} leaving={there !== "home"} onPlay={(anew) => { fresh.current = anew; go("/play"); }} onSettings={() => setOpen(true)} />
        : <Play game={game} view={view} lang={settings.lang} leaving={there !== "play"} onHome={() => go("/")} />}
      <SettingsSheet open={open} onClose={() => setOpen(false)} settings={settings} change={change} t={t} />
      {location.hash === "#fps" && <Frames game={game} />}
    </>
  );
}

/** Frames a second, shown when the address ends in #fps: for trying the game on a real phone. */
function Frames({ game }: { game: Game }) {
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, []);
  const { fps, scene } = game.garden;
  return <output className="frames">{fps} fps, {Math.round(scene.W + scene.X * 2)}×{Math.round(scene.H)} at {scene.D.toFixed(1)}</output>;
}

declare global {
  interface Window { game: Game }
}
