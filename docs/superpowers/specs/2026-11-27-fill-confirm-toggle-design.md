# Autofill tasdig'ini yozuv bo'yicha o'chirish (protokol v0.12) — dizayn

Sana: 2026-11-27 · Holat: tasdiq kutilmoqda · Hajm: loyiha (firmware + extension + protokol)

Repolar: `kalit-extension` (shu repo) va qo'shni `../kalit-firmware`.

## Maqsad va sabab

Ba'zi parollar autofill'da juda ko'p ishlatiladi va har safar qurilmada tugma bosish ortiqcha. Har bir yozuvda
checkbox bo'ladi: autofill'da tasdiq so'ralsinmi. **Default: so'ralsin**, mavjud yozuvlarda ham.

## Goal / non-goal / anti-goal

Goal:
- Har bir veb yozuvda alohida sozlama; o'chirilgan bo'lsa autofill tugmasiz ishlaydi.
- Qarorni qurilma qabul qiladi va majburlaydi.
- Tugmasiz berilgan har bir parol qurilmada ko'rinadi va eshitiladi.

Non-goal:
- Sahifa ochilganda o'zi to'ldirish: foydalanuvchi avvalgidek menyudan yozuvni tanlaydi.
- 2FA kodi, parolni/eslatmani ko'rsatish, saqlash, yangilash, o'chirish uchun tasdiqni o'chirish.
- Maxfiy (`secret`) yozuvlar (ularda autofill yo'q).
- Ommaviy yoqish/o'chirish, global sozlama, vaqtli "eslab qolish".

Anti-goal:
- Sozlama qurilma tugmasisiz o'chib qolishi.
- Foydalanuvchi nimani tasdiqlayotganini bilmay o'chirib yuborishi.
- Eski yozuv, eski extension yoki yetishmayotgan maydon "tasdiqsiz" deb talqin qilinishi.

## Cheklovlar

- Tasdiqni firmware so'raydi (`device.cpp`, `GET_CREDENTIAL`), shuning uchun faqat extension'da qilib bo'lmaydi.
- Eski firmware noma'lum parametrlarni indamay tashlab ketadi (`cbor.cpp`, `parse_params`): extension versiyani o'zi
  tekshirishi shart.
- `GET_CREDENTIAL`ni autofill (inline menu, popup "To'ldirish") ham, boshqaruv sahifasidagi parolni ko'rsatish
  (`revealPassword`) ham ishlatadi.

## Xavfsizlikdagi o'zgarish (qabul qilingan)

Tasdig'i o'chirilgan yozuvning parolini qurilma ochiq turganda tugmasiz beradi. Ishonchli host kalitini o'g'irlagan
yoki ishlab turgan ulanishni egallagan zararli dastur `purpose: "fill"` va yozuvning o'z sayt manzilini yuborib,
barcha shunday parollarni (3 soniyada bittadan) olishi mumkin.

Hozirgi firmware yangi hostni tugmasiz ulaydi (`PAIR_VERIFY{match:true}`) va yangi ulanish vault'ni qulflamaydi:
tugmasiz fill bilan birga istalgan dastur o'zini ulab parollarni olardi. Shuning uchun pairing'ga tugma qaytariladi
(quyida). Qolgan xavf: foydalanuvchi o'zi boshlamagan ulash so'rovini ekranni o'qimay tasdiqlashi.


`purpose` va domen tekshiruvi bundan himoya qilmaydi. Qurilmadagi signal faqat sezdiradi, to'xtatmaydi. Tasdig'i
yoqilgan yozuvlar uchun hech narsa o'zgarmaydi.

## Yondashuvlar

| Variant | Mohiyat | Natija |
|---|---|---|
| **A (tanlangan)** | Belgi o'chiq bo'lsa fill doim tugmasiz, qurilma ekran va ovoz bilan xabar beradi | So'rovga to'liq mos; o'g'irlik sezilarli |
| B | Har unlock'dan keyin yozuvga bir marta tugma, qulflanguncha tugmasiz | Xavfsizroq, lekin 5 daqiqalik auto-lock bilan tugma tez-tez qaytadi |
| C | Doim tugmasiz va jim | Sodda, o'g'irlik sezilmaydi |
| Faqat extension | — | Imkonsiz: tugmani qurilma so'raydi |

Egasi A'ni tanladi. Ko'rsatish (reveal) tugma bilan qolishini ham egasi tanladi.

Tugmasiz pairing teshigi uchun:

| Variant | Natija |
|---|---|
| Tugmasiz fill faqat master parol kiritilgan ulanishda | O'g'irlangan kalitdan ham himoya qiladi; qayta ulanishdan keyin unlock kerak |
| **Pairing'ga tugma (tanlangan)** | Begona dastur o'zini ulay olmaydi; o'g'irlangan kalit xavfi qoladi |
| Xavfni qabul qilish | Kod o'zgarmaydi, teshik ochiq |

Egasi ikkinchisini tanladi; bu v0.11'dagi "pairing tugmasiz" qarorini bekor qiladi.

## Dizayn

### Protokol v0.12 (`docs/protocol-v0.12.md`)

| Joy | Maydon | Ma'no |
|---|---|---|
| `EntryMeta` | `fillConfirm?: false` | Faqat o'chirilgan bo'lsa yuboriladi; yo'q = so'raladi |
| `ADD_ENTRY`, `UPDATE_ENTRY` params | `fillConfirm?: bool` | Yo'q = ADD'da `true`, UPDATE'da o'zgarmaydi |
| `GET_CREDENTIAL` params | `purpose?: "fill"` | Faqat autofill yuboradi |
| `ConfirmAction` | `"unconfirm"` | Tasdiqni o'chirishni tasdiqlash |

Qurilma qoidalari:
1. `GET_CREDENTIAL` tugmasiz bo'ladi faqat hammasi bajarilsa: vault ochiq, host ishonchli, yozuv web, domen mos,
   `fillConfirm == false`, `purpose == "fill"`, oldingi tugmasiz fill'dan kamida 3 s o'tgan (mening qarorim). Aks
   holda hozirgidek `confirm("fill")`. Tugmasiz holatda `CONFIRM_PENDING` yuborilmaydi. 3 s oraliq har bir signal
   ko'rinib ulgurishini ta'minlaydi; ko'p bosqichli login'da tez ketma-ket ikkinchi fill tugma so'rashi mumkin.
2. Tasdiqni **o'chiradigan** `ADD_ENTRY`/`UPDATE_ENTRY` tugma bosqichida `"unconfirm"` ekranini ko'rsatadi: sayt va
   yozuvda saqlangan login. `UPDATE_ENTRY`da o'chirish boshqa o'zgarish bilan birga kelsa → `INVALID_STATE` (mening
   qarorim: nom almashtirib boshqa yozuvdek ko'rsatib bo'lmasin). Formada ikkalasi o'zgarsa extension ikki so'rov
   yuboradi (ikki bosish).
3. Qayta yoqish va o'chiq yozuvni boshqa tahrirlash oddiy `"update"` tasdig'i bilan; ko'rsatilmagan sozlama saqlanadi.
4. `secret` yozuvda `fillConfirm: false` → `INVALID_STATE`.
5. Import sessiyasida `ADD_ENTRY` `fillConfirm: false` bilan → `INVALID_STATE` (bitta tasdiq bilan ko'p yozuv o'chib
   qolmasin). Sessiya davomidagi `UPDATE_ENTRY` bunga kirmaydi: o'chirish baribir o'z `"unconfirm"` tugmasini so'raydi.
6. `fillConfirm` yolg'iz o'zi ham UPDATE uchun yetarli o'zgarish.

### Pairing: tugma bosqichi

1. `PAIR_VERIFY{match:true}` → avval `PAIR_VERIFY` javobi `{}`, keyin odatdagi tugma tasdig'i: `CONFIRM_PENDING
   {action: "pair", code, timeoutMs: 10000}` (`phase`siz: eski extension sxemasi buzilmaydi), 500 ms guard.
2. Qisqa bosish → host saqlanadi (to'la bo'lsa eng eskisi faqat shu paytda chiqariladi), `CONFIRM_DONE`,
   `PAIR_HOST` → `{}`. Uzun bosish → `USER_REJECTED`; 10 s → `TIMEOUT`; hech narsa pin qilinmaydi.
3. `match:false` va verify taymeri o'zgarmaydi. Tugmasiz pin qiladigan yo'l qolmaydi.
4. OLED sarlavhasi `YANGI KOMPYUTER`, kod ko'rinib turadi, fill ekranidan aniq farq qiladi.
5. Extension: firmware ≥ 1.4.0 bo'lsa to'g'ri tanlovdan keyin "Qurilmada tugmani bosing", 1.3.0'da avvalgidek
   "Ulanmoqda…". Matn firmware versiyasidan kelib chiqadi, qurilma yuborgan koddan emas. `PAIR_HOST` timeout'i
   ikkala bosqichni qamraydi. Pairing uchun minimal firmware 1.3.0 bo'lib qoladi.

### Qurilmadagi signal

Tugmasiz fill'da: OLED'da `AVTO TO'LDIRISH` sarlavhasi, sayt va login taxminan 3 s; buzzer bitta qisqa chiyillash;
LED bir marta yonadi. Buzzer yoki ekran yo'q platalarda mavjud bo'lganlari ishlaydi. Signal host'ga javobni sezilarli
kechiktirmasin (chiyillash uzunligidan oshmasin). Boshqa buyruqning tasdiq ekrani bu xabarni almashtirishi mumkin.

### Saqlash va zaxira

- Belgi shifrlangan yozuv ichida: TOTP'dan keyin ixtiyoriy bayroq bayti, faqat tasdiq o'chirilganda yoziladi (bunda
  eslatma va TOTP uzunliklari 0 bo'lsa ham yoziladi). Boshqa yozuvlar formati bayt-bayt o'zgarmaydi, migratsiya yo'q.
- `change_master` belgini saqlaydi.
- Zaxira yozuvida ixtiyoriy `"c": 0`, faqat o'chirilganda. Tiklash belgini saqlaydi (mening qarorim: tiklash faqat
  yangi yozuv qo'shadi, mavjudini o'zgartirmaydi va qurilmada tasdiqlanadi).
- Ma'lum cheklov (mening qarorim: hujjatlashtiriladi): firmware pasaytirilsa (downgrade), bitta belgili yozuv ham
  eski firmware'da butun vault amallarini buzadi: u yozuv ro'yxatda ko'rinmaydi va o'chirilmaydi, to'liq zaxira,
  master parolni almashtirish va audit ishlamaydi. Belgili yozuvli zaxirani eski firmware tiklay olmaydi. Release
  notes: "downgrade'dan oldin barcha yozuvlarda tasdiqni qayta yoqing".

### Extension

- Yozuv formasi (faqat web): checkbox **"Autofill'da qurilmada tasdiq so'ralsin"**, default belgilangan. Belgi
  olib tashlansa ostida ogohlantirish: parol qurilma ochiq turganda tugmasiz beriladi; bank va asosiy pochta uchun
  yoqiq qoldiring.
- Firmware < 1.4.0 yoki versiya o'qilmasa checkbox o'chiq (disabled), yonida firmware'ni yangilash izohi.
- Inline menu va popup "To'ldirish" `purpose: "fill"` yuboradi; `revealPassword` yubormaydi. Inline menyuda hub
  `purpose: "fill"` ni faqat overlay `guarded: true` (tugmasiz yozuv tanlovi click guard'dan o'tgan) yuborganda va
  yozuv sayti/origin ruxsat berganda so'raydi; engine store ham id va sayt/origin'ni qayta tekshiradi.
- To'ldirish bosish paytidagi origin'ga bog'langan: content script `location.origin` boshqa bo'lsa to'ldirmaydi va
  xato qaytaradi (popup va inline menyu "Bu sahifani to'ldirib bo'lmaydi" ko'rsatadi).
- Inline menu tugmasiz yozuvda "tugmani bosing" kutish ekranini ko'rsatmaydi; qurilma baribir `CONFIRM_PENDING`
  yuborsa, ko'rsatadi.
- Clickjacking himoyasi (mening qarorim): tugma endi ikkinchi to'siq emas, shuning uchun tugmasiz yozuvni inline
  menudan to'ldirish faqat haqiqiy (`isTrusted`) bosishda va menyu sahifa tomonidan yashirilmagan/yopilmagan holda
  (`IntersectionObserver` `trackVisibility`) bajariladi. Tekshirib bo'lmasa to'ldirilmaydi va foydalanuvchiga popup
  "To'ldirish" taklif qilinadi. Menyu kamida 500 ms uzluksiz ko'rinib, siljishi aniqlanmagan bo'lsagina bosish qabul
  qilinadi (maqsad: sahifa menyuni kursor ostiga olib kelib qolmasin). Qolgan xavf: sahifa `overlay.html`ni o'zi
  iframe'ga joylasa, siljish haqida xabar kelmaydi, shuning uchun menyuning yashirilgani yoki yopilgani aniqlanadi,
  joyidan siljitilgani esa aniqlanmaydi. Menyuni Kalit o'zi joylagan bo'lsa ham sahifa siljishni har kadrdagi
  tekshiruvdan yashira oladi (tekshiruvdan oldin menyuni joyiga qaytarib, keyin yana siljitadi), shuning uchun "siljimagan" qoidasi faqat buni
  maxsus aylanib o'tmaydigan sahifalarni to'xtatadi; muhim hisoblarda tasdiqni yoqiq qoldirish kerak.
- Umumiy hosting (mening qarorim): yozuv sayti o'zi umumiy suffiks bo'lsa (`github.io`, `vercel.app`, `pages.dev`;
  `tldts` `allowPrivateDomains`), checkbox o'chiq va extension `purpose: "fill"` yubormaydi. Sahifa hostining private
  suffikslarni hisobga olgan domeni yozuv saytiga teng bo'lmasa ham (`bucket.s3.amazonaws.com` sahifasida
  `amazonaws.com` yozuvi) `purpose: "fill"` yuborilmaydi. Qolgan xavf: boshqa saytlarda saqlangan domenning PSL'da
  alohida ijarachi deb belgilanmagan istalgan subdomeni tugmasiz fill oladi.
- `mock-transport` firmware bilan bir xil xulq.
- Saqlash taklifi va import o'zgarmaydi (yangi yozuvlar tasdiq bilan).

### Hujjatlar

"Har bir amal tugma bilan tasdiqlanadi" degan matnlar yangilanadi: `README.md`, `docs/PRIVACY.md`,
`docs/PERMISSIONS.md`, `docs/INSTALL.md` (pairing bo'limi ham), `docs/store-listing.md`, `public/manifest.json`
tavsifi, firmware `README.md`, `finish_pair` izohi. `docs/protocol-v0.11.md` "Cheklov" bo'limiga v0.12 havolasi.
Do'kon rasmlari qayta yasalmaydi.

### Versiya

Firmware 1.4.0. Extension versiyasi relizda belgilanadi; reliz va flash qilish bu ish doirasida emas.

## Tekshirish

- Firmware testlari: 1-qoidaning har bir sharti buzilganda tugma so'raladi; 2–6 qoidalar; eski formatdagi yozuv =
  tasdiqli; belgi lock/unlock, `change_master`, update, zaxira va tiklashdan keyin saqlanadi.
- Pairing: tugmasiz pin bo'lmasligi, rad va timeout, eviction faqat qabulda (firmware, mock, interop; v0.11
  "tugma bosqichi yo'q" testlari yangilanadi).
- Extension testlari: `purpose` faqat fill yo'llarida; eski firmware'da checkbox o'chiq; mock xulqi; kutish ekrani.
- Interop (native binar) testlari: tugmasiz fill va `"unconfirm"`.
- Qo'lda, haqiqiy qurilma va Chrome'da: signal, ekran matni, menyu ko'rinishi tekshiruvi yolg'on rad etmasligi.

## Builderga qoldirilgan

Aniq OLED joylashuvi va matn qisqartirish, checkbox va ogohlantirish uslubi (mavjud komponentlar bo'yicha),
ichki funksiya nomlari, `LIST` kadr hajmi byudjetini tekshirib moslash.
