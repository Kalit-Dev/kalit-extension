import { getDomain, parse } from "tldts";

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/** URL → registrable domain (eTLD+1). `accounts.google.com` → `google.com`. */
export function siteOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (!ALLOWED_PROTOCOLS.has(u.protocol)) return null;
    return getDomain(u.hostname) ?? u.hostname;
  } catch {
    return null;
  }
}

/**
 * Yozuv sayti o'zi umumiy hosting suffiksimi (`github.io`, `vercel.app`; PSL private bo'limi). Bunday yozuv istalgan
 * ijarachining subdomeniga mos keladi.
 */
export function isSharedSuffixSite(site: string): boolean {
  const { hostname, publicSuffix, isPrivate } = parse(site, { allowPrivateDomains: true });
  return isPrivate === true && publicSuffix === hostname;
}

/**
 * Autofill uchun GET_CREDENTIAL `purpose`. `site` — faqat saqlangan yozuvniki, sahifadan olinmaydi; `origin` faqat
 * cheklaydi. Sahifaning private suffikslarni hisobga olgan domeni ham `site` bo'lishi kerak: `bucket.s3.amazonaws.com`
 * `amazonaws.com` yozuviga mos kelsa ham boshqa ijarachiniki.
 */
export function fillPurpose(site: string, origin: string): "fill" | undefined {
  if (isSharedSuffixSite(site)) return undefined;
  try {
    const host = new URL(origin).hostname;
    return (getDomain(host, { allowPrivateDomains: true }) ?? host) === site ? "fill" : undefined;
  } catch {
    return undefined;
  }
}

/** Foydalanuvchi kiritgan manzil → origin. `example.com` → `https://example.com`. */
export function toOrigin(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    if (!ALLOWED_PROTOCOLS.has(u.protocol)) return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function faviconUrl(site: string, size = 32): string {
  const url = new URL(chrome.runtime.getURL("/_favicon/"));
  url.searchParams.set("pageUrl", `https://${site}`);
  url.searchParams.set("size", String(size));
  return url.toString();
}
