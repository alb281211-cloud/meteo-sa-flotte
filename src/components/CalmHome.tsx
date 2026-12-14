import { Link } from "react-router";
import { CaFlotte } from "./CaFlotte";
import { ErrorBox, Skeletons } from "./common";
import { WeatherIcon } from "./WeatherIcon";
import { useForecast } from "../lib/queries";
import { usePlace, useStore } from "../state/store";
import { dayName, describeCode, fmtTemp, hourOf, nowIndex, windDir } from "../lib/weather";

/** Accueil téléphone, calme, proche du rendu Stitch / ChatGPT. */
export function CalmHome() {
  const place = usePlace();
  const unit = useStore((s) => s.unit);
  const q = useForecast(place);
  // Les données en cache restent affichées même si l'actualisation échoue
  if (!q.data) return q.isError ? <ErrorBox onRetry={() => q.refetch()} /> : <Skeletons n={2} h={180} />;

  const fc = q.data;
  const c = fc.current;
  const info = describeCode(c.weather_code, c.is_day === 1);
  const today = c.time.slice(0, 10);
  const di = Math.max(0, fc.daily.time.indexOf(today));
  const start = nowIndex(fc.hourly.time, c.time);
  const hours = [0, 1, 2, 3, 4].map((k) => start + k).filter((i) => i < fc.hourly.time.length);
  const days = fc.daily.time.slice(di, di + 7);
  const mins = days.map((_, k) => fc.daily.temperature_2m_min[di + k] ?? 0);
  const maxs = days.map((_, k) => fc.daily.temperature_2m_max[di + k] ?? 0);
  const lo = Math.min(...mins);
  const hi = Math.max(...maxs);
  const span = Math.max(hi - lo, 1);
  const rain = fc.hourly.precipitation_probability[start] ?? fc.daily.precipitation_probability_max[di] ?? 0;

  return (
    <div className="gpt">
      <CaFlotte fc={fc} updatedAt={q.dataUpdatedAt} />

      <section className="gpt-now" aria-label="Météo actuelle">
        <div className="gpt-cond">
          <WeatherIcon kind={info.icon} size={22} />
          <span>
            {info.label} · Ressenti {fmtTemp(c.apparent_temperature, unit)}
          </span>
        </div>
        <h1 className="gpt-temp">{fmtTemp(c.temperature_2m, unit)}</h1>
        <p>
          {info.label} à {place.name}. Jusqu’à {fmtTemp(fc.daily.temperature_2m_max[di], unit)}, descente vers{" "}
          {fmtTemp(fc.daily.temperature_2m_min[di], unit)}.
        </p>
      </section>

      <section className="gpt-card" aria-label="5 prochaines heures">
        <header>
          <h2>5 prochaines heures</h2>
          <span>Aujourd’hui</span>
        </header>
        <div className="gpt-hours">
          {hours.map((i, k) => {
            const hi = describeCode(fc.hourly.weather_code[i], fc.hourly.is_day[i] === 1);
            return (
              <Link key={i} to={`/jour/${fc.hourly.time[i].slice(0, 10)}?h=${fc.hourly.time[i].slice(11, 13)}`} className={k === 0 ? "on" : ""}>
                <span>{k === 0 ? "Maint." : hourOf(fc.hourly.time[i])}</span>
                <WeatherIcon kind={hi.icon} size={22} />
                <b>{fmtTemp(fc.hourly.temperature_2m[i], unit)}</b>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="gpt-card" aria-label="Prévisions sur 7 jours">
        <header>
          <h2>7 jours</h2>
          <Link to="/previsions">Détails</Link>
        </header>
        <ul>
          {days.map((t, k) => {
            const i = di + k;
            const dinfo = describeCode(fc.daily.weather_code[i], true);
            const mn = mins[k];
            const mx = maxs[k];
            const left = ((mn - lo) / span) * 100;
            const width = Math.max(((mx - mn) / span) * 100, 8);
            return (
              <li key={t}>
                <Link to={`/jour/${t}`}>
                  <span className="gpt-dn">{k === 0 ? "Aujourd’hui" : dayName(t, "long")}</span>
                  <WeatherIcon kind={dinfo.icon} size={20} />
                  <span className="gpt-range">
                    <em>{fmtTemp(mn, unit)}</em>
                    <i>
                      <b style={{ left: `${left}%`, width: `${width}%` }} />
                    </i>
                    <em className="hi">{fmtTemp(mx, unit)}</em>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="gpt-card gpt-facts">
        <div>
          <span>Vent</span>
          <b>
            {Math.round(c.wind_speed_10m)} km/h {windDir(c.wind_direction_10m)}
          </b>
        </div>
        <div>
          <span>Pluie</span>
          <b className="tone-rain">{rain} %</b>
        </div>
        <div>
          <span>Humidité</span>
          <b>{c.relative_humidity_2m} %</b>
        </div>
        <div>
          <span>Indice UV</span>
          <b className="tone-uv">{Math.round(fc.daily.uv_index_max[di] ?? 0)}</b>
        </div>
      </section>
    </div>
  );
}
