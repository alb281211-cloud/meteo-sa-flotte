import { Link } from "react-router";
import type { Forecast } from "../lib/api";
import "./flotte.css";

const SNOW = [71, 73, 75, 77, 85, 86];
const clock = (t: string) => t.slice(11, 16).replace(":", " h ");

/** Réponse en une ligne à « est-ce que ça flotte ? », à partir des tranches de 15 min. */
export function rainVerdict(fc: Forecast, nowMs = Date.now()) {
  const m = fc.minutely_15;
  if (!m) return null;
  // Heure locale du lieu, au format de l'API (indépendante du fuseau de l'appareil)
  const now = new Date(nowMs + fc.utc_offset_seconds * 1000).toISOString().slice(0, 16);
  // Chaque valeur couvre les 15 min qui précèdent son horodatage
  const i = m.time.findIndex((t) => t > now);
  if (i < 0) return null;
  const all = m.precipitation.slice(i);
  const gap = all.findIndex((v) => v === null);
  const vals = (gap < 0 ? all : all.slice(0, gap)) as number[];
  if (!vals.length) return null;
  const end = (k: number) => m.time[i + k];
  const start = (k: number) => m.time[i + k - 1];
  const until = clock(end(vals.length - 1));
  const bars = vals.slice(0, 8);

  if (vals[0] > 0) {
    const dry = vals.findIndex((v) => v <= 0);
    return {
      wet: true,
      title: SNOW.includes(fc.current.weather_code) ? "Oui, ça floconne." : "Oui, ça flotte.",
      detail: dry > 0 ? `Accalmie vers ${clock(start(dry))}.` : `Au moins jusqu’à ${until}.`,
      bars,
    };
  }
  const first = vals.findIndex((v) => v > 0);
  if (first < 0) return { wet: false, title: "Non, au sec.", detail: `Rien de prévu avant ${until}.`, bars };
  const mins = Math.max(5, Math.round((Date.parse(`${start(first)}Z`) - Date.parse(`${now}Z`)) / 300000) * 5);
  return mins <= 60
    ? { wet: true, title: "Pas encore…", detail: `Pluie dans environ ${mins} min, prenez le parapluie.`, bars }
    : { wet: false, title: "Non, au sec.", detail: `Pluie attendue vers ${clock(start(first))}.`, bars };
}

export function CaFlotte({ fc, updatedAt }: { fc: Forecast; updatedAt: number }) {
  const v = rainVerdict(fc);
  if (!v) return null;
  const old = Date.now() - updatedAt > 30 * 60 * 1000;
  return (
    <Link to="/carte?couches=radar" className={`flotte ${v.wet ? "wet" : ""}`} aria-label={`${v.title} ${v.detail} Voir le radar`}>
      <div>
        <b>{v.title}</b>
        <span>{v.detail}</span>
        {old && <span>Données de {new Date(updatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>}
      </div>
      <div className="flotte-bars" aria-hidden="true">
        {v.bars.map((mm, k) => (
          <i key={k} className={mm > 0 ? "on" : ""} style={{ height: `${Math.min(100, Math.max(12, mm * 100))}%` }} />
        ))}
      </div>
    </Link>
  );
}
