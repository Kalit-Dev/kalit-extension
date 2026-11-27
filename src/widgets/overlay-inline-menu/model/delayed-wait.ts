/** Tugmasiz fill shu muddatdan tez tugasa, "qurilmada tasdiqlang" ekrani umuman ko'rsatilmaydi. */
export const SILENT_WAIT_DELAY_MS = 600;

/** `request` `delayMs` dan uzoq davom etsagina `showWait` chaqiriladi (qurilma baribir tugma so'ragan bo'lishi mumkin). */
export async function withDelayedWait<T>(request: Promise<T>, showWait: () => void, delayMs: number): Promise<T> {
  const timer = setTimeout(showWait, delayMs);
  try {
    return await request;
  } finally {
    clearTimeout(timer);
  }
}
