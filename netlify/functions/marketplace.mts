import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { products, orders, users } from "../../db/schema.js";
import { eq, desc } from "drizzle-orm";

const ADMIN_USERNAME = "admin";
const COMMISSION = 0.05;

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // GET tous les produits actifs
  if (req.method === "GET" && action === "list") {
    const all = await db.select().from(products).where(eq(products.isActive, true)).orderBy(desc(products.createdAt));
    return Response.json(all);
  }

  // GET produits d'un vendeur
  if (req.method === "GET" && action === "my-products") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const all = await db.select().from(products).where(eq(products.sellerUsername, username)).orderBy(desc(products.createdAt));
    return Response.json(all);
  }

  // GET historique achats d'un user
  if (req.method === "GET" && action === "my-orders") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const all = await db.select().from(orders).where(eq(orders.buyerUsername, username)).orderBy(desc(orders.createdAt));
    return Response.json(all);
  }

  // GET historique ventes d'un user
  if (req.method === "GET" && action === "my-sales") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const all = await db.select().from(orders).where(eq(orders.sellerUsername, username)).orderBy(desc(orders.createdAt));
    return Response.json(all);
  }

  // GET toutes les commandes (admin)
  if (req.method === "GET" && action === "all-orders") {
    const all = await db.select().from(orders).orderBy(desc(orders.createdAt));
    return Response.json(all);
  }

  // POST créer un produit
  if (req.method === "POST" && action === "create") {
    const { username, title, description, price, imageData } = await req.json();
    if (!username || !title || !description || !price || price <= 0) {
      return Response.json({ error: "Tous les champs sont requis" }, { status: 400 });
    }
    const [product] = await db.insert(products).values({
      sellerUsername: username, title, description, price, imageData: imageData || null
    }).returning();
    return Response.json(product, { status: 201 });
  }

  // POST désactiver/activer un produit
  if (req.method === "POST" && action === "toggle") {
    const { productId, username } = await req.json();
    const [product] = await db.select().from(products).where(eq(products.id, productId));
    if (!product) return Response.json({ error: "Produit introuvable" }, { status: 404 });
    if (product.sellerUsername !== username) return Response.json({ error: "Non autorisé" }, { status: 403 });
    await db.update(products).set({ isActive: !product.isActive }).where(eq(products.id, productId));
    return Response.json({ ok: true, isActive: !product.isActive });
  }

  // POST acheter un produit
  if (req.method === "POST" && action === "buy") {
    const { buyerUsername, productId } = await req.json();
    if (!buyerUsername || !productId) return Response.json({ error: "Champs requis" }, { status: 400 });

    const [product] = await db.select().from(products).where(eq(products.id, productId));
    if (!product) return Response.json({ error: "Produit introuvable" }, { status: 404 });
    if (!product.isActive) return Response.json({ error: "Ce produit n'est plus disponible" }, { status: 400 });
    if (product.sellerUsername === buyerUsername) return Response.json({ error: "Vous ne pouvez pas acheter votre propre produit" }, { status: 400 });

    // Vérifier solde acheteur
    const [buyer] = await db.select({ balance: users.balance, isStopped: users.isStopped }).from(users).where(eq(users.username, buyerUsername));
    if (!buyer) return Response.json({ error: "Acheteur introuvable" }, { status: 404 });
    if (buyer.isStopped) return Response.json({ error: "Compte suspendu" }, { status: 403 });
    if ((buyer.balance ?? 0) < product.price) return Response.json({ error: "Solde insuffisant" }, { status: 400 });

    const sellerAmount = Math.floor(product.price * (1 - COMMISSION));
    const adminAmount = product.price - sellerAmount;

    // Débiter acheteur
    await db.update(users).set({ balance: (buyer.balance ?? 0) - product.price }).where(eq(users.username, buyerUsername));

    // Créditer vendeur (95%)
    const [seller] = await db.select({ balance: users.balance }).from(users).where(eq(users.username, product.sellerUsername));
    if (seller) {
      await db.update(users).set({ balance: (seller.balance ?? 0) + sellerAmount }).where(eq(users.username, product.sellerUsername));
    }

    // Créditer admin (5%) — compte "admin" si existe
    const [adminUser] = await db.select({ balance: users.balance }).from(users).where(eq(users.username, ADMIN_USERNAME));
    if (adminUser) {
      await db.update(users).set({ balance: (adminUser.balance ?? 0) + adminAmount }).where(eq(users.username, ADMIN_USERNAME));
    }

    // Enregistrer la commande
    const [order] = await db.insert(orders).values({
      productId: product.id,
      productTitle: product.title,
      buyerUsername,
      sellerUsername: product.sellerUsername,
      price: product.price,
      sellerAmount,
      adminAmount,
    }).returning();

    // Nouveau solde acheteur
    const newBalance = (buyer.balance ?? 0) - product.price;
    return Response.json({ ok: true, order, newBalance, sellerAmount, adminAmount });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/marketplace" };
