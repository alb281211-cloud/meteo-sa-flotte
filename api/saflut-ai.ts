type ChatRole = "user" | "assistant";
type ChatMessage = { role: ChatRole; content: string };
type Request = { method?: string; body?: unknown };
type Response = { status: (code: number) => Response; json: (body: unknown) => void; setHeader?: (name: string, value: string) => void };

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Méthode non autorisée." });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "Saflut AI doit encore être configuré : ajoutez une clé Gemini dans les variables d’environnement Vercel sous le nom GEMINI_API_KEY." });
    return;
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as { messages?: unknown; weatherContext?: unknown };
  const messages = Array.isArray(body.messages)
    ? (body.messages as ChatMessage[]).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-16).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    : [];

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    res.status(400).json({ error: "Message invalide." });
    return;
  }

  const weatherContext = JSON.stringify(body.weatherContext ?? {});
  const system = [
    "Tu es Saflut AI, l’assistant météo intégré au site Météo Saflut.",
    "Réponds en français, avec un ton naturel, clair, chaleureux et concis.",
    "Aide sur la météo, les prévisions, les phénomènes atmosphériques et l’interprétation des données météo.",
    "Les données météo fournies ci-dessous sont le relevé actuel du lieu sélectionné. Utilise-les comme contexte, sans inventer de valeurs ni prétendre disposer d'une prévision horaire ou journalière si elle n'est pas fournie.",
    "Si une information manque ou si les données sont indisponibles, dis-le clairement. Distingue toujours observation et prévision.",
    "Pour les alertes et situations dangereuses, recommande de vérifier les consignes et bulletins officiels de Météo-France. Ne minimise jamais un risque météo.",
    "Tu peux répondre brièvement aux questions générales, mais garde la météo comme domaine principal.",
    "Contexte météo actuel (JSON) : " + weatherContext
  ].join("\n");

  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }]
  }));

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 700 }
      })
    });
    const data = await upstream.json().catch(() => ({})) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string };
    };
    if (!upstream.ok) {
      res.status(upstream.status === 401 || upstream.status === 403 ? 503 : 502).json({
        error: upstream.status === 401 || upstream.status === 403
          ? "La clé Gemini est invalide ou son accès n’est pas activé."
          : "Le service IA est momentanément indisponible."
      });
      return;
    }
    const reply = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
    if (!reply) {
      res.status(502).json({ error: "L’assistant n’a pas renvoyé de réponse." });
      return;
    }
    res.status(200).json({ reply });
  } catch {
    res.status(502).json({ error: "Impossible de joindre le service IA pour le moment." });
  }
}
