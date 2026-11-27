import { describe, expect, it } from "vitest";
import { fillConfirmBlock, planUpdates } from "./fill-confirm";

describe("planUpdates", () => {
  it("nothing changed: no requests", () => {
    expect(planUpdates({}, true, true)).toEqual([]);
    expect(planUpdates({}, false, false)).toEqual([]);
  });

  it("turning confirmation off goes alone, after the other edits", () => {
    expect(planUpdates({ password: "x" }, true, false)).toEqual([{ password: "x" }, { fillConfirm: false }]);
    expect(planUpdates({ title: "t", username: "u", note: "", totp: "" }, true, false)).toStrictEqual([
      { title: "t", username: "u", note: "", totp: "" },
      { fillConfirm: false },
    ]);
    expect(planUpdates({}, true, false)).toEqual([{ fillConfirm: false }]);
  });

  it("turning confirmation back on goes in one request", () => {
    expect(planUpdates({ title: "t" }, false, true)).toEqual([{ title: "t", fillConfirm: true }]);
    expect(planUpdates({}, false, true)).toEqual([{ fillConfirm: true }]);
  });

  it("unchanged setting is never sent", () => {
    expect(planUpdates({ title: "t" }, false, false)).toStrictEqual([{ title: "t" }]);
    expect(planUpdates({ title: "t" }, true, true)).toStrictEqual([{ title: "t" }]);
  });
});

describe("fillConfirmBlock", () => {
  it("old or unknown firmware", () => {
    expect(fillConfirmBlock("1.3.0", "example.com")).toBe("firmware");
    expect(fillConfirmBlock(undefined, "example.com")).toBe("firmware");
    expect(fillConfirmBlock("1.3.0", "github.io")).toBe("firmware");
  });

  it("entry site that is a shared hosting suffix", () => {
    expect(fillConfirmBlock("1.4.0", "github.io")).toBe("shared-host");
  });

  it("ordinary site, or none typed yet", () => {
    expect(fillConfirmBlock("1.4.0", "example.com")).toBeNull();
    expect(fillConfirmBlock("1.4.0", "")).toBeNull();
  });
});
