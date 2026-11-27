import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchItem } from "@/shared/api/messages";
import { ARM_MS, createClickGuard, gatePick, pickRequest, watchClickGuard } from "./click-guard";

describe("createClickGuard", () => {
  it("arms after 500 ms", () => {
    expect(ARM_MS).toBe(500);
  });

  it("asks to wait (ignores the click) before the first visibility report", () => {
    const guard = createClickGuard();
    expect(guard.verdict(10_000, true)).toBe("wait");
  });

  it("blocks once the menu has been reported invisible", () => {
    const guard = createClickGuard();
    guard.setVisible(false, 0);
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("blocks an untrusted click before the first report", () => {
    expect(createClickGuard().verdict(10_000, false)).toBe("blocked");
  });

  it("asks to wait for 500 ms of visibility, then accepts", () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    expect(guard.verdict(499, true)).toBe("wait");
    expect(guard.verdict(500, true)).toBe("ok");
  });

  it("blocks an untrusted click even when armed", () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    expect(guard.verdict(500, false)).toBe("blocked");
  });

  it("restarts the count when the menu moves", () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    guard.moved(600);
    expect(guard.verdict(1099, true)).toBe("wait");
    expect(guard.verdict(1100, true)).toBe("ok");
  });

  it("does not become visible by moving", () => {
    const guard = createClickGuard();
    guard.moved(0);
    expect(guard.verdict(10_000, true)).toBe("wait");
    guard.setVisible(false, 0);
    guard.moved(1);
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("blocks once visibility is lost and counts from zero when it returns", () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    guard.setVisible(false, 600);
    expect(guard.verdict(700, true)).toBe("blocked");
    guard.setVisible(true, 800);
    expect(guard.verdict(1299, true)).toBe("wait");
    expect(guard.verdict(1300, true)).toBe("ok");
  });

  it("keeps the count on a repeated visible report", () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    guard.setVisible(true, 400);
    expect(guard.verdict(500, true)).toBe("ok");
  });
});

describe("gatePick", () => {
  const silent: MatchItem = { id: "1", username: "a", fillConfirm: false };
  const confirmed: MatchItem = { id: "2", username: "b" };
  const armed = () => {
    const guard = createClickGuard();
    guard.setVisible(true, 0);
    return guard;
  };

  it("applies the guard to a button-free fill", () => {
    expect(gatePick(createClickGuard(), silent, false, 1000, true)).toBe("wait");
    const hidden = createClickGuard();
    hidden.setVisible(false, 0);
    expect(gatePick(hidden, silent, false, 1000, true)).toBe("blocked");
    expect(gatePick(armed(), silent, false, 499, true)).toBe("wait");
    expect(gatePick(armed(), silent, false, 500, true)).toBe("ok");
    expect(gatePick(armed(), silent, false, 500, false)).toBe("blocked");
  });

  it("leaves picks that need the device button unchanged", () => {
    expect(gatePick(createClickGuard(), confirmed, false, 0, false)).toBe("ok");
  });

  it("leaves a 2FA code pick unchanged even for a button-free entry", () => {
    expect(gatePick(createClickGuard(), silent, true, 0, false)).toBe("ok");
  });
});

describe("pickRequest", () => {
  const silent: MatchItem = { id: "1", username: "a", fillConfirm: false };
  const confirmed: MatchItem = { id: "2", username: "b" };

  it("claims a guarded pick only for a button-free fill (sent after an ok verdict)", () => {
    expect(pickRequest(silent, false)).toStrictEqual({ type: "kalit:fill", id: "1", guarded: true });
  });

  it("sends an ordinary fill for an entry that needs the button", () => {
    expect(pickRequest(confirmed, false)).toStrictEqual({ type: "kalit:fill", id: "2" });
  });

  it("sends a 2FA code request without the claim", () => {
    expect(pickRequest(silent, true)).toStrictEqual({ type: "kalit:totp", id: "1" });
    expect(pickRequest(confirmed, true)).toStrictEqual({ type: "kalit:totp", id: "2" });
  });
});

describe("watchClickGuard", () => {
  type Report = Partial<Pick<IntersectionObserverEntry, "intersectionRatio">> & { isVisible?: boolean };

  let report: (...entries: Report[]) => void;
  let options: unknown;
  const observe = vi.fn();
  const disconnect = vi.fn();
  const element = {} as Element;
  let now = 0;

  class FakeObserver {
    constructor(callback: (entries: Report[]) => void, init: unknown) {
      report = (...entries) => callback(entries);
      options = init;
    }
    observe = observe;
    disconnect = disconnect;
  }

  const fakeWindow = () => {
    const target = new EventTarget();
    const parent = {};
    const win = Object.assign(target, { parent }) as unknown as Window;
    const send = (data: unknown, source: unknown = parent) =>
      target.dispatchEvent(Object.assign(new Event("message"), { data, source }));
    return { win, send };
  };

  const moved = { source: "kalit-content", type: "moved" };
  const visible = { isVisible: true, intersectionRatio: 1 };

  beforeEach(() => {
    now = 0;
    observe.mockClear();
    disconnect.mockClear();
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("observes the element with visibility tracking", () => {
    watchClickGuard(createClickGuard(), element, fakeWindow().win);
    expect(options).toEqual({ threshold: [1], trackVisibility: true, delay: 100 });
    expect(observe).toHaveBeenCalledWith(element);
  });

  it("arms from the moment the element is reported fully visible", () => {
    const guard = createClickGuard();
    watchClickGuard(guard, element, fakeWindow().win);
    now = 1000;
    report(visible);
    expect(guard.verdict(1499, true)).toBe("wait");
    expect(guard.verdict(1500, true)).toBe("ok");
  });

  it.each([
    ["isVisible is false", { isVisible: false, intersectionRatio: 1 }],
    ["isVisible is not supported", { intersectionRatio: 1 }],
    ["the element is clipped", { isVisible: true, intersectionRatio: 0.9 }],
  ])("blocks when %s", (_, entry) => {
    const guard = createClickGuard();
    watchClickGuard(guard, element, fakeWindow().win);
    report(visible);
    report(entry);
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("uses the latest of the batched reports", () => {
    const guard = createClickGuard();
    watchClickGuard(guard, element, fakeWindow().win);
    report(visible, { isVisible: false, intersectionRatio: 1 });
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("stays blocked without IntersectionObserver", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const guard = createClickGuard();
    const { win, send } = fakeWindow();
    const stop = watchClickGuard(guard, element, win);
    send(moved);
    expect(guard.verdict(10_000, true)).toBe("blocked");
    expect(stop).not.toThrow();
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("restarts the count on a moved message from the parent window", () => {
    const guard = createClickGuard();
    const { win, send } = fakeWindow();
    watchClickGuard(guard, element, win);
    report(visible);
    now = 600;
    send(moved);
    expect(guard.verdict(1099, true)).toBe("wait");
    expect(guard.verdict(1100, true)).toBe("ok");
  });

  it("ignores other senders and other messages", () => {
    const guard = createClickGuard();
    const { win, send } = fakeWindow();
    watchClickGuard(guard, element, win);
    report(visible);
    now = 600;
    send(moved, {});
    send({ source: "kalit", type: "moved" });
    send({ source: "kalit-content", type: "other" });
    send(null);
    expect(guard.verdict(600, true)).toBe("ok");
  });

  it("never lets a parent message enable the guard", () => {
    const guard = createClickGuard();
    const { win, send } = fakeWindow();
    watchClickGuard(guard, element, win);
    send(moved);
    send({ source: "kalit-content", type: "visible" });
    expect(guard.verdict(10_000, true)).not.toBe("ok");
  });

  it("waits (does not block) before the first report", () => {
    const guard = createClickGuard();
    watchClickGuard(guard, element, fakeWindow().win);
    expect(guard.verdict(10_000, true)).toBe("wait");
  });

  it("blocks when the first report lacks isVisible support", () => {
    const guard = createClickGuard();
    watchClickGuard(guard, element, fakeWindow().win);
    report({ intersectionRatio: 1 });
    expect(guard.verdict(10_000, true)).toBe("blocked");
  });

  it("disconnects, stops listening and blocks after stop", () => {
    const guard = createClickGuard();
    const { win, send } = fakeWindow();
    const stop = watchClickGuard(guard, element, win);
    report(visible);
    stop();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(guard.verdict(10_000, true)).toBe("blocked");
    const spy = vi.spyOn(guard, "moved");
    send(moved);
    expect(spy).not.toHaveBeenCalled();
  });
});
