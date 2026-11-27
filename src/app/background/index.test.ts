import { beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (raw: unknown, sender: unknown, sendResponse: (r: unknown) => void) => true | void;

const listeners: Listener[] = [];
const tabsSend = vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ ok: true }));
const noop = { addListener: () => undefined };
vi.stubGlobal("chrome", {
  runtime: {
    id: "kalit",
    getURL: (p: string) => `chrome-extension://kalit/${p}`,
    getContexts: async () => [{}],
    ContextType: { OFFSCREEN_DOCUMENT: "OFFSCREEN_DOCUMENT" },
    onMessage: { addListener: (l: Listener) => listeners.push(l) },
    onInstalled: noop,
    onStartup: noop,
    sendMessage: async () => undefined,
  },
  offscreen: { createDocument: async () => undefined, Reason: { WORKERS: "WORKERS" } },
  tabs: { sendMessage: tabsSend, onRemoved: noop },
  idle: { onStateChanged: noop },
});

await import("./index");

const OFFSCREEN = { id: "kalit", url: "chrome-extension://kalit/offscreen.html" };

function fromOffscreen(msg: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => listeners[0]!(msg, OFFSCREEN, resolve));
}

beforeEach(() => {
  tabsSend.mockReset();
  tabsSend.mockResolvedValue({ ok: true });
});

describe("background: bg:apply", () => {
  const req = { type: "bg:apply", tabId: 7, origin: "https://example.com", username: "ali", password: "pw" };

  it("sends the expected origin to the top frame", async () => {
    expect(await fromOffscreen(req)).toEqual({ ok: true });
    expect(tabsSend.mock.calls).toEqual([
      [7, { type: "kalit:apply", origin: "https://example.com", username: "ali", password: "pw" }, { frameId: 0 }],
    ]);
  });

  it.each([{ ok: false }, undefined, {}])("reports failure when the page answers %j", async (reply) => {
    tabsSend.mockResolvedValue(reply);
    expect(await fromOffscreen(req)).toEqual({ ok: false });
  });

  it("reports failure when there is no content script", async () => {
    tabsSend.mockRejectedValue(new Error("no receiver"));
    expect(await fromOffscreen(req)).toEqual({ ok: false });
  });
});

describe("background: bg:apply-totp", () => {
  const req = { type: "bg:apply-totp", tabId: 7, origin: "https://example.com", code: "123456" };

  it("sends the expected origin to the top frame", async () => {
    expect(await fromOffscreen(req)).toEqual({ ok: true });
    expect(tabsSend.mock.calls).toEqual([
      [7, { type: "kalit:apply-totp", origin: "https://example.com", code: "123456" }, { frameId: 0 }],
    ]);
  });

  it("reports failure when the page refuses", async () => {
    tabsSend.mockResolvedValue({ ok: false });
    expect(await fromOffscreen(req)).toEqual({ ok: false });
  });
});
