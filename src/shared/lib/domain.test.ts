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
  it.each([
    ["google.com", "https://accounts.google.com"],
    ["amazonaws.com", "https://signin.amazonaws.com"],
    ["example.com", "https://example.com"],
    ["localhost", "http://localhost:3000"],
    ["192.168.1.1", "http://192.168.1.1"],
  ])('is "fill" for a %s entry on %s', (site, origin) => {
    expect(fillPurpose(site, origin)).toBe("fill");
  });

  it.each(["github.io", "vercel.app", "pages.dev"])("is absent for an entry saved as the shared suffix %s", (site) => {
    expect(fillPurpose(site, `https://a.${site}`)).toBeUndefined();
    expect(fillPurpose(site, `https://${site}`)).toBeUndefined();
  });

  // `siteOf` bu hostlarda ota domenni beradi, lekin sahifa boshqa ijarachiniki.
  it.each([
    ["amazonaws.com", "https://bucket.s3.amazonaws.com"],
    ["amazonaws.com", "https://s3.amazonaws.com"],
    ["amazonaws.com", "https://BUCKET.S3.AmazonAWS.com"],
    ["amazonaws.com", "https://bucket.s3.amazonaws.com."],
    ["amazonaws.com", "https://s3.amazonaws.com."],
    ["amazonaws.com", "https://a_b.s3.amazonaws.com"],
    ["windows.net", "https://x.web.core.windows.net"],
    ["github.io", "https://a.github.io"],
    ["GitHub.IO", "https://a.github.io"],
  ])("is absent for a %s entry on the tenant page %s", (site, origin) => {
    expect(fillPurpose(site, origin)).toBeUndefined();
  });

  it.each(["", "not a url", "null", "https://other.com", "http://localhost."])(
    "is absent when the origin (%j) does not belong to the entry site",
    (origin) => {
      expect(fillPurpose("localhost", origin)).toBeUndefined();
      expect(fillPurpose("example.com", origin)).toBeUndefined();
    },
  );
});
