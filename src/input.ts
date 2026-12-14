import type { Dir } from "./game/types.ts";

/** Holding a direction moves once at once, again after FIRST_REPEAT_MS, then every REPEAT_MS. */
export const FIRST_REPEAT_MS = 260;
export const REPEAT_MS = 150;
/** How far a finger travels before it counts as a swipe, in CSS pixels. */
const SWIPE_PX = 28;
/** The middle of the D-pad, as a fraction of its size, where a finger means no direction. */
const DPAD_DEAD_ZONE = 0.12;

type Source = "dpad" | "swipe" | "key";

export interface InputHandlers {
  onMove(dir: Dir): void;
  onPause(): void;
}

const KEYS: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

export class Input {
  dpadEnabled = true;
  swipeEnabled = true;
  private held: { dir: Dir; source: Source } | null = null;
  private timer: number | undefined;
  private dpadButtons = new Map<Dir, HTMLElement>();

  constructor(
    private handlers: InputHandlers,
    dpad: HTMLElement,
    swipeArea: HTMLElement,
  ) {
    dpad.querySelectorAll<HTMLElement>("[data-dir]").forEach((b) => this.dpadButtons.set(b.dataset.dir as Dir, b));
    this.bindDpad(dpad);
    this.bindSwipe(swipeArea);
    this.bindKeys();
    window.addEventListener("blur", () => this.releaseAll());
  }

  /** Stops any held direction, for example when the game pauses. */
  releaseAll(): void {
    window.clearTimeout(this.timer);
    this.held = null;
    this.showPressed(null);
  }

  private press(dir: Dir, source: Source): void {
    if (this.held && this.held.dir === dir && this.held.source === source) return;
    window.clearTimeout(this.timer);
    this.held = { dir, source };
    this.showPressed(dir);
    this.handlers.onMove(dir);
    const repeat = (delay: number) => {
      this.timer = window.setTimeout(() => {
        if (!this.held) return;
        this.handlers.onMove(this.held.dir);
        repeat(REPEAT_MS);
      }, delay);
    };
    repeat(FIRST_REPEAT_MS);
  }

  private release(source: Source, dir?: Dir): void {
    if (!this.held || this.held.source !== source) return;
    if (dir && this.held.dir !== dir) return;
    this.releaseAll();
  }

  private showPressed(dir: Dir | null): void {
    for (const [d, el] of this.dpadButtons) el.classList.toggle("pressed", d === dir);
  }

  private bindDpad(dpad: HTMLElement): void {
    let pointer: number | null = null;
    const dirAt = (e: PointerEvent): Dir | null => {
      const r = dpad.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      if (Math.hypot(dx, dy) < DPAD_DEAD_ZONE) return null;
      if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
      return dy > 0 ? "down" : "up";
    };
    const update = (e: PointerEvent) => {
      const dir = dirAt(e);
      if (dir) this.press(dir, "dpad");
      else this.release("dpad");
    };
    dpad.addEventListener("pointerdown", (e) => {
      if (!this.dpadEnabled || pointer !== null) return;
      e.preventDefault();
      pointer = e.pointerId;
      dpad.setPointerCapture(e.pointerId);
      update(e);
    });
    dpad.addEventListener("pointermove", (e) => {
      if (e.pointerId === pointer) update(e);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      this.release("dpad");
    };
    dpad.addEventListener("pointerup", end);
    dpad.addEventListener("pointercancel", end);
    // Keyboard and switch users activate a button without a pointer: one step per press.
    dpad.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-dir]");
      if (btn && e.detail === 0) this.handlers.onMove(btn.dataset.dir as Dir);
    });
  }

  private bindSwipe(area: HTMLElement): void {
    let pointer: number | null = null;
    let anchor = { x: 0, y: 0 };
    area.addEventListener("pointerdown", (e) => {
      if (!this.swipeEnabled || pointer !== null) return;
      pointer = e.pointerId;
      anchor = { x: e.clientX, y: e.clientY };
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointer) return;
      const dx = e.clientX - anchor.x;
      const dy = e.clientY - anchor.y;
      if (Math.hypot(dx, dy) < SWIPE_PX) return;
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
      anchor = { x: e.clientX, y: e.clientY };
      this.press(dir, "swipe");
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      this.release("swipe");
    };
    area.addEventListener("pointerup", end);
    area.addEventListener("pointercancel", end);
  }

  private bindKeys(): void {
    window.addEventListener("keydown", (e) => {
      const dir = KEYS[e.code];
      if (dir) {
        e.preventDefault();
        if (!e.repeat) this.press(dir, "key");
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") this.handlers.onPause();
    });
    window.addEventListener("keyup", (e) => {
      const dir = KEYS[e.code];
      if (dir) this.release("key", dir);
    });
  }
}
