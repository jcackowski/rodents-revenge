export type Speed = "slow" | "normal" | "fast";

export interface Settings {
  speed: Speed;
  dpad: boolean;
  swipe: boolean;
  dpadSide: "left" | "right";
  sound: boolean;
}

export interface Progress {
  /** Highest level reached, as an index into LEVELS. */
  level: number;
  best: number;
}

/** Milliseconds between cat moves for each speed. */
export const CAT_INTERVAL: Record<Speed, number> = { slow: 900, normal: 650, fast: 420 };

const SETTINGS_KEY = "whisker-trap.settings";
const PROGRESS_KEY = "whisker-trap.progress";

const DEFAULT_SETTINGS: Settings = { speed: "slow", dpad: true, swipe: true, dpadSide: "right", sound: true };
const DEFAULT_PROGRESS: Progress = { level: 0, best: 0 };

function load<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw) as Partial<T>;
    return { ...fallback, ...parsed };
  } catch {
    return { ...fallback };
  }
}

function save(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (private browsing); the game still plays, it just won't remember.
  }
}

export const loadSettings = () => load(SETTINGS_KEY, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => save(SETTINGS_KEY, s);
export const loadProgress = () => load(PROGRESS_KEY, DEFAULT_PROGRESS);
export const saveProgress = (p: Progress) => save(PROGRESS_KEY, p);
