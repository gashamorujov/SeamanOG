# SeamanOG

İki bölmə: **İmtahan** və **Materiallar**. Statik saytdır: `index.html` faylını birbaşa açmaq və ya istənilən statik hostinqdə yerləşdirmək olar.

## Admin panel
İmtahan və ya Materiallar bölməsindəki axtarış xanasına `1006` yazın. Paneldə:
- Sıravi heyət hazırlığı, Xüsusi hazırlıq və Sertifikat / Diplom bölmələrini aktiv və ya deaktiv etmək (deaktiv bölmədə istifadəçi "Hal hazırda bu bölümə yenilənir. Tezliklə işlək vəziyyətdə olacaq." mesajını görür),
- sualları, variantları və düzgün cavabı dəyişmək, sualı gizlətmək, yeni sual əlavə etmək, orijinala qaytarmaq,
- dəyişikliklərin ehtiyat nüsxəsini yükləmək və bərpa etmək.

## Bütün istifadəçilər üçün canlı yenilənmə (Firebase)
Admin dəyişiklikləri `js/config.js`-dəki SeamanOG Firebase layihəsinin `exam_admin` yolunda saxlanılır. Firebase Web SDK `onValue` listener-i ilə sual, variant, gizlətmə, bölmə statusu və backup dəyişikliklərini bütün açıq səhifələrə dərhal ötürür.

Firebase Realtime Database Rules bölməsində `exam_admin` yolu üçün layihənin təhlükəsizlik modelinə uyğun oxuma və yazma icazəsi verilməlidir. Brauzer tərəfdəki `1006` admin kodu sadə giriş mexanizmidir; ciddi qorunma üçün Firebase Authentication və istifadəçi əsaslı Rules tətbiq edin.

## İmtahan
Müddət 40 dəqiqədir. Rejimlər: Məşq (cavab dərhal göstərilir) və İmtahan (nəticə sonda). Başlanğıcda və bitişdə animasiya, sonda ətraflı nəticə göstərilir.

## Fayllar
- `data/exam.js` – suallar (sual, variantlar, düzgün cavab, şəkil)
- `js/` – `config.js`, `store.js` (verilənlər qatı), `app.js` (istifadəçi hissəsi), `admin.js` (admin panel)
- `pdfs/` – mənbə PDF-lər, `images/` – suallara aid şəkillər
