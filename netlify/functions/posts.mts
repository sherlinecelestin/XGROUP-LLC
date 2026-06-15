import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { posts, postLikes, postComments } from "../../db/schema.js";
import { eq, desc } from "drizzle-orm";

export default async (req: Request) => {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // GET tous les posts avec likes et commentaires
  if (req.method === "GET" && !action) {
    const allPosts = await db.select().from(posts).orderBy(desc(posts.createdAt));
    const allLikes = await db.select().from(postLikes);
    const allComments = await db.select().from(postComments).orderBy(postComments.createdAt);
    const result = allPosts.map(p => ({
      ...p,
      likes: allLikes.filter(l => l.postId === p.id).map(l => l.username),
      comments: allComments.filter(c => c.postId === p.id),
    }));
    return Response.json(result);
  }

  // POST créer un post
  if (req.method === "POST" && action === "create") {
    const { username, content, imageData } = await req.json();
    if (!username || !content) return Response.json({ error: "Champs requis" }, { status: 400 });
    const [post] = await db.insert(posts).values({ username, content, imageData: imageData || null }).returning();
    return Response.json(post, { status: 201 });
  }

  // POST like/unlike
  if (req.method === "POST" && action === "like") {
    const { postId, username } = await req.json();
    if (!postId || !username) return Response.json({ error: "Champs requis" }, { status: 400 });
    const existing = await db.select().from(postLikes).where(eq(postLikes.postId, postId));
    const alreadyLiked = existing.find(l => l.username === username);
    if (alreadyLiked) {
      // Unlike
      await db.delete(postLikes).where(eq(postLikes.id, alreadyLiked.id));
      const newCount = Math.max(0, (await db.select().from(posts).where(eq(posts.id, postId)))[0]?.likesCount ?? 0) - 1;
      await db.update(posts).set({ likesCount: newCount }).where(eq(posts.id, postId));
      return Response.json({ ok: true, liked: false, count: newCount });
    } else {
      await db.insert(postLikes).values({ postId, username });
      const oldPost = (await db.select().from(posts).where(eq(posts.id, postId)))[0];
      const newCount = (oldPost?.likesCount ?? 0) + 1;
      await db.update(posts).set({ likesCount: newCount }).where(eq(posts.id, postId));
      return Response.json({ ok: true, liked: true, count: newCount });
    }
  }

  // POST ajouter commentaire
  if (req.method === "POST" && action === "comment") {
    const { postId, username, content } = await req.json();
    if (!postId || !username || !content) return Response.json({ error: "Champs requis" }, { status: 400 });
    const [comment] = await db.insert(postComments).values({ postId, username, content }).returning();
    return Response.json(comment, { status: 201 });
  }

  return new Response("Not found", { status: 404 });
};

export const config: Config = { path: "/api/posts" };
