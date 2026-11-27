import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchesResponse } from "@/shared/api/messages";
import type { EntryMeta } from "@/shared/api/device/protocol";

type Listener = (raw: unknown, sender: unknown, sendResponse: (r: unknown) => void) => true | void;

const listeners: Listener[] = [];
/** Background javobi (bg:apply / bg:apply-totp). */
const background = vi.fn(async (_req: unknown): Promise<unknown> => ({ ok: true }));
vi.stubGlobal("chrome", {
  runtime: {
    id: "kalit",
    getURL: (p: string) => `chrome-extension://kalit/${p}`,
    onMessage: { addListener: (l: Listener) => listeners.push(l) },
    sendMessage: (req: unknown) => background(req), // background: bg:apply
  },
});

const { useDevice } = await import("./device-store");
const { startHub } = await import("./hub");

const entry = (id: string, site: string, extra: Partial<EntryMeta> = {}): EntryMeta => ({
  id,
  site,
  kind: "web",
  username: id,
  updatedAt: 0,
  ...extra,
});

const getCredential = vi.fn(async () => ({ username: "u", password: "pw" }));
const getTotp = vi.fn(async () => ({ code: "123456", validFor: 30, period: 30 }));

/** Overlay iframe'dan `tabUrl` sahifasida kelgan xabar. */
function fromOverlay<T>(msg: Record<string, unknown>, tabUrl: string): Promise<T> {
  return new Promise((resolve) => {
    const sender = { id: "kalit", url: "chrome-extension://kalit/overlay.html", tab: { id: 1, url: tabUrl } };
    listeners[0]!(msg, sender, (r) => resolve(r as T));
  });
}

beforeAll(() => startHub());

beforeEach(() => {
  getCredential.mockClear();
  getTotp.mockClear();
  background.mockReset();
  background.mockResolvedValue({ ok: true });
  useDevice.setState({
    phase: "unlocked",
    getCredential,
    getTotp,
    entries: [
      entry("silent", "example.com", { fillConfirm: false }),
      entry("asks", "example.com"),
      entry("shared", "github.io", { fillConfirm: false }),
      entry("cloud", "amazonaws.com", { fillConfirm: false }),
    ],
  });
});

describe("hub: kalit:fill purpose", () => {
  it('sends "fill" for a guarded pick of a saved entry on an ordinary site', async () => {
    const res = await fromOverlay({ type: "kalit:fill", id: "silent", guarded: true }, "https://login.example.com/a");
    expect(res).toEqual({ ok: true });
    expect(getCredential.mock.calls).toEqual([["silent", "https://login.example.com", "fill"]]);
  });

  it("sends no purpose when the overlay does not claim a guarded pick", async () => {
    await fromOverlay({ type: "kalit:fill", id: "silent" }, "https://login.example.com/a");
    expect(getCredential.mock.calls).toEqual([["silent", "https://login.example.com", undefined]]);
  });

  it("sends no purpose for a guarded pick of an entry whose site does not allow it", async () => {
    await fromOverlay({ type: "kalit:fill", id: "silent", guarded: true }, "https://evil.com/");
    expect(getCredential.mock.calls).toEqual([["silent", "https://evil.com", undefined]]);
  });

  it("sends no purpose for a shared hosting entry, whatever the message claims", async () => {
    await fromOverlay(
      { type: "kalit:fill", id: "shared", guarded: true, purpose: "fill", site: "example.com" },
      "https://evil.github.io/",
    );
    expect(getCredential.mock.calls).toEqual([["shared", "https://evil.github.io", undefined]]);
  });

  it("sends no purpose when the page is a tenant host under the entry's domain", async () => {
    await fromOverlay({ type: "kalit:fill", id: "cloud", guarded: true }, "https://bucket.s3.amazonaws.com/login");
    expect(getCredential.mock.calls).toEqual([["cloud", "https://bucket.s3.amazonaws.com", undefined]]);
  });

  it('sends "fill" on an ordinary subdomain of that same entry', async () => {
    await fromOverlay({ type: "kalit:fill", id: "cloud", guarded: true }, "https://signin.amazonaws.com/");
    expect(getCredential.mock.calls).toEqual([["cloud", "https://signin.amazonaws.com", "fill"]]);
  });

  it("sends no purpose for an id that is not a saved entry", async () => {
    await fromOverlay({ type: "kalit:fill", id: "unknown", guarded: true, purpose: "fill" }, "https://example.com/");
    expect(getCredential.mock.calls).toEqual([["unknown", "https://example.com", undefined]]);
  });
});

describe("hub: apply is bound to the origin the credential was fetched for", () => {
  it("passes the tab origin with the password", async () => {
    await fromOverlay({ type: "kalit:fill", id: "asks" }, "https://login.example.com/a");
    expect(background.mock.calls).toEqual([
      [{ type: "bg:apply", tabId: 1, origin: "https://login.example.com", username: "u", password: "pw" }],
    ]);
  });

  it("passes the tab origin with the 2FA code", async () => {
    await fromOverlay({ type: "kalit:totp", id: "asks" }, "https://login.example.com/a");
    expect(background.mock.calls).toEqual([
      [{ type: "bg:apply-totp", tabId: 1, origin: "https://login.example.com", code: "123456" }],
    ]);
  });

  it.each([{ ok: false }, undefined])("reports a refused password apply (%j) as a failure", async (reply) => {
    background.mockResolvedValue(reply);
    const res = await fromOverlay({ type: "kalit:fill", id: "asks" }, "https://example.com/");
    expect(res).toEqual({ ok: false, error: "NO_PAGE" });
  });

  it("reports a refused 2FA code apply as a failure", async () => {
    background.mockResolvedValue({ ok: false });
    const res = await fromOverlay({ type: "kalit:totp", id: "asks" }, "https://example.com/");
    expect(res).toEqual({ ok: false, error: "NO_PAGE" });
  });
});

describe("hub: kalit:matches fillConfirm", () => {
  it("marks only entries whose confirmation is off", async () => {
    const res = await fromOverlay<MatchesResponse>({ type: "kalit:matches" }, "https://example.com/");
    expect(res.entries).toStrictEqual([
      { id: "silent", username: "silent", title: undefined, fillConfirm: false },
      { id: "asks", username: "asks", title: undefined },
    ]);
  });

  it("does not mark an entry when the page is a tenant host under its domain", async () => {
    const res = await fromOverlay<MatchesResponse>({ type: "kalit:matches" }, "https://bucket.s3.amazonaws.com/");
    expect(res.entries).toStrictEqual([{ id: "cloud", username: "cloud", title: undefined }]);
  });

  it("marks it on an ordinary subdomain", async () => {
    const res = await fromOverlay<MatchesResponse>({ type: "kalit:matches" }, "https://signin.amazonaws.com/");
    expect(res.entries).toStrictEqual([{ id: "cloud", username: "cloud", title: undefined, fillConfirm: false }]);
  });

  it("does not mark an entry saved on a shared hosting suffix", async () => {
    const res = await fromOverlay<MatchesResponse>({ type: "kalit:matches" }, "https://alice.github.io/");
    expect(res.entries).toStrictEqual([{ id: "shared", username: "shared", title: undefined }]);
  });
});
