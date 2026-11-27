# Chrome Web Store listing draft

Category: Productivity. Language: Uzbek (add English if desired).

## Name
Kalit — Hardware Password Manager

## Short description (max 132 characters)
Parollaringiz qurilmada qoladi. Kirishni qurilmadagi tugma himoya qiladi. (Kalit qurilmasi kerak)

## Long description
Kalit — parollarni brauzerda emas, o'zingizning ESP32 qurilmangizda saqlaydigan parol menejeri. Bu extension qurilma bilan USB orqali ishlaydi.

Imkoniyatlar
• Login formalarni avtomatik topadi; menyudan yozuvni tanlaganingizda to'ldiradi — standart holatda qurilmadagi tugma bilan tasdiqlaganingizdan keyin.
• Ko'p ishlatiladigan veb yozuvda autofill tasdig'ini o'chirib qo'yish mumkin (ixtiyoriy, firmware 1.4.0+).
• Yangi login kiritsangiz, qurilmaga saqlashni taklif qiladi ("Saqlansinmi?"); ayrim saytlarda taklifni o'chirib qo'yish mumkin.
• Parollarni qidirish, qo'shish, tahrirlash va o'chirish uchun to'liq boshqaruv sahifasi.
• Bitwarden (JSON/CSV) dan import.
• Qurilmada shifrlanadigan zaxira nusxa (.kalit fayl) va undan tiklash.
• Ekran qulflansa, qurilma ham qulflanadi.
• Bir nechta kompyuterni ulash (4 tagacha); har biri bir marta ulanadi: kod tanlanadi va qurilmada tugma bosiladi (firmware 1.4.0+).

Xavfsizlik va maxfiylik
• Parollar faqat qurilmada saqlanadi; extension ularni diskka yozmaydi.
• Qurilma bilan aloqa Noise_XX shifrlangan kanal orqali.
• Parolni ko'rsatish, saqlash, o'chirish qurilmada tugma bilan tasdiqlanadi. Autofill'da ham tasdiq standart holat; uni faqat alohida veb yozuv uchun o'zingiz o'chirasiz.
• Tasdiq o'chirilsa, qurilma ochiq turganda parol tugmasiz beriladi (qurilma har safar bildiradi). Bundan egallangan kompyuter yoki o'g'irlangan ulanish kaliti, saqlangan saytning subdomenlari (Public Suffix List'da yo'q ijarachi hostlar ham) va saqlangan saytning o'z origin'idagi zararli sahifa foydalanishi mumkin. Bank va asosiy pochta uchun tasdiqni yoqiq qoldiring.
• Serverlar, analitika, kuzatuv yo'q. Hech qanday ma'lumot kompyuteringizdan chiqmaydi.

Talablar: Kalit qurilmasi (ESP32), USB kabel, Chrome 116+. Firmware: github.com/Kalit-Dev/kalit-firmware

## English listing (optional second language)
Name: Kalit — Hardware Password Manager
Short description (max 132): Your passwords stay on your own device. A button on the device guards sign-ins. (Kalit device required)
Long description: Kalit keeps your passwords on an ESP32 hardware device instead of in the browser. The extension talks to it over USB (Web Serial) through an encrypted Noise_XX channel. Saving, deleting, revealing a secret, import and backup need a physical button press on the device (an import or restore is confirmed once). Autofill needs one too by default; you can turn that confirmation off for individual website entries (firmware 1.4.0+). The device then releases that password without a button while unlocked and signals each such fill; a compromised computer or stolen host key, a subdomain of the saved site (including tenant hosts missing from the Public Suffix List) or a hostile page on the saved site's own origin could abuse this, so keep confirmation on for banking and your primary email. Encrypted backups are created on the device. No servers, no analytics, no tracking. Requires a Kalit device, a USB cable and Chrome 116+. Firmware: github.com/Kalit-Dev/kalit-firmware

## Assets (all in docs/store/, sources in docs/store/src/)
- Icon 128x128: public/icons/icon-128.png
- Screenshots 1280x800: screenshot-1-connect.png, -2-confirm, -3-vault, -4-autofill, -5-backup (designed mockups with sample data, not real captures)
- Small promo tile 440x280: promo-small-440x280.png
- Marquee 1400x560 (optional): promo-marquee-1400x560.png
- Still needed: privacy policy URL, support URL
