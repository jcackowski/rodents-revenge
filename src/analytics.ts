/**
 * Usage analytics: which screens, levels, settings and menu buttons get used, so the game can be tuned where it
 * matters (levels that are too hard, comfort settings people change).
 *
 * Events go to `window.dataLayer`; Google Tag Manager (loaded by `public/gtm-init.js`, on the live site only) sends
 * every one of them to Google Analytics, whatever its name. Nothing is sent per move or per step, and no parameter
 * carries a score or anything that could identify a player.
 *
 * Every event shares the same four slots, so a new event needs no change in Tag Manager or Analytics. What each slot
 * means is per event, documented here and in the tracking plan (`docs/analytics.md`).
 */

/** The screens reported as page views. */
export type TrackedView = "title" | "playing" | "paused" | "settings" | "level_clear" | "game_over";

/** The four slots: what was acted on, which way, how it ended, where it started. */
export const SLOTS = ["target", "variant", "result", "source"] as const;
type Slot = (typeof SLOTS)[number];

/** A level as reported: its number from 1. */
type LevelNumber = string;

interface Events {
  page_view: Record<never, never>;
  ui_click: {
    /** The button's `data-track` name. */
    target: string;
  };
  start_level: {
    /** Level number. */
    target: LevelNumber;
    /**
     * play: first Play; continue: Keep playing on the title; from_start: Start from level 1; next: after a cleared
     * level; replay: Play again after the last level; retry: Try again after running out of lives; restart: Start
     * this level again from the pause menu.
     */
    source: "play" | "continue" | "from_start" | "next" | "replay" | "retry" | "restart";
  };
  clear_level: {
    /** Level number. */
    target: LevelNumber;
    /** Lives left: 1 to 3. */
    variant: string;
    /** all_cheese: the mouse ate the last piece; finished: Finish level with cheese left. */
    result: "all_cheese" | "finished";
  };
  lose_level: {
    /** Level number: all lives lost on it. */
    target: LevelNumber;
  };
  leave_level: {
    /** Level number: left for the title from the pause menu. */
    target: LevelNumber;
  };
  change_setting: {
    /** The setting. */
    target: "cat_speed" | "arrow_buttons" | "swipe" | "buttons_side" | "sound";
    /** Its new value. */
    variant: "slow" | "normal" | "fast" | "on" | "off" | "left" | "right";
  };
  app_install: Record<never, never>;
}

/**
 * Event names that were sent once and are no longer. Analytics keeps their data under the name, so a name is never
 * reused for something else: type-checking fails if one comes back. Add the date it stopped and what replaced it.
 */
const RETIRED_EVENTS = [] as const satisfies readonly string[];

/** `data-track` names that were sent once and are no longer; `analytics.test.ts` fails if one is used again. */
export const RETIRED_CONTROLS: readonly string[] = [];

export type EventName = keyof Events;

/** Fails type-checking when an event has a parameter that isn't a slot or isn't text, or a retired name comes back. */
type TextSlots<T extends Record<EventName, Partial<Record<Slot, string>>>> = T;
type Nothing<T extends never> = T;
type ExtraParams = { [E in EventName]: Exclude<keyof Events[E], Slot> }[EventName];
export type EventsCheck = [
  TextSlots<Events>,
  Nothing<ExtraParams>,
  Nothing<Extract<EventName, (typeof RETIRED_EVENTS)[number]>>,
];

/** A `data-track` name: lower-case words joined by underscores. */
const CONTROL = /^[a-z][a-z0-9_]{0,39}$/;

let current: TrackedView = "title";
let reported: TrackedView | null = null;

/** A screen's path as reported: `/` for the title, `/<screen>` otherwise. Tag Manager builds the page address from it. */
export function pathOf(view: TrackedView): string {
  return view === "title" ? "/" : `/${view}`;
}

/** A level index (from 0) as reported. */
export function levelNumber(index: number): LevelNumber {
  return String(index + 1);
}

/**
 * The object pushed for an event: its slots, the current screen and its path. Tag Manager keeps the last value pushed
 * for a key, so the slots an event doesn't use are cleared; otherwise a click would carry the last level's number.
 */
export function eventFor<E extends EventName>(event: E, params: Events[E], view: TrackedView): Record<string, unknown> {
  const cleared = Object.fromEntries(SLOTS.map((s) => [s, undefined]));
  return { event, ...cleared, view, page_path: pathOf(view), ...params };
}

export function isControlName(name: string): boolean {
  return CONTROL.test(name);
}

/** Reports an event. Does nothing outside a browser; before Tag Manager loads, the push waits in the queue. */
export function track<E extends EventName>(event: E, params: Events[E]): void {
  if (typeof window === "undefined") return;
  window.dataLayer ??= [];
  window.dataLayer.push(eventFor(event, params, current));
}

/** Reports a page view when the screen changes; later events are reported from it. Showing the same screen again sends nothing. */
export function trackView(view: TrackedView): void {
  current = view;
  if (view === reported) return;
  reported = view;
  track("page_view", {});
}

/**
 * Starts reporting clicks on buttons marked `data-track="name"` and app installs. Returns a function that stops.
 * One listener for the page, in the capture phase, so a button that stops its click from bubbling still counts.
 */
export function startTracking(): () => void {
  const onClick = (e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-track]") : null;
    const control = el?.dataset.track;
    if (control && isControlName(control)) track("ui_click", { target: control });
  };
  const onInstall = () => track("app_install", {});
  document.addEventListener("click", onClick, true);
  window.addEventListener("appinstalled", onInstall);
  return () => {
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("appinstalled", onInstall);
  };
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}
