import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.js";
import videoRoutes from "./routes/videos.js";
import commentRoutes from "./routes/comments.js";
import userRoutes from "./routes/user.js";
import notificationRoutes from "./routes/notifications.js";
import { uploadsDir } from "./middleware/upload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "../../frontend");
const PORT = process.env.PORT || 5000;

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(uploadsDir));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "youtude-backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/user", userRoutes);
app.use("/api/notifications", notificationRoutes);

const frontendFiles = new Set([
  "/index.html",
  "/style.css",
  "/script.js",
  "/favicon.svg",
  "/icons.svg"
]);

app.get("/", (_req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

app.get(["/index.html", "/style.css", "/script.js", "/favicon.svg", "/icons.svg"], (req, res, next) => {
  if (!frontendFiles.has(req.path)) return next();
  res.sendFile(path.join(frontendDir, req.path.slice(1)));
});

app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`YouTude backend running at http://localhost:${PORT}`);
});
