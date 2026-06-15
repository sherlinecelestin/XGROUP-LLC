import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { transfers, users, notifications } from "../../db/schema.js";
import { eq, or, desc } from "drizzle-orm";

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // GET historique transferts d'un user
  if (req.method === "GET" && action === "history") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const all = await db.select().from(transfers)
      .where(or(eq(transfers.fromUsername, username), eq(transfers.toUsername, username)))
      .orderBy(desc(transfers.createdAt));
    return Response.json(all);
  }

  // POST envoyer de l'argent
  if (req.method === "POST" && action === "send") {
    const { fromUsername, toUsername, amount, note } = await req.json();
    if (!fromUsername || !toUsername || !amount || amount <= 0) {
      return Response.json({ error: "Champs requis manquants" }, { status: 400 });
    }
    if (fromUsername === toUsername) {
      return Response.json({ error: "Vous ne pouvez pas vous transférer à vous-même" }, { status: 400 });
    }
    // Vérifier expéditeur
    const [sender] = await db.select({ balance: users.balance, isStopped: users.isStopped }).from(users).where(eq(users.username, fromUsername));
    if (!sender) return Response.json({ error: "Expéditeur introuvable" }, { status: 404 });
    if (sender.isStopped) return Response.json({ error: "Compte suspendu" }, { status: 403 });
    if ((sender.balance ?? 0) < amount) return Response.json({ error: "Solde insuffisant" }, { status: 400 });
    // Vérifier destinataire
    const [receiver] = await db.select({ balance: users.balance }).from(users).where(eq(users.username, toUsername));
    if (!receiver) return Response.json({ error: "Destinataire introuvable. Vérifiez le nom d'utilisateur." }, { status: 404 });

    // Transaction
    await db.update(users).set({ balance: (sender.balance ?? 0) - amount }).where(eq(users.username, fromUsername));
    await db.update(users).set({ balance: (receiver.balance ?? 0) + amount }).where(eq(users.username, toUsername));

    const [transfer] = await db.insert(transfers).values({ fromUsername, toUsername, amount, note: note || "" }).returning();

    // Notifications
    await db.insert(notifications).values({
      username: toUsername, type: "transfer",
      title: "💸 Transfert reçu !",
      body: `${fromUsername} vous a envoyé ${amount} GDS${note ? ' : ' + note : ''}`,
      link: "/social.html"
    });

    return Response.json({ ok: true, transfer, newBalance: (sender.balance ?? 0) - amount });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/transfers" };
