const API_BASE = "/api";
const TOKEN_KEY = "yt_token";
const USER_KEY = "yt_user";

let activeCategory = "All";
let searchQuery = "";
let currentView = "home";
let currentVideoId = null;
let currentUser = loadJSON(USER_KEY, null);
const DEFAULT_VIDEO_URL =
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

const els = {
  videoContainer: document.getElementById("videoContainer"),
  noResults: document.getElementById("noResults"),
  searchInput: document.getElementById("searchInput"),
  menuBtn: document.getElementById("menuBtn"),
  sidebar: document.getElementById("sidebar"),
  chips: document.getElementById("chips"),
  feedView: document.getElementById("feedView"),
  watchView: document.getElementById("watchView"),
  pageHeader: document.getElementById("pageHeader"),
  pageTitle: document.getElementById("pageTitle"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  shortsRail: document.getElementById("shortsRail"),
  playlistsGrid: document.getElementById("playlistsGrid"),
  toast: document.getElementById("toast"),
  uploadModal: document.getElementById("uploadModal")
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setAuth(user) {
  currentUser = user;
  if (user?.token) {
    localStorage.setItem(TOKEN_KEY, user.token);
    saveJSON(USER_KEY, user);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  updateAccountUI();
}

async function api(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(options.headers || {})
  };

  if (!isFormData && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.add("hidden"), 2200);
}

function closeMenus() {
  document.querySelectorAll(".dropdown.open").forEach((el) => el.classList.remove("open"));
}

function toggleMenu(menuId) {
  const menu = document.getElementById(menuId);
  const wasOpen = menu.classList.contains("open");
  closeMenus();
  if (!wasOpen) menu.classList.add("open");
}

function setSidebarActive(view) {
  document.querySelectorAll(".sidebar-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
}

function updateAccountUI() {
  const signedIn = Boolean(currentUser && getToken());
  const authOnly = document.getElementById("authOnlyActions");
  const headerSignIn = document.getElementById("headerSignInBtn");
  const nameEl = document.getElementById("accountName");
  const emailEl = document.getElementById("accountEmail");
  const avatarBtn = document.getElementById("accountBtn");

  authOnly.classList.toggle("hidden", !signedIn);
  headerSignIn.classList.toggle("hidden", signedIn);

  if (signedIn) {
    nameEl.textContent = currentUser.name;
    emailEl.textContent = currentUser.email;
    avatarBtn.textContent = currentUser.name.charAt(0).toUpperCase();
  }
}

function showAuthError(id, message) {
  const el = document.getElementById(id);
  if (!message) {
    el.classList.add("hidden");
    el.textContent = "";
    return;
  }
  el.textContent = message;
  el.classList.remove("hidden");
}

function resetAuthModal() {
  document.getElementById("authEmailStep").classList.remove("hidden");
  document.getElementById("authPasswordStep").classList.add("hidden");
  document.getElementById("authSignupStep").classList.add("hidden");
  document.getElementById("authTitle").textContent = "Sign in";
  document.getElementById("authSubtitle").textContent = "to continue to YouTube";
  document.getElementById("authEmail").value = "";
  document.getElementById("authPassword").value = "";
  document.getElementById("signupName").value = "";
  document.getElementById("signupEmail").value = "";
  document.getElementById("signupPassword").value = "";
  showAuthError("authEmailError");
  showAuthError("authPasswordError");
  showAuthError("authSignupError");
}

function openAuthModal(mode = "signin") {
  closeMenus();
  resetAuthModal();
  if (mode === "signup") {
    document.getElementById("authEmailStep").classList.add("hidden");
    document.getElementById("authSignupStep").classList.remove("hidden");
    document.getElementById("authTitle").textContent = "Create your YouTude Account";
    document.getElementById("authSubtitle").textContent = "to continue to YouTube";
  }
  document.getElementById("authModal").classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
  resetAuthModal();
}

function requireSignIn() {
  if (currentUser && getToken()) return true;
  showToast("Sign in to continue");
  openAuthModal("signin");
  return false;
}

function createVideoCard(video, compact = false) {
  return `
    <article class="video-card ${compact ? "compact" : ""}" data-id="${video.id}">
      <div class="thumb-wrap ${video.isShort ? "short-thumb" : ""}">
        <img src="${video.thumb}" alt="${video.title}" loading="lazy">
        <span class="duration">${video.duration}</span>
      </div>
      <div class="video-meta">
        ${compact ? "" : `<img class="channel-avatar" src="${video.avatar}" alt="${video.channel}">`}
        <div class="video-info">
          <h3 class="video-title">${video.title}</h3>
          <p class="channel-name">${video.channel}</p>
          <p class="video-stats">${video.views} • ${video.age}</p>
        </div>
      </div>
    </article>
  `;
}

async function renderNotifications() {
  try {
    const { notifications } = await api("/notifications");
    document.getElementById("notifList").innerHTML = notifications
      .map(
        (n) => `
      <button type="button" class="notif-item" data-video-id="${n.videoId}">
        ${n.text}
      </button>`
      )
      .join("");
    document.getElementById("notifBadge").textContent = String(notifications.length || 0);
    document.getElementById("notifBadge").classList.toggle("hidden", !notifications.length);
  } catch {
    document.getElementById("notifList").innerHTML =
      `<p class="muted" style="padding:12px 16px">Could not load notifications</p>`;
  }
}

async function renderFeed() {
  const showChips = currentView === "home";
  const showHeader = currentView !== "home";
  const titles = {
    shorts: "Shorts",
    subscriptions: "Subscriptions",
    history: "Watch history",
    playlists: "Playlists",
    "your-videos": "Your videos",
    "watch-later": "Watch later",
    liked: "Liked videos",
    home: "Home"
  };

  els.chips.classList.toggle("hidden", !showChips);
  els.pageHeader.classList.toggle("hidden", !showHeader);
  els.pageTitle.textContent = titles[currentView] || "Home";
  els.clearHistoryBtn.classList.toggle("hidden", currentView !== "history");
  els.shortsRail.classList.toggle("hidden", currentView !== "shorts");
  els.playlistsGrid.classList.toggle("hidden", currentView !== "playlists");
  els.videoContainer.classList.toggle("hidden", currentView === "playlists" || currentView === "shorts");

  if (currentView === "playlists") {
    if (!requireSignIn()) {
      els.playlistsGrid.innerHTML = "";
      els.noResults.textContent = "Sign in to see playlists";
      els.noResults.classList.remove("hidden");
      return;
    }
    try {
      const { playlists } = await api("/user/playlists");
      els.playlistsGrid.innerHTML = playlists
        .map(
          (p) => `
        <button type="button" class="playlist-card" data-view="${p.id}">
          <h3>${p.title}</h3>
          <p>${p.count} videos</p>
        </button>`
        )
        .join("");
      els.noResults.classList.add("hidden");
    } catch (err) {
      showToast(err.message);
    }
    return;
  }

  const params = new URLSearchParams({
    view: currentView,
    category: activeCategory,
    q: searchQuery
  });

  try {
    const { videos } = await api(`/videos?${params.toString()}`);

    if (currentView === "shorts") {
      els.shortsRail.innerHTML = videos
        .map(
          (v) => `
        <article class="short-card" data-id="${v.id}">
          <img src="${v.thumb}" alt="${v.title}">
          <div class="short-meta">
            <h3>${v.title}</h3>
            <p>${v.views}</p>
          </div>
        </article>`
        )
        .join("");
      els.noResults.classList.toggle("hidden", videos.length > 0);
      els.noResults.textContent = "No results found";
      return;
    }

    els.videoContainer.innerHTML = videos.map((v) => createVideoCard(v)).join("");

    if (!videos.length) {
      els.noResults.textContent =
        currentView === "subscriptions"
          ? "No subscriptions yet. Subscribe from a video page."
          : "No results found";
      els.noResults.classList.remove("hidden");
    } else {
      els.noResults.classList.add("hidden");
    }
  } catch (err) {
    els.videoContainer.innerHTML = "";
    els.shortsRail.innerHTML = "";
    els.noResults.textContent = err.message || "Failed to load videos";
    els.noResults.classList.remove("hidden");
  }
}

async function openWatch(id) {
  currentVideoId = String(id);
  closeMenus();

  try {
    const data = await api(`/videos/${id}`);
    const video = data.video;
    const state = data.state || {};

    if (currentUser) {
      await api(`/videos/${id}/view`, { method: "POST", body: "{}" }).catch(() => {});
    }

    els.feedView.classList.add("hidden");
    els.watchView.classList.remove("hidden");

    const player = document.getElementById("playerVideo");
    player.pause();
    player.poster = video.thumb || "";
    player.src = video.videoUrl || DEFAULT_VIDEO_URL;
    player.load();

    document.getElementById("watchTitle").textContent = video.title;
    document.getElementById("watchChannel").textContent = video.channel;
    document.getElementById("watchAvatar").src = video.avatar;
    document.getElementById("watchDesc").textContent =
      `${video.views} • ${video.age}\n\n${video.description || ""}`;

    document.getElementById("likeBtn").classList.toggle("active", state.liked);
    document.getElementById("likeCount").textContent = String(video.likeCount || 0);
    document.getElementById("watchLaterBtn").classList.toggle("active", state.watchLater);
    document.getElementById("watchLaterBtn").textContent = state.watchLater
      ? "✓ Saved"
      : "⏰ Watch later";
    document.getElementById("subscribeBtn").classList.toggle("subscribed", state.subscribed);
    document.getElementById("subscribeBtn").textContent = state.subscribed
      ? "Subscribed"
      : "Subscribe";

    document.getElementById("relatedVideos").innerHTML = (data.related || [])
      .map((v) => createVideoCard(v, true))
      .join("");

    await renderComments();
    location.hash = `watch/${id}`;
  } catch (err) {
    showToast(err.message);
  }
}

async function renderComments() {
  try {
    const { comments } = await api(`/comments/${currentVideoId}`);
    document.getElementById("commentCount").textContent = comments.length;
    document.getElementById("commentsList").innerHTML = comments.length
      ? comments
          .map(
            (c) => `
        <div class="comment-item">
          <div class="comment-avatar">${c.author.charAt(0).toUpperCase()}</div>
          <div>
            <strong>${c.author}</strong>
            <p>${c.text}</p>
          </div>
        </div>`
          )
          .join("")
      : `<p class="muted">Be the first to comment</p>`;
  } catch {
    document.getElementById("commentsList").innerHTML =
      `<p class="muted">Could not load comments</p>`;
  }
}

function showFeed(view = "home") {
  const player = document.getElementById("playerVideo");
  if (player) {
    player.pause();
    player.removeAttribute("src");
    player.load();
  }

  currentView = view;
  currentVideoId = null;
  els.watchView.classList.add("hidden");
  els.feedView.classList.remove("hidden");
  setSidebarActive(view);
  location.hash = view === "home" ? "" : view;
  renderFeed();
}

function searchVideos() {
  searchQuery = els.searchInput.value.trim().toLowerCase();
  showFeed("home");
}

/* Events */
els.menuBtn.addEventListener("click", () => {
  els.sidebar.classList.toggle("collapsed");
});

document.getElementById("logoBtn").addEventListener("click", (e) => {
  e.preventDefault();
  activeCategory = "All";
  searchQuery = "";
  els.searchInput.value = "";
  document.querySelectorAll(".chip").forEach((c, i) => c.classList.toggle("active", i === 0));
  showFeed("home");
});

document.querySelectorAll(".sidebar-item").forEach((item) => {
  item.addEventListener("click", () => showFeed(item.dataset.view));
});

els.chips.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll(".chip").forEach((el) => el.classList.remove("active"));
  chip.classList.add("active");
  activeCategory = chip.dataset.category;
  renderFeed();
});

els.searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") searchVideos();
});

els.searchInput.addEventListener("input", () => {
  searchQuery = els.searchInput.value.trim().toLowerCase();
  if (!els.watchView.classList.contains("hidden")) return;
  if (currentView !== "home") showFeed("home");
  else renderFeed();
});

document.getElementById("voiceBtn").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Voice search not supported in this browser");
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.start();
  showToast("Listening...");
  recognition.onresult = (event) => {
    els.searchInput.value = event.results[0][0].transcript;
    searchVideos();
  };
  recognition.onerror = () => showToast("Voice search failed");
});

document.getElementById("headerSignInBtn").addEventListener("click", () => {
  openAuthModal("signin");
});

document.getElementById("closeAuthBtn").addEventListener("click", closeAuthModal);

document.getElementById("createAccountLink").addEventListener("click", () => {
  openAuthModal("signup");
});

document.getElementById("backToSignInLink").addEventListener("click", () => {
  openAuthModal("signin");
});

document.getElementById("authBackBtn").addEventListener("click", () => {
  document.getElementById("authPasswordStep").classList.add("hidden");
  document.getElementById("authEmailStep").classList.remove("hidden");
  document.getElementById("authTitle").textContent = "Sign in";
  document.getElementById("authPassword").value = "";
  showAuthError("authPasswordError");
});

document.getElementById("authEmailChip").addEventListener("click", () => {
  document.getElementById("authBackBtn").click();
});

document.getElementById("authEmailStep").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("authEmail").value.trim();
  if (!email) {
    showAuthError("authEmailError", "Enter an email");
    return;
  }
  showAuthError("authEmailError");
  document.getElementById("authEmailChip").textContent = email;
  document.getElementById("authEmailStep").classList.add("hidden");
  document.getElementById("authPasswordStep").classList.remove("hidden");
  document.getElementById("authTitle").textContent = "Welcome";
  document.getElementById("authPassword").focus();
});

document.getElementById("authPasswordStep").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  showAuthError("authPasswordError");

  try {
    const { user } = await api("/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    setAuth(user);
    closeAuthModal();
    showToast(`Signed in as ${user.name}`);
    renderFeed();
  } catch (err) {
    showAuthError("authPasswordError", err.message);
  }
});

document.getElementById("authSignupStep").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  showAuthError("authSignupError");

  try {
    const { user } = await api("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password })
    });
    setAuth(user);
    closeAuthModal();
    showToast(`Welcome, ${user.name}`);
    renderFeed();
  } catch (err) {
    showAuthError("authSignupError", err.message);
  }
});

document.getElementById("createBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMenu("createMenu");
});

document.getElementById("notifBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  document.getElementById("notifBadge").classList.add("hidden");
  toggleMenu("notifMenu");
});

document.getElementById("accountBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMenu("accountMenu");
});

document.getElementById("createMenu").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  closeMenus();
  if (btn.dataset.action === "upload") {
    if (!requireSignIn()) return;
    els.uploadModal.classList.remove("hidden");
  } else {
    showToast("Coming soon");
  }
});

document.getElementById("notifList").addEventListener("click", (e) => {
  const item = e.target.closest("[data-video-id]");
  if (!item) return;
  closeMenus();
  openWatch(item.dataset.videoId);
});

document.getElementById("accountMenu").addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  if (btn.id === "signOutBtn") {
    try {
      await api("/auth/signout", { method: "POST", body: "{}" });
    } catch {
      /* ignore */
    }
    setAuth(null);
    closeMenus();
    showToast("Signed out");
    showFeed("home");
    return;
  }

  if (btn.dataset.view) {
    closeMenus();
    showFeed(btn.dataset.view);
  }
});

document.getElementById("closeUploadBtn").addEventListener("click", () => {
  els.uploadModal.classList.add("hidden");
});

document.getElementById("uploadForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireSignIn()) return;

  const fileInput = document.getElementById("uploadVideoFile");
  if (!fileInput.files?.[0]) {
    showToast("Select a video file");
    return;
  }

  const formData = new FormData();
  formData.append("title", document.getElementById("uploadTitle").value.trim());
  formData.append("channel", document.getElementById("uploadChannel").value.trim());
  formData.append("category", document.getElementById("uploadCategory").value);
  formData.append("thumb", document.getElementById("uploadThumb").value.trim());
  formData.append("video", fileInput.files[0]);

  try {
    showToast("Uploading...");
    await api("/videos", { method: "POST", body: formData });
    els.uploadModal.classList.add("hidden");
    e.target.reset();
    showToast("Video published");
    await renderNotifications();
    showFeed("your-videos");
  } catch (err) {
    showToast(err.message);
  }
});

els.clearHistoryBtn.addEventListener("click", async () => {
  if (!requireSignIn()) return;
  try {
    await api("/user/history", { method: "DELETE" });
    showToast("Watch history cleared");
    renderFeed();
  } catch (err) {
    showToast(err.message);
  }
});

els.videoContainer.addEventListener("click", (e) => {
  const card = e.target.closest("[data-id]");
  if (card) openWatch(card.dataset.id);
});

els.shortsRail.addEventListener("click", (e) => {
  const card = e.target.closest("[data-id]");
  if (card) openWatch(card.dataset.id);
});

els.playlistsGrid.addEventListener("click", (e) => {
  const card = e.target.closest("[data-view]");
  if (card) showFeed(card.dataset.view);
});

document.getElementById("relatedVideos").addEventListener("click", (e) => {
  const card = e.target.closest("[data-id]");
  if (card) openWatch(card.dataset.id);
});

document.getElementById("likeBtn").addEventListener("click", async () => {
  if (!requireSignIn()) return;
  try {
    const result = await api(`/videos/${currentVideoId}/like`, {
      method: "POST",
      body: "{}"
    });
    document.getElementById("likeBtn").classList.toggle("active", result.liked);
    document.getElementById("likeCount").textContent = String(result.likeCount);
    showToast(result.liked ? "Liked" : "Like removed");
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById("dislikeBtn").addEventListener("click", async () => {
  if (!requireSignIn()) return;
  try {
    const result = await api(`/videos/${currentVideoId}/dislike`, {
      method: "POST",
      body: "{}"
    });
    document.getElementById("likeBtn").classList.toggle("active", result.liked);
    document.getElementById("likeCount").textContent = String(result.likeCount);
    showToast("Disliked");
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById("watchLaterBtn").addEventListener("click", async () => {
  if (!requireSignIn()) return;
  try {
    const result = await api(`/videos/${currentVideoId}/watch-later`, {
      method: "POST",
      body: "{}"
    });
    document.getElementById("watchLaterBtn").classList.toggle("active", result.watchLater);
    document.getElementById("watchLaterBtn").textContent = result.watchLater
      ? "✓ Saved"
      : "⏰ Watch later";
    showToast(result.watchLater ? "Saved to Watch later" : "Removed from Watch later");
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById("shareBtn").addEventListener("click", async () => {
  const url = `${location.origin}/#watch/${currentVideoId}`;
  try {
    await navigator.clipboard.writeText(url);
    showToast("Link copied");
  } catch {
    showToast(url);
  }
});

document.getElementById("subscribeBtn").addEventListener("click", async () => {
  if (!requireSignIn()) return;
  try {
    const result = await api(`/videos/${currentVideoId}/subscribe`, {
      method: "POST",
      body: "{}"
    });
    document.getElementById("subscribeBtn").classList.toggle("subscribed", result.subscribed);
    document.getElementById("subscribeBtn").textContent = result.subscribed
      ? "Subscribed"
      : "Subscribe";
    showToast(
      result.subscribed
        ? `Subscribed to ${result.channel}`
        : `Unsubscribed from ${result.channel}`
    );
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById("commentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireSignIn()) return;
  const input = document.getElementById("commentInput");
  const text = input.value.trim();
  if (!text) return;

  try {
    await api(`/comments/${currentVideoId}`, {
      method: "POST",
      body: JSON.stringify({ text })
    });
    input.value = "";
    await renderComments();
    showToast("Comment added");
  } catch (err) {
    showToast(err.message);
  }
});

document.addEventListener("click", () => closeMenus());
document.querySelectorAll(".dropdown, .menu-wrap").forEach((el) => {
  el.addEventListener("click", (e) => e.stopPropagation());
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeMenus();
    els.uploadModal.classList.add("hidden");
    closeAuthModal();
  }
});

document.getElementById("authModal").addEventListener("click", (e) => {
  if (e.target.id === "authModal") closeAuthModal();
});

window.searchVideos = searchVideos;

async function boot() {
  updateAccountUI();

  if (getToken()) {
    try {
      const { user } = await api("/auth/me");
      setAuth(user);
    } catch {
      setAuth(null);
    }
  }

  await renderNotifications();

  const watchMatch = location.hash.match(/#watch\/(.+)/);
  if (watchMatch) {
    await openWatch(watchMatch[1]);
  } else if (location.hash.slice(1)) {
    showFeed(location.hash.slice(1));
  } else {
    showFeed("home");
  }
}

boot();
