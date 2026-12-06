import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useSearchParams } from "react-router";
import { ArrowUpRight, ChevronDown, CloudRain, Droplets, Sun, Sunrise, Sunset, Wind } from "lucide-react";
import { PageHead, WithForecast, Source } from "../components/common";
import { Chart } from "../components/charts/Chart";
import { WeatherIcon } from "../components/WeatherIcon";
import { capitalize, dayLabel, dayName, describeCode, fmtDuration, fmtNum, fmtTemp, hm, hourOf, nowIndex, shortDate, softTempColor, toUnit, windDir } from "../lib/weather";
import { useStore } from "../state/store";
import type { Forecast as Fc } from "../lib/api";
import "../styles/forecast.css";

export default function Forecast() {
  const [sp, setSp] = useSearchParams();
  const view = sp.get("vue") === "heures" ? "heures" : "jours";
  return (
    <div className={`page forecast-page ${view === "heures" ? "forecast-hourly-page" : ""}`}>
      <PageHead kicker="Météo · Prévisions" title={view === "jours" ? "Les prochains jours" : "Le détail, heure par heure"}>
        <div className="seg forecast-tabs" aria-label="Affichage des prévisions">
          <button className={view === "jours" ? "on" : ""} aria-pressed={view === "jours"} onClick={() => setSp({})}>7 jours</button>
          <button className={view === "heures" ? "on" : ""} aria-pressed={view === "heures"} onClick={() => setSp({ vue: "heures" })}>Heure par heure</button>
        </div>
      </PageHead>
      <WithForecast>{(fc) => (view === "jours" ? <DailyView fc={fc} /> : <HourlyTable fc={fc} />)}</WithForecast>
    </div>
  );
}

function HourlyTable({ fc }: { fc: Fc }) {
  const unit = useStore((s) => s.unit);
  const h = fc.hourly;
  const start = nowIndex(h.time, fc.current.time);
  const today = fc.current.time.slice(0, 10);
  const idx = Array.from({ length: Math.min(168, h.time.length - start) }, (_, k) => start + k);
  const days: { date: string; hours: number[] }[] = [];
  idx.forEach((i) => {
    const date = h.time[i].slice(0, 10);
    if (!days.length || days[days.length - 1].date !== date) days.push({ date, hours: [] });
    days[days.length - 1].hours.push(i);
  });
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div className="ht forecast-hourly">
      <div className="forecast-section-intro"><span className="forecast-eyebrow"><span className="forecast-live-dot" /> Prévision détaillée</span><p>Les conditions évoluent au fil de la journée. Ouvrez une journée pour parcourir chaque heure.</p></div>
      {days.map((day, di) => {
        const di2 = Math.max(0, fc.daily.time.indexOf(day.date));
        const info = describeCode(fc.daily.weather_code[di2], true);
        const rain = day.hours.reduce((a, i) => a + (h.precipitation[i] ?? 0), 0);
        const gust = Math.max(0, ...day.hours.map((i) => h.wind_gusts_10m[i] ?? 0));
        const collapsed = open[day.date] === undefined ? di > 1 : !open[day.date];
        return (
          <section key={day.date} className="ht-day card forecast-hour-card" style={{ animationDelay: `${di * 0.06}s` }}>
            <button className="ht-head forecast-hour-head" onClick={() => setOpen((o) => ({ ...o, [day.date]: collapsed }))} aria-expanded={!collapsed}>
              <span className="forecast-hour-icon"><WeatherIcon kind={info.icon} size={38} /></span>
              <span className="ht-title"><b>{dayLabel(day.date, today)}</b><small>{info.label}</small></span>
              <span className="ht-sum">
                <span className="ht-pill t"><i>Maximum</i>{fmtTemp(fc.daily.temperature_2m_max[di2], unit)}</span>
                <span className="ht-pill c"><i>Minimum</i>{fmtTemp(fc.daily.temperature_2m_min[di2], unit)}</span>
                <span className="ht-pill r"><i>Pluie</i>{fmtNum(rain, 1)} mm</span>
                <span className="ht-pill w"><i>Rafales</i>{Math.round(gust)} km/h</span>
              </span>
              <ChevronDown className={`ht-chev forecast-chevron ${collapsed ? "" : "open"}`} size={18} />
            </button>
            {!collapsed && <div className="ht-body forecast-hour-body">
              <div className="ht-row ht-cols"><span>Heure</span><span>Ciel</span><span>Temp.</span><span>Ressenti</span><span>Pluie</span><span>Vent</span><span>Rafales</span><span>Humidité</span><span>Pression</span><span>UV</span></div>
              {day.hours.map((i, k) => {
                const hi = describeCode(h.weather_code[i], h.is_day[i] === 1);
                const pr = h.precipitation[i] ?? 0;
                const pp = h.precipitation_probability[i] ?? 0;
                const gustAtHour = h.wind_gusts_10m[i] ?? 0;
                const isNow = i === start;
                const night = h.is_day[i] !== 1;
                return <Link key={i} to={`/jour/${day.date}?h=${h.time[i].slice(11, 13)}`} className={`ht-row ${isNow ? "now" : ""} ${night ? "night" : ""}`} style={{ animationDelay: `${Math.min(k * 12, 180)}ms` }}>
                  <span className="ht-hour">{isNow ? "Maintenant" : hm(h.time[i])}</span>
                  <span title={hi.label}><WeatherIcon kind={hi.icon} size={26} /></span>
                  <span className="ht-temp">{fmtTemp(h.temperature_2m[i], unit)}</span>
                  <span className="muted">{fmtTemp(h.apparent_temperature[i], unit)}</span>
                  <span className={pr >= 2 ? "hot-r" : pr > 0 ? "on-r" : "muted"}>{pr > 0 ? `${fmtNum(pr, 1)} mm` : "—"}{pp >= 20 && <small> · {pp} %</small>}</span>
                  <span><Wind size={13} className="forecast-wind-icon" style={{ transform: `rotate(${(h.wind_direction_10m[i] ?? 0) + 180}deg)` }} />{Math.round(h.wind_speed_10m[i] ?? 0)} {windDir(h.wind_direction_10m[i])}</span>
                  <span className={gustAtHour >= 60 ? "hot-w" : ""}>{Math.round(gustAtHour)} km/h</span>
                  <span className="muted">{h.relative_humidity_2m[i]} %</span>
                  <span className="muted">{Math.round(h.pressure_msl[i] ?? 0)} hPa</span>
                  <span className={(h.uv_index[i] ?? 0) >= 6 ? "hot-u" : "muted"}>{fmtNum(h.uv_index[i], 1)}</span>
                </Link>;
              })}
              <Link className="ht-more forecast-more" to={`/jour/${day.date}`}>Voir l’analyse complète <ArrowUpRight size={14} /></Link>
            </div>}
          </section>
        );
      })}
      <Source>Open-Meteo · meilleur modèle disponible pour le lieu</Source>
    </div>
  );
}

function daySummary(fc: Fc, i: number, unit: "C" | "F") {
  const d = fc.daily;
  const info = describeCode(d.weather_code[i], true);
  const rain = d.precipitation_sum[i] ?? 0;
  const probability = d.precipitation_probability_max[i] ?? 0;
  const gust = d.wind_gusts_10m_max[i] ?? 0;
  const parts = [`${info.label}, de ${fmtTemp(d.temperature_2m_min[i], unit)} à ${fmtTemp(d.temperature_2m_max[i], unit)}.`];
  parts.push(rain >= 0.2 ? `Environ ${fmtNum(rain, 1)} mm de pluie (risque ${probability} %).` : probability >= 30 ? `Quelques gouttes possibles (${probability} %).` : "Temps sec.");
  parts.push(gust >= 70 ? `Coups de vent jusqu'à ${Math.round(gust)} km/h.` : gust >= 45 ? `Vent soutenu, rafales à ${Math.round(gust)} km/h.` : "Vent faible à modéré.");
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
  const safeSel = Math.min(sel, Math.max(week.length - 1, 0));
  const si = s0 + safeSel;
  const selDate = d.time[si];
  const lo = Math.min(...times.map((_, k) => d.temperature_2m_min[s0 + k] ?? 99));
  const hi = Math.max(...times.map((_, k) => d.temperature_2m_max[s0 + k] ?? -99));
  const span = Math.max(hi - lo, 1);
  const hIdx = fc.hourly.time.map((t, i) => (t.startsWith(selDate) ? i : -1)).filter((i) => i >= 0);
  const hFrom = hIdx[0] ?? 0;
  const hTo = (hIdx[hIdx.length - 1] ?? 0) + 1;
  const hTimes = fc.hourly.time.slice(hFrom, hTo);
  const tv = (arr: (number | null)[]) => arr.map((v) => (v === null ? null : toUnit(v, unit)));
  const labels = times.map((t) => `${dayName(t)} ${+t.slice(8, 10)}`);
  const tips = times.map((t) => shortDate(t));
  const selectedInfo = describeCode(d.weather_code[si], true);
  const rainChance = d.precipitation_probability_max[si] ?? 0;
  return <div className="stack week forecast-stack">
    <section className="card week-card forecast-week-card">
      <div className="forecast-card-heading"><div><span className="forecast-eyebrow">Aperçu de la semaine</span><h2>Un regard sur les jours à venir</h2></div><span className="forecast-week-count">{week.length} jours</span></div>
      <div className="week-strip forecast-week-strip">
        {week.map((date, k) => {
          const i = s0 + k;
          const info = describeCode(d.weather_code[i], true);
          const min = d.temperature_2m_min[i] ?? 0;
          const max = d.temperature_2m_max[i] ?? 0;
          const probability = d.precipitation_probability_max[i] ?? 0;
          return <button key={date} className={`wk forecast-day ${safeSel === k ? "on" : ""}`} onClick={() => setSel(k)} aria-pressed={safeSel === k} style={{ animationDelay: `${k * 55}ms` }}>
            <span className="wk-d">{k === 0 ? "Aujourd’hui" : capitalize(dayName(date))}</span>
            <span className="forecast-date-number">{+date.slice(8, 10)}</span>
            <span className="forecast-day-icon"><WeatherIcon kind={info.icon} size={44} /></span>
            <span className="wk-max">{fmtTemp(max, unit)}</span><span className="wk-min">{fmtTemp(min, unit)}</span>
            <span className="wk-bar"><i style={{ bottom: `${((min - lo) / span) * 100}%`, height: `${Math.max(((max - min) / span) * 100, 8)}%`, background: `linear-gradient(to top, ${softTempColor(min)}, ${softTempColor(max)})` }} /></span>
            <span className={`wk-p ${probability >= 30 ? "on" : ""}`}><Droplets size={12} />{probability}%</span>
          </button>;
        })}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={selDate} className="wk-detail forecast-selected" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
          <div className="forecast-hero-wash" />
          <div className="wkd-head forecast-selected-head">
            <span className="forecast-selected-icon"><WeatherIcon kind={selectedInfo.icon} size={70} /></span>
            <div className="forecast-selected-copy"><span className="forecast-eyebrow">{dayLabel(selDate, today)}</span><h3>{selectedInfo.label}</h3><p>{daySummary(fc, si, unit)}</p></div>
            <div className="forecast-hero-temperature"><strong>{fmtTemp(d.temperature_2m_max[si], unit)}</strong><span>max. du jour</span><small>{fmtTemp(d.temperature_2m_min[si], unit)} min.</small></div>
            <Link className="btn ghost forecast-detail-link" to={`/jour/${selDate}`}>Détails <ArrowUpRight size={15} /></Link>
          </div>
          <div className="wkd-stats forecast-stats">
            <span><i><Sun size={14} /> Soleil</i><b>{fmtDuration(d.sunshine_duration[si])}</b></span>
            <span><i><CloudRain size={14} /> Pluie</i><b>{fmtNum(d.precipitation_sum[si], 1)} mm <small>{rainChance}%</small></b></span>
            <span><i><Wind size={14} /> Rafales</i><b>{Math.round(d.wind_gusts_10m_max[si] ?? 0)} km/h</b></span>
            <span><i><Sun size={14} /> Indice UV</i><b>{fmtNum(d.uv_index_max[si], 1)}</b></span>
            <span><i><Sunrise size={14} /> Lever</i><b>{hm(d.sunrise[si])}</b></span>
            <span><i><Sunset size={14} /> Coucher</i><b>{hm(d.sunset[si])}</b></span>
          </div>
          {hTimes.length > 0 && <div className="wkd-chart forecast-hour-chart">
            <div className="forecast-chart-title"><div><span className="forecast-eyebrow">Évolution dans la journée</span><h4>Température heure par heure</h4></div><span className="forecast-chart-legend"><i /> Température <i className="forecast-legend-secondary" /> Ressenti</span></div>
            <Chart labels={hTimes.map(hourOf)} tipLabels={hTimes.map(hm)} height={210} series={[
              { label: "Température", values: tv(fc.hourly.temperature_2m.slice(hFrom, hTo)), color: "var(--soft-warm)", kind: "area" },
              { label: "Ressenti", values: tv(fc.hourly.apparent_temperature.slice(hFrom, hTo)), color: "var(--soft-cool)", dashed: true },
            ]} format={(v) => `${fmtNum(v, 1)}°`} />
            <div className="wkd-rain forecast-rain-bars">{fc.hourly.precipitation_probability.slice(hFrom, hTo).map((p, k) => <span key={k} title={`${hTimes[k] ? hm(hTimes[k]) : ""} · ${p ?? 0}%`} style={{ opacity: 0.2 + ((p ?? 0) / 100) * 0.8, height: `${Math.max(3, (p ?? 0) * 0.3)}px`, animationDelay: `${k * 18}ms` }} />)}</div>
            <p className="forecast-chart-note">Probabilité de précipitations à chaque heure</p>
          </div>}
        </motion.div>
      </AnimatePresence>
    </section>

    <section className="card forecast-trend-card">
      <div className="forecast-card-heading"><div><span className="forecast-eyebrow">Tendance météo</span><h2>Les températures et précipitations</h2></div><span className="forecast-chart-pill">{times.length} jours</span></div>
      <Chart labels={labels} tipLabels={tips} height={250} series={[
        { label: "Maximum", values: tv(d.temperature_2m_max.slice(s0)), color: "var(--soft-warm)", band: { lo: tv(d.temperature_2m_min.slice(s0)), hi: tv(d.temperature_2m_max.slice(s0)) } },
        { label: "Minimum", values: tv(d.temperature_2m_min.slice(s0)), color: "var(--soft-cool)" },
      ]} format={(v) => `${fmtNum(v, 1)}°`} onPick={(k) => k < 7 && setSel(k)} />
      <div className="forecast-rain-trend"><div className="forecast-chart-title"><div><span className="forecast-eyebrow">Cumul attendu</span><h4>Précipitations par jour</h4></div></div><Chart labels={labels} tipLabels={tips} height={125} zeroBase series={[{ label: "Pluie (mm)", values: d.precipitation_sum.slice(s0), color: "var(--soft-rain)", kind: "bar" }]} format={(v) => `${fmtNum(v, 1)} mm`} /></div>
    </section>

    <section className="card forecast-list-card">
      <div className="forecast-card-heading"><div><span className="forecast-eyebrow">Au-delà de la semaine</span><h2>Jour par jour</h2></div><span className="forecast-list-hint">Sélectionnez une journée pour la consulter</span></div>
      <ul className="soft-days forecast-days-list">
        {times.map((date, k) => {
          const i = s0 + k;
          const info = describeCode(d.weather_code[i], true);
          const min = d.temperature_2m_min[i] ?? 0;
          const max = d.temperature_2m_max[i] ?? 0;
          const probability = d.precipitation_probability_max[i] ?? 0;
          return <li key={date} style={{ animationDelay: `${k * 35}ms` }}><Link to={`/jour/${date}`} className={`sd-row forecast-day-row ${k === 0 ? "today" : ""}`}>
            <span className="sd-day">{k === 0 ? "Aujourd’hui" : capitalize(dayName(date, "long"))}<small>{+date.slice(8, 10)}</small></span>
            <span className="forecast-list-icon"><WeatherIcon kind={info.icon} size={31} /></span><span className="sd-cond">{info.label}</span>
            <span className="sd-p">{probability >= 20 ? <><Droplets size={12} /> {probability}%</> : ""}</span>
            <span className="sd-min">{fmtTemp(min, unit)}</span>
            <span className="sd-bar"><i style={{ left: `${((min - lo) / span) * 100}%`, width: `${Math.max(((max - min) / span) * 100, 6)}%`, background: `linear-gradient(90deg, ${softTempColor(min)}, ${softTempColor(max)})` }} /></span>
            <span className="sd-max">{fmtTemp(max, unit)}</span><ArrowUpRight className="forecast-row-arrow" size={15} />
          </Link></li>;
        })}
      </ul>
    </section>
    <Source>Open-Meteo · au-delà de 7 jours, la fiabilité diminue : voyez la page <Link to="/modeles">Modèles</Link> pour l’incertitude.</Source>
  </div>;
}
