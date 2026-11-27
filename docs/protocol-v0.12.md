# Kalit protocol v0.12 (delta over v0.11)

Firmware **1.4.0**. Maqsad: veb yozuv bo'yicha autofill'dagi tugma tasdig'ini o'chirish imkoni (default: so'raladi,
mavjud yozuvlarda ham). Qarorni qurilma qabul qiladi va majburlaydi; tugmasiz berilgan har bir parol qurilmada ko'rinadi
va eshitiladi. Shu bilan birga pairing'ga tugma bosqichi qaytariladi (v0.11'dagi "tugma bosqichi yo'q" qarori bekor).

Extension imkoniyatni `GET_STATUS.firmware` bo'yicha aniqlaydi (`FILL_CONFIRM_MIN_FIRMWARE = 1.4.0`,
`supportsFillConfirm`; o'qib bo'lmasa = yo'q). Eski firmware noma'lum parametrlarni indamay tashlab ketadi, shuning uchun
versiyani extension o'zi tekshirishi shart.

## Yangi maydonlar

| Joy | Maydon | Ma'no |
|---|---|---|
| `EntryMeta` | `fillConfirm?: false` | Faqat o'chirilgan bo'lsa yuboriladi; yo'q = so'raladi |
| `ADD_ENTRY`, `UPDATE_ENTRY` params | `fillConfirm?: bool` | Yo'q = ADD'da `true`, UPDATE'da o'zgarmaydi |
| `GET_CREDENTIAL` params | `purpose?: "fill"` | Faqat autofill yuboradi |
| `ConfirmAction` | `"unconfirm"` | Tasdiqni o'chirishni tasdiqlash |

## Qurilma qoidalari

1. `GET_CREDENTIAL` tugmasiz bo'ladi faqat hammasi bajarilsa: vault ochiq, host ishonchli, yozuv web, domen mos,
   `fillConfirm == false`, `purpose == "fill"`, oldingi tugmasiz fill'dan kamida 3 s (3000 ms) o'tgan. Aks holda
   odatdagi `confirm("fill")`. Tugmasiz holatda `CONFIRM_PENDING` yuborilmaydi. Oraliq qulflash va qayta ulanish bilan
   tiklanmaydi; tugma bilan tasdiqlangan fill uni boshlamaydi. 3 s oraliq har bir signal ko'rinib ulgurishini
   ta'minlaydi; ko'p bosqichli login'da tez ketma-ket ikkinchi fill tugma so'rashi mumkin.
2. Tasdiqni **o'chiradigan** `ADD_ENTRY`/`UPDATE_ENTRY` tugma bosqichida `"unconfirm"` ekranini ko'rsatadi: sayt va
   login (`UPDATE_ENTRY`da yozuvda saqlangan login). `UPDATE_ENTRY`da o'chirish boshqa o'zgarish (`title`, `username`,
   `password`, `note`, `totp`) bilan birga kelsa `INVALID_STATE`: nom almashtirib boshqa yozuvdek ko'rsatib bo'lmaydi.
   `now` o'zgarish hisoblanmaydi. Formada ikkalasi o'zgarsa extension ikki so'rov yuboradi (ikki bosish).
3. Qayta yoqish va o'chiq yozuvni boshqa tahrirlash oddiy `"update"` tasdig'i bilan; ko'rsatilmagan sozlama saqlanadi.
4. `secret` yozuvda `fillConfirm: false` → `INVALID_STATE`.
5. Import sessiyasida `ADD_ENTRY` `fillConfirm: false` bilan → `INVALID_STATE` (bitta tasdiq bilan ko'p yozuv o'chib
   qolmasin); sessiya va qolgan son o'zgarmaydi. Sessiya davomidagi `UPDATE_ENTRY` bu qoidaga kirmaydi: unda
   o'chirish baribir o'z `"unconfirm"` tugma bosqichidan o'tadi (2-qoida).
6. `fillConfirm` yolg'iz o'zi ham `UPDATE_ENTRY` uchun yetarli o'zgarish ("kamida bitta maydon" qoidasiga kiradi).

2–5 qoidalardagi `INVALID_STATE` tasdiq so'ralmasdan oldin qaytariladi.

## Pairing: tugma bosqichi

1. `PAIR_VERIFY {match:true}` → avval `PAIR_VERIFY` javobi `{}`, keyin odatdagi tugma tasdig'i: `CONFIRM_PENDING`
   `{action: "pair", code, timeoutMs: 10000}` (`phase`siz: eski extension sxemasi buzilmaydi), 500 ms guard.
2. Qisqa bosish → host saqlanadi (to'la bo'lsa eng eskisi faqat shu paytda chiqariladi), `CONFIRM_DONE`,
   `PAIR_HOST` → `{}`. Uzun bosish → `USER_REJECTED`; 10 s → `TIMEOUT`; hech narsa pin qilinmaydi.
3. `match:false` va verify taymeri v0.11'dagidek. Tugmasiz pin qiladigan yo'l qolmaydi.
4. OLED sarlavhasi `YANGI KOMPYUTER`, kod ko'rinib turadi, fill ekranidan aniq farq qiladi.
5. Extension: firmware >= 1.4.0 bo'lsa to'g'ri tanlovdan keyin "Qurilmada tugmani bosing", 1.3.0'da avvalgidek
   "Ulanmoqda…". Matn firmware versiyasidan kelib chiqadi, qurilma yuborgan koddan emas. `PAIR_HOST` timeout'i ikkala
   bosqichni qamraydi. Pairing uchun minimal firmware 1.3.0 bo'lib qoladi.

Qurilmadan chiqadigan kadrlar ketma-ketligi (1.4.0, `PAIR_VERIFY`ga javoban):

| Holat | Kadrlar |
|---|---|
| `match=true` | `PAIR_VERIFY` → `{}`, `CONFIRM_PENDING` (tugma), `CONFIRM_DONE`, `PAIR_HOST` → `{}` / `USER_REJECTED` / `TIMEOUT` |
| `match=false` | `CONFIRM_DONE`, `PAIR_VERIFY` → `{}`, `PAIR_HOST` → `USER_REJECTED` |

## Qurilmadagi signal

Tugmasiz fill'da: OLED'da `AVTO TO'LDIRISH` sarlavhasi, sayt va login taxminan 3 s; buzzer bitta qisqa chiyillash; LED
bir marta yonadi. Buzzer yoki ekran yo'q platalarda mavjud bo'lganlari ishlaydi. Boshqa buyruqning tasdiq ekrani bu
xabarni almashtirishi mumkin.

## Saqlash va zaxira

- Belgi shifrlangan yozuv ichida: TOTP'dan keyin ixtiyoriy bayroq bayti, faqat tasdiq o'chirilganda yoziladi (bunda
  eslatma va TOTP uzunliklari 0 bo'lsa ham yoziladi). Boshqa yozuvlar formati bayt-bayt o'zgarmaydi, migratsiya yo'q.
- `CHANGE_MASTER` belgini saqlaydi.
- Zaxira yozuvi (ochilgan CBOR) ixtiyoriy `"c": 0` kalitini oladi, faqat tasdiq o'chirilganda. Endi 5..8 kalit
  (`s,u,p,t,k` majburiy; `n`, `o` va `c` ixtiyoriy). `c` ning yagona yaroqli qiymati `0`; `secret` yozuvda `c` yaroqsiz
  (`INVALID_STATE`, sessiya ochiq qoladi, indeks sarflanmaydi). Tiklash belgini saqlaydi: tiklash faqat yangi yozuv
  qo'shadi, mavjudini o'zgartirmaydi va qurilmada tasdiqlanadi.
- Eng katta ochiq yozuv 2211 bayt (`kBackupPlainMax`), blob chegarasi **2227 bayt**. Zaxira fayli (JSON) formati
  o'zgarmadi.
- Ma'lum cheklov: firmware pasaytirilsa (downgrade), bitta belgili yozuv ham eski firmware'da butun vault amallarini
  buzadi: u yozuv ro'yxatda ko'rinmaydi va o'chirilmaydi, to'liq zaxira, master parolni almashtirish va audit
  ishlamaydi. Belgili yozuvli zaxirani eski firmware tiklay olmaydi. Downgrade'dan oldin barcha yozuvlarda tasdiqni
  qayta yoqing.

## Xavfsizlikdagi o'zgarish

Tasdig'i o'chirilgan yozuvning parolini qurilma ochiq turganda tugmasiz beradi. Ishonchli host kalitini o'g'irlagan yoki
ishlab turgan ulanishni egallagan zararli dastur `purpose: "fill"` va yozuvning o'z sayt manzilini yuborib, barcha
shunday parollarni (3 soniyada bittadan) olishi mumkin. `purpose` va domen tekshiruvi bundan himoya qilmaydi;
qurilmadagi signal faqat sezdiradi, to'xtatmaydi. Pairing'dagi tugma bosqichi begona dasturning o'zini o'zi ulashini
to'xtatadi (v0.11 [Cheklov](protocol-v0.11.md#cheklov)); qolgan xavf: foydalanuvchi o'zi boshlamagan ulash so'rovini
ekranni o'qimay tasdiqlashi. Tasdig'i yoqilgan yozuvlar uchun hech narsa o'zgarmaydi.

Extension tomonidagi qolgan xavflar (faqat tasdig'i o'chirilgan yozuvlar):

- Umumiy hosting suffiksidagi yozuv (`github.io`, `vercel.app`) uchun extension `purpose: "fill"` yubormaydi va tasdiqni
  o'chirtirmaydi; yozuv domeni ostidagi ijarachi hostidagi sahifada (Public Suffix List bo'yicha) ham yubormaydi.
  Saqlangan domenning istalgan boshqa subdomeni va PSL'da belgilanmagan ijarachi hostlar tugmasiz fill oladi.
- Inline menyudan tugmasiz fill faqat menyu kamida 500 ms to'liq ko'rinib, siljimagan bo'lsa qabul qilinadi. Saqlangan
  saytning o'z origin'idagi zararli sahifa bu siljish tekshiruvini aylanib o'tishi mumkin (menyuni o'zi iframe'ga joylab
  yoki siljishni har kadrdagi tekshiruvdan yashirib).
- Shuning uchun bank va asosiy pochta kabi muhim hisoblarda tasdiqni yoqiq qoldirish kerak.
