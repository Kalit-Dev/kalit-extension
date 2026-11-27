import { Fingerprint } from "lucide-react";
import { Progress } from "@/shared/ui/progress";
import type { ConfirmAction } from "@/shared/api/device/protocol";
import { useCountdown } from "@/shared/lib/hooks/use-countdown";
import { confirmView } from "../model/confirm-view";
import { useDevice } from "../model/store";

const TITLES: Record<ConfirmAction, string> = {
  pair: "Kompyuterni ulash",
  fill: "Parolni berish",
  save: "Parolni saqlash",
  delete: "Yozuvni o'chirish",
  master: "Master parolni almashtirish",
  update: "Yozuvni yangilash",
  revoke: "Hostni bekor qilish",
  reveal: "Maxfiy parolni ko'rsatish",
  import: "Importni tasdiqlash",
  export: "Zaxira nusxani tasdiqlang",
  restore: "Tiklashni tasdiqlang",
  totp: "2FA kodini ko'rsatish",
  unconfirm: "Tasdiqni o'chirish",
};

/** Qurilma tugma bosilishini kutayotganda butun panel ustida ko'rinadi. */
export function ConfirmOverlay({ centered = false }: { centered?: boolean }) {
  // "pair" va qurilma yuborgan `code` overlay'ga hech qachon chiqmaydi (confirmView).
  const pending = confirmView(useDevice((s) => s.pending));
  const remaining = useCountdown(pending?.expiresAt);

  if (!pending) return null;
  const progress = (remaining / pending.timeoutMs) * 100;

  return (
    // Ochiq dialoglar (z-50, body'ga portal) ustida turadi. Modal dialog body'da `pointer-events: none` qo'yadi
    // (shuning uchun `auto`) va tashqaridagi bosishda yopiladi: pointerdown document'ga yetib bormaydi.
    <div
      role="alertdialog"
      aria-live="assertive"
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto fixed inset-0 z-[60] flex bg-background/70 backdrop-blur-sm animate-in fade-in-0 duration-200 ${centered ? "items-center justify-center" : "items-end"}`}
    >
      <div
        className={`m-3 grid w-full animate-in gap-4 rounded-xl border bg-card p-5 shadow-lg duration-200 fade-in-0 ${centered ? "max-w-md zoom-in-95" : "slide-in-from-bottom-4"}`}
      >
        <div className="flex items-center gap-3">
          <span className="relative grid size-10 place-items-center rounded-full bg-primary/10">
            <span className="absolute inset-0 rounded-full bg-primary/10" />
            <Fingerprint className="size-5" />
          </span>
          <div className="grid">
            <p className="text-sm font-medium">{TITLES[pending.action]}</p>
            <p className="text-xs text-muted-foreground">Qurilmada tasdiqlang</p>
          </div>
        </div>

        <div className="grid gap-0.5 rounded-lg bg-muted px-3 py-2.5">
          <span className="truncate text-sm font-medium">{pending.site}</span>
          <span className="truncate text-xs text-muted-foreground">{pending.username}</span>
        </div>

        <div className="grid gap-2">
          <Progress value={progress} />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Bosing — tasdiqlash · 3 s ushlang — rad etish</span>
            <span className="tabular-nums">{Math.ceil(remaining / 1000)} s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
