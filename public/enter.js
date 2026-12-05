/**
 * Minimal click-to-enter gate — unlocks audio, then crossfades to the site.
 */
import { unlockAudio } from "./sfx.js";

const gate = document.querySelector(".enter-gate");
if (!gate) throw new Error("Missing .enter-gate");

let done = false;

async function enter() {
  if (done) return;
  done = true;

  await unlockAudio();
  document.body.classList.add("is-entered");
  window.dispatchEvent(new CustomEvent("site:entered"));

  const finish = () => {
    gate.remove();
  };
  gate.addEventListener("transitionend", finish, { once: true });
  // Fallback if transitionend doesn't fire
  window.setTimeout(finish, 1200);
}

gate.addEventListener("click", enter);
gate.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    enter();
  }
});
