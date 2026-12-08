import { CalendarDays, Clock } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { PageHead, WithForecast, Source } from "../components/common";
import { Chart } from "../components/charts/Chart";
import { RANGES, useHourWindow } from "../components/charts/ChartPanel";
import { WeatherIcon } from "../components/WeatherIcon";
import { METRICS, METRIC_GROUPS, formatMetric, metricValues, type MetricId } from "../lib/metrics";
import {
  dayLabel,
  dayName,
  describeCode,
  fmtNum,
  fmtTemp,
  hourOf,
  softTempColor,
  toUnit,
} from "../lib/weather";
import { useStore } from "../state/store";

export default function Forecast() {
  const [sp, setSp] = useSearchParams();
  const view = sp.get("vue") === "heures" ? "heures" : "jours";
  const unit = useStore((s) => s.unit);
  const [metric, setMetric] = useState<MetricId>("temperature");
  const hours = Number(sp.get("h")) || 168;

  const setView = (v: "jours" | "heures") => {
    const next = new URLSearchParams(sp);
    if (v === "heures") next.set("vue", "heures");
    else next.delete("vue");
    setSp(next, { replace: true });
  };

  const setHours = (h: number) => {
    const next = new URLSearchParams(sp);
    next.set("h", String(h));
    setSp(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHead kicker="Prévisions" title="Vue d'ensemble">
        <div className="seg">
          <button className={view === "jours" ? "on" : ""} onClick={() => setView("jours")}>
            <CalendarDays size={14} /> Jours
          </button>
          <button className={view === "heures" ? "on" : ""} onClick={() => setView("heures")}>
            <Clock size={14} /> Heures
          </button>
        </div>
      </PageHead>

      <WithForecast>
        {(fc, place) => {
          const today = fc.current.time.slice(0, 10);
          const d = fc.daily;
          const startI = Math.max(0, d.time.indexOf(today));
          const days = d.time.slice(startI);

          if (view === "heures") {
            const w = useHourWindow(fc, hours);
            const m = METRICS[metric];
            return (
              <>
                <div className="toolbar" style={{ marginBottom: 16 }}>
                  <div className="seg">
                    {RANGES.map((r) => (
                      <button key={r.id} className={hours === r.hours ? "on" : ""} onClick={() => setHours(r.hours)}>
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <select value={metric} onChange={(e) => setMetric(e.target.value as MetricId)} aria-label="Paramètre">
                    {METRIC_GROUPS.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.ids.map((id) => (
                          <option key={id} value={id}>
                            {METRICS[id].label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <section className="card">
                  <header className="card-head">
                    <h3 className="card-title">{m.label}</h3>
                    <span className="muted small">{m.description}</span>
                  </header>
                  <Chart
                    labels={w.labels}
                    tipLabels={w.tips}
                    series={[{
                      label: m.label,
                      values: metricValues(m, fc, unit, w.start, w.end),
                      color: m.color,
                      kind: m.kind,
                    }]}
                    height={320}
                    zeroBase={m.zeroBase}
                    thresholds={m.thresholds}
                    format={(v) => formatMetric(m, v, unit)}
                    brush
                  />
                </section>

                <section className="card">
                  <h3 className="card-title">Heure par heure</h3>
                  <div className="h-scroll">
                    {w.times.map((t, k) => {
                      const i = w.start + k;
                      const info = describeCode(fc.hourly.weather_code[i], fc.hourly.is_day[i] === 1);
                      const p = fc.hourly.precipitation_probability[i] ?? 0;
                      return (
                        <Link
                          key={t}
                          to={`/jour/${t.slice(0, 10)}?h=${t.slice(11, 13)}`}
                          className={`hour ${k === 0 ? "now" : ""}`}
                        >
                          <span className="hour-t">{k === 0 ? "Maint." : hourOf(t)}</span>
                          <WeatherIcon kind={info.icon} size={28} />
                          <b>{fmtTemp(fc.hourly.temperature_2m[i], unit)}</b>
                          <span className={`hour-p ${p >= 30 ? "on" : ""}`}>{p >= 10 ? `${p} %` : " "}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
                <Source>Open-Meteo</Source>
              </>
            );
          }

          // Vue "Jours"
          const conv = (v: number | null) => toUnit(v ?? 0, unit);
          const lo = Math.min(...days.map((_, k) => conv(d.temperature_2m_min[startI + k])));
          const hi = Math.max(...days.map((_, k) => conv(d.temperature_2m_max[startI + k])));
          const span = Math.max(hi - lo, 1);

          return (
            <>
              <section className="card daily">
                <header className="card-head">
                  <h2 className="card-title">
                    <CalendarDays size={16} /> Prévisions {days.length} jours · {place.name}
                  </h2>
                </header>
                <ul className="day-list">
                  {days.map((t, k) => {
                    const i = startI + k;
                    const info = describeCode(d.weather_code[i], true);
                    const mn = conv(d.temperature_2m_min[i]);
                    const mx = conv(d.temperature_2m_max[i]);
                    const maxC = d.temperature_2m_max[i] ?? 0;
                    const p = d.precipitation_probability_max[i] ?? 0;
                    return (
                      <li key={t}>
                        <Link to={`/jour/${t}`} className={`day-row ${k === 0 ? "today" : ""}`}>
                          <span className="day-name">
                            {k === 0 ? "Aujourd'hui" : `${dayName(t)} ${+t.slice(8, 10)}`}
                          </span>
                          <WeatherIcon kind={info.icon} size={22} />
                          <span className="day-p">{p > 10 && <em>{p}%</em>}</span>
                          <span className="day-min">{fmtTemp(d.temperature_2m_min[i], unit)}</span>
                          <span className="range-bar">
                            <i
                              style={{
                                left: `${((mn - lo) / span) * 100}%`,
                                width: `${Math.max(((mx - mn) / span) * 100, 5)}%`,
                                background: `linear-gradient(90deg, ${softTempColor(d.temperature_2m_min[i] ?? 0)}, ${softTempColor(maxC)})`,
                              }}
                            />
                          </span>
                          <span className="day-max">{fmtTemp(d.temperature_2m_max[i], unit)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="card">
                <div className="toolbar">
                  <select value={metric} onChange={(e) => setMetric(e.target.value as MetricId)} aria-label="Paramètre">
                    {METRIC_GROUPS.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.ids.map((id) => (
                          <option key={id} value={id}>
                            {METRICS[id].label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <span className="muted small">{METRICS[metric].description}</span>
                </div>
                <Chart
                  labels={days.map((t) => (t === today ? "Auj." : dayName(t)))}
                  tipLabels={days.map((t) => dayLabel(t, today))}
                  series={[{
                    label: METRICS[metric].label,
                    values: days.map((_, k) => {
                      const i = startI + k;
                      // Pour les métriques quotidiennes on prend le max ou la somme selon le type
                      if (metric === "precipitation") return d.precipitation_sum[i] ?? 0;
                      if (metric === "gusts") return d.wind_gusts_10m_max[i] ?? 0;
                      if (metric === "uv") return d.uv_index_max[i] ?? 0;
                      // température par défaut (max)
                      return d.temperature_2m_max[i] ?? 0;
                    }),
                    color: METRICS[metric].color,
                    kind: METRICS[metric].kind,
                  }]}
                  height={280}
                  zeroBase={METRICS[metric].zeroBase}
                  format={(v) => formatMetric(METRICS[metric], v, unit)}
                />
              </section>

              <Source>Open-Meteo</Source>
            </>
          );
        }}
      </WithForecast>
    </div>
  );
}
