/**
 * Path-based pages for back/forward:
 *   /                  closed locker
 *   /locker            inside (door open / port)
 *   /locker/bio        bio overlay
 *   /locker/projects   projects overlay
 */
const PATH = {
  home: "/",
  locker: "/locker",
  bio: "/locker/bio",
  projects: "/locker/projects",
};

/** Suppress URL writes while applying history (popstate / boot). */
let quiet = false;

export function pathToRoute(pathname = location.pathname) {
  const p = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/locker/bio") return "bio";
  if (p === "/locker/projects") return "projects";
  if (p === "/locker") return "locker";
  return "home";
}

function normalizePath(pathname) {
  const p = String(pathname || "/").replace(/\/+$/, "") || "/";
  return p;
}

/** Push/replace the URL to match UI state. No-op while applying history. */
export function syncUrl(route, { replace = false } = {}) {
  if (quiet) return;
  const path = PATH[route] || PATH.home;
  if (normalizePath(location.pathname) === path) return;
  const state = { route };
  if (replace) history.replaceState(state, "", path);
  else history.pushState(state, "", path);
}

/** Drive UI from a route name (back/forward + deep links). */
export function applyRoute(route) {
  quiet = true;
  try {
    window.dispatchEvent(
      new CustomEvent("route:apply", { detail: { route: route || "home" } })
    );
  } finally {
    queueMicrotask(() => {
      quiet = false;
    });
  }
}

export function startRouter() {
  window.addEventListener("popstate", () => {
    applyRoute(pathToRoute(location.pathname));
  });

  // Normalize unknown paths → home; keep known deep links as-is
  const route = pathToRoute(location.pathname);
  const want = PATH[route];
  if (normalizePath(location.pathname) !== want) {
    history.replaceState({ route }, "", want);
  } else if (!history.state || history.state.route !== route) {
    history.replaceState({ route }, "", want);
  }
}

/** After enter + locker idle, open whatever the URL asks for. */
export function bootRouteWhenReady() {
  const run = () => applyRoute(pathToRoute(location.pathname));
  if (window.__lockerReady) run();
  else window.addEventListener("locker:ready", run, { once: true });
}
