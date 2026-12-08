import { AnimatePresence, motion } from "framer-motion";
import { Bot, Cloud, MessageCircle, Send, Sparkles, Trash2, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { fetchForecast } from "../lib/api";
import { describeCode } from "../lib/weather";
import { usePlace, useStore } from "../state/store";
import "./saflut-ai.css";

type ChatMessage = { role: "user" | "assistant"; content: string };
const HISTORY_KEY = "saflut-ai-history-v1";
const suggestions = ["Quel temps fait-il actuellement ?", "Va-t-il pleuvoir aujourd'hui ?", "Quel temps est prévu demain ?"];

function readHistory(): ChatMessage[] {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(value) ? value.filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-40) : [];
  } catch {
    return [];
  }
}

export function SaflutAI() {
  const place = usePlace();
  const theme = useStore((s) => s.theme);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(readHistory);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-40))); } catch { /* stockage indisponible */ }
  }, [messages]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
      window.setTimeout(() => inputRef.current?.focus(), 180);
    }
  }, [open, messages, busy]);

  async function send(text = input) {
    const prompt = text.trim();
    if (!prompt || busy) return;
    const next = [...messages, { role: "user" as const, content: prompt }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy(true);
    try {
      let weatherContext: Record<string, unknown> | null = null;
      try {
        const data = await fetchForecast(place.lat, place.lon);
        const c = data.current;
        const h = data.hourly;
        const d = data.daily;
        weatherContext = {
          lieu: [place.name, place.country].filter(Boolean).join(", "),
          fuseau_horaire: data.timezone,
          releve_actuel: {
            heure: c.time,
            temperature_c: c.temperature_2m,
            ressenti_c: c.apparent_temperature,
            conditions: describeCode(c.weather_code, c.is_day === 1).label,
            vent_kmh: c.wind_speed_10m,
            rafales_kmh: c.wind_gusts_10m,
            direction_vent_degres: c.wind_direction_10m,
            precipitation_mm: c.precipitation,
            humidite_pourcent: c.relative_humidity_2m,
            couverture_nuageuse_pourcent: c.cloud_cover,
            pression_hpa: c.pressure_msl,
            indice_uv: c.uv_index
          },
          prochaines_heures: h.time.slice(0, 24).map((time, i) => ({
            heure: time,
            temperature_c: h.temperature_2m[i],
            conditions: describeCode(h.weather_code[i], h.is_day[i] === 1).label,
            pluie_mm: h.precipitation[i],
            probabilite_pluie_pourcent: h.precipitation_probability[i],
            vent_kmh: h.wind_speed_10m[i]
          })),
          prochains_jours: d.time.slice(0, 7).map((date, i) => ({
            date,
            conditions: describeCode(d.weather_code[i]).label,
            temperature_min_c: d.temperature_2m_min[i],
            temperature_max_c: d.temperature_2m_max[i],
            pluie_mm: d.precipitation_sum[i],
            probabilite_pluie_max_pourcent: d.precipitation_probability_max[i],
            vent_max_kmh: d.wind_speed_10m_max[i],
            rafales_max_kmh: d.wind_gusts_10m_max[i]
          })),
          source: "Prévisions Open-Meteo récupérées au moment de la question"
        };
      } catch {
        weatherContext = { lieu: [place.name, place.country].filter(Boolean).join(", "), statut: "Données météo actuelles temporairement indisponibles" };
      }

      const response = await fetch("/api/saflut-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-16), weatherContext })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Une erreur est survenue. Réessaie dans un instant.");
      setMessages((current) => [...current, { role: "assistant", content: result.reply || "Je n'ai pas réussi à formuler une réponse." }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send();
  }

  function clearHistory() {
    setMessages([]);
    setError("");
    try { localStorage.removeItem(HISTORY_KEY); } catch { /* stockage indisponible */ }
  }

  return (
    <>
      <motion.button
        type="button"
        className="saflut-launcher"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Fermer Saflut AI" : "Ouvrir Saflut AI"}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {open ? <motion.span key="close" initial={{ rotate: -70, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 70, opacity: 0 }}><X size={23} /></motion.span>
            : <motion.span key="chat" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}><MessageCircle size={23} /></motion.span>}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.section
            className={`saflut-panel ${theme === "light" ? "saflut-light" : "saflut-dark"}`}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Assistant météo Saflut AI"
          >
            <header className="saflut-header">
              <div className="saflut-brand-icon"><Sparkles size={18} /></div>
              <div className="saflut-heading"><strong>Saflut AI</strong><span><i /> Assistant météo · {place.name}</span></div>
              <button type="button" className="saflut-icon-action" onClick={clearHistory} title="Effacer la conversation" aria-label="Effacer la conversation"><Trash2 size={17} /></button>
              <button type="button" className="saflut-icon-action" onClick={() => setOpen(false)} title="Fermer" aria-label="Fermer"><X size={18} /></button>
            </header>

            <div className="saflut-messages">
              {messages.length === 0 ? (
                <div className="saflut-welcome">
                  <div className="saflut-welcome-mark"><Cloud size={27} /></div>
                  <h2>Bonjour ! Je suis Saflut.</h2>
                  <p>Ton assistant météo intelligent. Pose-moi une question sur le temps, les prévisions ou les phénomènes météo.</p>
                  <div className="saflut-suggestions">
                    {suggestions.map((s) => <button key={s} type="button" onClick={() => void send(s)}>{s}<span>↗</span></button>)}
                  </div>
                </div>
              ) : (
                messages.map((m, i) => (
                  <div className={`saflut-message ${m.role === "user" ? "from-user" : "from-ai"}`} key={i}>
                    {m.role === "assistant" && <span className="saflut-avatar"><Sparkles size={13} /></span>}
                    <div className="saflut-bubble">{m.content}</div>
                  </div>
                ))
              )}
              {busy && <div className="saflut-message from-ai"><span className="saflut-avatar"><Sparkles size={13} /></span><div className="saflut-bubble saflut-typing"><i /><i /><i /></div></div>}
              {error && <div className="saflut-error">{error}</div>}
              <div ref={endRef} />
            </div>

            <form className="saflut-composer" onSubmit={onSubmit}>
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Écris ton message…" aria-label="Ton message" disabled={busy} maxLength={2000} />
              <button type="submit" disabled={!input.trim() || busy} aria-label="Envoyer"><Send size={17} /></button>
            </form>
            <div className="saflut-footnote">Saflut AI peut faire des erreurs. Vérifie les alertes officielles.</div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
