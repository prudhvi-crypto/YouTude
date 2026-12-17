import { Router } from "express";
import { v4 as uuid } from "uuid";
import { getDb, updateDb, findVideo } from "../store.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { uploadVideo } from "../middleware/upload.js";

const router = Router();

function sortByIds(videos, ids) {
  const map = new Map(videos.map((v) => [String(v.id), v]));
  return ids.map((id) => map.get(String(id))).filter(Boolean);
}

router.get("/", optionalAuth, (req, res) => {
  const db = getDb();
  const {
    q = "",
    category = "All",
    view = "home"
  } = req.query;

  let list = [...db.videos];
  const user = req.user;

  if (view === "shorts") {
    list = list.filter((v) => v.isShort);
  } else if (view === "subscriptions") {
    const channels = user?.subscribed || [];
    list = channels.length
      ? list.filter((v) => !v.isShort && channels.includes(v.channel))
      : [];
  } else if (view === "history") {
    list = user ? sortByIds(list, user.history || []) : [];
  } else if (view === "watch-later") {
    list = user ? sortByIds(list, user.watchLater || []) : [];
  } else if (view === "liked") {
    list = user ? sortByIds(list, user.liked || []) : [];
  } else if (view === "your-videos") {
    list = user ? list.filter((v) => v.ownerId === user.id) : [];
  } else {
    list = list.filter((v) => !v.isShort);
  }

  const query = String(q).trim().toLowerCase();
  if (query) {
    list = list.filter(
      (v) =>
        v.title.toLowerCase().includes(query) ||
        v.channel.toLowerCase().includes(query)
    );
  }

  if (view === "home" && category && category !== "All") {
    list = list.filter((v) => v.category === category);
  }

  res.json({ videos: list });
});

router.get("/:id", optionalAuth, (req, res) => {
  const video = findVideo(req.params.id);
  if (!video) return res.status(404).json({ error: "Video not found" });

  const db = getDb();
  const related = db.videos
    .filter((v) => String(v.id) !== String(video.id) && !v.isShort)
    .slice(0, 8);

  const liked = Boolean(req.user?.liked?.includes(String(video.id)));
  const watchLater = Boolean(req.user?.watchLater?.includes(String(video.id)));
  const subscribed = Boolean(req.user?.subscribed?.includes(video.channel));

  res.json({
    video,
    related,
    state: { liked, watchLater, subscribed }
  });
});

router.post("/", requireAuth, (req, res) => {
  uploadVideo(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || "Upload failed" });
    }

    const title = String(req.body?.title || "").trim();
    const channel = String(req.body?.channel || "").trim();
    const category = String(req.body?.category || "Coding").trim();
    const description = String(req.body?.description || "").trim();
    const thumb =
      String(req.body?.thumb || "").trim() ||
      `https://picsum.photos/seed/${Date.now()}/640/360`;

    if (!title || !channel) {
      return res.status(400).json({ error: "Title and channel are required" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "Video file is required" });
    }

    const videoUrl = `/uploads/${req.file.filename}`;

    const video = {
      id: uuid(),
      title,
      channel,
      views: "0 views",
      age: "Just now",
      duration: "10:00",
      category,
      description: description || `Uploaded by ${req.user.name}`,
      thumb,
      videoUrl,
      avatar: `https://picsum.photos/seed/${encodeURIComponent(channel)}/72/72`,
      isShort: req.body?.isShort === "true" || req.body?.isShort === true,
      ownerId: req.user.id,
      likeCount: 0,
      createdAt: new Date().toISOString()
    };

    updateDb((db) => {
      db.videos.unshift(video);
      db.notifications.unshift({
        id: uuid(),
        text: `${channel} uploaded: ${title}`,
        videoId: video.id
      });
    });

    res.status(201).json({ video });
  });
});

router.post("/:id/view", requireAuth, (req, res) => {
  const videoId = String(req.params.id);
  const video = findVideo(videoId);
  if (!video) return res.status(404).json({ error: "Video not found" });

  updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    if (!user) return;
    user.history = [videoId, ...(user.history || []).filter((id) => id !== videoId)].slice(0, 50);
  });

  res.json({ ok: true });
});

router.post("/:id/like", requireAuth, (req, res) => {
  const videoId = String(req.params.id);
  const video = findVideo(videoId);
  if (!video) return res.status(404).json({ error: "Video not found" });

  const result = updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    const target = db.videos.find((v) => String(v.id) === videoId);
    const liked = (user.liked || []).includes(videoId);

    if (liked) {
      user.liked = user.liked.filter((id) => id !== videoId);
      target.likeCount = Math.max(0, (target.likeCount || 0) - 1);
    } else {
      user.liked = [videoId, ...(user.liked || [])];
      target.likeCount = (target.likeCount || 0) + 1;
    }

    return {
      liked: !liked,
      likeCount: target.likeCount
    };
  });

  res.json(result);
});

router.post("/:id/dislike", requireAuth, (req, res) => {
  const videoId = String(req.params.id);
  const video = findVideo(videoId);
  if (!video) return res.status(404).json({ error: "Video not found" });

  const result = updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    const target = db.videos.find((v) => String(v.id) === videoId);
    const liked = (user.liked || []).includes(videoId);

    if (liked) {
      user.liked = user.liked.filter((id) => id !== videoId);
      target.likeCount = Math.max(0, (target.likeCount || 0) - 1);
    }

    return { liked: false, likeCount: target.likeCount };
  });

  res.json(result);
});

router.post("/:id/watch-later", requireAuth, (req, res) => {
  const videoId = String(req.params.id);
  const video = findVideo(videoId);
  if (!video) return res.status(404).json({ error: "Video not found" });

  const result = updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    const saved = (user.watchLater || []).includes(videoId);

    if (saved) {
      user.watchLater = user.watchLater.filter((id) => id !== videoId);
    } else {
      user.watchLater = [videoId, ...(user.watchLater || [])];
    }

    return { watchLater: !saved };
  });

  res.json(result);
});

router.post("/:id/subscribe", requireAuth, (req, res) => {
  const video = findVideo(req.params.id);
  if (!video) return res.status(404).json({ error: "Video not found" });

  const result = updateDb((db) => {
    const user = db.users.find((u) => u.id === req.user.id);
    const channel = video.channel;
    const subscribed = (user.subscribed || []).includes(channel);

    if (subscribed) {
      user.subscribed = user.subscribed.filter((c) => c !== channel);
    } else {
      user.subscribed = [channel, ...(user.subscribed || [])];
    }

    return { subscribed: !subscribed, channel };
  });

  res.json(result);
});

export default router;
