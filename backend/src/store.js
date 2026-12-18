import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "data", "db.json");

function readDb() {
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return JSON.parse(raw);
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

export function getDb() {
  return readDb();
}

export function updateDb(mutator) {
  const db = readDb();
  const result = mutator(db);
  writeDb(db);
  return result;
}

export function findUserByToken(token) {
  if (!token) return null;
  const db = readDb();
  return db.users.find((user) => user.token === token) || null;
}

export function findVideo(id) {
  const db = readDb();
  return db.videos.find((video) => String(video.id) === String(id)) || null;
}
