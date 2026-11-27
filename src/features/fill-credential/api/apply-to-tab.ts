import type { ApplyMessage, ApplyResult } from "@/shared/api/messages";

/**
 * Popup'dan faol tab'dagi login formasini to'ldirish. `origin` — ma'lumot olingan origin: tab'da endi boshqa
 * hujjat bo'lsa content script to'ldirmaydi va "NO_PAGE" bo'ladi.
 */
export async function applyToTab(tabId: number, origin: string, username: string, password: string): Promise<void> {
  const msg: ApplyMessage = { type: "kalit:apply", origin, username, password };
  let res: Partial<ApplyResult> | undefined;
  try {
    res = (await chrome.tabs.sendMessage(tabId, msg, { frameId: 0 })) as Partial<ApplyResult> | undefined;
  } catch {
    throw "NO_PAGE";
  }
  if (res?.ok !== true) throw "NO_PAGE";
}
