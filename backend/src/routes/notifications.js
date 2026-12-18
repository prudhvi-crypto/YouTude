import { Router } from "express";
import { getDb } from "../store.js";

const router = Router();

router.get("/", (_req, res) => {
  const db = getDb();
  res.json({ notifications: db.notifications.slice(0, 20) });
});

export default router;
