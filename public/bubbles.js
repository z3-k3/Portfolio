/**
 * Speech bubbles that feel like they're coming from the locker.
 * Upper half only, close to the body, slow clean pop.
 */
import { sfx } from "./sfx.js";

const field = document.querySelector(".bubbles");
if (!field) throw new Error("Missing .bubbles");

/** Always clear that you should open/click the locker */
const OPEN_LINES = [
  "Open me!",
  "Click me!",
  "Open up!",
  "Click to open",
  "Open the locker!",
];

const LINES = [
  ...OPEN_LINES,
  "What's inside?",
  "Just a peek…",
  "I dare you",
  "Come on… open it",
  "Don't be shy — open me",
  "Please open me?",
  "It's safe… open it",
  "Hey — click me!",
  "Look in here",
  "One click",
  "Let me out!",
  "Trust me — open it",
  "Do it! Open me",
  "Go on, open it",
];

const SHAPES = ["round", "oval", "squircle", "cloud", "rect", "trap"];

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let lockerOpen = false;
let alive = 0;
const MAX_ALIVE = 1;
let firstBubble = true;
/** @type {{side: string, top: number}[]} */
let recent = [];

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function pick(arr) {
  return arr[(Math.random() * arr.length) | 0];
}

function placeNearLocker(side) {
  // left style = anchor on the locker-facing edge (see translate below)
  // Keep almost flush with the slim centered locker.
  const left =
    side === "left"
      ? rand(45.5, 48.2) // bubble's right edge just left of locker
      : rand(51.8, 54.5); // bubble's left edge just right of locker

  // Upper half of locker only (never below mid-body)
  let top = rand(29, 42);
  for (let i = 0; i < 6; i++) {
    const clash = recent.some(
      (r) => r.side === side && Math.abs(r.top - top) < 6
    );
    if (!clash) break;
    top = rand(29, 42);
  }
  recent.push({ side, top });
  if (recent.length > 5) recent.shift();

  return { left, top };
}

function spawn() {
  if (lockerOpen || alive >= MAX_ALIVE) {
    schedule();
    return;
  }

  const side = Math.random() < 0.5 ? "left" : "right";
  const shape = pick(SHAPES);
  const { left, top } = placeNearLocker(side);

  const el = document.createElement("div");
  el.className = `speech speech--${shape} speech--${side}`;
  el.style.left = `${left.toFixed(2)}%`;
  el.style.top = `${top.toFixed(2)}%`;
  el.style.setProperty("--tilt", `${rand(-6, 6).toFixed(1)}deg`);
  el.style.setProperty(
    "--origin",
    side === "left" ? "right center" : "left center"
  );
  // Anchor so the tail edge sits toward the locker
  if (side === "left") {
    el.style.transformOrigin = "right center";
    el.style.marginLeft = "0";
    el.style.translate = "-100% -50%";
  } else {
    el.style.transformOrigin = "left center";
    el.style.translate = "0 -50%";
  }

  const text = document.createElement("span");
  // First bubble must clearly say to open/click — "Please?" alone is confusing
  text.textContent = firstBubble ? pick(OPEN_LINES) : pick(LINES);
  firstBubble = false;
  el.appendChild(text);

  const tail = document.createElement("span");
  tail.className = "speech__tail";
  tail.setAttribute("aria-hidden", "true");
  el.appendChild(tail);

  field.appendChild(el);
  alive += 1;
  sfx.bubbleIn(side);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => el.classList.add("is-in"));
  });

  const life = reduceMotion ? rand(3400, 4600) : rand(4200, 6200);
  window.setTimeout(() => {
    el.classList.remove("is-in");
    el.classList.add("is-out");
    sfx.bubbleOut(side);
    window.setTimeout(() => {
      el.remove();
      alive = Math.max(0, alive - 1);
    }, reduceMotion ? 320 : 520);
  }, life);

  schedule();
}

function schedule() {
  const wait = lockerOpen
    ? rand(2800, 4500)
    : alive >= MAX_ALIVE
      ? rand(2800, 4200)
      : rand(3200, 5600);
  window.setTimeout(spawn, wait);
}

window.addEventListener("locker:openchange", (e) => {
  lockerOpen = !!e.detail?.open;
  if (lockerOpen) {
    for (const el of [...field.querySelectorAll(".speech")]) {
      el.classList.add("is-out");
      window.setTimeout(() => el.remove(), 480);
    }
    alive = 0;
  }
});

function startBubbles() {
  window.setTimeout(spawn, 1400);
}
if (document.body.classList.contains("is-entered")) startBubbles();
else window.addEventListener("site:entered", startBubbles, { once: true });
