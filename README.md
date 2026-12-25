# SeamanOG

Dənizçi imtahanlarına hazırlıq platforması — **İmtahan** və **Materiallar** bölmələri. Statik saytdır: `index.html` faylını birbaşa açmaq və ya istənilən statik hostinqdə (GitHub Pages, Netlify, Vercel və s.) yerləşdirmək olar.

## Rejimlər

### Məşq rejimi
- Fəni seçdikdə **bütün suallar** verilir.
- Cavab dərhal yoxlanılır (düzgün variant yaşıl, səhv seçim qırmızı).
- Vaxt limiti yoxdur; keçən vaxt göstərilir.
- Sual sayı seçimi yoxdur; hər sualda imtahan rejimi ilə eyni **5 variant**.

### İmtahan rejimi
- Fəndən **random 20 sual** seçilir.
- Vaxt **20 dəqiqə**; vaxt bitəndə imtahan avtomatik tamamlanır (son 5 dəqiqə xəbərdarlıq, son 10 saniyə tıq-tıq səsi).
- Cavabı istənilən vaxt dəyişmək olar; nəticə sonda açıqlanır.
- Klaviatura: `1–5` variant seçimi, `←/→` suallar arası keçid.

### 5 variant qaydası (hər iki rejimdə)
- **Bütün bölmələr (Sıravi/Xüsusi hazırlıq/Sertifikat-Diplom, 5818 sual)**: variantlar **data səviyyəsində** tam 5-dir (`data/exam.js`) — hər sualda 1 düzgün + 4 yanlış. Yanlışlar düzgün cavaba **yaxın, çaşdırıcı və suala tam uyğundur**:
- **Tip və format uyğunluğu**: yanlış variant düzgün cavabla eyni tipdədir (rəqəm+vahid, aralıq, temperatura, siyahı, kombinasiya, bəli/xeyr, söz, cümlə) — məs. "-300C +200C" üçün "-400C +200C"; "6-nömrəli hədəf" üçün "3-nömrəli hədəf";
- **Skelet-mühərrik**: rəqəmləri yerində saxlayıb dəyişir (vahidlər/mətn toxunulmur); cümlə/söz daxili nömrələr də mutasiya olunur;
- **Məntiqi mənbələr**: eyni sual şablonu, eyni fənn və tematik yaxınlıq (identifikasiya suallarında həmin obyektin digər xüsusiyyətləri; negativ suallarda aid olan variantlar; "hansılar aiddir" suallarında yalnız aid olmayanlar);
- **Bəli/xeyr sualları**: əks qütb variantları + fərqli bədənli eyni-qütb variantlar;
- **Qoruyucu qapılar**: dil uyğunluğu (AZ/EN qarışmır), norm-dublikat/FORBID/sluq yoxlanışı, orfoqrafik təkrar süzgəci.
- **Xarici (custom/Firebase) suallar üçün runtime +1 generatoru**: data 4 variantdırsa, 5-ci variant eyni qaydalarla generasiya olunur — tip/dil/vahid uyğunluğu, posMember suallarında yalnız mutasiya, yesno qütb çevrilişi, çoxsaylı nömrəli cavablarda bütün nömrələrin yerində mutasiyası; məntiqi uyğunluq: rəqəmsal seriyalar (sıraya uyğun ədəd), tək-söz mutasiyası, üsluba uyğun hovuz. Redaktə pəncərəsində MAX=5.

## Nəticə səhifəsi
Faiz dairəsi, düzgün/səhv/cavabsız statistikası, sərf olunan vaxt, orta sual vaxtı, səhvləri təkrar etmə düyməsi və sual-sual təfərrüatlı baxış.

## Peşəkar toxunuş səsi və animasiyalar
- **Səs** (Web Audio API, heç bir audio fayl lazım deyil): toxunuş (`tap`), seçim, düzgün/səhv cavab, naviqasia, səhifə açılışı, geri sayım, bitiş, xəta. Başlıqdakı düymə ilə söndürmə/yandırma (seçim yadda saxlanılır), mobil cihazlarda toxunuş vibrasiyası.
- **Kursor/animasiya sistemi** (`js/fx.js`): sadə və donmadan — xüsusi kursor yoxdur; toxunuş dalğası (ripple), düzgün cavabda hissəcik partlaması, nəticədə konfetti, bölmə kartlarında 3D tilt, düymələrdə maqnit effekti, sürüşdürmə ilə kartların açılışı.
- İmtahanın giriş (kompas, geri sayım) və bitiş (hesablama) animasiyaları; `prefers-reduced-motion` aktivdirsə bütün animasiyalar avtomatik söndürülür.

## Admin panel
İmtahan və ya Materiallar bölməsindəki axtarış xanasına `1006` yazın. Paneldə:
- bölmələri (Sıravi heyət / Xüsusi hazırlıq / Sertifikat-Diplom) aktiv və ya deaktiv etmək,
- sualları, variantları və düzgün cavabı dəyişmək, sualı gizlətmək, yeni sual əlavə etmək, orijinala qaytarmaq,
- dəyişikliklərin ehtiyat nüsxəsini (JSON) yükləmək və bərpa etmək.

## Səslər
Admin paneldə **Səslər** bölməsi: **8 səs paketi** (Crystal, Soft, Digital, Marine, Arcade, Aqua, Arfa, Kosmos), hər səsi sınamaq, ümumi səviyyə, səs növlərinin (toxunuş / cavab / tik-tak / vibrasiya) açılıb-bağlanması. Admin paketi seçən kimi o **avtomatik olaraq bütün istifadəçilərə** tətbiq olunur (Firebase `exam_admin/sound`, səhifə yenilənmədən). Səs yalnız düymə və itemlərə basıb buraxanda çıxır; ekrana boş toxunuş və sürüşdürmə səs vermir. Səslər brauzerdə sintez olunur (fayl yoxdur).

**Nəticə səsi:** test bitəndə faiz halqası dolarkən səs eyni sürətlə yüksəlir (rəqəm saymaqla sinxron), halqa dolanda nəticəyə uyğun final səsi çalınır (90%+ fanfar, 75%+ qələbə, 50%+ təsdiq, aşağı — yumşaq xəbərdarlıq). Admində “Nəticə səsi” düymələri ilə sınaq mümkündür.

## Admin panel dizaynı
PC-də sabit sol menyu (ikonlu naviqasiya, tema, çıxış); planşet/telefonda yuxarı zolaq (tema + bağla) və aşağıda 6 bölməlik naviqasiya. Düymə, sahə və pəncərə ölçüləri vahiddir; kiçik ekranda pəncərələr alt-vərəq kimi açılır; 320 px-dən 1280 px-ə qədər üfüqi sürüşmə yoxdur.

## Bildirişlər
Bağlı (“Yenilənir”) bölməyə basanda və bütün qısa bildirişlər (toast) ekranın **ortasında** görünür.

## Qeyd (glitch)
Saytın altındakı **GASHAM ORUJOV** yaşıl terminal üslubunda sadə glitch effektidir (qısa dilim sürüşməsi + yanıb-sönən kursor; `prefers-reduced-motion` olduqda dayanır).

## Tema
Sağ yuxarıdakı düymə ilə **Day / Night / Blue** seçilir (admin paneldə də var). Seçim brauzerdə yadda qalır, səhifə açılanda “yanıb-sönmə” olmur. Rənglər `css/style.css`-in əvvəlindəki tema dəyişənlərindədir; yeni tema əlavə etmək üçün `js/theme.js` və həmin dəyişən blokunu çoxaltmaq kifayətdir.

## Statistika (admin paneldə “Statistika” bölməsi)
- **İndi saytda**: hazırda aktiv ziyarətçilərin sayı və siyahısı (təsadüfi kod, cihaz/brauzer, hazırda baxdığı bölmə/fənn, saytda qalma müddəti). Şəxsi məlumat (ad, IP) yığılmır.
- **Bu gün (canlı)**: saytın açılma sayı, unikal ziyarətçi, orta qalma müddəti, daxil olunan fənlər, məşq/imtahan başlama və tamamlanma, orta nəticə, saat üzrə açılış, cihazlar, materiallar (Aç/Yüklə).
- **Arxiv**: keçmiş günlərin analizi növbəti gün ilk ziyarətçi və ya admin panel açılanda avtomatik hesablanıb arxivə yazılır; istənilən vaxt “Bax” ilə açılır.
- **Ən çox daxil olunan fənlər**: hər fənn üçün daxil olma, məşq, imtahan, tamamlanan, unikal ziyarətçi, orta nəticə və pay. Say yalnız məşq/imtahan həqiqətən başlayanda artır (“Yenidən başla” və “Səhvləri təkrar et” də ayrıca başlanğıcdır).
- **Günü sıfırla**: seçilmiş günün (bu gün və ya arxiv) bütün statistikası təsdiqdən sonra silinir; son sıfırlama vaxtı göstərilir. Geri qaytarmaq olmur.
- **Baza vəziyyəti**: panel açılanda yazma/oxuma yoxlanılır; Firebase Rules problemi olarsa qırmızı xəbərdarlıq çıxır.
- Admin panel açıq olduqda sayma müvəqqəti dayanır. Cihazı statistikadan həmişəlik çıxarmaq istəyirsinizsə, Statistika səhifəsindəki “Bu cihazı statistikadan çıxar” seçimindən istifadə edin (standart: sayılır).
- Məlumatlar `js/config.js`-dəki `statsPath` (`exam_stats`) yolunda saxlanılır. Firebase Realtime Database Rules-da bu yol üçün də oxuma/yazma icazəsi verilməlidir:
  `"exam_stats": { ".read": true, ".write": true }`

## Canlı yenilənmə (Firebase)
Admin dəyişiklikləri `js/config.js`-dəki Firebase layihəsinin `exam_admin` yolunda saxlanılır və `onValue` listener-i ilə bütün açıq səhifələrə dərhal ötürülür. Firebase əlçatan deyilsə sayt localStorage ilə işləməyə davam edir.

Firebase Realtime Database Rules bölməsində `exam_admin` yolu üçün oxuma/yazma icazəsi verilməlidir. Brauzer tərəfdəki `1006` admin kodu sadə giriş mexanizmidir; ciddi qorunma üçün Firebase Authentication və istifadəçi əsaslı Rules tətbiq edin.

## Fayl strukturu
- `index.html` – giriş səhifəsi
- `data/exam.js` – suallar (sual, variantlar, düzgün cavab, şəkil) · 3 bölmə / 74 fənn / 5800+ sual
- `js/config.js` – Firebase konfiqurasiyası
- `js/store.js` – verilənlər qatı (Firebase + localStorage fallback)
- `js/sound.js` – toxunuş səsləri (Web Audio)
- `js/fx.js` – kursor/toxunuş animasiyaları
- `js/theme.js` – tema sistemi (Day/Night/Blue)
- `js/stats.js` – ziyarət statistikası (canlı iştirak, gündəlik sayğaclar, arxiv)
- `js/app.js` – istifadəçi hissəsi (rejimlər, imtahan məntiqi, nəticə)
- `js/admin.js` – admin panel
- `css/style.css` – dizayn sistemi
- `pdfs/` – mənbə PDF-lər · `images/` – suallara aid şəkillər


## Yeniliklər (admin: Statistika, Canlı ekran, Notice to Mariners)

**Statistika.** “Bu gün (canlı)” kartı və **Günü sıfırla** düyməsi ən yuxarıdadır. Unikal ziyarətçi, orta qalma müddəti, Materiallara keçid, Rejimlər və Materiallar (Aç/Yüklə) hissələri silindi. “Ən çox daxil olunan fənlər” yalnız daxil olma sayı, orta nəticə və payı göstərir. Saat, bölmə, cihaz çubuqlarının və kartların üzərinə gələndə (telefonda toxunanda) qısa izah çıxır.

**Canlı ekran.** “İndi saytda” siyahısında hər cihazın yanında **Canlı bax** düyməsi var. Cihaz yalnız admin baxdığı müddətdə ekranın nüsxəsini, sürüşməni, toxunuşları və hərəkətləri Firebase-ə (`exam_stats/live/<sessiya>`) göndərir; admin onu eyni ölçüdə, real vaxtda görür (toxunduğu yer və element yazılır). **X** və ya **Esc** ilə qayıdılır; bağlananda cihaz göndərməni dayandırır.

**Deaktiv bölmə bug-ı.** Serverdən bölmələrin vəziyyəti gəlməmiş sayt hamısını “aktiv” sayırdı. İndi cavab gələnə qədər kartlarda “Yoxlanılır” yazılır və heç bir girişə icazə verilmir; fənn başlayanda və giriş animasiyasından sonra yenidən yoxlanılır.

**Notice to Mariners.** Admin → Notice: növ (Məlumat/Mühüm/Təcili), başlıq, mətn, canlı önbaxış. Yayımlanan bildiriş sayta ilk daxil olan hər kəsə dənizçi bildirişi kartı kimi göstərilir; “Təsdiq edirəm”dən sonra həmin cihazda bir daha görünmür. Yenilədikdə və ya silib yenisini yaratdıqda yeni ID alır və hamıya yenidən göstərilir.

**Geri düyməsi.** Brauzer/kompüterin geri-irəli düymələri saytdan çıxarmır: imtahan → fənlər → bölmələr → Materiallar arasında bir addım geri qaytarır (davam edən imtahandan çıxanda təsdiq soruşur; admin panel də geri ilə bağlanır).

Firebase Rules: `exam_stats/live` yolu üçün də `.read` / `.write` icazəsi olmalıdır (statistika ilə eyni qayda).

## Yeniləmə 5
- **Canlı ekran → Edit mode**: Admin → Statistika → "Canlı bax" pəncərəsində yuxarıda "Edit mode" açarı var. Söndürülü olanda yalnız izləyirsiniz (müdaxilə yoxdur). Aktiv edəndə mirror ekrana klikləmək/toxunmaq, təkər/sürüşdürmə ilə scroll və klaviatura ilə yazmaq istifadəçinin ekranında icra olunur (komanda `exam_stats/live/<key>/c`, rejim işarəsi `.../m`). Rejim söndürüləndə və ya pəncərə bağlananda komandalar icra olunmur. İstifadəçidə qısa "Admin müdaxilə edir" göstəricisi çıxır.
- **Xüsusi hazırlıq cavabları**: 2291 sualın düzgün cavabı PDF-lərlə yoxlanıldı (uyğunsuzluq yoxdur). Səbəb eyni mənalı təkrarlanan variantlar idi (məs. "1,3" və "1, 3"); 26 sualda təkrar silindi, tətbiq də eyni mətnli variantı həmişə düzgün sayır.

## Yeniləmə 6 — Sertifikat/Diplom və PDF uyğunluğu
- Sertifikat/Diplom suallarının variantları PDF-lərdən yenidən quruldu: düzgün cavab PDF-dəki mavi (cyan) işarəyə görə, yanlış variantlar PDF-dəki kimidir. Bu bölmədə əlavə (uydurma) variant əlavə edilmir və variant sayı PDF-dəki qədərdir (3–7).
- PDF-də variantı və ya cavabı olmayan hesablama tapşırıqları (planşet, kurs/pelenq hesabı və s.) çıxarıldı; cavabı PDF-də işarələnməyən bir neçə sual da çıxarıldı.
- Şəkilli suallarda şəkillər PDF-dən yenidən kəsildi/yoxlandı. Şəkildəki A/B/C/D hərfli variantlar qarışdırılmır.
- Xüsusi hazırlıq və Sıravi heyət: düzgün cavablar PDF ilə yoxlanıldı.

## Yeniləmə 7 — Şübhəli qalan hissələrin yoxlanışı
- Sıravi heyət (512) və Xüsusi hazırlıq (2291): PDF-dəki bütün "Düzgün cavab" sətirləri saytla tutuşduruldu; əskik sual yoxdur.
- Sertifikat/Diplom: cavabı PDF-də işarələnmiş, amma saytda olmayan 9 sual əlavə edildi (cəmi 3122).
- PDF-də bir neçə cavabı işarələnmiş 6 sualda işarələnən variantların hər biri düzgün sayılır.
- Pozulmuş düstur, dərəcə ("900" → "90°") və variant mətnləri düzəldildi.
- Düzgün cavabı rənglə göstərən 7 şəkil təmizləndi; artıq yazı qalan şəkillər kəsildi.
- Xüsusi hazırlıqda 2 çoxşəkilli sualda şəkillər PDF-dəki sıra və nömrələrlə quruldu.
