import { Router } from "express";
import { v4 as uuid } from "uuid";
import { getDb, updateDb, findVideo } from "../store.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = Router({ mergeParams: true });

router.get("/:videoId", optionalAuth, (req, res) => {
  const videoId = String(req.params.videoId);
  if (!findVideo(videoId)) {
    return res.status(404).json({ error: "Video not found" });
  }

  const db = getDb();
  const comments = db.comments[videoId] || [];
  res.json({ comments });
});

router.post("/:videoId", requireAuth, (req, res) => {
  const videoId = String(req.params.videoId);
  if (!findVideo(videoId)) {
    return res.status(404).json({ error: "Video not found" });
  }

  const text = String(req.body?.text || "").trim();
  if (!text) {
    return res.status(400).json({ error: "Comment text is required" });
  }

  const comment = {
    id: uuid(),
    author: req.user.name,
    userId: req.user.id,
    text,
    createdAt: new Date().toISOString()
  };

  updateDb((db) => {
    if (!db.comments[videoId]) db.comments[videoId] = [];
    db.comments[videoId].unshift(comment);
  });

  res.status(201).json({ comment });
});

export default router;
