import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const KEY = "meteo_splash_v1";

/** Vidéo seulement sur grand écran et réseau correct : le fichier fait ~8 Mo. */
function allowVideo() {
  if (window.matchMedia("(max-width: 860px), (prefers-reduced-motion: reduce)").matches) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData) return false;
  if (c?.effectiveType && /2g|3g/.test(c.effectiveType)) return false;
  return true;
}

/** Introduction (une fois par session). Sur téléphone : fond seul, très court. */
export function Splash() {
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(KEY);
    } catch {
      return false;
    }
  });
  const [videoOn] = useState(allowVideo);
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const ms = videoOn ? 2800 : 700;
  const done = () => {
    setShow(false);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(done, ms);
    if (!videoOn) return () => clearTimeout(t);
    const resume = () => video.current?.paused && video.current.play().catch(() => {});
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [show, videoOn, ms]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div className="splash" exit={{ opacity: 0 }} transition={{ duration: videoOn ? 0.6 : 0.25, ease: [0.22, 1, 0.36, 1] }}>
          {videoOn && !failed && (
            <video ref={video} src="/splash.mp4" preload="metadata" autoPlay muted playsInline onEnded={done} onError={() => setFailed(true)} />
          )}
          <div className="splash-shade" />
          <motion.div className="splash-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <div className="splash-logo">
              <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            </div>
            <h1>Alphonse Buisson Météo</h1>
            <p>Premium</p>
          </motion.div>
          <button className="splash-skip" onClick={done}>
            Passer →
          </button>
          <motion.div className="splash-bar" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: ms / 1000, ease: "linear" }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
