# Dənizçi İmtahan

İki bölmə: **İmtahan** və **Materiallar**. Statik saytdır: `index.html` faylını birbaşa açmaq və ya istənilən statik hostinqdə yerləşdirmək olar.

## Admin panel
İmtahan və ya Materiallar bölməsindəki axtarış xanasına `1006` yazın. Paneldə:
- Sıravi heyət hazırlığı, Xüsusi hazırlıq və Sertifikat / Diplom bölmələrini aktiv və ya deaktiv etmək (deaktiv bölmədə istifadəçi "Hal hazırda bu bölümə yenilənir. Tezliklə işlək vəziyyətdə olacaq." mesajını görür),
- sualları, variantları və düzgün cavabı dəyişmək, sualı gizlətmək, yeni sual əlavə etmək, orijinala qaytarmaq,
- dəyişikliklərin ehtiyat nüsxəsini yükləmək və bərpa etmək.

## Bütün istifadəçilər üçün canlı yenilənmə (Firebase)
Admin dəyişiklikləri yalnız `js/config.js` faylında `databaseURL` göstərildikdə bütün istifadəçilərdə, səhifə yenilənmədən görünür:
1. Firebase Realtime Database yaradın.
2. `js/config.js` faylında `databaseURL: 'https://LAYIHE-default-rtdb.firebaseio.com'` yazın.
3. Database Rules bölməsində `exam_admin` yolu üçün oxuma və yazma icazəsi verin.

`databaseURL` boş olarsa, dəyişikliklər yalnız həmin brauzerdə saxlanılır.

Qeyd: admin kodu (`1006`) brauzer tərəfdə yoxlanılır və tam təhlükəsizlik təmin etmir. Ciddi qorunma üçün Firebase Authentication və yazma qaydaları tələb olunur.

## İmtahan
Müddət 40 dəqiqədir. Rejimlər: Məşq (cavab dərhal göstərilir) və İmtahan (nəticə sonda). Başlanğıcda və bitişdə animasiya, sonda ətraflı nəticə göstərilir.

## Fayllar
- `data/exam.js` – suallar (sual, variantlar, düzgün cavab, şəkil)
- `js/` – `config.js`, `store.js` (verilənlər qatı), `app.js` (istifadəçi hissəsi), `admin.js` (admin panel)
- `pdfs/` – mənbə PDF-lər, `images/` – suallara aid şəkillər
