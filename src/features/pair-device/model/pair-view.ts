import { supportsFillConfirm } from "@/shared/api/device/protocol";
import type { PairState } from "@/shared/api/engine/protocol";

/**
 * "connecting" ko'rinishi matni. Faqat GET_STATUS'dagi firmware versiyasidan kelib chiqadi (qurilma yuborgan
 * koddan yoki hodisadan emas): 1.4.0+ tugma bosilishini kutadi, 1.3.0 o'zi darhol ulaydi.
 */
export function pairingHint(firmware: string | null | undefined): "Qurilmada tugmani bosing" | "Ulanmoqda…" {
  return supportsFillConfirm(firmware) ? "Qurilmada tugmani bosing" : "Ulanmoqda…";
}

export type PairView = "idle" | "choosing" | "connecting" | "mismatch";

/**
 * Qaysi ko'rinish — engine'ning `pairState` (u tanlovni mahalliy kod bilan o'zi solishtiradi) va UI'ning `picked`
 * (shu urinishda tanlov qilindi) holati bo'yicha. Mos kelmasa — "mismatch" ogohlantirishi. Mos kelsa engine `idle`
 * ga qaytadi: pair() tugaguncha "connecting" (matni `pairingHint`).
 */
export function pairView(s: { pairState: PairState; choices: string[] | null; picked: boolean }): PairView {
  if (s.pairState === "mismatch") return "mismatch";
  if (s.pairState === "choosing" && s.choices) return "choosing";
  if (s.pairState === "idle" && s.picked) return "connecting";
  return "idle";
}
