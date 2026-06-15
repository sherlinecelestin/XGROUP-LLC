import type { Config } from "@netlify/functions";

const GEMINI_API_KEY = "AQ.Ab8RN6JUhjV-xa461VBqd6_xRNl-MCbeJUx_KO8FC8pWDpMGfQ";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

export default async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const { prompt, history, system } = await req.json();
  if (!prompt) return Response.json({ error: "prompt requis" }, { status: 400 });

  const systemInstruction = system || "Tu es un coach de vie bienveillant et motivant pour des utilisateurs haïtiens. Tu donnes des conseils pratiques sur la vie, le business, l'amour, la famille et la motivation. Réponds toujours en français simple et accessible. Sois concis (max 5 phrases) mais percutant.";

  // Construire l'historique de conversation
  const contents = [];
  if (history && Array.isArray(history)) {
    for (const msg of history) {
      contents.push({ role: msg.role === "assistant" ? "model" : "user", parts: [{ text: msg.content }] });
    }
  }
  contents.push({ role: "user", parts: [{ text: prompt }] });

  try {
    const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { maxOutputTokens: 800, temperature: 0.9 }
      })
    });
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Je n'ai pas pu générer une réponse.";
    return Response.json({ text });
  } catch (e) {
    return Response.json({ error: "Erreur API Gemini" }, { status: 500 });
  }
};

export const config: Config = { path: "/api/ai" };
