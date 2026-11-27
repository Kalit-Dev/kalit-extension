import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyToTab } from "./apply-to-tab";

const send = vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ ok: true }));
vi.stubGlobal("chrome", { tabs: { sendMessage: send } });

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ ok: true });
});

describe("popup applyToTab", () => {
  it("sends the expected origin to the top frame", async () => {
    await applyToTab(3, "https://example.com", "ali", "pw");
    expect(send.mock.calls).toEqual([
      [3, { type: "kalit:apply", origin: "https://example.com", username: "ali", password: "pw" }, { frameId: 0 }],
    ]);
  });

  it.each([{ ok: false }, undefined])("fails when the page answers %j (no false success)", async (reply) => {
    send.mockResolvedValue(reply);
    await expect(applyToTab(3, "https://example.com", "ali", "pw")).rejects.toBe("NO_PAGE");
  });

  it("fails when there is no content script", async () => {
    send.mockRejectedValue(new Error("no receiver"));
    await expect(applyToTab(3, "https://example.com", "ali", "pw")).rejects.toBe("NO_PAGE");
  });
});
