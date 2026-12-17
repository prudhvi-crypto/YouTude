import { Router } from "express";
import { updateDb } from "../store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.delete("/history", requireAuth, (req, res) => {
  updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    if (user) user.history = [];
  });
  res.json({ ok: true });
});

router.get("/playlists", requireAuth, (req, res) => {
  res.json({
    playlists: [
      { id: "liked", title: "Liked videos", count: (req.user.liked || []).length },
      {
        id: "watch-later",
        title: "Watch later",
        count: (req.user.watchLater || []).length
      },
      { id: "history", title: "History", count: (req.user.history || []).length }
    ]
  });
});

export default router;
