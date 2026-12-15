import { useEffect, useRef } from "react";
import type { Lang } from "@timetrivia/shared";
import type { Copy } from "../copy.ts";
import type { Settings } from "../device.ts";
import { Tap } from "../ui/Tap.tsx";

const LANGUAGES: [Lang, string][] = [["en", "English"], ["da", "Dansk"]];

interface Props { open: boolean; onClose: () => void; settings: Settings; change: (some: Partial<Settings>) => void; t: Copy }

export function SettingsSheet({ open, onClose, settings, change, t }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  const canVibrate = "vibrate" in navigator && matchMedia("(pointer: coarse)").matches;
  const switches = (["sound", "vibration", "movement"] as const).filter((key) => key !== "vibration" || canVibrate);

  return (
    // A press on the dialog itself, not on what is in it, is a press beside the sheet.
    <dialog ref={dialog} className="settings" data-ui="" aria-label={t.settings} onClose={onClose} onPointerUp={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div>
        <h2>{t.settings}</h2>
        {switches.map((key) => (
          <label key={key} className="setting">
            <span>{t[key]}</span>
            <input type="checkbox" role="switch" className="switch" checked={settings[key]} onChange={(e) => change({ [key]: e.target.checked })} />
          </label>
        ))}
        <div className="setting" role="radiogroup" aria-label={t.language}>
          <span>{t.language}</span>
          <span className="segmented">
            {LANGUAGES.map(([lang, name]) => (
              <label key={lang} lang={lang}>
                <input type="radio" name="lang" checked={settings.lang === lang} onChange={() => change({ lang })} />
                <span>{name}</span>
              </label>
            ))}
          </span>
        </div>
        <Tap className="pill" onTap={onClose}>{t.done}</Tap>
      </div>
    </dialog>
  );
}
