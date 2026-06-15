import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  integer,
} from "drizzle-orm/pg-core";

export const contacts = pgTable("contacts", {
  id: serial().primaryKey(),
  country: text().notNull(),
  phone: text().notNull(),
  name: text().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const users = pgTable("users", {
  id: serial().primaryKey(),
  username: text().notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  phone: text().notNull(),
  name: text().notNull(),
  address: text().notNull(),
  canUseVoice: boolean("can_use_voice").default(false),
  canUseImage: boolean("can_use_image").default(false),
  balance: integer().default(0),
  isStopped: boolean("is_stopped").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial().primaryKey(),
  fromUser: text("from_user").notNull(),
  toUser: text("to_user").notNull(),
  message: text().notNull(),
  type: text().default("text"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const spins = pgTable("spins", {
  id: serial().primaryKey(),
  username: text().notNull(),
  resultType: text("result_type").notNull(),
  amount: integer().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const links = pgTable("links", {
  id: serial().primaryKey(),
  platform: text().notNull(),
  url: text().notNull(),
  username: text().default("anonymous"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial().primaryKey(),
  username: text().notNull(),
  imageData: text("image_data").notNull(),
  status: text().default("pending").notNull(),
  approvedAmount: integer("approved_amount"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const withdrawals = pgTable("withdrawals", {
  id: serial().primaryKey(),
  username: text().notNull(),
  amount: integer().notNull(),
  method: text().notNull(),
  contact: text().notNull(),
  status: text().default("pending").notNull(),
  delay: text().default("Instant to 24h"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Posts réseau social
export const posts = pgTable("posts", {
  id: serial().primaryKey(),
  username: text().notNull(),
  content: text().notNull(),
  imageData: text("image_data"),
  likesCount: integer("likes_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Likes des posts
export const postLikes = pgTable("post_likes", {
  id: serial().primaryKey(),
  postId: integer("post_id").notNull(),
  username: text().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Commentaires des posts
export const postComments = pgTable("post_comments", {
  id: serial().primaryKey(),
  postId: integer("post_id").notNull(),
  username: text().notNull(),
  content: text().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Demandes reset mot de passe (approuvées par admin)
export const passwordResets = pgTable("password_resets", {
  id: serial().primaryKey(),
  username: text().notNull(),
  newPasswordHash: text("new_password_hash").notNull(),
  status: text().default("pending").notNull(), // pending | approved | refused
  createdAt: timestamp("created_at").defaultNow(),
});

// Marketplace — produits
export const products = pgTable("products", {
  id: serial().primaryKey(),
  sellerUsername: text("seller_username").notNull(),
  title: text().notNull(),
  description: text().notNull(),
  price: integer().notNull(),
  imageData: text("image_data"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Marketplace — commandes
export const orders = pgTable("orders", {
  id: serial().primaryKey(),
  productId: integer("product_id").notNull(),
  productTitle: text("product_title").notNull(),
  buyerUsername: text("buyer_username").notNull(),
  sellerUsername: text("seller_username").notNull(),
  price: integer().notNull(),
  sellerAmount: integer("seller_amount").notNull(),  // 95%
  adminAmount: integer("admin_amount").notNull(),     // 5%
  createdAt: timestamp("created_at").defaultNow(),
});

// Transferts wallet à wallet
export const transfers = pgTable("transfers", {
  id: serial().primaryKey(),
  fromUsername: text("from_username").notNull(),
  toUsername: text("to_username").notNull(),
  amount: integer().notNull(),
  note: text(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Remboursements marketplace
export const refunds = pgTable("refunds", {
  id: serial().primaryKey(),
  orderId: integer("order_id").notNull(),
  buyerUsername: text("buyer_username").notNull(),
  sellerUsername: text("seller_username").notNull(),
  amount: integer().notNull(),
  reason: text(),
  status: text().default("pending").notNull(), // pending | accepted | refused
  createdAt: timestamp("created_at").defaultNow(),
});

// Photo de profil
export const profilePics = pgTable("profile_pics", {
  id: serial().primaryKey(),
  username: text().notNull().unique(),
  imageUrl: text("image_url").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// OneSignal player IDs pour notifications
export const pushTokens = pgTable("push_tokens", {
  id: serial().primaryKey(),
  username: text().notNull(),
  playerId: text("player_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Photo de profil
export const avatars = pgTable("avatars", {
  id: serial().primaryKey(),
  username: text().notNull().unique(),
  avatarUrl: text("avatar_url").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Remboursements marketplace
export const refunds = pgTable("refunds", {
  id: serial().primaryKey(),
  orderId: integer("order_id").notNull(),
  buyerUsername: text("buyer_username").notNull(),
  sellerUsername: text("seller_username").notNull(),
  amount: integer().notNull(),
  reason: text().notNull(),
  status: text().default("pending").notNull(), // pending | approved | refused
  createdAt: timestamp("created_at").defaultNow(),
});

// Transferts wallet à wallet
export const transfers = pgTable("transfers", {
  id: serial().primaryKey(),
  fromUsername: text("from_username").notNull(),
  toUsername: text("to_username").notNull(),
  amount: integer().notNull(),
  note: text().default(""),
  createdAt: timestamp("created_at").defaultNow(),
});

// Notifications
export const notifications = pgTable("notifications", {
  id: serial().primaryKey(),
  username: text().notNull(),
  type: text().notNull(), // spin_win | new_post | product_available | transfer | refund | message
  title: text().notNull(),
  body: text().notNull(),
  isRead: boolean("is_read").default(false),
  link: text().default(""),
  createdAt: timestamp("created_at").defaultNow(),
});
