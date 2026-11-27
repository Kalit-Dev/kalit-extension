import { supportsFillConfirm } from "@/shared/api/device/protocol";
import { isSharedSuffixSite } from "@/shared/lib/domain";
import { describeError } from "@/shared/lib/errors";

export type FillConfirmBlock = "firmware" | "shared-host";

/** Nega "autofill tasdig'i" sozlamasini o'zgartirib bo'lmaydi (null = mumkin). `site` — yozuvning sayti. */
export function fillConfirmBlock(firmware: string | undefined, site: string): FillConfirmBlock | null {
  if (!supportsFillConfirm(firmware)) return "firmware";
  return isSharedSuffixSite(site) ? "shared-host" : null;
}

export interface FillConfirmInput {
  secret: boolean;
  block: FillConfirmBlock | null;
  /** Yozuvning hozirgi (jonli) holati; yangi yozuvda `true`. */
  stored: boolean;
  /** Foydalanuvchi tanlovi; checkbox'ga tegilmagan bo'lsa `null`. */
  choice: boolean | null;
}

/**
 * Checkbox holati. `checked` — saqlashda so'raladigan qiymat ham: tegilmagan yoki o'chiq checkbox saqlangan holatni
 * takrorlaydi, ya'ni hech narsa yuborilmaydi. Umumiy hostingda faqat tasdiqni qayta yoqish mumkin.
 */
export function fillConfirmState({ secret, block, stored, choice }: FillConfirmInput): { checked: boolean; disabled: boolean } {
  const disabled = secret || block === "firmware" || (block === "shared-host" && stored);
  return { disabled, checked: disabled ? stored : (choice ?? stored) };
}

/** Yangi veb yozuv parametri: faqat `false` yuboriladi (yo'q = tasdiq so'raladi). */
export function addFillConfirm(checked: boolean): { fillConfirm?: false } {
  return checked ? {} : { fillConfirm: false };
}

/**
 * Checkbox ostidagi izoh. Bloklash sababi faqat checkbox o'chirilgan (disabled) bo'lsa; yoqiq, belgilanmagan
 * checkbox (masalan, umumiy hostingdagi allaqachon o'chiq yozuv) — "tasdiqsiz" ogohlantirishi.
 */
export function fillConfirmNote({ block, checked, disabled }: { block: FillConfirmBlock | null; checked: boolean; disabled: boolean }): FillConfirmBlock | "off" | null {
  if (disabled) return block;
  return checked ? null : "off";
}

/** Oldingi qadam(lar) saqlangandan keyin keyingi qadam rad etildi. `reason` — asl xato. */
export class PartialSaveError extends Error {
  constructor(readonly reason: unknown) {
    super("PARTIAL_SAVE");
  }
}

/**
 * Saqlash xatosi matni: qisman saqlanganda boshqa o'zgarishlar saqlangani ham aytiladi. `planUpdates` da ikkinchi
 * qadam faqat tasdiqni o'chirish bo'ladi — rad etilgani shu.
 */
export function describeSaveError(e: unknown): string {
  if (e instanceof PartialSaveError) {
    return `${describeError(e.reason)}. Boshqa o'zgarishlar saqlandi, tasdiq sozlamasi o'zgarmadi.`;
  }
  return describeError(e);
}

/**
 * So'rovlarni ketma-ket yuboradi; forma yopilgan bo'lsa qolganlari yuborilmaydi (`false` qaytadi). Birinchi qadam
 * rad etilsa xato o'zgarishsiz uzatiladi; keyingisi rad etilsa — `PartialSaveError` (oldingilari saqlangan).
 */
export async function applySteps<S>(steps: readonly S[], isOpen: () => boolean, save: (step: S) => Promise<void>): Promise<boolean> {
  let saved = 0;
  for (const step of steps) {
    if (!isOpen()) return false;
    try {
      await save(step);
    } catch (e) {
      throw saved > 0 ? new PartialSaveError(e) : e;
    }
    saved++;
  }
  return true;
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
