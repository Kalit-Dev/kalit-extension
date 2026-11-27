import type { ContentMessage, HubRequest, MatchItem } from "@/shared/api/messages";

/**
 * Menyu shuncha vaqt uzluksiz ko'rinib, siljishi haqida xabar kelmagan bo'lsagina bosish qabul qilinadi.
 * Siljishni aniqlash to'liq emas (spec'dagi qolgan xavf).
 */
export const ARM_MS = 500;

export type Verdict = "ok" | "wait" | "blocked";

/**
 * Clickjacking himoyasi: tugmasiz fill'da menyudagi bosish — foydalanuvchining yagona roziligi.
 * Birinchi ko'rinish hisobotigacha bosish e'tiborsiz qoldiriladi ("wait"); ko'rinmaydi degan hisobotdan keyin —
 * bloklangan. Ishonchsiz (sintetik) bosish doim bloklangan.
 */
export function createClickGuard() {
  let reported = false; // ko'rinish haqida kamida bitta hisobot kelganmi
  let since: number | null = null; // uzluksiz ko'rinish boshlangan payt
  return {
    setVisible(visible: boolean, now: number) {
      reported = true;
      if (!visible) since = null;
      else since ??= now;
    },
    moved(now: number) {
      if (since !== null) since = now;
    },
    verdict(now: number, trusted: boolean): Verdict {
      if (!trusted) return "blocked";
      if (since === null) return reported ? "blocked" : "wait";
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
 * `gatePick` "ok" deganidan keyin yuboriladigan hub so'rovi. `guarded: true` faqat tugmasiz fill tanlovida — ya'ni
 * guard tekshiruvidan o'tgan bosishda; hub tugmasiz fill'ni faqat shunda so'raydi.
 */
export function pickRequest(entry: MatchItem, otp: boolean): HubRequest {
  if (otp) return { type: "kalit:totp", id: entry.id };
  return entry.fillConfirm === false ? { type: "kalit:fill", id: entry.id, guarded: true } : { type: "kalit:fill", id: entry.id };
}

/**
 * Iframe ichida: `element` ko'rinishini va ota oynadan "moved" xabarini guard'ga ulaydi.
 * `element` va uning ota elementlarida transform/opacity/filter/animatsiya bo'lmasin — aks holda
 * Chrome uni doim ko'rinmayapti deb hisoblaydi.
 * IntersectionObserver yoki `isVisible` qo'llanmasa guard "ko'rinmaydi" deb xabar oladi va bloklangan qoladi.
 * Ota oyna xabari faqat bloklaydi.
 */
export function watchClickGuard(guard: ClickGuard, element: Element, win: Window): () => void {
  if (typeof IntersectionObserver === "undefined") {
    guard.setVisible(false, performance.now());
    return () => {};
  }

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
