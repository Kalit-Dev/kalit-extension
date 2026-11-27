import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDevice } from "@/entities/device";
import { revealPassword } from "./reveal";

const sent: unknown[] = [];

beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal("chrome", {
    runtime: {
      sendMessage: async (m: unknown) => {
        sent.push(m);
        return { ok: true, value: { username: "u", password: "pw" }, state: {} };
      },
    },
  });
});

describe("credential requests from extension pages", () => {
  it('revealing a password never sends purpose "fill"', async () => {
    await revealPassword({ id: "1", site: "example.com" });
    expect(sent).toStrictEqual([{ target: "engine", op: "getCredential", args: ["1", "https://example.com"] }]);
  });

  it("a fill request carries the purpose to the engine", async () => {
    await useDevice.getState().getCredential("1", "https://example.com", "fill");
    expect(sent).toStrictEqual([{ target: "engine", op: "getCredential", args: ["1", "https://example.com", "fill"] }]);
  });
});
