import { describe, expect, it, vi } from "vitest";
import { handleApply } from "./apply";

const ORIGIN = "https://example.com";

function target() {
  return { credential: vi.fn(), otp: vi.fn() };
}

describe("handleApply: kalit:apply", () => {
  it("fills when the page origin is the expected one", () => {
    const t = target();
    const res = handleApply({ type: "kalit:apply", origin: ORIGIN, username: "ali", password: "pw" }, ORIGIN, t);
    expect(res).toBe(true);
    expect(t.credential).toHaveBeenCalledWith("ali", "pw");
  });

  it("refuses and fills nothing when the page has another origin", () => {
    const t = target();
    const res = handleApply({ type: "kalit:apply", origin: ORIGIN, username: "ali", password: "pw" }, "https://evil.com", t);
    expect(res).toBe(false);
    expect(t.credential).not.toHaveBeenCalled();
  });

  it("refuses a message without an expected origin", () => {
    const t = target();
    expect(handleApply({ type: "kalit:apply", username: "ali", password: "pw" }, ORIGIN, t)).toBe(false);
    expect(t.credential).not.toHaveBeenCalled();
  });
});

describe("handleApply: kalit:apply-totp", () => {
  it("fills the code on the expected origin", () => {
    const t = target();
    expect(handleApply({ type: "kalit:apply-totp", origin: ORIGIN, code: "123456" }, ORIGIN, t)).toBe(true);
    expect(t.otp).toHaveBeenCalledWith("123456");
  });

  it("refuses the code on another origin", () => {
    const t = target();
    expect(handleApply({ type: "kalit:apply-totp", origin: ORIGIN, code: "123456" }, "https://example.com:8443", t)).toBe(false);
    expect(t.otp).not.toHaveBeenCalled();
  });

  it("refuses a malformed code", () => {
    const t = target();
    expect(handleApply({ type: "kalit:apply-totp", origin: ORIGIN, code: "12345" }, ORIGIN, t)).toBe(false);
    expect(t.otp).not.toHaveBeenCalled();
  });
});

describe("handleApply: other messages", () => {
  it.each([null, undefined, "x", { type: "kalit:other" }])("ignores %j", (raw) => {
    const t = target();
    expect(handleApply(raw, ORIGIN, t)).toBeNull();
    expect(t.credential).not.toHaveBeenCalled();
    expect(t.otp).not.toHaveBeenCalled();
  });
});
