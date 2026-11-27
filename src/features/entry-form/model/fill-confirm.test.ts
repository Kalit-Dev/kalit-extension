import { describe, expect, it } from "vitest";
import {
  addFillConfirm,
  applySteps,
  describeSaveError,
  fillConfirmBlock,
  fillConfirmNote,
  fillConfirmState,
  PartialSaveError,
  planUpdates,
  type FillConfirmInput,
} from "./fill-confirm";

/** Tahrirlashda yuboriladigan so'rovlar: `stored` — yozuvning hozirgi holati. */
const sent = (input: FillConfirmInput, patch: object = {}) => planUpdates(patch, input.stored, fillConfirmState(input).checked);
const web = (input: Partial<FillConfirmInput>): FillConfirmInput => ({ secret: false, block: null, stored: true, choice: null, ...input });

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

describe("untouched checkbox", () => {
  it("follows the live stored state and sends nothing, even if it changed while the form was open", () => {
    for (const stored of [true, false]) {
      expect(fillConfirmState(web({ stored })).checked).toBe(stored);
      expect(sent(web({ stored }))).toEqual([]);
      expect(sent(web({ stored }), { title: "t" })).toStrictEqual([{ title: "t" }]);
    }
  });
});

describe("toggled checkbox", () => {
  it("sends the user's choice when it differs from the stored state", () => {
    expect(sent(web({ stored: true, choice: false }))).toEqual([{ fillConfirm: false }]);
    expect(sent(web({ stored: false, choice: true }))).toEqual([{ fillConfirm: true }]);
  });

  it("sends nothing when toggled back to the stored state", () => {
    expect(sent(web({ stored: true, choice: true }))).toEqual([]);
    expect(sent(web({ stored: false, choice: false }))).toEqual([]);
  });
});

describe("blocked", () => {
  it("old firmware: disabled, shows the stored state, sends nothing", () => {
    for (const stored of [true, false])
      for (const choice of [true, false, null]) {
        const input = web({ block: "firmware", stored, choice });
        expect(fillConfirmState(input)).toEqual({ checked: stored, disabled: true });
        expect(sent(input)).toEqual([]);
      }
  });

  it("shared host with confirmation on: disabled, turning it off is impossible", () => {
    for (const choice of [true, false, null]) {
      const input = web({ block: "shared-host", stored: true, choice });
      expect(fillConfirmState(input)).toEqual({ checked: true, disabled: true });
      expect(sent(input)).toEqual([]);
    }
  });

  it("shared host with confirmation off: can be turned on", () => {
    const base = { block: "shared-host", stored: false } as const;
    expect(fillConfirmState(web(base))).toEqual({ checked: false, disabled: false });
    expect(fillConfirmState(web({ ...base, choice: true }))).toEqual({ checked: true, disabled: false });
    expect(sent(web({ ...base, choice: true }))).toEqual([{ fillConfirm: true }]);
  });

  it("shared host: unchecking again before saving means no change", () => {
    const input = web({ block: "shared-host", stored: false, choice: false });
    expect(fillConfirmState(input)).toEqual({ checked: false, disabled: false });
    expect(sent(input)).toEqual([]);
  });
});

describe("secret entry", () => {
  it("never sends the setting", () => {
    for (const choice of [true, false, null]) {
      const input = web({ secret: true, choice });
      expect(sent(input)).toEqual([]);
      expect(sent(input, { title: "t" })).toStrictEqual([{ title: "t" }]);
      expect(addFillConfirm(fillConfirmState(input).checked)).toStrictEqual({});
    }
  });
});

describe("addFillConfirm (new entry)", () => {
  const added = (input: Partial<FillConfirmInput>) => addFillConfirm(fillConfirmState(web(input)).checked);

  it("sends only false, and only when the user unchecked it", () => {
    expect(added({ choice: false })).toStrictEqual({ fillConfirm: false });
    expect(added({ choice: true })).toStrictEqual({});
    expect(added({ choice: null })).toStrictEqual({});
  });

  it("blocked sends nothing", () => {
    expect(added({ block: "firmware", choice: false })).toStrictEqual({});
    expect(added({ block: "shared-host", choice: false })).toStrictEqual({});
  });
});

describe("applySteps", () => {
  it("saves the steps one by one", async () => {
    const saved: number[] = [];
    expect(await applySteps([1, 2], () => true, async (s) => void saved.push(s))).toBe(true);
    expect(saved).toEqual([1, 2]);
  });

  it("closing the form while a step waits skips the remaining steps", async () => {
    let open = true;
    const saved: number[] = [];
    const done = await applySteps(
      [1, 2],
      () => open,
      async (s) => {
        saved.push(s);
        open = false;
      },
    );
    expect(done).toBe(false);
    expect(saved).toEqual([1]);
  });

  it("a form closed before the first step sends nothing", async () => {
    const saved: number[] = [];
    expect(await applySteps([1], () => false, async (s) => void saved.push(s))).toBe(false);
    expect(saved).toEqual([]);
  });

  it("a rejected step stops the sequence", async () => {
    const tried: number[] = [];
    await expect(
      applySteps([1, 2], () => true, async (s) => {
        tried.push(s);
        throw new Error("USER_REJECTED");
      }),
    ).rejects.toThrow("USER_REJECTED");
    expect(tried).toEqual([1]);
  });

  it("a later step rejected after an earlier one was saved reports the partial save", async () => {
    const saved: number[] = [];
    const err = await applySteps([1, 2], () => true, async (s) => {
      if (s === 2) throw "USER_REJECTED";
      saved.push(s);
    }).catch((e: unknown) => e);
    expect(saved).toEqual([1]);
    expect(err).toBeInstanceOf(PartialSaveError);
    expect((err as PartialSaveError).reason).toBe("USER_REJECTED");
  });
});

describe("describeSaveError", () => {
  it("a plain failure is described as usual", () => {
    expect(describeSaveError("USER_REJECTED")).toBe("Qurilmada rad etildi");
  });

  it("a partial save also says the other changes were saved", () => {
    expect(describeSaveError(new PartialSaveError("USER_REJECTED"))).toBe(
      "Qurilmada rad etildi. Boshqa o'zgarishlar saqlandi, tasdiq sozlamasi o'zgarmadi.",
    );
  });
});

describe("fillConfirmNote", () => {
  it("a disabled box shows why it is blocked", () => {
    expect(fillConfirmNote({ block: "shared-host", checked: true, disabled: true })).toBe("shared-host");
    expect(fillConfirmNote({ block: "firmware", checked: true, disabled: true })).toBe("firmware");
  });

  it("an enabled unchecked shared-host box shows the off warning, not the block text", () => {
    expect(fillConfirmNote({ block: "shared-host", checked: false, disabled: false })).toBe("off");
  });

  it("an enabled checked shared-host box shows nothing", () => {
    expect(fillConfirmNote({ block: "shared-host", checked: true, disabled: false })).toBeNull();
  });

  it("an ordinary box warns only when unchecked", () => {
    expect(fillConfirmNote({ block: null, checked: false, disabled: false })).toBe("off");
    expect(fillConfirmNote({ block: null, checked: true, disabled: false })).toBeNull();
  });

  it("a disabled box without a block (secret entry) shows nothing", () => {
    expect(fillConfirmNote({ block: null, checked: true, disabled: true })).toBeNull();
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
