import { describe, expect, it } from "vitest";
import { fillPurpose, isSharedSuffixSite, siteOf } from "./domain";

describe("isSharedSuffixSite", () => {
  it.each(["github.io", "vercel.app", "pages.dev", "GitHub.IO"])("%s is a shared hosting suffix", (site) => {
    expect(isSharedSuffixSite(site)).toBe(true);
  });

  it.each(["example.com", "localhost", "192.168.1.1", "alice.github.io"])("%s is not", (site) => {
    expect(isSharedSuffixSite(site)).toBe(false);
  });

  it("covers the site saved for any tenant page of a shared host", () => {
    expect(isSharedSuffixSite(siteOf("https://alice.github.io/login")!)).toBe(true);
  });
});

describe("fillPurpose", () => {
  it('is "fill" for an ordinary site', () => {
    for (const site of ["example.com", "localhost", "192.168.1.1"]) expect(fillPurpose(site)).toBe("fill");
  });

  it("is absent on a shared hosting suffix", () => {
    for (const site of ["github.io", "vercel.app", "pages.dev"]) expect(fillPurpose(site)).toBeUndefined();
  });
});
