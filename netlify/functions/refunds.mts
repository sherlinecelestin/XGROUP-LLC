import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { refunds, orders, users, notifications } from "../../db/schema.js";
import { eq, desc } from "drizzle-orm";

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // GET demandes remboursement (vendeur ou acheteur)
  if (req.method === "GET" && action === "list") {
    const username = url.searchParams.get("username");
    const role = url.searchParams.get("role"); // buyer | seller
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const field = role === "seller" ? refunds.sellerUsername : refunds.buyerUsername;
    const all = await db.select().from(refunds).where(eq(field, username)).orderBy(desc(refunds.createdAt));
    return Response.json(all);
  }

  // GET toutes les demandes (admin)
  if (req.method === "GET" && action === "all") {
    const all = await db.select().from(refunds).orderBy(desc(refunds.createdAt));
    return Response.json(all);
  }

  // POST demander remboursement
  if (req.method === "POST" && action === "request") {
    const { orderId, buyerUsername, reason } = await req.json();
    if (!orderId || !buyerUsername || !reason) return Response.json({ error: "Champs requis" }, { status: 400 });
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) return Response.json({ error: "Commande introuvable" }, { status: 404 });
    if (order.buyerUsername !== buyerUsername) return Response.json({ error: "Non autorisé" }, { status: 403 });

    const [refund] = await db.insert(refunds).values({
      orderId, buyerUsername, sellerUsername: order.sellerUsername,
      amount: order.price, reason
    }).returning();

    // Notifier le vendeur
    await db.insert(notifications).values({
      username: order.sellerUsername, type: "refund",
      title: "🔄 Demande de remboursement",
      body: `${buyerUsername} demande un remboursement pour "${order.productTitle}"`,
      link: "/marketplace.html"
    });

    return Response.json(refund, { status: 201 });
  }

  // POST vendeur approuve remboursement
  if (req.method === "POST" && action === "approve") {
    const { refundId, sellerUsername } = await req.json();
    const [refund] = await db.select().from(refunds).where(eq(refunds.id, refundId));
    if (!refund) return Response.json({ error: "Demande introuvable" }, { status: 404 });
    if (refund.sellerUsername !== sellerUsername) return Response.json({ error: "Non autorisé" }, { status: 403 });
    if (refund.status !== "pending") return Response.json({ error: "Demande déjà traitée" }, { status: 400 });

    // Rembourser acheteur
    const [buyer] = await db.select({ balance: users.balance }).from(users).where(eq(users.username, refund.buyerUsername));
    if (buyer) await db.update(users).set({ balance: (buyer.balance ?? 0) + refund.amount }).where(eq(users.username, refund.buyerUsername));

    // Débiter vendeur
    const [seller] = await db.select({ balance: users.balance }).from(users).where(eq(users.username, sellerUsername));
    const sellerAmount = Math.floor(refund.amount * 0.95);
    if (seller) await db.update(users).set({ balance: Math.max(0, (seller.balance ?? 0) - sellerAmount) }).where(eq(users.username, sellerUsername));

    await db.update(refunds).set({ status: "approved" }).where(eq(refunds.id, refundId));

    // Notifier acheteur
    await db.insert(notifications).values({
      username: refund.buyerUsername, type: "refund",
      title: "✅ Remboursement approuvé !",
      body: `Votre remboursement de ${refund.amount} GDS a été approuvé.`,
      link: "/marketplace.html"
    });

    return Response.json({ ok: true, newBuyerBalance: (buyer?.balance ?? 0) + refund.amount });
  }

  // POST vendeur refuse remboursement
  if (req.method === "POST" && action === "refuse") {
    const { refundId, sellerUsername } = await req.json();
    const [refund] = await db.select().from(refunds).where(eq(refunds.id, refundId));
    if (!refund) return Response.json({ error: "Demande introuvable" }, { status: 404 });
    if (refund.sellerUsername !== sellerUsername) return Response.json({ error: "Non autorisé" }, { status: 403 });
    await db.update(refunds).set({ status: "refused" }).where(eq(refunds.id, refundId));
    await db.insert(notifications).values({
      username: refund.buyerUsername, type: "refund",
      title: "❌ Remboursement refusé",
      body: `Votre demande de remboursement a été refusée par le vendeur.`,
      link: "/marketplace.html"
    });
    return Response.json({ ok: true });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/refunds" };
