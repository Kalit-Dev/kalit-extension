# Autofill tasdig'ini yozuv bo'yicha o'chirish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Har bir veb yozuvda autofill tasdig'ini o'chirish imkoni (default: so'raladi), pairing'ga tugma bosqichi bilan.

**Architecture:** Belgi qurilmadagi shifrlangan yozuvda saqlanadi, qarorni faqat firmware qabul qiladi. Extension `GET_CREDENTIAL`ga `purpose: "fill"` qo'shadi (protokol v0.12) va sozlamani yozuv formasida ko'rsatadi. Avval firmware (Task 1–5), keyin extension (Task 6–11).

**Tech Stack:** C++17, PlatformIO, Unity (firmware); TypeScript, React, zod, Vitest, Chrome MV3 (extension).

**Spec:** `kalit-extension/docs/superpowers/specs/2026-11-27-fill-confirm-toggle-design.md`

Yo'llar: `FW/` = `/Users/anonym/Projects/kalit/kalit-firmware/`, `EXT/` = `/Users/anonym/Projects/kalit/kalit-extension/`.

## Global Constraints

- Firmware `1.4.0` (`kFirmware`), mock `mock-1.4.0`. Pairing uchun minimal firmware `1.3.0` bo'lib qoladi.
- Fail-safe: yo'q maydon, eski yozuv, eski extension = tasdiq so'raladi.
- Wire: `fillConfirm` (bool), `purpose: "fill"`, `ConfirmAction` `"unconfirm"`. `EntryMeta.fillConfirm` faqat `false` bo'lsa yuboriladi.
- Tugmasiz fill'lar orasi kamida `3000` ms; signal xabari ~3 s; menyu arming `500` ms.
- Pairing tugmasi: `timeoutMs` 10000, 500 ms guard, `CONFIRM_PENDING` `phase`siz.
- Tugmasiz bo'ladigan yagona buyruq — `GET_CREDENTIAL`.
- UI va qurilma matnlari o'zbekcha (lotin); izohlar mavjud kod uslubida.
- Extension FSD qoidalari (`src/fsd.test.ts`) buzilmaydi. Yangi dependency yo'q.
- Ikkala repo'da ish `feat/fill-confirm-toggle` branch'ida. Flash, reliz, versiya paketlash yo'q.

## Review Focus

1. Eski firmware (1.3.0) + yangi extension: checkbox disabled, fill va pairing avvalgidek ishlaydi (Task 6, 9).
2. Parol o'zgartirish + belgini olib tashlash, ikkinchi so'rov rad etilsa: birinchisi saqlangan, xato ko'rinadi, qayta urinishda o'chirish alohida ketadi (Task 9).
3. Ko'p bosqichli login'da 3 s ichida ikkinchi fill: qurilma tugma so'raydi, inline menu kutish ekranini ko'rsatadi (Task 8).
4. Yangilanishdan keyin mavjud yozuvlar: hammasi tasdiqli, format o'zgarmagan (Task 2).
5. Allaqachon tasdiqsiz yozuvda nom tahriri: belgi saqlanadi, bitta oddiy `update` tasdig'i (Task 3).

---

### Task 1: Firmware — pairing tugma bosqichi

**Files:**
- Modify: `FW/lib/kalit_core/device.cpp` (`finish_pair`, izohi bilan), `FW/lib/kalit_hal/hal.h` (`Display::ask` izohi), `FW/lib/kalit_core/confirm.h` (izoh), `FW/lib/kalit_esp32/oled_display.cpp` (`ask`)
- Test: `FW/test/support/test_host.h`, `FW/test/test_device/test_device.cpp`

**Interfaces:**
- Produces: `PAIR_VERIFY{match:true}` kadr tartibi: `PAIR_VERIFY {}` javobi, `CONFIRM_PENDING{action:"pair",code,timeoutMs:10000}`, `CONFIRM_DONE`, `PAIR_HOST` natijasi. Test helper: `pair_host(rig, host, match = true, verify_out = nullptr, Press button = Press::Short)`; `Press::None` = bosilmaydi.

- [ ] **Step 0:** `git -C /Users/anonym/Projects/kalit/kalit-firmware switch -c feat/fill-confirm-toggle`
- [ ] **Step 1: Failing test.** `pair_host` helper `match` bo'lsa `PAIR_VERIFY`dan oldin `rig.press_after(600, button)` qiladi. `test_pair_verify_true_pins_host_immediately_and_replies_in_order` → `test_pair_verify_true_waits_for_button_and_replies_in_order`:

```cpp
rig.press_after(600, Press::Short);
Reply v = pair_verify(rig, host, true, &f);
TEST_ASSERT_TRUE(rig.clock.t - t0 >= 600);
TEST_ASSERT_EQUAL(4, f.size());
TEST_ASSERT_EQUAL(0, index_of_response(f, v.response.get("i")->u));
TEST_ASSERT_EQUAL_STRING("CONFIRM_PENDING", f[1].get("ev")->s.c_str());
TEST_ASSERT_EQUAL(3, f[1].get("d")->m.size());  // action, code, timeoutMs; phase yo'q
TEST_ASSERT_EQUAL_UINT64(10000, f[1].get("d")->get("timeoutMs")->u);
TEST_ASSERT_EQUAL_STRING("CONFIRM_DONE", f[2].get("ev")->s.c_str());
TEST_ASSERT_EQUAL(3, index_of_response(f, pid));
TEST_ASSERT_EQUAL_STRING("notice:Ulandi", rig.display.events.back().c_str());
```

Yangi testlar: `test_pair_button_long_press_rejects_and_does_not_pin` (`Press::Long` → `USER_REJECTED`, `hostTrusted == false`), `test_pair_button_timeout_does_not_pin` (`Press::None` → `TIMEOUT`), `test_pair_press_inside_guard_is_ignored` (`press_after(100, Short)` → `TIMEOUT`). `test_fifth_host_evicts_the_oldest`ga: `Press::Long` bilan rad etilgan 6-host 1-hostni chiqarmaydi. `test_pair_host_match_true_emits_verify_then_done_only` va boshqa hodisa sanaydigan testlarni yangi tartibga moslang.
- [ ] **Step 2:** `pio test -e native -f test_device` — FAIL.
- [ ] **Step 3:** `finish_pair`da `match && same_conn` bo'lsa: avval `respond_empty(verify_id)`, so'ng `confirm("pair", nullptr, nullptr, sas_)`; `Accept` bo'lmasa `pair_key_`ni nolga yozib `respond_error(host_id, confirm_err(c))`; aks holda eviction + saqlash, `show_notice("Ulandi", Notice::Ok)`, `respond_empty(host_id)`. `confirm_err` `finish_pair`dan oldin e'lon qilingan bo'lsin. OLED: `"pair"` sarlavhasi `YANGI KOMPYUTER`. "Tugma bosqichi yo'q" izohlarini yangilang.
- [ ] **Step 4:** `pio test -e native && pio test -e native_mono` — PASS.
- [ ] **Step 5:** Commit `feat(pairing): require a button press to pin a new host`.

### Task 2: Firmware — belgini vault'da saqlash

**Files:**
- Modify: `FW/lib/kalit_core/vault.h`, `FW/lib/kalit_core/vault.cpp`
- Test: `FW/test/test_vault/test_vault.cpp`

**Interfaces:**
- Produces (teskari nom: nol qiymat = tasdiqli): `EntryMeta::no_fill_confirm` (bool); `AddParams::no_fill_confirm = false`; `UpdateParams::has_fill_confirm = false`, `UpdateParams::fill_confirm = true`.

- [ ] **Step 1: Failing tests:**
  - `test_fill_confirm_defaults_on_and_legacy_records_require_it`: oddiy `add` va mavjud legacy yozuv → `no_fill_confirm == false`.
  - `test_unflagged_record_bytes_unchanged`: belgisiz yozuv blob uzunligi o'zgarishdan oldingi formulaga teng (eslatma/TOTP yo'q holat).
  - `test_fill_confirm_flag_survives_reboot_change_master_and_update`: 4 kombinatsiya (eslatma bor/yo'q × TOTP bor/yo'q); `lock`/`unlock`, `change_master`, nomni `update` qilgandan keyin `true` qoladi; `fill_confirm = true` bilan update → `false`.
  - `test_fill_confirm_rules`: secret + `no_fill_confirm` → `check_add == Err::InvalidState`; secret update `fill_confirm=false` → `InvalidState`; yoqiq yozuvda `fill_confirm=false` + `title` → `InvalidState`; faqat `has_fill_confirm` → `Ok`; allaqachon o'chiq yozuvda `fill_confirm=false` + `title` → `Ok`.
- [ ] **Step 2:** `pio test -e native -f test_vault` — FAIL.
- [ ] **Step 3:** Format: TOTP'dan keyin ixtiyoriy bayroq bayti `0x01`. Yozishda: eslatma uzunligi `nn>0 || totp_len>0 || flag` bo'lsa; TOTP uzunlik bayti `totp_len>0 || flag` bo'lsa; bayroq bayti faqat `flag`. O'qishda: TOTP uzunligi `0` faqat ortidan bayroq bayti kelsa yaroqli; ortiqcha bayt faqat bitta va qiymati `1`, aks holda yozuv rad. `kBlobMax`ga +1. `check_update`: "o'chirish" = `has_fill_confirm && !fill_confirm && !cur->no_fill_confirm`.
- [ ] **Step 4:** `pio test -e native && pio test -e native_mono` — PASS.
- [ ] **Step 5:** Commit `feat(vault): per-entry fill confirmation flag`.

### Task 3: Firmware — protokol maydonlari va `unconfirm`

**Files:**
- Modify: `FW/lib/kalit_core/cbor.{h,cpp}`, `FW/lib/kalit_core/device.cpp` (`write_meta`, `ADD_ENTRY`, `UPDATE_ENTRY`), `FW/lib/kalit_esp32/oled_display.cpp`
- Test: `FW/test/test_device/test_device.cpp`, `FW/test/test_codec/test_codec.cpp`

**Interfaces:**
- Consumes: Task 2 maydonlari.
- Produces: `Request::{has_fill_confirm, fill_confirm}` (bool), `Request::purpose` (Str).

- [ ] **Step 1: Failing tests:**
  - codec: `fillConfirm` bool va `purpose` text o'qiladi; `fillConfirm` uint bo'lsa `parse_request == false`.
  - `test_meta_carries_fill_confirm_only_when_off`.
  - `test_add_with_confirm_off_asks_unconfirm`: `CONFIRM_PENDING.action == "unconfirm"`, sayt+login; rad etilsa yozuv yo'q.
  - `test_update_disable_asks_unconfirm_with_stored_login`; birga `username` yuborilsa `INVALID_STATE` va `CONFIRM_PENDING` yo'q; yozuv o'zgarmagan.
  - `test_update_reenable_and_title_edit_use_plain_update` (Review Focus 5).
  - `test_import_session_rejects_fill_confirm_off`: `INVALID_STATE`, sessiya soni sarflanmaydi.
  - `test_list_page_fits_with_all_flags`: 16 ta maksimal meta'li, eslatma+TOTP+belgi bilan yozuv → `LIST` `ok`.
- [ ] **Step 2:** `pio test -e native` — FAIL.
- [ ] **Step 3:** Implement. `ADD_ENTRY` `a.no_fill_confirm = r.has_fill_confirm && !r.fill_confirm`; import sessiyasida shu holat → `Err::InvalidState`; tasdiq action `"unconfirm"` yoki `"save"`. `UPDATE_ENTRY`: `check_update` o'tgach, o'chirish bo'lsa `"unconfirm"` + `cur.username`. OLED `"unconfirm"` sarlavhasi `TASDIQSIZ QILISH`. LIST kadrga sig'masa `kListPage` emas, avval `KALIT_MAX_FRAME` byudjetini hisoblab xabar bering.
- [ ] **Step 4:** `pio test -e native && pio test -e native_mono` — PASS.
- [ ] **Step 5:** Commit `feat(protocol): fillConfirm field and unconfirm screen (v0.12)`.

### Task 4: Firmware — tugmasiz fill va signal

**Files:**
- Modify: `FW/lib/kalit_hal/hal.h`, `FW/lib/kalit_core/device.{h,cpp}`, `FW/lib/kalit_core/confirm.h` (konstantalar), `FW/lib/kalit_esp32/{esp32_hal,oled_display}.{h,cpp}`
- Test: `FW/test/support/fakes.h`, `FW/test/test_device/test_device.cpp`

**Interfaces:**
- Produces: `virtual void Display::autofill(const char* site, const char* username)` (default: `notice(site)`); `virtual void Buzzer::chirp()` (default: bo'sh); `constexpr uint32_t kSilentFillGapMs = 3000, kSilentNoticeMs = 3000;`; `kFirmware = "1.4.0"`. `FakeDisplay` `"autofill:<site>|<user>"` yozadi; `FakeBuzzer::silent_chirps`.

- [ ] **Step 1: Failing tests:**
  - `test_silent_fill_returns_credential_without_confirm_and_signals`: `events.size() == 0`, parol to'g'ri, display oxirgi hodisasi `autofill:example.com|ali`, `silent_chirps == 1`, LED o'chiq holatda qoladi.
  - `test_silent_fill_requires_every_condition`: har biri alohida → `CONFIRM_PENDING` action `"fill"`: belgi yoqiq; `purpose` yo'q; `purpose:"reveal"`. Domen mos emas → `ORIGIN_MISMATCH`; qulflangan → `LOCKED`; ishonchsiz host → `NOT_TRUSTED`.
  - `test_second_silent_fill_within_3s_asks_button`: darhol ikkinchisi tasdiqli; `clock.t += 3000` dan keyin yana tugmasiz; qayta ulanish oraliqni nolga tushirmaydi.
  - `test_silent_notice_clears_after_3s`: 2999 ms'da `idle` yo'q, 3000 dan keyin bor.
- [ ] **Step 2:** `pio test -e native -f test_device` — FAIL.
- [ ] **Step 3:** `GET_CREDENTIAL`: `silent = m.no_fill_confirm && r.purpose.eq("fill") && (!silent_used_ || clock_.ms() - silent_at_ >= kSilentFillGapMs)`. Javob yuborilib bufer tozalangach signal: LED yoq, `chirp()`, LED o'chir, `autofill(...)`, `notice_until_` = hozir + `kSilentNoticeMs` (0 bo'lsa 1). `GpioBuzzer::chirp` ~80 ms. OLED `autofill`: sarlavha `AVTO TO'LDIRISH`, sayt 2 qatorgacha, login; `fit_text` ishlatiladi.
- [ ] **Step 4:** `pio test -e native && pio test -e native_mono && pio run -e native_app && pio run -e esp32dev && pio run -e esp32c3` — hammasi muvaffaqiyatli.
- [ ] **Step 5:** Commit `feat: button-free fill with on-device signal (fw 1.4.0)`.

### Task 5: Firmware — zaxira va hujjat

**Files:**
- Modify: `FW/lib/kalit_core/cbor.{h,cpp}` (`BackupRecord`), `FW/lib/kalit_core/device.cpp` (`EXPORT_GET`, `RESTORE_ENTRY`), `FW/README.md`
- Test: `FW/test/test_device/test_device.cpp`, `FW/test/test_codec/test_codec.cpp`

**Interfaces:**
- Produces: zaxira yozuvida ixtiyoriy `"c": 0` (uint); `BackupRecord::{has_c, c}`.

- [ ] **Step 1: Failing tests:** parser 5..8 kalit qabul qiladi, `c != 0` yoki takror `c` → false; `test_roundtrip_preserves_fill_confirm` (belgili va belgisiz yozuv, eslatma+TOTP bilan maksimal o'lcham); belgisiz yozuv blob'ida `"c"` yo'q; secret + `c:0` → `RESTORE_ENTRY` `INVALID_STATE`.
- [ ] **Step 2:** `pio test -e native` — FAIL.
- [ ] **Step 3:** Implement; bufer o'lchamlari (`g_plain`, `g_blob`) yangi maydonni sig'dirishini tekshiring. README: tugmasiz fill, pairing tugmasi, downgrade ogohlantirishi: "Eski firmware'ga qaytishdan oldin barcha yozuvlarda tasdiqni qayta yoqing, aks holda ro'yxat, zaxira, master parolni almashtirish va audit buziladi."
- [ ] **Step 4:** `pio test -e native && pio test -e native_mono && pio run -e native_app` — PASS.
- [ ] **Step 5:** Commit `feat(backup): keep fill confirmation flag; docs`.

### Task 6: Extension — pairing tugma bosqichi

**Files:**
- Modify: `EXT/src/shared/api/device/{protocol,client,mock-transport}.ts`, `EXT/src/features/pair-device/ui/pair-device.tsx`, `EXT/src/features/pair-device/model/pair-view.ts`, `EXT/src/app/engine/device-store.ts` (izohlar)
- Test: `client.test.ts`, `mock-transport.test.ts`, `protocol.test.ts`, `pair-view.test.ts`, `device-store.test.ts`

**Interfaces:**
- Produces: `FILL_CONFIRM_MIN_FIRMWARE: readonly [1,4,0]`; `supportsFillConfirm(firmware: string | null | undefined): boolean` (`supportsPairVerify` bilan umumiy versiya solishtiruvi); `pairingHint(firmware): "Qurilmada tugmani bosing" | "Ulanmoqda…"` `pair-view.ts`da.

- [ ] **Step 0:** `git -C /Users/anonym/Projects/kalit/kalit-extension switch -c feat/fill-confirm-toggle`; spec va rejani commit qiling `docs: fill confirmation toggle design and plan`.
- [ ] **Step 1: Failing tests:** `supportsFillConfirm`: `"1.4.0"`, `"mock-1.4.0"`, `"2.0.0"` → true; `"1.3.9"`, `""`, `undefined` → false. `pairingHint("1.4.0") === "Qurilmada tugmani bosing"`, `pairingHint("1.3.0") === "Ulanmoqda…"`. Mock (default): to'g'ri tanlovdan keyin phase'siz `CONFIRM_PENDING{action:"pair"}`; `press("long")` → `USER_REJECTED`, `hostTrusted false`; `press("short")` → trusted. Mock `firmware:"mock-1.3.0"` → tugmasiz pin. Client: vi fake timers bilan `PAIR_HOST` 39 s da hali timeout emas. `device-store`: button bosqichida `pending === null`; "no button phase" testini yangilang.
- [ ] **Step 2:** `pnpm vitest run src/shared/api/device src/features/pair-device src/app/engine` — FAIL.
- [ ] **Step 3:** Mock `FIRMWARE = "mock-1.4.0"`, `supportsFillConfirm(this.firmware)` bo'lsa `match` dan keyin `PAIR_VERIFY` javobi → mavjud `confirm({action:"pair", code})`. `PAIR_HOST` timeout: `PAIR_VERIFY_TIMEOUT_MS + CONFIRM_TIMEOUT_MS + 2_000`. `pair-device.tsx` "connecting" matni `pairingHint(status?.firmware)`; komponent izohi va mismatch matni yangi oqimga mos.
- [ ] **Step 4:** `pnpm test && pnpm typecheck` — PASS.
- [ ] **Step 5:** Commit `feat(pairing): button step after code choice`.

### Task 7: Extension — protokol v0.12 va mock

**Files:**
- Modify: `EXT/src/shared/api/device/{protocol,mock-transport}.ts`, `EXT/src/entities/device/ui/confirm-overlay.tsx`
- Create: `EXT/docs/protocol-v0.12.md`
- Test: `protocol.test.ts`, `mock-transport.test.ts`

**Interfaces:**
- Produces: `EntryMeta.fillConfirm?: false`; `AddWebEntryParams.fillConfirm?: boolean`; `UpdateEntryParams.fillConfirm?: boolean` ("at least one field"ga kiradi); `GET_CREDENTIAL.params.purpose?: "fill"`; `ConfirmAction` + `"unconfirm"`; `TITLES.unconfirm = "Tasdiqni o'chirish"`; `MockTransport.autofills: { site: string; username: string }[]`.

- [ ] **Step 1: Failing tests:** sxemalar (`{id, fillConfirm:false}` yaroqli; `purpose:"reveal"` yaroqsiz). Mock — Task 3, 4, 5 testlaridagi qoidalarning aynan o'zi: tugmasiz fill (hodisa yo'q, `autofills` 1 ta); 3000 ms ichida ikkinchisi `CONFIRM_PENDING` (`vi.setSystemTime`); `purpose`siz tasdiqli; `unconfirm` ADD/UPDATE; birlashtirilgan o'chirish, secret, import sessiyasi → `INVALID_STATE`; export→restore belgini saqlaydi; `mock-1.3.0` `fillConfirm`ni e'tiborsiz qoldiradi (faqat shu maydonli update → `INTERNAL`).
- [ ] **Step 2:** `pnpm vitest run src/shared/api/device` — FAIL.
- [ ] **Step 3:** Implement. `protocol-v0.12.md`: spec'ning "Protokol", "Pairing: tugma bosqichi", "Saqlash va zaxira" bo'limlari; `protocol-v0.11.md` "Cheklov"ga havola.
- [ ] **Step 4:** `pnpm test && pnpm typecheck` — PASS.
- [ ] **Step 5:** Commit `feat(protocol): v0.12 fill confirmation flag`.

### Task 8: Extension — fill yo'llari

**Files:**
- Modify: `EXT/src/shared/lib/domain.ts`, `EXT/src/shared/api/messages.ts`, `EXT/src/app/engine/{hub,device-store}.ts`, `EXT/src/entities/device/model/store.ts`, `EXT/src/pages/popup-vault/ui/popup-vault-page.tsx`, `EXT/src/widgets/overlay-inline-menu/ui/inline-menu.tsx`
- Create: `EXT/src/shared/lib/domain.test.ts`, `EXT/src/widgets/overlay-inline-menu/model/delayed-wait.ts` + `.test.ts`

**Interfaces:**
- Produces: `isSharedSuffixSite(site: string): boolean`; `fillPurpose(site: string): "fill" | undefined`; `getCredential(id: string, origin: string, purpose?: "fill")` (purpose yo'q bo'lsa parametr yuborilmaydi); `MatchItem.fillConfirm?: false` (shared suffix saytda qo'yilmaydi); `SILENT_WAIT_DELAY_MS = 600`; `withDelayedWait<T>(request: Promise<T>, showWait: () => void, delayMs: number): Promise<T>`.

- [ ] **Step 1: Failing tests:**

```ts
expect(isSharedSuffixSite("github.io")).toBe(true);
expect(isSharedSuffixSite("vercel.app")).toBe(true);
expect(isSharedSuffixSite("pages.dev")).toBe(true);
for (const s of ["example.com", "localhost", "192.168.1.1"]) expect(isSharedSuffixSite(s)).toBe(false);
expect(fillPurpose("github.io")).toBeUndefined();
```

`withDelayedWait`: 600 ms dan oldin tugagan so'rovda `showWait` chaqirilmaydi; kech tugaganda bir marta; xato o'tkaziladi va taymer tozalanadi. `device-store.test.ts`: `getCredential(id, origin, "fill")` tasdiqsiz yozuvda tugmasiz; purpose'siz `CONFIRM_PENDING` beradi.
- [ ] **Step 2:** `pnpm vitest run src/shared/lib src/widgets src/app/engine` — FAIL.
- [ ] **Step 3:** Hub `kalit:fill` yozuv saytidan `fillPurpose(entry.site)`; popup `fill` ham; `revealPassword` o'zgarmaydi. `InlineMenu.pick`: `!otp && entry.fillConfirm === false` bo'lsa `withDelayedWait`, aks holda hozirgidek darhol `waiting`; `expiresAt` bosish paytidan.
- [ ] **Step 4:** `pnpm test && pnpm typecheck` — PASS.
- [ ] **Step 5:** Commit `feat(autofill): request button-free fill`.

### Task 9: Extension — checkbox

**Files:**
- Modify: `EXT/src/features/entry-form/model/entry-schema.ts`, `EXT/src/features/entry-form/ui/entry-form.tsx`
- Create: `EXT/src/features/entry-form/model/fill-confirm.ts` + `.test.ts`, `EXT/src/features/entry-form/ui/fill-confirm-field.tsx`

**Interfaces:**
- Consumes: `supportsFillConfirm`, `isSharedSuffixSite`.
- Produces: schema `fillConfirm: z.boolean()`; `fillConfirmBlock(firmware: string | undefined, site: string): "firmware" | "shared-host" | null`; `planUpdates<P extends object>(patch: P, wasConfirm: boolean, wantsConfirm: boolean): (P | { fillConfirm: boolean })[]`.

- [ ] **Step 1: Failing tests:**

```ts
expect(planUpdates({}, true, true)).toEqual([]);
expect(planUpdates({ password: "x" }, true, false)).toEqual([{ password: "x" }, { fillConfirm: false }]);
expect(planUpdates({}, true, false)).toEqual([{ fillConfirm: false }]);
expect(planUpdates({ title: "t" }, false, true)).toEqual([{ title: "t", fillConfirm: true }]);
expect(planUpdates({ title: "t" }, false, false)).toEqual([{ title: "t" }]);
expect(fillConfirmBlock("1.3.0", "example.com")).toBe("firmware");
expect(fillConfirmBlock("1.4.0", "github.io")).toBe("shared-host");
expect(fillConfirmBlock("1.4.0", "example.com")).toBeNull();
```

- [ ] **Step 2:** `pnpm vitest run src/features/entry-form` — FAIL.
- [ ] **Step 3:** `fill-confirm-field.tsx` mavjud `Checkbox` + `Label`, faqat web yozuvda, `PasswordSection` ostida. Matnlar:
  - yorliq: `Autofill'da qurilmada tasdiq so'ralsin`
  - belgisiz ogohlantirish: `Parol qurilma ochiq turganda tugmasiz beriladi. Bank va asosiy pochta uchun yoqiq qoldiring.`
  - `"firmware"`: `Buning uchun qurilma firmware'ini 1.4.0 yoki yangisiga yangilang.`
  - `"shared-host"`: `Umumiy hostingdagi saytda tasdiqni o'chirib bo'lmaydi.`

  Default `entry?.fillConfirm !== false`. Bloklangan bo'lsa disabled va `fillConfirm` yuborilmaydi (yangi yozuvda sayt `siteOf(toOrigin(url))` dan). Tahrirda `planUpdates` natijasi ketma-ket `await updateEntry`; xatoda forma ochiq qoladi. Qo'shishda faqat belgisiz bo'lsa `fillConfirm: false`.
- [ ] **Step 4:** `pnpm test && pnpm typecheck && pnpm build` — PASS.
- [ ] **Step 5:** Commit `feat(entry-form): per-entry confirmation checkbox`.

### Task 10: Extension — clickjacking himoyasi

**Files:**
- Create: `EXT/src/widgets/overlay-inline-menu/model/click-guard.ts` + `.test.ts`
- Modify: `EXT/src/widgets/overlay-inline-menu/ui/inline-menu.tsx`, `EXT/src/app/content/overlay.ts`, `EXT/src/shared/api/messages.ts`

**Interfaces:**
- Produces: `ARM_MS = 500`; `createClickGuard(): { setVisible(visible: boolean, now: number): void; moved(now: number): void; verdict(now: number, trusted: boolean): "ok" | "wait" | "blocked" }`; content → iframe xabari `{ source: "kalit-content", type: "moved" }`.

- [ ] **Step 1: Failing tests:** boshlang'ich → `"blocked"`; `setVisible(true, 0)`: 499 → `"wait"`, 500 → `"ok"`; `trusted=false` → `"blocked"`; `moved(600)`: 1099 → `"wait"`, 1100 → `"ok"`; `setVisible(false, …)` → `"blocked"`; qayta `true` hisobni noldan boshlaydi; takroriy `setVisible(true)` hisobni nolga tushirmaydi.
- [ ] **Step 2:** `pnpm vitest run src/widgets` — FAIL.
- [ ] **Step 3:** Iframe: `IntersectionObserver(cb, { threshold: [1], trackVisibility: true, delay: 100 })` animatsiyasiz tashqi elementda; `entry.isVisible` yo'q bo'lsa `false`. `moved` faqat `e.source === window.parent` dan (u faqat bloklaydi). `overlay.ts`: ko'rinib turganda har `requestAnimationFrame`da host `getBoundingClientRect` o'zgarsa xabar yuboradi (`targetOrigin` = extension origin), `hide()` da to'xtaydi. Faqat tugmasiz yozuvda (`!otp`): `"wait"` → bosish e'tiborsiz; `"blocked"` → xato ko'rinishi `Menyu to'liq ko'rinmayapti. Kalit panelidagi "To'ldirish" tugmasini bosing.`
- [ ] **Step 4:** `pnpm test && pnpm typecheck && pnpm build` — PASS.
- [ ] **Step 5:** Commit `feat(overlay): clickjacking guard for button-free fill`.

### Task 11: Interop, hujjatlar, yakuniy tekshiruv

**Files:**
- Modify: `EXT/src/shared/api/device/interop.test.ts`, `EXT/README.md`, `EXT/docs/{PRIVACY,PERMISSIONS,INSTALL,store-listing,protocol-v0.11}.md`, `EXT/public/manifest.json`

- [ ] **Step 1:** Interop: pairing testlari yangi tartibga (`accept`: verify, keyin button `CONFIRM_PENDING`; `reject`: `USER_REJECTED`, untrusted). `reject` rejimida pairing kerak testlar: avval `accept` jarayonida shu `--state` va host kaliti bilan pair qilib, keyin `reject` bilan qayta ishga tushiring (`start`ga `{state, identity}` parametri). Yangi test: tugmasiz fill (`purpose:"fill"`, hodisa yo'q) va `"unconfirm"` hodisasi.
- [ ] **Step 2:** `pio run -e native_app` (FW), keyin `pnpm vitest run src/shared/api/device/interop.test.ts` — PASS, SKIP emas.
- [ ] **Step 3:** "Har amal tugma bilan" matnlarini yangilang: tasdiq default; yozuv bo'yicha autofill'da o'chirish mumkin; xavf; pairing'da tugma (INSTALL pairing bo'limi). Manifest tavsifi: `Parollaringiz qurilmada qoladi. Kirishni qurilmadagi tugma himoya qiladi.`
- [ ] **Step 4:** EXT: `pnpm test && pnpm typecheck && pnpm build`; FW: `pio test -e native && pio test -e native_mono && pio run -e esp32dev && pio run -e esp32c3` — hammasi PASS.
- [ ] **Step 5:** Commit `docs: fill confirmation toggle; test: interop`.
- [ ] **Step 6 (qo'lda, egasi qurilmada; bajarilmaguncha "tekshirilmagan" deb xabar bering):** pairing tugmasi; tugmasiz fill signali va OLED matnlari; 3 s oraliq; Chrome'da menyu bosilishi yolg'on bloklanmasligi (yorug'/qorong'i tema, scroll, zoom 80–150%).
