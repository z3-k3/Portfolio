/**
 * Shared DVD-style tool logos. Edit TOOLS below.
 */
import { escapeHtml } from "./util.js";

export const TOOLS = [
  {
    name: "Blender",
    icon: "/tools/blender.svg",
    url: "https://www.blender.org/",
    use: "I use this for 3D modeling.",
  },
  {
    name: "Notion",
    icon: "/tools/notion.svg",
    url: "https://www.notion.so/",
    use: "I use this for notes and planning.",
  },
  {
    name: "YouTube",
    icon: "/tools/youtube.svg",
    url: "https://www.youtube.com/",
    use: "I use this to learn and watch tutorials.",
  },
  {
    name: "GitHub",
    icon: "/tools/github.svg",
    url: "https://github.com/",
    use: "I use this for code and repos.",
  },
  {
    name: "Cursor",
    icon: "/tools/cursor.svg",
    url: "https://cursor.com/",
    use: "I use this to write code faster.",
  },
  {
    name: "Grok",
    icon: "/tools/grok.svg",
    url: "https://grok.com/",
    use: "I use this when I need a second opinion.",
  },
  {
    name: "Roblox Studio",
    icon: "/tools/robloxstudio.svg",
    url: "https://create.roblox.com/",
    use: "I use this to build games.",
  },
  {
    name: "Discord",
    icon: "/tools/discord.svg",
    url: "https://discord.com/",
    use: "I use this to talk with teams.",
  },
  {
    name: "Python",
    icon: "/tools/python.svg",
    url: "https://www.python.org/",
    use: "I use this for scripts and backends.",
  },
  {
    name: "Luau",
    icon: "/tools/luau.svg",
    url: "https://luau.org/",
    use: "I use this for Roblox scripting.",
  },
  {
    name: "JavaScript",
    icon: "/tools/javascript.svg",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript",
    use: "I use this for sites like this one.",
  },
  {
    name: "VS Code",
    icon: "/tools/visualstudiocode.svg",
    url: "https://code.visualstudio.com/",
    use: "I use this when I'm not in Cursor.",
  },
  {
    name: "Git",
    icon: "/tools/git.svg",
    url: "https://git-scm.com/",
    use: "I use this for version control.",
  },
  {
    name: "Premiere Pro",
    icon: "/tools/adobepremierepro.svg",
    url: "https://www.adobe.com/products/premiere.html",
    use: "I use this to edit videos.",
  },
  {
    name: "Photoshop",
    icon: "/tools/adobephotoshop.svg",
    url: "https://www.adobe.com/products/photoshop.html",
    use: "I use this for image editing.",
  },
  {
    name: "After Effects",
    icon: "/tools/adobeaftereffects.svg",
    url: "https://www.adobe.com/products/aftereffects.html",
    use: "I use this for motion graphics.",
  },
  {
    name: "Illustrator",
    icon: "/tools/adobeillustrator.svg",
    url: "https://www.adobe.com/products/illustrator.html",
    use: "I use this for vector work.",
  },
  {
    name: "Google Docs",
    icon: "/tools/googledocs.svg",
    url: "https://docs.google.com/",
    use: "I use this for writing and school work.",
  },
  {
    name: "Figma",
    icon: "/tools/figma.svg",
    url: "https://www.figma.com/",
    use: "I use this to sketch UI ideas.",
  },
  {
    name: "Chrome",
    icon: "/tools/googlechrome.svg",
    url: "https://www.google.com/chrome/",
    use: "I use this to test sites.",
  },
  {
    name: "Node.js",
    icon: "/tools/nodedotjs.svg",
    url: "https://nodejs.org/",
    use: "I use this to run JS outside the browser.",
  },
  {
    name: "HTML5",
    icon: "/tools/html5.svg",
    url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
    use: "I use this to structure pages.",
  },
  {
    name: "CSS",
    icon: "/tools/css.svg",
    url: "https://developer.mozilla.org/en-US/docs/Web/CSS",
    use: "I use this to style pages.",
  },
  {
    name: "npm",
    icon: "/tools/npm.svg",
    url: "https://www.npmjs.com/",
    use: "I use this to pull in packages.",
  },
  {
    name: "Stack Overflow",
    icon: "/tools/stackoverflow.svg",
    url: "https://stackoverflow.com/",
    use: "I use this when I'm stuck.",
  },
  {
    name: "Spotify",
    icon: "/tools/spotify.svg",
    url: "https://open.spotify.com/",
    use: "I use this while I work.",
  },
];

export const LOGO = 36;
const SPEED_MIN = 26;
const SPEED_MAX = 40;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function overlaps(x, y, o) {
  return x < o.right && x + LOGO > o.left && y < o.bottom && y + LOGO > o.top;
}

/**
 * @param {HTMLElement} floatersEl
 * @param {{ getObstacles?: () => (Element | null | undefined)[], pad?: number, isActive?: () => boolean }} options
 */
export function createToolFloaters(floatersEl, options = {}) {
  const pad = options.pad ?? 14;
  /** @type {{ el: HTMLElement, x: number, y: number, vx: number, vy: number, paused: boolean }[]} */
  let floatState = [];
  let rafId = 0;
  let lastTs = 0;
  let running = false;

  function readObstacles() {
    const fr = floatersEl.getBoundingClientRect();
    const list = [];
    for (const el of options.getObstacles?.() || []) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      list.push({
        left: r.left - fr.left - pad,
        top: r.top - fr.top - pad,
        right: r.right - fr.left + pad,
        bottom: r.bottom - fr.top + pad,
      });
    }
    return list;
  }

  function resolveObstacle(s, o) {
    if (!overlaps(s.x, s.y, o)) return;

    const penLeft = s.x + LOGO - o.left;
    const penRight = o.right - s.x;
    const penTop = s.y + LOGO - o.top;
    const penBottom = o.bottom - s.y;
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);

    if (minPen === penLeft) {
      s.x = o.left - LOGO;
      s.vx = -Math.abs(s.vx);
    } else if (minPen === penRight) {
      s.x = o.right;
      s.vx = Math.abs(s.vx);
    } else if (minPen === penTop) {
      s.y = o.top - LOGO;
      s.vy = -Math.abs(s.vy);
    } else {
      s.y = o.bottom;
      s.vy = Math.abs(s.vy);
    }
  }

  function pickSpawn(W, H, obstacles) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = rand(8, Math.max(9, W - LOGO - 8));
      const y = rand(8, Math.max(9, H - LOGO - 8));
      if (!obstacles.some((o) => overlaps(x, y, o))) return { x, y };
    }
    // Prefer a free margin corner if the obstacle eats most of the screen.
    const corners = [
      { x: 10, y: 10 },
      { x: Math.max(10, W - LOGO - 10), y: 10 },
      { x: 10, y: Math.max(10, H - LOGO - 10) },
      { x: Math.max(10, W - LOGO - 10), y: Math.max(10, H - LOGO - 10) },
    ];
    for (const c of corners) {
      if (!obstacles.some((o) => overlaps(c.x, c.y, o))) return c;
    }
    return corners[0];
  }

  function build() {
    floatersEl.innerHTML = TOOLS.map(
      (t, i) => `
      <a
        class="bio-tool"
        href="${escapeHtml(t.url)}"
        target="_blank"
        rel="noopener noreferrer"
        data-bio-tool
        data-tool-index="${i}"
        aria-label="${escapeHtml(t.name)}: ${escapeHtml(t.use)}"
      >
        <span class="bio-tool__mark">
          <img class="bio-tool__icon" src="${escapeHtml(t.icon)}" alt="" draggable="false" />
        </span>
        <span class="bio-tool__tip">${escapeHtml(t.name)}: ${escapeHtml(t.use)}</span>
      </a>`
    ).join("");

    const W = Math.max(floatersEl.clientWidth, 1);
    const H = Math.max(floatersEl.clientHeight, 1);
    const obstacles = readObstacles();
    const links = [...floatersEl.querySelectorAll("[data-bio-tool]")];

    floatState = links.map((el, i) => {
      const speed = rand(SPEED_MIN, SPEED_MAX);
      const angle = (Math.PI * 2 * i) / links.length + rand(-0.4, 0.4);
      const { x, y } = pickSpawn(W, H, obstacles);
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.addEventListener("pointerenter", () => {
        const s = floatState[i];
        if (s) s.paused = true;
      });
      el.addEventListener("pointerleave", () => {
        const s = floatState[i];
        if (s) s.paused = false;
      });
      return {
        el,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        paused: false,
      };
    });
  }

  function tick(ts) {
    if (!running) return;
    if (options.isActive && !options.isActive()) {
      stop();
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const W = floatersEl.clientWidth || 0;
    const H = floatersEl.clientHeight || 0;
    if (W > 0 && H > 0) {
      const obstacles = readObstacles();
      for (const s of floatState) {
        if (s.paused) continue;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        if (s.x <= 0) {
          s.x = 0;
          s.vx = Math.abs(s.vx);
        } else if (s.x + LOGO >= W) {
          s.x = W - LOGO;
          s.vx = -Math.abs(s.vx);
        }

        if (s.y <= 0) {
          s.y = 0;
          s.vy = Math.abs(s.vy);
        } else if (s.y + LOGO >= H) {
          s.y = H - LOGO;
          s.vy = -Math.abs(s.vy);
        }

        for (const o of obstacles) resolveObstacle(s, o);

        // Keep inside the frame after obstacle push.
        s.x = Math.min(Math.max(0, s.x), Math.max(0, W - LOGO));
        s.y = Math.min(Math.max(0, s.y), Math.max(0, H - LOGO));

        s.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function start() {
    stop();
    running = true;
    // Wait a frame so obstacle layout is measured after open.
    requestAnimationFrame(() => {
      if (!running) return;
      build();
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    });
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    lastTs = 0;
    floatState = [];
    floatersEl.innerHTML = "";
  }

  function resize() {
    if (!running) return;
    const W = floatersEl.clientWidth;
    const H = floatersEl.clientHeight;
    const obstacles = readObstacles();
    for (const s of floatState) {
      s.x = Math.min(Math.max(0, s.x), Math.max(0, W - LOGO));
      s.y = Math.min(Math.max(0, s.y), Math.max(0, H - LOGO));
      for (const o of obstacles) resolveObstacle(s, o);
      s.x = Math.min(Math.max(0, s.x), Math.max(0, W - LOGO));
      s.y = Math.min(Math.max(0, s.y), Math.max(0, H - LOGO));
      s.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
    }
  }

  return { start, stop, resize };
}
