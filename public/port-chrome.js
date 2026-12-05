/**
 * Inside-locker chrome: live session timer + total GitHub stars.
 * Title/side panels animate in when body.port-open.
 */
const chrome = document.querySelector("[data-port-chrome]");
const timeEl = document.querySelector("[data-session-time]");
const starsEl = document.querySelector("[data-github-stars]");

const SESSION_KEY = "zeke.locker.session.start";

/** @type {number | null} */
let sessionStart = null;
/** @type {number | null} */
let tickId = null;
let starsLoaded = false;
/** @type {number | null} */
let openAnimTimer = null;

function ensureSessionStart() {
  if (sessionStart != null) return sessionStart;
  const stored = Number(sessionStorage.getItem(SESSION_KEY) || 0);
  if (stored > 0 && Date.now() - stored < 1000 * 60 * 60 * 12) {
    sessionStart = stored;
  } else {
    sessionStart = Date.now();
    sessionStorage.setItem(SESSION_KEY, String(sessionStart));
  }
  return sessionStart;
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function paintTime() {
  if (!timeEl) return;
  const start = ensureSessionStart();
  timeEl.textContent = formatElapsed(Date.now() - start);
}

function startTimer() {
  ensureSessionStart();
  paintTime();
  if (tickId != null) return;
  tickId = window.setInterval(paintTime, 1000);
}

function stopTimer() {
  if (tickId == null) return;
  window.clearInterval(tickId);
  tickId = null;
}

function formatStars(n) {
  if (n >= 1000) {
    const k = n / 1000;
    return k >= 10 ? `${Math.round(k)}k` : `${k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(n);
}

async function fetchStars() {
  if (!starsEl || starsLoaded) return;
  try {
    const res = await fetch("/api/github-stars");
    if (!res.ok) throw new Error("stars failed");
    const data = await res.json();
    const n = Number(data.stars) || 0;
    starsEl.textContent = formatStars(n);
    starsEl.classList.remove("is-error");
    starsLoaded = true;
  } catch (err) {
    console.warn(err);
    // Fallback: public GitHub API from the browser
    try {
      const res = await fetch(
        "https://api.github.com/users/z3-k3/repos?per_page=100&type=owner"
      );
      if (!res.ok) throw new Error("gh api");
      const repos = await res.json();
      const n = (Array.isArray(repos) ? repos : []).reduce(
        (sum, r) => sum + (Number(r.stargazers_count) || 0),
        0
      );
      starsEl.textContent = formatStars(n);
      starsLoaded = true;
    } catch (err2) {
      console.warn(err2);
      starsEl.textContent = "—";
      starsEl.classList.add("is-error");
    }
  }
}

function setChromeOpen(open) {
  if (!chrome) return;
  const next = !!open;
  const was = chrome.classList.contains("is-open");
  if (next === was) return;

  chrome.setAttribute("aria-hidden", next ? "false" : "true");
  if (openAnimTimer != null) {
    window.clearTimeout(openAnimTimer);
    openAnimTimer = null;
  }

  if (next) {
    // Park offscreen, paint a frame, then start keyframe slide-ins.
    // Use setTimeout (not only rAF) so background tabs still animate.
    chrome.classList.remove("is-open");
    chrome.classList.add("is-visible");
    void chrome.offsetWidth;
    openAnimTimer = window.setTimeout(() => {
      openAnimTimer = null;
      chrome.classList.add("is-open");
    }, 32);
    startTimer();
    fetchStars();
    return;
  }

  chrome.classList.remove("is-open");
  window.setTimeout(() => {
    if (!chrome.classList.contains("is-open")) {
      chrome.classList.remove("is-visible");
    }
  }, 950);
}

function syncPortClass() {
  setChromeOpen(document.body.classList.contains("port-open"));
}

// Match the iris reveal (body.port-open), not the door click
new MutationObserver(syncPortClass).observe(document.body, {
  attributes: true,
  attributeFilter: ["class"],
});
syncPortClass();

window.addEventListener("site:entered", () => {
  ensureSessionStart();
  startTimer();
});

if (document.body.classList.contains("is-entered")) {
  ensureSessionStart();
  startTimer();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") paintTime();
});
