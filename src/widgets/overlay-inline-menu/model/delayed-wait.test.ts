import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SILENT_WAIT_DELAY_MS, withDelayedWait } from "./delayed-wait";

const after = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

describe("withDelayedWait", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("waits 600 ms before showing the wait screen", () => {
    expect(SILENT_WAIT_DELAY_MS).toBe(600);
  });

  it("never shows the wait screen when the request settles before the delay", async () => {
    const showWait = vi.fn();
    const result = withDelayedWait(after(599, "done"), showWait, 600);
    await vi.advanceTimersByTimeAsync(599);
    await expect(result).resolves.toBe("done");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(showWait).not.toHaveBeenCalled();
  });

  it("shows it exactly once when the request is still pending after the delay", async () => {
    const showWait = vi.fn();
    const result = withDelayedWait(after(5000, "done"), showWait, 600);
    await vi.advanceTimersByTimeAsync(599);
    expect(showWait).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(showWait).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(result).resolves.toBe("done");
    expect(showWait).toHaveBeenCalledTimes(1);
  });

  it("passes the failure through and clears the timer", async () => {
    const showWait = vi.fn();
    await expect(withDelayedWait(Promise.reject("LOCKED"), showWait, 600)).rejects.toBe("LOCKED");
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(showWait).not.toHaveBeenCalled();
  });
});
