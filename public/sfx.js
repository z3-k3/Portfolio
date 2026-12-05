/**
 * Sample-based SFX + restored soft whoosh.
 * Door close = recorded bang. UI = Kenney CC0. See /sounds/ATTRIBUTION.txt
 */

const MASTER = 0.75;
const STORAGE_KEY = "zeke.locker.sfx.on";
const BASE = "/sounds/";

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let master = null;
let muted = localStorage.getItem(STORAGE_KEY) === "0";
/** @type {Array<() => void>} */
const pending = [];
/** @type {Record<string, AudioBuffer>} */
const buffers = {};
let loadPromise = null;

let wantFallAir = false;
let wantLand = false;
let playedFallAir = false;
let playedLand = false;

const FILES = {
  doorClose: "door-close.mp3",
  tick: "click5.wav",
  tickAlt: "click3.wav",
  hover: "rollover3.wav",
  hoverAlt: "rollover5.wav",
  click: "mouseclick1.wav",
  confirm: "switch12.wav",
  counter: "click1.wav",
  pop: "pop.wav",
  popOut: "pop-out.wav",
  land: "land.wav",
  switchSoft: "switch14.wav",
  paper1: "paper1.wav",
  paper2: "paper2.wav",
  paper3: "paper3.wav",
};

const PAPER_KEYS = ["paper1", "paper2", "paper3"];

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function pick(a, b) {
  return Math.random() < 0.5 ? a : b;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER;
  master.connect(ctx.destination);
  return ctx;
}

function flushPending() {
  const jobs = pending.splice(0, pending.length);
  for (const job of jobs) {
    try {
      job();
    } catch (_) {
      /* ignore */
    }
  }
}

async function loadBuffers() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const c = ensure();
    if (!c) return;
    const entries = Object.entries(FILES);
    await Promise.all(
      entries.map(async ([key, file]) => {
        try {
          const res = await fetch(BASE + file);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          buffers[key] = await c.decodeAudioData(arr.slice(0));
        } catch (_) {
          /* missing sample */
        }
      })
    );
  })();
  return loadPromise;
}

export async function unlockAudio() {
  const c = ensure();
  if (!c) return false;
  await loadBuffers();
  if (c.state === "suspended") {
    try {
      await c.resume();
    } catch (_) {
      return false;
    }
  }
  if (c.state === "running") {
    flushPending();
    replayMissedFall();
    return true;
  }
  return false;
}

function alive() {
  if (muted || document.visibilityState === "hidden") return false;
  return !!ensure();
}

function play(job) {
  if (!alive()) return;
  const c = ctx;
  if (c.state === "running") {
    try {
      job();
    } catch (_) {
      /* ignore */
    }
    return;
  }
  pending.push(job);
  c.resume()
    .then(() => {
      if (c.state === "running") {
        flushPending();
        replayMissedFall();
      }
    })
    .catch(() => {});
}

function playSample(key, { gain = 1, rate = 1, pan = 0, when = 0 } = {}) {
  play(() => {
    const buf = buffers[key];
    if (!buf) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      node = p;
    }
    src.connect(g);
    node.connect(master);
    src.start(t0);
  });
}

/** Restored soft whoosh (iris / fall air) */
function softWhoosh({ inward = true, peak = 0.12, dur = 0.55, pan = 0 } = {}) {
  play(() => {
    const t0 = ctx.currentTime;
    const len = Math.max(1, ((dur + 0.05) * ctx.sampleRate) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(inward ? 320 : 1800, t0);
    f.frequency.exponentialRampToValueAtTime(inward ? 2200 : 280, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.001), t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const p = ctx.createStereoPanner?.();
    src.connect(f);
    f.connect(g);
    if (p) {
      p.pan.value = pan;
      g.connect(p);
      p.connect(master);
    } else {
      g.connect(master);
    }
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  });
}

function fallAirNow() {
  softWhoosh({ inward: true, peak: 0.14, dur: 0.65, pan: rand(-0.3, 0.3) });
}

function landNow() {
  playSample("land", { gain: 0.95, rate: rand(0.92, 1.05), pan: rand(-0.15, 0.15) });
}

function replayMissedFall() {
  if (wantFallAir && !playedFallAir) {
    playedFallAir = true;
    fallAirNow();
  }
  if (wantLand && !playedLand) {
    playedLand = true;
    window.setTimeout(() => landNow(), wantFallAir ? 280 : 0);
  }
}

export const sfx = {
  unlock: unlockAudio,

  setMuted(next) {
    muted = !!next;
    localStorage.setItem(STORAGE_KEY, muted ? "0" : "1");
    if (master) master.gain.value = muted ? 0 : MASTER;
  },

  isMuted() {
    return muted;
  },

  tick(pan = 0) {
    playSample(pick("tick", "tickAlt"), {
      gain: 0.55,
      rate: rand(0.95, 1.08),
      pan,
    });
  },

  /** Real paper / page-flip rustle for folder hover */
  paper(pan = 0) {
    const key = PAPER_KEYS[(Math.random() * PAPER_KEYS.length) | 0];
    playSample(key, {
      gain: rand(0.38, 0.52),
      rate: rand(0.88, 1.12),
      pan: pan || rand(-0.25, 0.25),
    });
  },

  lockerHover() {
    /* removed */
  },

  lockerClick() {
    /* removed */
  },

  /** Soft metal open — quiet hinge-ish switch, not in your face */
  doorOpen() {
    playSample("switchSoft", {
      gain: 0.28,
      rate: rand(0.7, 0.85),
      pan: -0.2,
    });
    window.setTimeout(() => {
      playSample(pick("hover", "tickAlt"), {
        gain: 0.18,
        rate: rand(0.6, 0.75),
        pan: -0.15,
      });
    }, 90);
  },

  /** Recorded slam bang */
  doorClose() {
    playSample("doorClose", { gain: 1.0, rate: rand(0.97, 1.03) });
  },

  whooshIn() {
    softWhoosh({ inward: true, peak: 0.14, dur: 0.75 });
  },

  whooshOut() {
    softWhoosh({ inward: false, peak: 0.12, dur: 0.55 });
  },

  fallAir() {
    wantFallAir = true;
    playedFallAir = true;
    fallAirNow();
  },

  land() {
    wantLand = true;
    playedLand = true;
    landNow();
  },

  /** Quiet muffled clunks — distant “something inside”, not in your face */
  thrash() {
    const hits = 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < hits; i++) {
      window.setTimeout(() => {
        playSample(pick("switchSoft", "tickAlt"), {
          gain: rand(0.12, 0.2),
          rate: rand(0.55, 0.75),
          pan: rand(-0.35, 0.35),
        });
      }, i * rand(70, 130));
    }
  },

  bubbleIn(side = "right") {
    const pan = side === "left" ? -0.5 : 0.5;
    playSample("pop", { gain: 0.42, rate: rand(0.92, 1.08), pan });
  },

  bubbleOut(side = "right") {
    const pan = side === "left" ? -0.5 : 0.5;
    playSample("popOut", { gain: 0.32, rate: rand(0.9, 1.06), pan });
  },

  counter() {
    playSample("counter", { gain: 0.45, rate: rand(0.98, 1.12), pan: rand(-0.2, 0.2) });
  },

  linkHover() {
    /* hover/click sfx removed */
  },

  linkClick() {
    /* hover/click sfx removed */
  },

  uiConfirm() {
    /* hover/click sfx removed */
  },
};

function bindLogoLetters() {
  document.querySelectorAll(".logo").forEach((logo) => {
    const letters = [...logo.querySelectorAll(".letter")];
    letters.forEach((letter, i) => {
      const pan = letters.length > 1 ? (i / (letters.length - 1)) * 2 - 1 : 0;
      letter.addEventListener("pointerenter", () => sfx.tick(pan));
    });
  });
}

function armGestures() {
  loadBuffers();
  const arm = () => {
    unlockAudio();
  };
  window.addEventListener("pointerdown", arm, { capture: true, passive: true });
  window.addEventListener("keydown", arm, { capture: true });
  window.addEventListener("touchstart", arm, { capture: true, passive: true });

  bindLogoLetters();

  document.querySelectorAll(".conn").forEach((a) => {
    a.addEventListener("click", () => {
      unlockAudio();
    });
  });

  const email = document.querySelector(".email-link");
  if (email) {
    email.addEventListener("click", () => {
      unlockAudio();
    });
  }

  const exit = document.querySelector(".exit-link");
  if (exit) {
    exit.addEventListener("click", () => {
      unlockAudio();
      window.dispatchEvent(new CustomEvent("locker:requestclose"));
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", armGestures);
} else {
  armGestures();
}
