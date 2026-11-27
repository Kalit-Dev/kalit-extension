import { ChevronRight, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmWait } from "@/entities/device";
import { Logo } from "@/shared/ui/logo";
import { CONFIRM_TIMEOUT_MS } from "@/shared/api/device/protocol";
import { describeError } from "@/shared/lib/errors";
import type { HubResult, MatchesResponse, MatchItem } from "@/shared/api/messages";
import { closeOverlay, hub } from "@/shared/api/overlay-bridge";
import { createClickGuard, gatePick, pickRequest, watchClickGuard } from "../model/click-guard";
import { SILENT_WAIT_DELAY_MS, withDelayedWait } from "../model/delayed-wait";

const BLOCKED_MESSAGE = "Menyu to'liq ko'rinmayapti. Kalit panelidagi \"To'ldirish\" tugmasini bosing.";

type View =
  | { kind: "loading" }
  | { kind: "ready"; data: MatchesResponse }
  | { kind: "waiting"; entry: MatchItem; expiresAt: number }
  | { kind: "error"; message: string };

/** `otp`: sahifada 2FA kodi maydoni — faqat TOTP'li yozuvlar, tanlansa kod to'ldiriladi. */
export function InlineMenu({ otp = false }: { otp?: boolean }) {
  const [view, setView] = useState<View>({ kind: "loading" });

  useEffect(() => {
    hub<MatchesResponse>({ type: "kalit:matches" })
      .then((data) => setView({ kind: "ready", data }))
      .catch((e: unknown) => setView({ kind: "error", message: describeError(e) }));
  }, []);

  // Gate shu iframe ichida: overlay.html web-accessible, uni sahifa o'zi ham iframe'ga joylashi mumkin.
  const root = useRef<HTMLDivElement>(null);
  const [guard] = useState(createClickGuard);
  useEffect(() => watchClickGuard(guard, root.current!, window), [guard]);

  // Ro'yxat chiqqanda tugmalar kursor ostida paydo bo'lishi mumkin — muddat qaytadan sanaladi.
  useEffect(() => {
    if (view.kind === "ready") guard.moved(performance.now());
  }, [guard, view.kind]);

  /** Tugmasiz fill'da ro'yxat bir muddat ko'rinib turadi: ikkinchi bosish ikkinchi so'rov yubormasin. */
  const busy = useRef(false);

  const pick = async (entry: MatchItem, trusted: boolean) => {
    if (busy.current) return;
    const verdict = gatePick(guard, entry, otp, performance.now(), trusted);
    if (verdict === "wait") return;
    if (verdict === "blocked") return setView({ kind: "error", message: BLOCKED_MESSAGE });
    busy.current = true;
    // `expiresAt` bosish paytidan: qurilma taymeri so'rov bilan boshlanadi, ekran kechroq chiqsa ham.
    const waiting: View = { kind: "waiting", entry, expiresAt: Date.now() + CONFIRM_TIMEOUT_MS };
    const showWait = () => setView(waiting);
    const silent = !otp && entry.fillConfirm === false;
    if (!silent) showWait();
    try {
      // Hub tugmasiz fill'ni faqat `guarded` so'rovda beradi. U baribir tugma so'rasa, kutish ekrani kechikib chiqadi.
      const request = hub<HubResult>(pickRequest(entry, otp));
      await (silent ? withDelayedWait(request, showWait, SILENT_WAIT_DELAY_MS) : request);
      closeOverlay();
    } catch (e) {
      setView({ kind: "error", message: describeError(e) });
    } finally {
      busy.current = false;
    }
  };

  return (
    // Kuzatiladigan tashqi element: unda animatsiya/transform/opacity bo'lmasin (watchClickGuard'ga qarang).
    <div ref={root}>
      <div className="overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-top-1 duration-150">
        {view.kind === "waiting" ? (
          <ConfirmWait subtitle={view.entry.username} expiresAt={view.expiresAt} />
        ) : (
          <>
            <div className="flex items-center gap-2 border-b px-3 py-2">
              <Logo className="size-5 rounded" />
              <span className="text-xs font-medium">Kalit</span>
              {view.kind === "ready" && view.data.site && (
                <span className="truncate text-xs text-muted-foreground">· {view.data.site}</span>
              )}
            </div>

            {view.kind === "loading" && <div className="h-12" />}

            {view.kind === "error" && <Notice text={view.message} />}

            {view.kind === "ready" && view.data.state !== "unlocked" && (
              <Notice icon text="Kalit qulflangan — paneldan master parol bilan oching" />
            )}

            {view.kind === "ready" && view.data.state === "unlocked" && (
              // Balandlik chegarasi: iframe 480px dan oshmaydi, kesilgan menyu esa "to'liq ko'rinmaydi".
              <ul className="grid max-h-100 overflow-y-auto p-1">
                {(otp ? view.data.entries.filter((e) => e.hasTotp) : view.data.entries).map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={(event) => pick(e, event.nativeEvent.isTrusted)}
                      className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold uppercase">
                        {e.username.charAt(0)}
                      </span>
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate text-sm">{e.username}</span>
                        {e.title && <span className="truncate text-xs text-muted-foreground">{e.title}</span>}
                      </span>
                      {otp && <span className="shrink-0 text-xs text-muted-foreground">Kodni to'ldirish</span>}
                      {otp ? <ShieldCheck className="size-4 text-muted-foreground" /> : null}
                      <ChevronRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Notice({ text, icon }: { text: string; icon?: boolean }) {
  return (
    <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
      {icon && <Lock className="size-3.5 shrink-0" />}
      {text}
    </div>
  );
}
