/**
 * Bio black screen. Edit BIO.paragraphs (and TOOLS in tool-floaters.js).
 */
import { sfx } from "./sfx.js?v=7";
import { createToolFloaters } from "./tool-floaters.js?v=1";
import { syncUrl, pathToRoute } from "./router.js?v=1";

export const BIO = {
  // Used in the short line under the paragraphs. Change if wrong.
  age: 17,
  location: "Florida",
  years: 3,
  visits: "140 million",
  loc: 94000,

  paragraphs: [
    "Name's Zeke. I'm 17 and I live in Florida.",
    "I build stuff on Roblox. Scripts, systems, UI. Sometimes the messy visual stuff too if nobody else is doing it. Started around three years ago and kind of never stopped.",
    "A few of the games I worked on ended up with a lot of players. Like, over 140 million visits if you add them up. Wild to me still.",
    "I prefer working with a group when I can. Sitting alone in Studio for twelve hours hits different than shipping something with friends.",
    "I also write JavaScript and Python when I'm off Roblox. This whole site was me messing around. School-wise I'm dual enrolled at IRSC. Side project right now is Tree Game. You run around, explore, cut trees. It's rough. I'm still in it.",
  ],
};

const overlay = document.querySelector("[data-bio]");
const bodyEl = document.querySelector("[data-bio-body]");
const floatersEl = document.querySelector("[data-bio-floaters]");
if (!overlay || !bodyEl) {
  console.warn("bio overlay missing");
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatLoc(n) {
  if (!n) return "";
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

function buildBioHtml() {
  const paras = (BIO.paragraphs || [])
    .map((p) => `<p class="bio-gate__p">${escapeHtml(p)}</p>`)
    .join("");

  const bits = [];
  if (BIO.location) bits.push(BIO.location);
  if (BIO.years) bits.push(`been doing this about ${BIO.years} years`);
  if (BIO.loc) bits.push(`somewhere around ${formatLoc(BIO.loc)} lines in the repos I keep`);

  return `
    <div class="bio-gate__copy">${paras}</div>
    ${bits.length ? `<p class="bio-gate__foot">${escapeHtml(bits.join(". ") + ".")}</p>` : ""}
  `;
}

let open = false;

const floaters = floatersEl
  ? createToolFloaters(floatersEl, {
      getObstacles: () => [bodyEl],
      pad: 18,
      isActive: () => open,
    })
  : null;

export function openBio() {
  if (!overlay || !bodyEl || open) return;
  open = true;
  bodyEl.innerHTML = buildBioHtml();
  overlay.hidden = false;
  overlay.setAttribute("aria-hidden", "false");
  void overlay.offsetWidth;
  requestAnimationFrame(() => {
    document.body.classList.add("bio-open");
    overlay.classList.add("is-open");
    floaters?.start();
  });
  sfx.paper();
  syncUrl("bio");
}

export function closeBio() {
  if (!overlay || !open) return;
  open = false;
  floaters?.stop();
  overlay.classList.remove("is-open");
  document.body.classList.remove("bio-open");
  // Stay on /locker when leaving bio (not when Exit already moved URL to /)
  if (pathToRoute() === "bio") syncUrl("locker");
  const finish = () => {
    if (open) return;
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
  };
  overlay.addEventListener("transitionend", finish, { once: true });
  window.setTimeout(finish, 700);
}

window.addEventListener("route:apply", (e) => {
  if (e.detail?.route === "bio") openBio();
  else closeBio();
});

overlay?.addEventListener("click", (e) => {
  if (e.target.closest?.("[data-bio-tool]")) return;
  closeBio();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && open) closeBio();
});

window.addEventListener("locker:openchange", (e) => {
  if (!e.detail?.open) closeBio();
});

window.addEventListener("resize", () => {
  if (open) floaters?.resize();
});

window.__openBio = openBio;
