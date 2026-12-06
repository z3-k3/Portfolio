/**
 * Projects black screen — YouTube grid + lightbox.
 *
 * kind     - "games" | "websites" | "systems" (section)
 * title    - card title
 * tag      - small label under the title (optional)
 * youtube  - video id OR full youtube/youtu.be url (optional)
 * image    - fallback still if there's no youtube (optional)
 * links    - [{ label, url }] optional (game, github, site, …)
 */
import { sfx } from "./sfx.js?v=7";
import { createToolFloaters } from "./tool-floaters.js?v=1";
import { syncUrl, pathToRoute } from "./router.js?v=1";

const SECTIONS = [
  { id: "games", label: "Games" },
  { id: "websites", label: "Websites" },
  { id: "systems", label: "Systems" },
];

export const PROJECTS = [
  // —— Games ——
  {
    kind: "games",
    title: "Tree Game",
    youtube: "https://youtu.be/8SN3v3et2us",
    links: [
      {
        label: "roblox",
        url: "https://www.roblox.com/games/82572694747961/Forestry-Development",
      },
    ],
  },
  {
    kind: "games",
    title: "Border Security Horror Game",
    youtube: "https://www.youtube.com/watch?v=y68INudcwDk",
  },
  {
    kind: "games",
    title: "Sandbox Game",
    youtube: "https://youtu.be/fJMsil3ILi8",
  },
  {
    kind: "games",
    title: "Flappy Bird (On a crappy laptop)",
    youtube: "https://youtu.be/XGdZ2PQ4um4",
  },
  // —— Websites ——
  {
    kind: "websites",
    title: "Interactive Portfolio",
    youtube: "https://youtu.be/3s5eoc7YEO4",
    links: [
      { label: "github", url: "https://github.com/z3-k3/Portfolio" },
      { label: "site", url: "https://zeke.locker" },
    ],
  },
  {
    kind: "websites",
    title: "Roblox Verified Badge Tracker",
    youtube: "https://youtu.be/ZmC92d-1Vt4",
    links: [
      { label: "github", url: "https://github.com/z3-k3/VerifiedTracker" },
      { label: "site", url: "https://verifieds.zeke.locker/" },
    ],
  },
  // —— Systems ——
  {
    kind: "systems",
    title: "Item Gifting System",
    youtube: "https://youtu.be/Wyx1sipvE9o",
  },
  {
    kind: "systems",
    title: "Tree Growing System",
    youtube: "https://youtu.be/_w20H9SIe-M",
  },
  {
    kind: "systems",
    title: "Axe Tool System",
    youtube: "https://youtu.be/wDAkEytGSOI",
  },
  {
    kind: "systems",
    title: "Item Collection UI System",
    youtube: "https://youtu.be/Qx_LJtcgDsw",
  },
  {
    kind: "systems",
    title: "8 Directional Climbing System",
    youtube: "https://youtu.be/J570TYzG3SA",
  },
  {
    kind: "systems",
    title: "Butterfly System",
    youtube: "https://youtu.be/Hz-9Disp7eg",
  },
  {
    kind: "systems",
    title: "Bird System",
    youtube: "https://youtu.be/2rrLlIyNFbg",
  },
  {
    kind: "systems",
    title: "Interactive Foliage System",
    youtube: "https://youtu.be/2nyshAsarFI",
  },
  {
    kind: "systems",
    title: "Item UI Notification System",
    youtube: "https://youtu.be/cYOqclI_TWk",
  },
  {
    kind: "systems",
    title: "Item Purchase System",
    youtube: "https://youtu.be/s1Q34jZgV-M",
  },
  {
    kind: "systems",
    title: "Interactive Dialogue System",
    youtube: "https://youtu.be/M7Nf7kwRndY",
  },
  {
    kind: "systems",
    title: "Procedurally Generated Forest Environment",
    youtube: "https://youtu.be/e2avdOkODoo",
  },
  {
    kind: "systems",
    title: "Cloud System",
    youtube: "https://youtu.be/7QQ2L_hasVI",
  },
  {
    kind: "systems",
    title: "Advanced Glider System",
    youtube: "https://youtu.be/AIi-HFCdcaA",
  },
  {
    kind: "systems",
    title: "Compass UI System",
    youtube: "https://youtu.be/gJgseLVMkRg",
  },
  {
    kind: "systems",
    title: "Advanced Inventory System",
    youtube: "https://youtu.be/MO2tF_sQigA",
  },
  {
    kind: "systems",
    title: "AFK System",
    youtube: "https://youtu.be/HxsG_vq0Ex4",
  },
  {
    kind: "systems",
    title: "24/7 Roblox Profile Manager",
    youtube: "https://youtu.be/H-6gLcnzX9U",
    links: [
      { label: "github", url: "https://github.com/z3-k3/RobloxProfileManager" },
    ],
  },
  {
    kind: "systems",
    title: "Shop Animation",
    youtube: "https://www.youtube.com/watch?v=wUW714ek6Ng",
  },
  {
    kind: "systems",
    title: "Leaderstats UI System",
    youtube: "https://www.youtube.com/watch?v=qbisKFGamhk",
  },
  {
    kind: "systems",
    title: "Banana Clicker RNG",
    youtube: "https://youtu.be/Gvl-MjjuKLs",
  },
  {
    kind: "systems",
    title: "Simple object pooling module",
    image: "/projects/pooler-service.png?v=1",
    links: [
      { label: "github", url: "https://github.com/z3-k3/PoolerService" },
      {
        label: "devforum",
        url: "https://devforum.roblox.com/t/poolerservice-lightweight-object-pooling-module/4586943",
      },
    ],
  },
];

const overlay = document.querySelector("[data-projects]");
const bodyEl = document.querySelector("[data-projects-body]");
const floatersEl = document.querySelector("[data-projects-floaters]");
if (!overlay || !bodyEl) {
  console.warn("projects overlay missing");
}

let open = false;
let lightboxOpen = false;

const floaters = floatersEl
  ? createToolFloaters(floatersEl, {
      getObstacles: () => [
        bodyEl,
        overlay?.querySelector("[data-project-lightbox].is-open"),
      ],
      pad: 16,
      isActive: () => open,
    })
  : null;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Accept a bare id or any common YouTube URL. */
export function youtubeId(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.split("/").filter(Boolean)[0] || "";
    }
    const v = u.searchParams.get("v");
    if (v) return v;
    const parts = u.pathname.split("/").filter(Boolean);
    const embed = parts.indexOf("embed");
    if (embed >= 0 && parts[embed + 1]) return parts[embed + 1];
    const shorts = parts.indexOf("shorts");
    if (shorts >= 0 && parts[shorts + 1]) return parts[shorts + 1];
  } catch (_) {
    /* ignore */
  }
  return "";
}

function thumbUrl(id) {
  return `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
}

function embedUrl(id) {
  const q = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
    hd: "1",
    vq: "hd1080",
  });
  return `https://www.youtube.com/embed/${id}?${q.toString()}`;
}

function buildLinks(links) {
  if (!links?.length) return "";
  return `<div class="projects-gate__links">${links
    .filter((l) => l?.url && l?.label)
    .map(
      (l) =>
        `<a class="projects-gate__link" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" data-project-link>${escapeHtml(l.label)}</a>`
    )
    .join('<span class="projects-gate__dot" aria-hidden="true">·</span>')}</div>`;
}

function buildCard(p, i) {
  const id = youtubeId(p.youtube);
  const title = escapeHtml(p.title || "untitled");
  const tag = p.tag ? `<p class="projects-gate__tag">${escapeHtml(p.tag)}</p>` : "";
  const links = buildLinks(p.links);

  let media;
  if (id) {
    media = `
      <button
        type="button"
        class="projects-gate__media"
        data-yt="${escapeHtml(id)}"
        data-project-index="${i}"
        data-project-play
        aria-label="Play ${title}"
      >
        <img
          class="projects-gate__thumb"
          src="${escapeHtml(thumbUrl(id))}"
          alt=""
          loading="lazy"
          data-yt-thumb="${escapeHtml(id)}"
        />
        <span class="projects-gate__play" aria-hidden="true"></span>
      </button>`;
  } else if (p.image) {
    media = `
      <div class="projects-gate__media projects-gate__media--still">
        <img class="projects-gate__thumb" src="${escapeHtml(p.image)}" alt="" loading="lazy" />
      </div>`;
  } else {
    media = `<div class="projects-gate__media projects-gate__media--empty"><span>no video yet</span></div>`;
  }

  return `
    <article class="projects-gate__card" data-project-card data-project-index="${i}">
      ${media}
      <h3 class="projects-gate__title">${title}</h3>
      ${tag}
      ${links}
    </article>`;
}

function ensureLightbox() {
  let box = overlay?.querySelector("[data-project-lightbox]");
  if (box || !overlay) return box;
  box = document.createElement("div");
  box.className = "projects-gate__lightbox";
  box.hidden = true;
  box.setAttribute("data-project-lightbox", "");
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = `
    <div class="projects-gate__lightbox-panel" data-project-lightbox-panel>
      <div class="projects-gate__lightbox-frame" data-project-lightbox-frame></div>
      <p class="projects-gate__lightbox-title" data-project-lightbox-title></p>
      <div class="projects-gate__lightbox-links" data-project-lightbox-links></div>
    </div>
  `;
  overlay.appendChild(box);
  return box;
}

function closeLightbox() {
  const box = overlay?.querySelector("[data-project-lightbox]");
  if (!box || !lightboxOpen) return;
  lightboxOpen = false;
  const frame = box.querySelector("[data-project-lightbox-frame]");
  if (frame) {
    frame.querySelectorAll("iframe").forEach((f) => {
      f.src = "";
      f.remove();
    });
    frame.innerHTML = "";
  }
  box.classList.remove("is-open");
  box.setAttribute("aria-hidden", "true");
  const finish = () => {
    if (lightboxOpen) return;
    box.hidden = true;
  };
  box.addEventListener("transitionend", finish, { once: true });
  window.setTimeout(finish, 400);
  requestAnimationFrame(() => floaters?.resize());
}

function openLightbox(project) {
  const id = youtubeId(project?.youtube);
  if (!id || !overlay) return;
  const box = ensureLightbox();
  if (!box) return;

  const frame = box.querySelector("[data-project-lightbox-frame]");
  const titleEl = box.querySelector("[data-project-lightbox-title]");
  const linksEl = box.querySelector("[data-project-lightbox-links]");
  if (titleEl) titleEl.textContent = project.title || "";
  if (linksEl) linksEl.innerHTML = buildLinks(project.links);
  if (frame) {
    frame.innerHTML = `<iframe
      class="projects-gate__lightbox-iframe"
      src="${escapeHtml(embedUrl(id))}"
      title="${escapeHtml(project.title || "YouTube video")}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
      loading="eager"
    ></iframe>`;
  }

  lightboxOpen = true;
  box.hidden = false;
  box.setAttribute("aria-hidden", "false");
  void box.offsetWidth;
  requestAnimationFrame(() => {
    box.classList.add("is-open");
    floaters?.resize();
  });
  sfx.paper();
}

function bindThumbFallbacks() {
  bodyEl?.querySelectorAll("[data-yt-thumb]").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        const id = img.getAttribute("data-yt-thumb");
        if (!id) return;
        img.removeAttribute("data-yt-thumb");
        img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      },
      { once: true }
    );
  });
}

function render() {
  if (!bodyEl) return;
  const indexed = (PROJECTS || []).map((p, i) => ({ p, i }));
  const sections = SECTIONS.map((sec) => {
    const items = indexed.filter(({ p }) => p.kind === sec.id);
    if (!items.length) return "";
    return `
      <section class="projects-gate__section" aria-labelledby="projects-${escapeHtml(sec.id)}">
        <h2 class="projects-gate__section-title" id="projects-${escapeHtml(sec.id)}">${escapeHtml(sec.label)}</h2>
        <div class="projects-gate__grid" data-projects-grid>
          ${items.map(({ p, i }) => buildCard(p, i)).join("")}
        </div>
      </section>`;
  }).filter(Boolean);

  bodyEl.innerHTML = sections.length
    ? `<div class="projects-gate__sections">${sections.join("")}</div>`
    : `<p class="projects-gate__empty">nothing here yet</p>`;
  bindThumbFallbacks();
}

export function openProjects() {
  if (!overlay || !bodyEl || open) return;
  open = true;
  render();
  ensureLightbox();
  overlay.hidden = false;
  overlay.setAttribute("aria-hidden", "false");
  void overlay.offsetWidth;
  requestAnimationFrame(() => {
    document.body.classList.add("projects-open");
    overlay.classList.add("is-open");
    floaters?.start();
  });
  sfx.paper();
  syncUrl("projects");
}

export function closeProjects() {
  if (!overlay || !open) return;
  open = false;
  closeLightbox();
  floaters?.stop();
  overlay.classList.remove("is-open");
  document.body.classList.remove("projects-open");
  if (pathToRoute() === "projects") syncUrl("locker");
  const finish = () => {
    if (open) return;
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    if (bodyEl) bodyEl.innerHTML = "";
  };
  overlay.addEventListener("transitionend", finish, { once: true });
  window.setTimeout(finish, 700);
}

window.addEventListener("route:apply", (e) => {
  if (e.detail?.route === "projects") openProjects();
  else closeProjects();
});

overlay?.addEventListener("click", (e) => {
  if (e.target.closest?.("[data-bio-tool]")) return;

  const lightbox = e.target.closest?.("[data-project-lightbox]");
  if (lightbox) {
    if (e.target.closest?.("[data-project-lightbox-panel]")) {
      if (e.target.closest?.("[data-project-link]")) e.stopPropagation();
      return;
    }
    e.stopPropagation();
    closeLightbox();
    return;
  }

  const play = e.target.closest?.("[data-project-play]");
  if (play) {
    e.stopPropagation();
    const idx = Number(play.getAttribute("data-project-index"));
    openLightbox(PROJECTS[idx]);
    return;
  }
  if (e.target.closest?.("[data-project-link]")) {
    e.stopPropagation();
    return;
  }
  if (e.target.closest?.("[data-projects-grid]")) return;
  closeProjects();
});

window.addEventListener("keydown", (e) => {
  if (!open) return;
  if (e.key !== "Escape") return;
  if (lightboxOpen) {
    e.stopPropagation();
    closeLightbox();
    return;
  }
  closeProjects();
});

window.addEventListener("locker:openchange", (e) => {
  if (!e.detail?.open) closeProjects();
});

window.addEventListener("resize", () => {
  if (open) floaters?.resize();
});

window.__openProjects = openProjects;
