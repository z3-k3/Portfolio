/**
 * Minimal click-to-enter gate — unlocks audio, then crossfades to the site.
 * Also wires logo letter hover for Chromebook / coarse pointers.
 */
import { unlockAudio } from "./sfx.js?v=5";
import { startRouter, bootRouteWhenReady, pathToRoute } from "./router.js?v=1";

startRouter();

const gate = document.querySelector(".enter-gate");
if (!gate) throw new Error("Missing .enter-gate");

let done = false;

/** Click-to-enter and the locker drop only when refreshing inside the locker. */
const resetEntrance = pathToRoute() === "locker";

async function enter() {
  if (done) return;
  done = true;

  await unlockAudio();
  document.body.classList.add("is-entered");
  window.dispatchEvent(new CustomEvent("site:entered"));
  bootRouteWhenReady();

  const finish = () => {
    gate.remove();
  };
  gate.addEventListener("transitionend", finish, { once: true });
  // Fallback if transitionend doesn't fire
  window.setTimeout(finish, 1200);
}

function enterInPlace() {
  if (done) return;
  done = true;
  document.body.classList.add("is-entered");
  gate.remove();
  window.dispatchEvent(new CustomEvent("site:entered"));
  bootRouteWhenReady();
}

if (resetEntrance) {
  gate.addEventListener("click", enter);
  gate.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      enter();
    }
  });
} else {
  enterInPlace();
}

/** Class-based letter hover — CSS :hover alone fails when WebGL steals hits / on touch. */
function bindLogoHover(root = document) {
  root.querySelectorAll(".letter").forEach((el) => {
    if (el.dataset.hoverBound) return;
    el.dataset.hoverBound = "1";
    el.addEventListener("pointerenter", () => el.classList.add("is-hover"));
    el.addEventListener("pointerleave", () => el.classList.remove("is-hover"));
  });
}

bindLogoHover();
