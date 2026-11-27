import { describe, expect, it } from "vitest";
import { Commands, ConfirmInfo, FILL_CONFIRM_MIN_FIRMWARE, PAIR_CODE_RE, PAIR_VERIFY_TIMEOUT_MS, supportsFillConfirm, supportsPairVerify } from "./protocol";

describe("v0.12 firmware gate", () => {
  it("starts at 1.4.0", () => {
    expect(FILL_CONFIRM_MIN_FIRMWARE).toEqual([1, 4, 0]);
  });

  it.each(["1.4.0", "mock-1.4.0", "1.10.0", "2.0.0"])("supportsFillConfirm(%j) is true", (fw) => {
    expect(supportsFillConfirm(fw)).toBe(true);
  });

  it.each(["1.3.9", "mock-1.3.0", "0.9.9", "dev", "", undefined, null])("supportsFillConfirm(%j) is false", (fw) => {
    expect(supportsFillConfirm(fw)).toBe(false);
  });

  it("leaves the pairing minimum at 1.3.0", () => {
    expect(supportsPairVerify("1.3.0")).toBe(true);
    expect(supportsPairVerify("1.2.9")).toBe(false);
  });
});

describe("v0.11 pairing verify schema", () => {
  it("PAIR_VERIFY params accept {match:true} and reject {} and {match:'x'}", () => {
    const p = Commands.PAIR_VERIFY.params;
    expect(p.safeParse({ match: true }).success).toBe(true);
    expect(p.safeParse({ match: false }).success).toBe(true);
    expect(p.safeParse({}).success).toBe(false);
    expect(p.safeParse({ match: "x" }).success).toBe(false);
    // tugma bosqichi yo'q: PAIR_VERIFY javobi darhol keladi (oddiy so'rov taymeri)
    expect(Commands.PAIR_VERIFY.confirm).toBe(false);
  });

  it("ConfirmInfo accepts phase 'verify' and rejects other phases", () => {
    const base = { action: "pair", code: "12", timeoutMs: 30000 };
    expect(ConfirmInfo.safeParse({ ...base, phase: "verify" }).success).toBe(true);
    expect(ConfirmInfo.safeParse(base).success).toBe(true);
    expect(ConfirmInfo.safeParse({ ...base, phase: "other" }).success).toBe(false);
  });

  it("constants", () => {
    expect(PAIR_VERIFY_TIMEOUT_MS).toBe(30_000);
    expect(PAIR_CODE_RE.test("07")).toBe(true);
    expect(PAIR_CODE_RE.test("99")).toBe(true);
    expect(PAIR_CODE_RE.test("7")).toBe(false);
    expect(PAIR_CODE_RE.test("123")).toBe(false);
    expect(PAIR_CODE_RE.test("0123")).toBe(false);
  });
});
