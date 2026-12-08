import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useSearchParams } from "react-router";
import { PageHead, WithForecast, Source } from "../components/common";
import { WeatherIcon } from "../components/WeatherIcon";
import { capitalize, dayLabel, dayName, describeCode, fmtDuration, fmtNum, fmtTemp, hm, hourOf, nowIndex, softTempColor, toUnit, windDir } from "../lib/weather";
import { useStore } from "../state/store";
import type { Forecast as Fc } from "../lib/api";

const CSS = `
.fx {
  container-type: inline-size;
  container-name: fx;
  width: 100%;
  --fx-line: color-mix(in srgb, currentColor 11%, transparent);
  --fx-soft: color-mix(in srgb, currentColor 5%, transparent);
  --fx-soft2: color-mix(in srgb, currentColor 9%, transparent);
  --fx-mute: color-mix(in srgb, currentColor 58%, transparent);
  --fx-accent: var(--soft-warm, #f2711c);
  --fx-rain: var(--soft-rain, #5aa9ff);
}
.fx button { all: unset; box-sizing: border-box; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fx a { color: inherit; text-decoration: none; }
.fx button:focus-visible, .fx a:focus-visible { outline: 2px solid var(--fx-accent); outline-offset: 2px; }
.fx h3, .fx p { margin: 0; }
.fx i, .fx em { font-style: normal; }
.fx .fx-w { display: flex; flex-direction: column; gap: 36px; max-width: 1040px; }
.fx .fx-x, .fx .fx-xi { display: none; }

.fx .fx-strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.fx .fx-d { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 12px 2px 10px; border-radius: 16px; text-align: center; transition: background .2s, box-shadow .2s; }
.fx .fx-d:hover { background: var(--fx-soft); }
.fx .fx-d[aria-pressed=true] { background: var(--fx-soft2); box-shadow: inset 0 0 0 1px var(--fx-line); }
.fx .fx-dn { font-size: 12.5px; color: var(--fx-mute); text-transform: capitalize; }
.fx .fx-d[aria-pressed=true] .fx-dn { color: var(--fx-accent); }
.fx .fx-dmax { font-size: 17px; font-weight: 500; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.fx .fx-dmin { font-size: 14px; color: var(--fx-mute); margin-top: -3px; font-variant-numeric: tabular-nums; }
.fx .fx-dp { font-size: 11.5px; min-height: 14px; color: var(--fx-rain); font-variant-numeric: tabular-nums; }

.fx .fx-hero { display: flex; flex-direction: column; gap: 22px; }
.fx .fx-hm { display: flex; align-items: center; flex-wrap: wrap; gap: 14px 20px; }
.fx .fx-ht { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fx .fx-dl { font-size: 15px; color: var(--fx-mute); }
.fx .fx-big { display: flex; align-items: baseline; gap: 12px; }
.fx .fx-big b { font-family: Outfit, Inter, system-ui, sans-serif; font-weight: 300; font-size: clamp(60px, 14cqw, 96px); line-height: 1; letter-spacing: -.045em; font-variant-numeric: tabular-nums; }
.fx .fx-big span { font-family: Outfit, Inter, system-ui, sans-serif; font-weight: 300; font-size: clamp(24px, 5cqw, 34px); letter-spacing: -.02em; color: var(--fx-mute); }
.fx .fx-more { margin-left: auto; padding: 8px 15px; border-radius: 99px; font-size: 14px; box-shadow: inset 0 0 0 1px var(--fx-line); transition: background .2s; }
.fx .fx-more:hover { background: var(--fx-soft); }
.fx .fx-sum { max-width: 62ch; font-size: 15.5px; line-height: 1.55; color: var(--fx-mute); }
.fx .fx-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); gap: 20px 24px; padding-top: 22px; border-top: 1px solid var(--fx-line); }
.fx .fx-st i { display: block; margin-bottom: 4px; font-size: 12px; color: var(--fx-mute); }
.fx .fx-st b { font-size: 17px; font-weight: 500; font-variant-numeric: tabular-nums; }

.fx .fx-chart { display: flex; flex-direction: column; gap: 10px; padding-top: 6px; }
.fx .fx-ch { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 22px; font-size: 12.5px; }
.fx .fx-lab { color: var(--fx-mute); }
.fx .fx-leg { display: flex; align-items: center; gap: 16px; color: var(--fx-mute); }
.fx .fx-leg span { display: inline-flex; align-items: center; gap: 6px; }
.fx .fx-dot { display: inline-block; width: 8px; height: 8px; border-radius: 99px; }
.fx .fx-read { font-variant-numeric: tabular-nums; }
.fx .fx-chart svg { display: block; max-width: 100%; overflow: visible; }

.fx .fx-h { margin: 0 0 8px; font-size: 13px; font-weight: 500; letter-spacing: .01em; color: var(--fx-mute); }
.fx .fx-list { display: flex; flex-direction: column; }
.fx .fx-row { display: grid; grid-template-columns: 5.2rem 26px 2.4rem 2.2rem minmax(24px, 1fr) 2.2rem; align-items: center; gap: 0 8px; padding: 11px 8px; border-radius: 14px; font-size: 15px; font-variant-numeric: tabular-nums; transition: background .2s; animation: fx-in .5s both; }
.fx .fx-row:hover, .fx .fx-today { background: var(--fx-soft); }
.fx .fx-rd { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.fx .fx-rd small { margin-left: 6px; font-size: 12.5px; color: var(--fx-mute); }
.fx .fx-rc { display: none; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--fx-mute); }
.fx .fx-rp { text-align: right; font-size: 12.5px; color: var(--fx-rain); }
.fx .fx-rmin { text-align: right; color: var(--fx-mute); }
.fx .fx-rmax { font-weight: 500; }
.fx .fx-bar { position: relative; height: 4px; border-radius: 99px; background: var(--fx-soft2); }
.fx .fx-bar i { position: absolute; top: 0; bottom: 0; border-radius: 99px; }

.fx .fx-hint { font-size: 14px; color: var(--fx-mute); }
.fx .fx-days { display: flex; flex-direction: column; gap: 10px; }
.fx .fx-day { overflow: hidden; border: 1px solid var(--fx-line); border-radius: 18px; }
.fx .fx-dh { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto 16px; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; transition: background .2s; }
.fx .fx-dh:hover { background: var(--fx-soft); }
.fx .fx-dt { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.fx .fx-dt b { font-size: 16px; font-weight: 500; }
.fx .fx-dt small { font-size: 13px; color: var(--fx-mute); }
.fx .fx-ds { display: flex; align-items: baseline; gap: 10px; font-variant-numeric: tabular-nums; }
.fx .fx-ds b { font-size: 17px; font-weight: 500; }
.fx .fx-ds span { font-size: 15px; color: var(--fx-mute); }
.fx .fx-ds em { font-size: 13px; color: var(--fx-rain); }
.fx .fx-chev { color: var(--fx-mute); transition: transform .25s; }
.fx .fx-chev.open { transform: rotate(180deg); }
.fx .fx-db { padding: 2px 6px 10px; border-top: 1px solid var(--fx-line); animation: fx-in .35s both; }
.fx .fx-hr { --cols: 3.6rem 28px 3.1rem minmax(0, 1fr) minmax(0, 1.1fr); display: grid; grid-template-columns: var(--cols); align-items: center; gap: 0 10px; padding: 9px 10px; border-radius: 12px; font-size: 14.5px; font-variant-numeric: tabular-nums; }
.fx a.fx-hr { animation: fx-in .4s both; }
.fx a.fx-hr:hover { background: var(--fx-soft); }
.fx .fx-hr.fx-now { background: var(--fx-soft2); }
.fx .fx-hr.fx-now .fx-hour { color: var(--fx-accent); font-weight: 500; }
.fx .fx-th { padding-top: 12px; padding-bottom: 6px; font-size: 11.5px; color: var(--fx-mute); }
.fx .fx-hour { color: var(--fx-mute); }
.fx .fx-t { font-weight: 500; }
.fx .fx-m { color: var(--fx-mute); }
.fx .fx-rain { color: var(--fx-rain); }
.fx .fx-hot { color: var(--fx-accent); }
.fx .fx-hr small { font-size: 12px; color: var(--fx-mute); }
.fx .fx-wd { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.fx .fx-link { display: inline-block; margin: 6px 10px 0; font-size: 13.5px; color: var(--fx-accent); }
.fx .fx-link:hover { text-decoration: underline; }

@container fx (min-width: 760px) {
  .fx .fx-x { display: block; }
  .fx .fx-xi { display: inline; }
  .fx .fx-hr { --cols: 3.6rem 28px 3.2rem minmax(0, 1fr) minmax(0, 1.1fr) 4rem 5.2rem 4.4rem 5.4rem 3.2rem; }
  .fx .fx-row { grid-template-columns: 7.4rem 28px minmax(0, 1.2fr) 2.8rem 2.8rem minmax(120px, 1.6fr) 2.8rem; gap: 0 10px; padding: 11px 10px; }
  .fx .fx-rc { display: block; }
}
@keyframes fx-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .fx * { animation: none !important; transition: none !important; }
}
`;

export default function Forecast() {
  const [sp, setSp] = useSearchParams();
  const view = sp.get("vue") === "heures" ? "heures" : "jours";
  return (
    <div className="page">
      <PageHead kicker="Prévisions" title={view === "jours" ? "La semaine" : "Heure par heure"}>
        <div className="seg">
          <button className={view === "jours" ? "on" : ""} onClick={() => setSp({})}>Semaine</button>
          <button className={view === "heures" ? "on" : ""} onClick={() => setSp({ vue: "heures" })}>Heure par heure</button>
        </div>
      </PageHead>
      <div className="fx">
        <style>{CSS}</style>
        <WithForecast>{(fc) => (view === "jours" ? <DailyView fc={fc} /> : <HourlyView fc={fc} />)}</WithForecast>
      </div>
    </div>
  );
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver((entries) => {
      const first = entries[0];
      if (first) setW(Math.round(first.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function smooth(p: [number, number][]): string {
  const n = p.length;
  if (n === 0) return "";
  if (n === 1) return `M${r1(p[0][0])},${r1(p[0][1])}`;
  const dx: number[] = [];
  const m: number[] = [];
  const t: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1][0] - p[i][0];
    m[i] = (p[i + 1][1] - p[i][1]) / dx[i];
  }
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${r1(p[0][0])},${r1(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r1(p[i][0] + h)},${r1(p[i][1] + t[i] * h)} ${r1(p[i + 1][0] - h)},${r1(p[i + 1][1] - t[i + 1] * h)} ${r1(p[i + 1][0])},${r1(p[i + 1][1])}`;
  }
  return d;
}

type Pt = { t: string; temp: number | null; pop: number | null };

function HourChart({ pts, nowAt }: { pts: Pt[]; nowAt: number }) {
  const { ref, w } = useWidth();
  const [hov, setHov] = useState<number | null>(null);
  const n = pts.length;
  const vals = pts.map((p) => p.temp).filter((v): v is number => v !== null);
  const W = w || 640;
  const padX = 14;
  const top = 30;
  const plotH = 96;
  const barH = 26;
  const base = top + plotH + 20 + barH;
  const H = base + 26;
  const lo = vals.length ? Math.min(...vals) : 0;
  const hi = vals.length ? Math.max(...vals) : 0;
  const pad = Math.max((hi - lo) * 0.18, 1);
  const y0 = lo - pad;
  const y1 = hi + pad;
  const step = n > 1 ? (W - padX * 2) / (n - 1) : 0;
  const every = step * 3 >= 40 ? 3 : 6;
  const X = (i: number) => padX + i * step;
  const Y = (v: number) => top + plotH - ((v - y0) / (y1 - y0)) * plotH;
  const clampX = (x: number) => Math.max(16, Math.min(W - 16, x));
  const line: [number, number][] = [];
  pts.forEach((p, i) => {
    if (p.temp !== null) line.push([X(i), Y(p.temp)]);
  });
  const path = line.length > 1 ? smooth(line) : "";
  const area = line.length > 1 ? `${path}L${r1(line[line.length - 1][0])},${top + plotH}L${r1(line[0][0])},${top + plotH}Z` : "";
  let iHi = -1;
  let iLo = -1;
  pts.forEach((p, i) => {
    if (p.temp === null) return;
    if (iHi < 0 || p.temp > (pts[iHi].temp as number)) iHi = i;
    if (iLo < 0 || p.temp < (pts[iLo].temp as number)) iLo = i;
  });
  const bw = Math.max(3, Math.min(10, step * 0.46));
  const hasNow = nowAt >= 0 && nowAt < n && pts[nowAt].temp !== null;
  const rd = hov !== null ? pts[hov] : null;
  const pick = (clientX: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !step) return;
    const x = ((clientX - rect.left) / rect.width) * W;
    setHov(Math.max(0, Math.min(n - 1, Math.round((x - padX) / step))));
  };
  return (
    <div className="fx-chart" ref={ref}>
      <div className="fx-ch">
        <span className="fx-lab">Heure par heure</span>
        {rd ? (
          <span className="fx-read">
            {hm(rd.t)} · {rd.temp === null ? "—" : `${fmtNum(rd.temp, 0)}°`} · pluie {rd.pop ?? 0} %
          </span>
        ) : (
          <span className="fx-leg">
            <span><i className="fx-dot" style={{ background: "var(--soft-warm)" }} />Température</span>
            <span><i className="fx-dot" style={{ background: "var(--soft-rain)" }} />Risque de pluie</span>
          </span>
        )}
      </div>
      {line.length > 1 && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Températures et risque de pluie heure par heure" style={{ touchAction: "pan-y" }}>
          <defs>
            <linearGradient id="fx-g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--soft-warm)", stopOpacity: 0.28 }} />
              <stop offset="1" style={{ stopColor: "var(--soft-warm)", stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <line x1={padX} x2={W - padX} y1={base} y2={base} stroke="currentColor" strokeOpacity={0.12} />
          {pts.map((p, i) => {
            const v = p.pop ?? 0;
            if (v < 5) return null;
            const bh = Math.max(2.5, (v / 100) * barH);
            return <rect key={i} x={X(i) - bw / 2} y={base - bh} width={bw} height={bh} rx={Math.min(bw / 2, 3)} opacity={0.85} style={{ fill: "var(--soft-rain)" }} />;
          })}
          <path d={area} fill="url(#fx-g)" />
          <path d={path} fill="none" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--soft-warm)" }} />
          {iHi >= 0 && (
            <text x={clampX(X(iHi))} y={Y(hi) - 10} textAnchor="middle" fontSize="12" fontWeight="500" fill="currentColor">{fmtNum(hi, 0)}°</text>
          )}
          {iLo >= 0 && iLo !== iHi && (
            <text x={clampX(X(iLo))} y={Y(lo) + 20} textAnchor="middle" fontSize="12" fill="currentColor" fillOpacity={0.55}>{fmtNum(lo, 0)}°</text>
          )}
          {pts.map((p, i) => {
            if (+p.t.slice(11, 13) % every !== 0) return null;
            return (
              <text key={i} x={X(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11.5" fill="currentColor" fillOpacity={0.5}>{hourOf(p.t)}</text>
            );
          })}
          {hasNow && (
            <g>
              <circle cx={X(nowAt)} cy={Y(pts[nowAt].temp as number)} r={9} opacity={0.2} style={{ fill: "var(--soft-warm)" }} />
              <circle cx={X(nowAt)} cy={Y(pts[nowAt].temp as number)} r={4} style={{ fill: "var(--soft-warm)" }} />
            </g>
          )}
          {hov !== null && pts[hov].temp !== null && (
            <g>
              <line x1={X(hov)} x2={X(hov)} y1={top - 6} y2={base} stroke="currentColor" strokeOpacity={0.2} />
              <circle cx={X(hov)} cy={Y(pts[hov].temp as number)} r={9} opacity={0.2} style={{ fill: "var(--soft-warm)" }} />
              <circle cx={X(hov)} cy={Y(pts[hov].temp as number)} r={4.5} style={{ fill: "var(--soft-warm)" }} />
            </g>
          )}
          <rect
            x={0}
            y={0}
            width={W}
            height={H}
            fill="transparent"
            onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
            onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setHov(null);
            }}
          />
        </svg>
      )}
    </div>
  );
}

function HourlyView({ fc }: { fc: Fc }) {
  const unit = useStore((s) => s.unit);
  const h = fc.hourly;
  const start = nowIndex(h.time, fc.current.time);
  const today = fc.current.time.slice(0, 10);
  const idx = Array.from({ length: Math.min(168, h.time.length - start) }, (_, k) => start + k);
  const days: { date: string; hours: number[] }[] = [];
  idx.forEach((i) => {
    const d = h.time[i].slice(0, 10);
    if (!days.length || days[days.length - 1].date !== d) days.push({ date: d, hours: [] });
    days[days.length - 1].hours.push(i);
  });
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div className="fx-w">
      <p className="fx-hint">Touchez un jour pour déplier ou replier ses heures.</p>
      <div className="fx-days">
        {days.map((day, di) => {
          const di2 = fc.daily.time.indexOf(day.date);
          const info = describeCode(fc.daily.weather_code[di2], true);
          const rain = day.hours.reduce((a, i) => a + (h.precipitation[i] ?? 0), 0);
          const collapsed = open[day.date] === undefined ? di > 0 : !open[day.date];
          return (
            <section key={day.date} className="fx-day">
              <button type="button" className="fx-dh" onClick={() => setOpen((o) => ({ ...o, [day.date]: collapsed }))} aria-expanded={!collapsed}>
                <WeatherIcon kind={info.icon} size={34} />
                <span className="fx-dt">
                  <b>{dayLabel(day.date, today)}</b>
                  <small>{info.label}</small>
                </span>
                <span className="fx-ds">
                  <b>{fmtTemp(fc.daily.temperature_2m_max[di2], unit)}</b>
                  <span>{fmtTemp(fc.daily.temperature_2m_min[di2], unit)}</span>
                  {rain >= 0.1 && <em className="fx-xi">{fmtNum(rain, 1)} mm</em>}
                </span>
                <svg className={`fx-chev ${collapsed ? "" : "open"}`} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4.5 6.5 8 10l3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {!collapsed && (
                <div className="fx-db">
                  <div className="fx-hr fx-th">
                    <span>Heure</span>
                    <span />
                    <span>Temp.</span>
                    <span>Pluie</span>
                    <span>Vent</span>
                    <span className="fx-x">Ressenti</span>
                    <span className="fx-x">Rafales</span>
                    <span className="fx-x">Humidité</span>
                    <span className="fx-x">Pression</span>
                    <span className="fx-x">UV</span>
                  </div>
                  {day.hours.map((i, k) => {
                    const hi = describeCode(h.weather_code[i], h.is_day[i] === 1);
                    const pr = h.precipitation[i] ?? 0;
                    const pp = h.precipitation_probability[i] ?? 0;
                    const g = h.wind_gusts_10m[i] ?? 0;
                    const isNow = i === start;
                    return (
                      <Link key={i} to={`/jour/${day.date}?h=${h.time[i].slice(11, 13)}`} className={`fx-hr ${isNow ? "fx-now" : ""}`} style={{ animationDelay: `${Math.min(k * 0.02, 0.4)}s` }}>
                        <span className="fx-hour">{isNow ? "Maint." : hm(h.time[i])}</span>
                        <span title={hi.label}><WeatherIcon kind={hi.icon} size={24} /></span>
                        <span className="fx-t">{fmtTemp(h.temperature_2m[i], unit)}</span>
                        <span className={pr > 0 ? "fx-rain" : "fx-m"}>
                          {pr > 0 ? `${fmtNum(pr, 1)} mm` : pp >= 20 ? `${pp} %` : "—"}
                          {pr > 0 && pp >= 20 && <small> {pp} %</small>}
                        </span>
                        <span className="fx-wd">
                          <svg width="11" height="11" viewBox="0 0 24 24" style={{ transform: `rotate(${(h.wind_direction_10m[i] ?? 0) + 180}deg)`, flex: "none" }} aria-hidden="true">
                            <path d="M12 3 L18 15 H13 V21 H11 V15 H6 Z" fill="currentColor" />
                          </svg>
                          {Math.round(h.wind_speed_10m[i] ?? 0)} km/h<span className="fx-xi"> {windDir(h.wind_direction_10m[i])}</span>
                        </span>
                        <span className="fx-x fx-m">{fmtTemp(h.apparent_temperature[i], unit)}</span>
                        <span className={`fx-x ${g >= 60 ? "fx-hot" : "fx-m"}`}>{Math.round(g)} km/h</span>
                        <span className="fx-x fx-m">{h.relative_humidity_2m[i]} %</span>
                        <span className="fx-x fx-m">{Math.round(h.pressure_msl[i] ?? 0)} hPa</span>
                        <span className={`fx-x ${(h.uv_index[i] ?? 0) >= 6 ? "fx-hot" : "fx-m"}`}>{fmtNum(h.uv_index[i], 1)}</span>
                      </Link>
                    );
                  })}
                  <Link className="fx-link" to={`/jour/${day.date}`}>Analyse complète de la journée →</Link>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <Source>Open-Meteo, meilleur modèle disponible pour le lieu</Source>
    </div>
  );
}

function daySummary(fc: Fc, i: number, unit: "C" | "F") {
  const d = fc.daily;
  const info = describeCode(d.weather_code[i], true);
  const rain = d.precipitation_sum[i] ?? 0;
  const p = d.precipitation_probability_max[i] ?? 0;
  const g = d.wind_gusts_10m_max[i] ?? 0;
  const parts = [`${info.label}, de ${fmtTemp(d.temperature_2m_min[i], unit)} à ${fmtTemp(d.temperature_2m_max[i], unit)}.`];
  parts.push(rain >= 0.2 ? `Environ ${fmtNum(rain, 1)} mm de pluie (risque ${p} %).` : p >= 30 ? `Quelques gouttes possibles (${p} %).` : "Temps sec.");
  parts.push(g >= 70 ? `Coups de vent jusqu'à ${Math.round(g)} km/h.` : g >= 45 ? `Vent soutenu, rafales à ${Math.round(g)} km/h.` : "Vent faible à modéré.");
  return parts.join(" ");
}

function DailyView({ fc }: { fc: Fc }) {
  const unit = useStore((s) => s.unit);
  const d = fc.daily;
  const today = fc.current.time.slice(0, 10);
  const s0 = Math.max(0, d.time.indexOf(today));
  const times = d.time.slice(s0);
  const week = times.slice(0, 7);
  const [sel, setSel] = useState(0);
  const si = s0 + sel;
  const selDate = d.time[si];
  const lo = Math.min(...times.map((_, k) => d.temperature_2m_min[s0 + k] ?? 99));
  const hi = Math.max(...times.map((_, k) => d.temperature_2m_max[s0 + k] ?? -99));
  const span = Math.max(hi - lo, 1);
  const hIdx = fc.hourly.time.map((t, i) => (t.startsWith(selDate) ? i : -1)).filter((i) => i >= 0);
  const hFrom = hIdx[0] ?? 0;
  const pts: Pt[] = hIdx.map((i) => {
    const v = fc.hourly.temperature_2m[i];
    return {
      t: fc.hourly.time[i],
      temp: v === null || v === undefined ? null : toUnit(v, unit),
      pop: fc.hourly.precipitation_probability[i] ?? null,
    };
  });
  const nowAt = selDate === today ? nowIndex(fc.hourly.time, fc.current.time) - hFrom : -1;
  const selInfo = describeCode(d.weather_code[si], true);
  return (
    <div className="fx-w">
      <div className="fx-strip">
        {week.map((t, k) => {
          const i = s0 + k;
          const info = describeCode(d.weather_code[i], true);
          const mn = d.temperature_2m_min[i] ?? 0;
          const mx = d.temperature_2m_max[i] ?? 0;
          const p = d.precipitation_probability_max[i] ?? 0;
          return (
            <button key={t} type="button" className="fx-d" aria-pressed={sel === k} onClick={() => setSel(k)}>
              <span className="fx-dn">{k === 0 ? "Auj." : dayName(t)}</span>
              <WeatherIcon kind={info.icon} size={30} />
              <span className="fx-dmax">{fmtTemp(mx, unit)}</span>
              <span className="fx-dmin">{fmtTemp(mn, unit)}</span>
              <span className="fx-dp">{p >= 30 ? `${p} %` : ""}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={selDate} className="fx-hero" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
          <div className="fx-hm">
            <WeatherIcon kind={selInfo.icon} size={72} />
            <div className="fx-ht">
              <span className="fx-dl">{dayLabel(selDate, today)}</span>
              <div className="fx-big">
                <b>{fmtTemp(d.temperature_2m_max[si], unit)}</b>
                <span>{fmtTemp(d.temperature_2m_min[si], unit)}</span>
              </div>
            </div>
            <Link className="fx-more" to={`/jour/${selDate}`}>Journée détaillée →</Link>
          </div>
          <p className="fx-sum">{daySummary(fc, si, unit)}</p>
          <div className="fx-stats">
            <div className="fx-st"><i>Pluie</i><b>{fmtNum(d.precipitation_sum[si], 1)} mm</b></div>
            <div className="fx-st"><i>Rafales</i><b>{Math.round(d.wind_gusts_10m_max[si] ?? 0)} km/h</b></div>
            <div className="fx-st"><i>Soleil</i><b>{fmtDuration(d.sunshine_duration[si])}</b></div>
            <div className="fx-st"><i>UV max.</i><b>{fmtNum(d.uv_index_max[si], 1)}</b></div>
            <div className="fx-st"><i>Lever</i><b>{hm(d.sunrise[si])}</b></div>
            <div className="fx-st"><i>Coucher</i><b>{hm(d.sunset[si])}</b></div>
          </div>
          {hIdx.length > 1 && <HourChart pts={pts} nowAt={nowAt} />}
        </motion.div>
      </AnimatePresence>

      <div>
        <h3 className="fx-h">Jour par jour</h3>
        <div className="fx-list">
          {times.map((t, k) => {
            const i = s0 + k;
            const info = describeCode(d.weather_code[i], true);
            const mn = d.temperature_2m_min[i] ?? 0;
            const mx = d.temperature_2m_max[i] ?? 0;
            const p = d.precipitation_probability_max[i] ?? 0;
            return (
              <Link key={t} to={`/jour/${t}`} className={`fx-row ${k === 0 ? "fx-today" : ""}`} style={{ animationDelay: `${k * 35}ms` }}>
                <span className="fx-rd">
                  {k === 0 ? "Aujourd'hui" : capitalize(dayName(t, "long"))}
                  <small className="fx-xi">{+t.slice(8, 10)}</small>
                </span>
                <WeatherIcon kind={info.icon} size={26} />
                <span className="fx-rc">{info.label}</span>
                <span className="fx-rp">{p >= 20 ? `${p} %` : ""}</span>
                <span className="fx-rmin">{fmtTemp(mn, unit)}</span>
                <span className="fx-bar">
                  <i style={{ left: `${((mn - lo) / span) * 100}%`, width: `${Math.max(((mx - mn) / span) * 100, 6)}%`, background: `linear-gradient(90deg, ${softTempColor(mn)}, ${softTempColor(mx)})` }} />
                </span>
                <span className="fx-rmax">{fmtTemp(mx, unit)}</span>
              </Link>
            );
          })}
        </div>
      </div>
      <Source>Open-Meteo · au-delà de 7 jours, la fiabilité diminue : voyez la page <Link to="/modeles">Modèles</Link> pour l'incertitude.</Source>
    </div>
  );
}
