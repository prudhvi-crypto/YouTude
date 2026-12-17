import { Router } from "express";
import crypto from "crypto";
import { v4 as uuid } from "uuid";
import { getDb, updateDb } from "../store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const check = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(check, "hex"), Buffer.from(hash, "hex"));
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    token: user.token
  };
}

router.post("/signup", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email and password are required" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  const db = getDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return res.status(409).json({ error: "Account already exists. Please sign in." });
  }

  const { salt, hash } = hashPassword(password);
  const user = updateDb((store) => {
    const created = {
      id: uuid(),
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      token: uuid(),
      liked: [],
      watchLater: [],
      history: [],
      subscribed: [],
      createdAt: new Date().toISOString()
    };
    store.users.push(created);
    return created;
  });

  res.status(201).json({ user: publicUser(user) });
});

router.post("/signin", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const db = getDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email);

  if (!existing || !existing.passwordHash || !existing.passwordSalt) {
    return res.status(401).json({ error: "Couldn't find your YouTude Account" });
  }

  try {
    if (!verifyPassword(password, existing.passwordSalt, existing.passwordHash)) {
      return res.status(401).json({ error: "Wrong password. Try again." });
    }
  } catch {
    return res.status(401).json({ error: "Wrong password. Try again." });
  }

  const user = updateDb((store) => {
    const u = store.users.find((x) => x.id === existing.id);
    u.token = uuid();
    return u;
  });

  res.json({ user: publicUser(user) });
});

router.post("/signout", requireAuth, (req, res) => {
  updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    if (user) user.token = null;
  });
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      token: req.user.token,
      liked: req.user.liked,
      watchLater: req.user.watchLater,
      history: req.user.history,
      subscribed: req.user.subscribed
    }
  });
});

export default router;
