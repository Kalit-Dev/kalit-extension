import type { ApplyMessage, ApplyTotpMessage } from "@/shared/api/messages";

export interface ApplyTarget {
  credential(username: string, password: string): void;
  otp(code: string): void;
}

/**
 * Popup/hub → content script to'ldirish xabari. Ma'lumot `msg.origin` uchun olingan: sahifa (`origin`) boshqa
 * bo'lsa — bosishdan keyin boshqa hujjat yuklangan — hech narsa to'ldirilmaydi va `false` qaytadi.
 * `null` — bu to'ldirish xabari emas (javob berilmaydi).
 */
export function handleApply(raw: unknown, origin: string, target: ApplyTarget): boolean | null {
  const msg = raw as Partial<ApplyMessage> | Partial<ApplyTotpMessage> | null | undefined;
  if (!msg || typeof msg !== "object") return null;
  if (msg.type === "kalit:apply-totp") {
    if (msg.origin !== origin || typeof msg.code !== "string" || !/^\d{6}$/.test(msg.code)) return false;
    target.otp(msg.code);
    return true;
  }
  if (msg.type === "kalit:apply") {
    if (msg.origin !== origin || typeof msg.password !== "string") return false;
    target.credential(typeof msg.username === "string" ? msg.username : "", msg.password);
    return true;
  }
  return null;
}
