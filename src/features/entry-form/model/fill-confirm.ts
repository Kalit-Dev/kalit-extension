import { supportsFillConfirm } from "@/shared/api/device/protocol";
import { isSharedSuffixSite } from "@/shared/lib/domain";

export type FillConfirmBlock = "firmware" | "shared-host";

/** Nega "autofill tasdig'i" sozlamasini o'zgartirib bo'lmaydi (null = mumkin). `site` — yozuvning sayti. */
export function fillConfirmBlock(firmware: string | undefined, site: string): FillConfirmBlock | null {
  if (!supportsFillConfirm(firmware)) return "firmware";
  return isSharedSuffixSite(site) ? "shared-host" : null;
}

/**
 * Tahrirlashda ketma-ket yuboriladigan UPDATE'lar. Tasdiqni o'chirish alohida va oxirida ketadi: qurilma uni boshqa
 * maydon bilan birga qabul qilmaydi (INVALID_STATE). O'zgarmagan sozlama yuborilmaydi.
 */
export function planUpdates<P extends object>(patch: P, wasConfirm: boolean, wantsConfirm: boolean): (P | { fillConfirm: boolean })[] {
  const edits = Object.keys(patch).length > 0 ? [patch] : [];
  if (wasConfirm === wantsConfirm) return edits;
  return wantsConfirm ? [{ ...patch, fillConfirm: true }] : [...edits, { fillConfirm: false }];
}
