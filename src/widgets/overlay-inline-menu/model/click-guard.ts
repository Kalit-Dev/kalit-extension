import type { ContentMessage, MatchItem } from "@/shared/api/messages";

/**
 * Menyu shuncha vaqt uzluksiz ko'rinib, siljishi haqida xabar kelmagan bo'lsagina bosish qabul qilinadi.
 * Siljishni aniqlash to'liq emas (spec'dagi qolgan xavf).
 */
export const ARM_MS = 500;

export type Verdict = "ok" | "wait" | "blocked";

/**
 * Clickjacking himoyasi: tugmasiz fill'da menyudagi bosish — foydalanuvchining yagona roziligi.
 * Boshlang'ich holat — bloklangan.
 */
export function createClickGuard() {
  let since: number | null = null; // uzluksiz ko'rinish boshlangan payt
  return {
    setVisible(visible: boolean, now: number) {
      if (!visible) since = null;
      else since ??= now;
    },
    moved(now: number) {
      if (since !== null) since = now;
    },
    verdict(now: number, trusted: boolean): Verdict {
      if (!trusted || since === null) return "blocked";
      return now - since >= ARM_MS ? "ok" : "wait";
    },
  };
}

export type ClickGuard = ReturnType<typeof createClickGuard>;

/** Tekshiruv faqat tugmasiz fill'ga tegishli: qolganlarini qurilma tugmasi himoya qiladi yoki ular kod to'ldiradi. */
export function gatePick(
  guard: ClickGuard,
  entry: MatchItem,
  otp: boolean,
  now: number,
  trusted: boolean,
): Verdict {
  return !otp && entry.fillConfirm === false ? guard.verdict(now, trusted) : "ok";
}

/**
 * Iframe ichida: `element` ko'rinishini va ota oynadan "moved" xabarini guard'ga ulaydi.
 * `element` va uning ota elementlarida transform/opacity/filter/animatsiya bo'lmasin — aks holda
 * Chrome uni doim ko'rinmayapti deb hisoblaydi.
 * `isVisible` qo'llanmasa guard bloklangan qoladi. Ota oyna xabari faqat bloklaydi.
 */
export function watchClickGuard(guard: ClickGuard, element: Element, win: Window): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};

  // `trackVisibility`, `delay`, `isVisible` — IntersectionObserver v2, TypeScript DOM tiplarida yo'q.
  const options = { threshold: [1], trackVisibility: true, delay: 100 };
  const observer = new IntersectionObserver((entries) => {
    const last = entries[entries.length - 1] as (IntersectionObserverEntry & { isVisible?: boolean }) | undefined;
    if (!last) return;
    // Qisman kesilgan menyu ham rad etiladi.
    guard.setVisible(last.isVisible === true && last.intersectionRatio >= 1, performance.now());
  }, options);

  const onMessage = (e: MessageEvent<Partial<ContentMessage> | null>) => {
    if (e.source !== win.parent || e.data?.source !== "kalit-content" || e.data.type !== "moved") return;
    guard.moved(performance.now());
  };

  win.addEventListener("message", onMessage);
  observer.observe(element);
  return () => {
    observer.disconnect();
    win.removeEventListener("message", onMessage);
    guard.setVisible(false, performance.now());
  };
}
