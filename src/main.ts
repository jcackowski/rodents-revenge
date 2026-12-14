import { LEVELS } from "./game/levels.ts";
import { LEVEL_BONUS, START_LIVES, createGame, finishLevel, heat, move, tick, transpose } from "./game/rules.ts";
import type { Dir, GameEvent, State } from "./game/types.ts";
import { Input } from "./input.ts";
import { Renderer } from "./render.ts";
import { SPRITE_PX } from "./sprites.ts";
import { CAT_INTERVAL, loadProgress, loadSettings, saveProgress, saveSettings, type Settings, type Speed } from "./settings.ts";
import { Sound } from "./sound.ts";
import { themeFor } from "./themes.ts";
import { registerPwa, reloadToUpdate } from "./pwa.ts";

type Screen = "title" | "playing" | "paused" | "level-clear" | "game-over";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $("app");
const boardArea = $("board-area");
const canvas = $<HTMLCanvasElement>("board");
const overlay = $("overlay");
const overlayTitle = $("overlay-title");
const overlayText = $("overlay-text");
const overlayActions = $("overlay-actions");
const hudLevel = $("hud-level");
const hudScore = $("hud-score");
const hudLives = $("hud-lives");
const finishBtn = $<HTMLButtonElement>("finish-btn");
const updateBanner = $("update-banner");
const updateBannerText = $("update-banner-text");

const settings = loadSettings();
const progress = loadProgress();
const renderer = new Renderer(canvas);
const sound = new Sound();
sound.enabled = settings.sound;

const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
renderer.reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener("change", () => (renderer.reducedMotion = reducedMotionQuery.matches));

let screen: Screen = "title";
/** Whether the board is shown mirrored across its diagonal, to suit a tall screen. */
let transposed = false;
let state: State = newGame(progress.level, 0);
let facing: Dir = "right";

function newGame(levelIndex: number, score: number): State {
  renderer.theme = themeFor(levelIndex);
  const s = createGame(LEVELS[levelIndex], levelIndex, {
    catInterval: CAT_INTERVAL[settings.speed],
    lives: START_LIVES,
    score,
  });
  return transposed ? transpose(s) : s;
}

// ---- Layout ----

function layout(): void {
  const portrait = window.innerHeight > window.innerWidth * 1.05;
  app.dataset.layout = portrait ? "portrait" : "landscape";
  app.dataset.dpadSide = settings.dpadSide;
  app.dataset.controlsDpad = settings.dpad ? "on" : "off";

  const dpr = window.devicePixelRatio || 1;
  const w = boardArea.clientWidth * dpr;
  const h = boardArea.clientHeight * dpr;
  // The board as stored, and mirrored. Whichever gives bigger cells wins.
  const cellFor = (cols: number, rows: number) => {
    const fit = Math.min(w / cols, h / rows);
    return fit >= SPRITE_PX * 2 ? Math.floor(fit / SPRITE_PX) * SPRITE_PX : Math.max(SPRITE_PX / 2, Math.floor(fit));
  };
  const asIs = cellFor(state.width, state.height);
  const flipped = cellFor(state.height, state.width);
  if (flipped > asIs) {
    state = transpose(state);
    transposed = !transposed;
  }
  renderer.resize(state, Math.max(asIs, flipped), dpr);
}

new ResizeObserver(layout).observe(boardArea);
window.addEventListener("resize", layout);

// ---- HUD ----

const HEART = `<svg viewBox="0 0 16 13" shape-rendering="crispEdges" aria-hidden="true"><path fill="#8f0a32" d="M2 0h4v1H2zM10 0h4v1H10zM1 1h1v1H1zM6 1h1v1H6zM0 2h1v1H0zM7 2h2v1H7zM0 3h1v1H0zM0 4h1v1H0zM0 5h1v1H0zM1 6h1v1H1zM2 7h1v1H2zM3 8h1v1H3zM4 9h1v1H4zM5 10h1v1H5zM6 11h1v1H6zM7 12h1v1H7z"/><path fill="#5c0628" d="M9 1h1v1H9zM14 1h1v1H14zM15 2h1v1H15zM15 3h1v1H15zM15 4h1v1H15zM15 5h1v1H15zM14 6h1v1H14zM13 7h1v1H13zM12 8h1v1H12zM11 9h1v1H11zM10 10h1v1H10zM9 11h1v1H9zM8 12h1v1H8z"/><path fill="#c80530" d="M13 1h1v1H13zM13 2h2v1H13zM13 3h2v1H13zM13 4h2v1H13zM12 5h3v1H12zM12 6h2v1H12zM11 7h2v1H11zM10 8h2v1H10zM9 9h2v1H9zM8 10h2v1H8zM7 11h2v1H7z"/><path fill="#ef0a33" d="M4 1h2v1H4zM10 1h3v1H10zM3 2h4v1H3zM9 2h4v1H9zM2 3h11v1H2zM2 4h11v1H2zM1 5h11v1H1zM2 6h10v1H2zM3 7h8v1H3zM4 8h6v1H4zM5 9h4v1H5zM6 10h2v1H6z"/><path fill="#ff5276" d="M3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM1 4h1v1H1z"/><path fill="#ff9ab0" d="M2 1h1v1H2zM1 2h1v1H1z"/></svg>`;
const HEART_EMPTY = `<svg viewBox="0 0 16 13" shape-rendering="crispEdges" aria-hidden="true" opacity="0.35"><path fill="#57406f" d="M2 0h4v1H2zM10 0h4v1H10zM1 1h6v1H1zM9 1h6v1H9zM0 2h16v1H0zM0 3h16v1H0zM0 4h16v1H0zM0 5h16v1H0zM1 6h14v1H1zM2 7h12v1H2zM3 8h10v1H3zM4 9h8v1H4zM5 10h6v1H5zM6 11h4v1H6zM7 12h2v1H7z"/></svg>`;

let hudKey = "";
function updateHud(): void {
  // Once the last wave is cheese, the player can stop hunting for pieces they can't reach.
  const canFinish = state.lastWaveTrapped && state.phase !== "level-clear";
  const key = `${state.levelIndex}|${state.score}|${state.lives}|${canFinish}`;
  if (key === hudKey) return;
  hudKey = key;
  finishBtn.hidden = !canFinish;
  hudLevel.textContent = `Level ${state.levelIndex + 1}`;
  hudScore.textContent = String(state.score);
  hudLives.innerHTML = Array.from({ length: START_LIVES }, (_, i) => (i < state.lives ? HEART : HEART_EMPTY)).join("");
  hudLives.setAttribute("aria-label", `${state.lives} ${state.lives === 1 ? "life" : "lives"} left`);
}

// ---- Overlays ----

interface Action {
  label: string;
  primary?: boolean;
  onClick: () => void;
}

function showOverlay(opts: { title: string; text?: string; logo?: boolean; actions: Action[]; body?: HTMLElement }): void {
  overlayTitle.textContent = opts.title;
  overlayTitle.classList.toggle("is-logo", !!opts.logo);
  overlayText.textContent = opts.text ?? "";
  overlayActions.replaceChildren();
  if (opts.body) overlayActions.append(opts.body);
  for (const a of opts.actions) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = a.primary ? "btn btn-primary" : "btn";
    b.textContent = a.label;
    b.addEventListener("click", () => {
      sound.unlock();
      sound.play("click");
      a.onClick();
    });
    overlayActions.append(b);
  }
  overlay.hidden = false;
  setBehindInert(true);
  showUpdateBanner();
  overlayActions.querySelector<HTMLButtonElement>(".btn-primary, .btn")?.focus({ preventScroll: true });
}

function hideOverlay(): void {
  overlay.hidden = true;
  setBehindInert(false);
}

// ---- Update banner ----

let updateReady = false;
let updateDismissed = false;

/**
 * Offers a refresh once a newer version has downloaded. It shows only on the menus, never over the board,
 * and warns when refreshing would end a game in progress.
 */
function showUpdateBanner(): void {
  updateBanner.hidden = !updateReady || updateDismissed;
  updateBannerText.textContent =
    screen === "paused" || screen === "level-clear"
      ? "Whisker Trap was updated. Refreshing ends this game, but the levels you've reached are kept."
      : "Whisker Trap was updated. Refresh to get the new version.";
}

$("update-refresh").addEventListener("click", () => void reloadToUpdate());
$("update-dismiss").addEventListener("click", () => {
  updateDismissed = true;
  updateBanner.hidden = true;
  overlayActions.querySelector<HTMLButtonElement>(".btn-primary, .btn")?.focus({ preventScroll: true });
});

/** While a menu is open, the board and controls behind it can't be reached by touch, keyboard or screen reader. */
function setBehindInert(inert: boolean): void {
  boardArea.inert = inert;
  $("panel").inert = inert;
}

function showTitle(): void {
  screen = "title";
  const actions: Action[] = [];
  if (progress.level > 0) {
    actions.push({ label: `Keep playing level ${progress.level + 1}`, primary: true, onClick: () => startLevel(progress.level) });
    actions.push({ label: "Start from level 1", onClick: () => startLevel(0) });
  } else {
    actions.push({ label: "Play", primary: true, onClick: () => startLevel(0) });
  }
  actions.push({ label: "Settings", onClick: () => showSettings(showTitle) });
  showOverlay({
    title: "Whisker Trap",
    logo: true,
    text: "Push the crates to box in the cats. When every cat is asleep, they turn into cheese.",
    actions,
  });
}

function startLevel(levelIndex: number, score = 0): void {
  state = newGame(levelIndex, score);
  layout();
  renderer.play(state.events, performance.now(), state.catInterval);
  hudKey = "";
  updateHud();
  hideOverlay();
  screen = "playing";
  sound.play("meow");
}

function pause(): void {
  if (screen !== "playing") return;
  screen = "paused";
  input.releaseAll();
  showOverlay({
    title: "Paused",
    actions: [
      { label: "Keep playing", primary: true, onClick: resume },
      { label: "Start this level again", onClick: () => startLevel(state.levelIndex, state.score) },
      { label: "Settings", onClick: () => showSettings(pauseAgain) },
      { label: "Back to title", onClick: showTitle },
    ],
  });
}

function pauseAgain(): void {
  screen = "playing";
  pause();
}

function resume(): void {
  hideOverlay();
  screen = "playing";
  last = performance.now();
}

function showSettings(back: () => void): void {
  const body = document.createElement("div");
  body.className = "settings";
  const group = <T extends string | boolean>(label: string, options: [T, string][], get: () => T, set: (v: T) => void) => {
    const row = document.createElement("div");
    row.className = "setting";
    row.setAttribute("role", "group");
    const name = document.createElement("p");
    name.className = "setting-name";
    name.textContent = label;
    name.id = `setting-${label.toLowerCase().replaceAll(" ", "-")}`;
    row.setAttribute("aria-labelledby", name.id);
    row.append(name);
    const choices = document.createElement("div");
    choices.className = "choices";
    for (const [value, text] of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      b.textContent = text;
      const sync = () => b.setAttribute("aria-pressed", String(get() === value));
      sync();
      b.addEventListener("click", () => {
        set(value);
        saveSettings(settings);
        applySettings();
        choices.querySelectorAll<HTMLButtonElement>(".choice").forEach((c) => c.dispatchEvent(new Event("sync")));
        sound.unlock();
        sound.play("click");
      });
      b.addEventListener("sync", sync);
      choices.append(b);
    }
    row.append(choices);
    body.append(row);
  };
  group<Speed>("Cat speed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]], () => settings.speed, (v) => (settings.speed = v));
  group<boolean>("Arrow buttons", [[true, "On"], [false, "Off"]], () => settings.dpad, (v) => (settings.dpad = v));
  group<boolean>("Swipe to move", [[true, "On"], [false, "Off"]], () => settings.swipe, (v) => (settings.swipe = v));
  group<"left" | "right">("Buttons on the", [["left", "Left"], ["right", "Right"]], () => settings.dpadSide, (v) => (settings.dpadSide = v));
  group<boolean>("Sound", [[true, "On"], [false, "Off"]], () => settings.sound, (v) => (settings.sound = v));
  showOverlay({ title: "Settings", body, actions: [{ label: "Done", primary: true, onClick: back }] });
}

function applySettings(): void {
  input.dpadEnabled = settings.dpad;
  input.swipeEnabled = settings.swipe;
  sound.enabled = settings.sound;
  state = { ...state, catInterval: CAT_INTERVAL[settings.speed] };
  layout();
}

// ---- Play ----

function apply(next: State, now: number): void {
  state = next;
  if (next.events.length > 0) {
    renderer.play(next.events, now, next.catInterval);
    for (const e of next.events) playSound(e);
  }
  updateHud();
  if (screen !== "playing") return;
  if (state.phase === "level-clear") {
    screen = "level-clear";
    input.releaseAll();
    const levelIndex = state.levelIndex;
    const score = state.score;
    const breakdown = `Level bonus: ${LEVEL_BONUS}.`;
    const isLast = levelIndex === LEVELS.length - 1;
    progress.level = isLast ? 0 : Math.max(progress.level, levelIndex + 1);
    progress.best = Math.max(progress.best, score);
    saveProgress(progress);
    window.setTimeout(() => {
      showOverlay(
        isLast
          ? {
              title: "You cleared every level!",
              text: `${breakdown} Final score: ${score}. Best so far: ${progress.best}.`,
              actions: [{ label: "Play again from level 1", primary: true, onClick: () => startLevel(0) }],
            }
          : {
              title: `Level ${levelIndex + 1} cleared`,
              text: `${breakdown} Score: ${score}.`,
              actions: [{ label: `Play level ${levelIndex + 2}`, primary: true, onClick: () => startLevel(levelIndex + 1, score) }],
            },
      );
    }, 1800);
  } else if (state.phase === "game-over") {
    screen = "game-over";
    input.releaseAll();
    progress.best = Math.max(progress.best, state.score);
    saveProgress(progress);
    showOverlay({
      title: "Out of lives",
      text: `The cats won this time. Level ${state.levelIndex + 1} starts again with three lives.`,
      actions: [
        { label: "Try again", primary: true, onClick: () => startLevel(state.levelIndex) },
        { label: "Back to title", onClick: showTitle },
      ],
    });
  }
}

function playSound(e: GameEvent): void {
  switch (e.type) {
    case "step":
      sound.play("step");
      break;
    case "push":
      sound.play("push");
      break;
    case "bump": {
      sound.play("bump");
      const h = heat(state);
      if (h > 0) sound.play("strain", 1 + h * 1.2);
      break;
    }
    case "cat-asleep":
      sound.play("asleep");
      break;
    case "cheese":
      sound.play("cheese");
      break;
    case "eat":
      sound.play("eat");
      break;
    case "caught":
      sound.play("caught");
      break;
    case "overheat":
      sound.play("overheat");
      break;
    case "wave":
      sound.play("meow");
      break;
    case "level-clear":
      sound.play("clear");
      break;
    case "game-over":
      sound.play("over");
      break;
    default:
      break;
  }
}

const input = new Input(
  {
    onMove(dir) {
      if (screen !== "playing") return;
      facing = dir;
      sound.unlock();
      apply(move(state, dir), performance.now());
    },
    onPause() {
      if (screen === "playing") pause();
      else if (screen === "paused") resume();
    },
  },
  $("dpad"),
  boardArea,
);
input.dpadEnabled = settings.dpad;
input.swipeEnabled = settings.swipe;

finishBtn.addEventListener("click", () => {
  if (screen === "playing") apply(finishLevel(state), performance.now());
});

$("pause-btn").addEventListener("click", () => {
  sound.unlock();
  pause();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(100, now - last);
  last = now;
  if (screen === "playing") apply(tick(state, dt), now);
  renderer.draw(state, now, facing);
  requestAnimationFrame(frame);
}

layout();
updateHud();
showTitle();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  // Lets browser tests read and set the game.
  Object.assign(window, {
    __game: {
      get state() {
        return state;
      },
      set state(s: State) {
        state = s;
      },
      get screen() {
        return screen;
      },
      settings: settings as Settings,
      sound,
      renderer,
    },
  });
}

registerPwa(() => {
  updateReady = true;
  $("update-announce").textContent = "Whisker Trap was updated. The menus offer a refresh to get the new version.";
  if (!overlay.hidden) showUpdateBanner();
});
