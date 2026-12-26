# SeamanOG

Dənizçi imtahanlarına hazırlıq platforması — **İmtahan** və **Materiallar** bölmələri. Statik saytdır: `index.html` faylını birbaşa açmaq və ya istənilən statik hostinqdə (GitHub Pages, Netlify, Vercel və s.) yerləşdirmək olar.

## Rejimlər və sual növləri

Bazada PDF-lərdən çıxarılmış **6000 real imtahan sualı** var (3 bölmə, 74 fənn):
- **Sıravi heyət (`siravi`)** — 5 fənn, **512** test sualı (A/B/C/D/E);
- **Xüsusi hazırlıq (`special`)** — 38 fənn, **2292** test sualı (A/B/C/D/E);
- **Sertifikat / Diplom (`certdip`)** — 31 fənn, **3196** sual (**3129** variantlı test + **67** variantı olmayan açıq sual).

**İki sual növü (`kind`):**
- **`kind: 'mcq'` (variantlı test — A/B/C/D/E):** bütün suallar test üsuludur. `siravi` və `special` sualları **5** variantlıdır (əvvəlki kimi); `certdip` testləri PDF-dəki kimidir — 2–7 real variant ola bilər, süni variant əlavə olunmur.
  - **Düzgün cavab dəqiq işarələnib** (`a` — düzgün variantın indeksi): hər testdə işarələnmiş variantın mətni PDF-in **“Düzgün cavab”** mətni ilə tam üst-üstə düşür. 3129 certdip testində düzgün cavab əsasən mavi (`cyan`) işarədən götürülüb; mavi işarəsi olmayan **11** sual dərin analizlə (kontekst, qarşılıqlı suallar, rəqəm hesabları, şəkil analizi) dəqiq müəyyən edilib — **naməlum cavab yoxdur**. Yaşıl/sarı/qırmızı rənglər sualın ağırlıq dərəcəsini göstərir (mavi işarə olmadıqda bəzən cavab işarəsi də ola bilər).
  - Şəkil və ya düstur variantları `oi` massivi ilə verilir (variant şəkli həmin variantla birlikdə qarışır — `o[i]` ilə `oi[i]` həmişə bir cüt kimi qarışır).
- **`kind: 'dc'` (açıq cavablı):** yalnız `certdip` daxilində variantı olmayan **67** sual (məsələ həlli/planşet tipli). Bu suallarda PDF-də nə variant, nə də yazılı cavab mətni var — cavab təxmin edilmir (`o: []`, `a: -1`, `answer` boşdur).
  - İstifadəçi öz cavabını yaza bilər, **“Düzgün cavabı göstər”** düyməsi ilə cavabı açır və **“Bildim / Bilmədim”** ilə özünü qiymətləndirir (`kind:'dc'` suallarda `o: []`, `a: -1`).

### Məşq rejimi
- Fəni seçdikdə fənnin **bütün aktiv sualları** verilir (variantlar qarışdırılır, sual mətni `\\n` sətirkeçmələri ilə düzgün sətirlərdə göstərilir).
- Variantlı suallarda cavab dərhal yoxlanılır (düzgün yaşıl, səhv qırmızı).
- `kind:'dc'` suallarda cavab açma və “Bildim/Bilmədim” özünüqiymətləndirməsi var.
- Vaxt limiti yoxdur; keçən vaxt göstərilir.

### İmtahan rejimi
- Fəndən **random 20 sual** seçilir.
- Vaxt **20 dəqiqə**; vaxt bitəndə imtahan avtomatik tamamlanır (son 5 dəqiqə xəbərdarlıq, son 10 saniyə tıq-tıq səsi).
- Cavabı istənilən vaxt dəyişmək olar; nəticə sonda açıqlanır.
- Klaviatura: `1–7` (imtahandakı variant sayına uyğun) variant seçimi, `←/→` suallar arası keçid (`kind:'dc'` suallarda cavab yazmaq üçün input/textarea aktiv olduqda rəqəm düymələri variant seçmir).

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
- `data/exam.js` – suallar (`id, q, kind, o, a, answer, img, oi`) · 3 bölmə / 74 fənn / **6000** real sual (5933 `mcq` test + 67 `dc` açıq sual)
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


## Məlumat formatı və Canlı ekran (Live View) qeydləri
- Bütün baza suallarında `kind` (`'dc'` və ya `'mcq'`) saxlanılır. `kind:'dc'` üçün `o: []`, `a: -1`, `answer` mətni; `kind:'mcq'` üçün real `o` (siravi/special: 5 variant; certdip: 2–7 variant) və həmişə düzgün `a` (`0..o.length-1`) — işarələnmiş variantın mətni PDF-in “Düzgün cavab” mətni ilə eynidir.
- Admin redaktəsi (`overrides` və `custom`) `kind`, `answer` və `oi` variant şəkillərini itirmir; `oi` hər zaman `o` ilə eyni uzunluqda və paralel indeksdədir. Hid et düyməsi `id.startsWith('c')` ilə yox, `custom` bayrağı ilə müəyyən edilir (`certdip-...` baza ID-ləri 'c' ilə başladığı üçün).
- Canlı ekran (Live View) yeni variant düymələri (`A–H`, şəkilli `oi` variantları), açıq sual sahələri və nəticə kartları (`rv`) üçün aktual təsvir (`describe`) və sürətli nüsxə (`snapshot`) istifadə edir; nüsxələrdəki nisbi `images/...` şəkilləri bazanın öz URL-i əsasında yüklənir.

## Şəkil yükləmə üçün Firebase Rules (vacib)
Sual şəkilləri `exam_images` yolunda saxlanılır. `database.rules.json` faylındakı `exam_images` blokunu Firebase Console → Realtime Database → Rules bölməsinə əlavə edin (mövcud digər qaydalarınızı saxlayın). Bu olmadan şəkil yüklənməyəcək.
