import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { notifications } from "../../db/schema.js";
import { eq, desc, and } from "drizzle-orm";

const ONESIGNAL_APP_ID = "6380264c-de65-4ba2-870a-7f9ac5ce8998";

async function sendPush(title: string, body: string, usernames?: string[]) {
  try {
    const payload: any = {
      app_id: ONESIGNAL_APP_ID,
      headings: { en: title, fr: title },
      contents: { en: body, fr: body },
    };
    if (usernames && usernames.length > 0) {
      payload.filters = usernames.map((u, i) => [
        ...(i > 0 ? [{ operator: "OR" }] : []),
        { field: "tag", key: "username", relation: "=", value: u }
      ]).flat();
    } else {
      payload.included_segments = ["All"];
    }
    await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch {}
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // GET notifications d'un user
  if (req.method === "GET" && action === "list") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ error: "username requis" }, { status: 400 });
    const notifs = await db.select().from(notifications)
      .where(eq(notifications.username, username))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    return Response.json(notifs);
  }

  // GET count non-lues
  if (req.method === "GET" && action === "unread-count") {
    const username = url.searchParams.get("username");
    if (!username) return Response.json({ count: 0 });
    const notifs = await db.select().from(notifications)
      .where(and(eq(notifications.username, username), eq(notifications.isRead, false)));
    return Response.json({ count: notifs.length });
  }

  // POST marquer comme lues
  if (req.method === "POST" && action === "mark-read") {
    const { username } = await req.json();
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.username, username));
    return Response.json({ ok: true });
  }

  // POST créer une notification (usage interne)
  if (req.method === "POST" && action === "create") {
    const { username, type, title, body, link } = await req.json();
    const [notif] = await db.insert(notifications).values({ username, type, title, body: body || "", link: link || "" }).returning();
    await sendPush(title, body || "", [username]);
    return Response.json(notif, { status: 201 });
  }

  // POST broadcast (admin)
  if (req.method === "POST" && action === "broadcast") {
    const { title, body } = await req.json();
    await sendPush(title, body);
    return Response.json({ ok: true });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/notifications" };
