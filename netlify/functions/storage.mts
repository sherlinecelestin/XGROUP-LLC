import type { Config } from "@netlify/functions";

const SUPABASE_URL = "https://bawhnhjwsagjpwedxzqg.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJhd2huaGp3c2FnanB3ZWR4enFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0OTA3NzIsImV4cCI6MjA5NzA2Njc3Mn0.K4GDLOwxOQYLnN4VP1O_QUKbpgT3ko17HnBfABkALCs";

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // Upload fichier (base64) vers Supabase Storage
  if (req.method === "POST" && action === "upload") {
    const { bucket, path, data, contentType } = await req.json();
    if (!bucket || !path || !data) return Response.json({ error: "Champs requis manquants" }, { status: 400 });

    // Convertir base64 en binaire
    const base64 = data.includes(",") ? data.split(",")[1] : data;
    const binary = Buffer.from(base64, "base64");

    const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SUPABASE_KEY}`,
        "Content-Type": contentType || "application/octet-stream",
        "x-upsert": "true"
      },
      body: binary
    });

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      return Response.json({ error: err }, { status: uploadRes.status });
    }

    const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
    return Response.json({ ok: true, url: publicUrl });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/storage" };
