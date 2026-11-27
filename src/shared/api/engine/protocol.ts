import type { ConfirmInfo, EntryMeta, Status } from "@/shared/api/device/protocol";
import type { TransportKind } from "@/shared/api/device/transport";

/**
 * Engine (offscreen hujjat) <-> popup shartnomasi.
 * Engine qurilma ulanishi, Noise sessiyasi va hub'ning egasi; popup faqat UI.
 */
export type Phase = "disconnected" | "connecting" | "pairing" | "factory" | "locked" | "unlocked";

/**
 * v0.11 ulash oqimi bosqichi (engine'ning o'z bilimi; qurilma hodisalariga ishonilmaydi):
 * choosing — kod tanlovi; mismatch — tanlov mos kelmadi / "hech biri" (qayta urinishgacha saqlanadi).
 * Mos tanlovdan keyin holat `idle` ga qaytadi (1.4.0+ tugma bosqichi uchun alohida engine holati yo'q).
 */
export type PairState = "idle" | "choosing" | "mismatch";

export interface PendingConfirm extends ConfirmInfo {
  expiresAt: number;
}

/** Popup ko'zgusi: faqat serializatsiya qilinadigan holat (parollar yo'q). */
export interface EngineSnapshot {
  kind: TransportKind | null;
  phase: Phase;
  status: Status | null;
  entries: EntryMeta[];
  pending: PendingConfirm | null;
  /** v0.11: kod tanlovi variantlari (3 ta, biri haqiqiy) yoki null. Haqiqiy kodning o'zi bu yerda yo'q. */
  pairChoices: string[] | null;
  /** v0.11: ulash bosqichi. Haqiqiy kod yo'q — faqat bosqich nomi. */
  pairState: PairState;
}

export const ENGINE_OPS = [
  "getState",
  "connect",
  "disconnect",
  "refresh",
  "pair",
  "pairChoose",
  "onboard",
  "unlock",
  "lock",
  "lockIfUnlocked",
  "getCredential",
  "revealSecret",
  "getNote",
  "getTotp",
  "auditPasswords",
  "addEntry",
  "deleteEntry",
  "importBegin",
  "importEnd",
  "exportBegin",
  "exportGet",
  "exportEnd",
  "restoreBegin",
  "restoreEntry",
  "restoreEnd",
  "changeMaster",
  "updateEntry",
  "listHosts",
  "revokeHost",
  "forgetDevice",
] as const;
export type EngineOp = (typeof ENGINE_OPS)[number];

export interface EngineRequest {
  target: "engine";
  op: EngineOp;
  args: unknown[];
}

export type EngineReply =
  | { ok: true; value: unknown; state: EngineSnapshot }
  | { ok: false; code: string; detail?: string; state: EngineSnapshot };

export const STATE_EVENT = "engine:state";
export interface StateEvent {
  type: typeof STATE_EVENT;
  state: EngineSnapshot;
}

export const isEngineRequest = (m: unknown): m is EngineRequest =>
  typeof m === "object" &&
  m !== null &&
  (m as EngineRequest).target === "engine" &&
  (ENGINE_OPS as readonly string[]).includes((m as EngineRequest).op) &&
  Array.isArray((m as EngineRequest).args);

/** extension sahifasi -> background */
export type BackgroundRequest =
  | { type: "bg:ensure-engine" }
  /** `origin` — ma'lumot olingan origin: content script boshqa origin'dagi hujjatga to'ldirmaydi. */
  | { type: "bg:apply"; tabId: number; origin: string; username: string; password: string }
  | { type: "bg:apply-totp"; tabId: number; origin: string; code: string };

/** background -> engine */
export interface TabRemovedEvent {
  type: "bg:tab-removed";
  tabId: number;
}
