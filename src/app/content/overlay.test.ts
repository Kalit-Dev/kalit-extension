import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Overlay } from "./overlay";

const ORIGIN = "chrome-extension://kalit";

describe("Overlay movement reports", () => {
  let frames: Map<number, FrameRequestCallback>;
  let rect: { x: number; y: number; width: number; height: number };
  const postMessage = vi.fn();

  /** Brauzerdagi bitta animatsiya kadri. */
  const frame = () => {
    const due = [...frames.values()];
    frames.clear();
    for (const callback of due) callback(0);
  };

  const element = () => ({
    isConnected: true,
    contentWindow: { postMessage },
    style: { setProperty: () => {} },
    setAttribute: () => {},
    attachShadow: () => ({ append: () => {} }),
    getBoundingClientRect: () => ({ ...rect }),
    remove: () => {},
  });

  beforeEach(() => {
    let id = 0;
    frames = new Map();
    rect = { x: 10, y: 20, width: 360, height: 0 };
    postMessage.mockClear();
    vi.stubGlobal("window", { addEventListener: () => {} });
    vi.stubGlobal("document", { createElement: element, documentElement: { append: () => {} } });
    vi.stubGlobal("chrome", { runtime: { getURL: (path: string) => `${ORIGIN}/${path.replace(/^\//, "")}` } });
    // Node'ning URL'i chrome-extension origin'ini "null" qiladi; Chrome'da u to'liq origin.
    vi.stubGlobal(
      "URL",
      class {
        origin = ORIGIN;
      },
    );
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.set(++id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => void frames.delete(handle));
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("stays silent while the menu does not move", () => {
    new Overlay().show("menu");
    frame();
    frame();
    expect(postMessage).not.toHaveBeenCalled();
  });

  it.each(["x", "y", "width", "height"] as const)("reports a change of %s once, to the extension origin", (key) => {
    new Overlay().show("menu");
    frame();
    rect[key] += 0.5;
    frame();
    frame();
    expect(postMessage.mock.calls).toEqual([[{ source: "kalit-content", type: "moved" }, ORIGIN]]);
  });

  it("reports a move that happens before the first frame", () => {
    new Overlay().show("menu");
    rect.y += 100;
    frame();
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it("stops watching after hide", () => {
    const overlay = new Overlay();
    overlay.show("menu");
    frame();
    overlay.hide();
    rect.y += 100;
    frame();
    expect(frames.size).toBe(0);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("does not watch a menu hidden while being placed", () => {
    new Overlay().show("menu", { isConnected: false } as HTMLElement);
    expect(frames.size).toBe(0);
  });

  it("keeps a single watch loop when the view changes", () => {
    const overlay = new Overlay();
    overlay.show("menu");
    overlay.show("otp");
    frame();
    expect(frames.size).toBe(1);
  });
});
