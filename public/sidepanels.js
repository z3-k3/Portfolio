/**
 * Left: your opens (local). Right: everyone's opens (live).
 * Digits use a clean slide/fade text swap — no reel strips.
 */
import { sfx } from "./sfx.js";

const yoursEl = document.querySelector("[data-yours-digits]");
const globalEl = document.querySelector("[data-opens-digits]");

const YOURS_KEY = "zeke.locker.opens.you";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let yours = Number(localStorage.getItem(YOURS_KEY) || 0) || 0;
let globalCount = 0;
let globalBusy = false;

function padDigits(n, minLen = 5) {
  const s = String(Math.max(0, n | 0));
  return s.length >= minLen ? s : s.padStart(minLen, "0");
}

function ensureSlots(el, len) {
  if (!el) return;
  el.classList.add("swap");
  while (el.children.length < len) {
    const slot = document.createElement("span");
    slot.className = "swap__slot";
    const face = document.createElement("span");
    face.className = "swap__face";
    face.textContent = "0";
    slot.appendChild(face);
    el.appendChild(slot);
  }
  while (el.children.length > len) el.lastElementChild.remove();
}

function swapDigit(slot, nextDigit, animate, delay = 0) {
  const face = slot.querySelector(".swap__face");
  if (!face) return;
  const next = String(nextDigit);
  if (face.textContent === next && !face.classList.contains("is-out")) return;

  const run = () => {
    if (!animate || reduceMotion) {
      face.textContent = next;
      face.classList.remove("is-out", "is-in");
      return;
    }

    // Out: current glyph slides up + fades
    face.classList.remove("is-in");
    face.classList.add("is-out");

    window.setTimeout(() => {
      face.textContent = next;
      face.classList.remove("is-out");
      // Force reflow so the enter transition plays
      void face.offsetWidth;
      face.classList.add("is-in");
      window.setTimeout(() => face.classList.remove("is-in"), 380);
    }, 160);
  };

  if (delay) window.setTimeout(run, delay);
  else run();
}

function paintSwap(el, value, animate) {
  if (!el) return;
  const next = padDigits(value);
  const prev = el.dataset.value || "".padStart(next.length, "0");
  el.dataset.value = next;
  ensureSlots(el, next.length);

  [...next].forEach((ch, i) => {
    const slot = el.children[i];
    const changed = animate && ch !== prev[i];
    // Ones place leads — feels like a counter ticking
    const delay = changed ? (next.length - 1 - i) * 45 : 0;
    if (changed) window.setTimeout(() => sfx.counter(), delay);
    swapDigit(slot, ch, changed, delay);
  });
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function animateCount(el, from, to, ms = 900) {
  if (!el) return Promise.resolve(to);
  if (reduceMotion || from === to) {
    paintSwap(el, to, false);
    return Promise.resolve(to);
  }
  const start = performance.now();
  let last = from;
  paintSwap(el, from, false);
  return new Promise((resolve) => {
    function frame(now) {
      const u = Math.min(1, (now - start) / ms);
      const v = Math.round(from + (to - from) * easeOutCubic(u));
      if (v !== last) {
        paintSwap(el, v, true);
        last = v;
      }
      if (u < 1) requestAnimationFrame(frame);
      else {
        paintSwap(el, to, true);
        resolve(to);
      }
    }
    requestAnimationFrame(frame);
  });
}

function setYours(n, animate) {
  const prev = yours;
  yours = Math.max(0, n | 0);
  localStorage.setItem(YOURS_KEY, String(yours));
  if (animate) animateCount(yoursEl, prev, yours, 520);
  else paintSwap(yoursEl, yours, false);
}

async function fetchGlobal(bump) {
  try {
    const res = await fetch("/api/opens", {
      method: bump ? "POST" : "GET",
      headers: bump ? { "Content-Type": "application/json" } : undefined,
      body: bump ? "{}" : undefined,
    });
    if (!res.ok) throw new Error("opens failed");
    const data = await res.json();
    const count = Number(data.count) || 0;
    if (count === globalCount && !bump) {
      paintSwap(globalEl, count, false);
      return;
    }
    const from = globalCount;
    globalCount = count;
    if (globalBusy) {
      paintSwap(globalEl, count, true);
      return;
    }
    globalBusy = true;
    const startFrom =
      from === 0 && count > 0 ? Math.max(0, count - Math.min(18, count)) : from;
    await animateCount(
      globalEl,
      startFrom,
      count,
      Math.abs(count - startFrom) > 40 ? 1400 : 850
    );
    globalBusy = false;
  } catch (err) {
    console.warn(err);
    if (globalEl) globalEl.classList.add("is-error");
  }
}

async function onLockerOpen() {
  setYours(yours + 1, true);
  await fetchGlobal(true);
}

window.addEventListener("locker:openchange", (e) => {
  if (e.detail?.open) onLockerOpen();
});

paintSwap(yoursEl, yours, false);
paintSwap(globalEl, 0, false);
fetchGlobal(false);
setInterval(() => fetchGlobal(false), 4000);
