# Ottoman Run — Pala Rıza

**Oyunu açmak için `index.html` dosyasına çift tıkla.** WebGL 2 destekli bir tarayıcı yeterli. Three.js, Pala Rıza modeli, dokular ve yazı tipleri HTML içine gömülüdür. İnternet bağlantısı ve yerel sunucu gerekmez.

## Oynanış

| Hareket | Klavye | Dokunmatik |
| --- | --- | --- |
| Menüde Pala Rıza'yı döndür | Fareyle sürükle | Parmakla sürükle |
| Sefere çık / yeniden başla | Enter veya Boşluk | Sefere Çık |
| Şerit değiştir | ← → veya A D | Yana kaydır |
| Sandığın üzerinden atla | ↑, W veya Boşluk | Yukarı kaydır |
| Tentenin altından kay | ↓ veya S | Aşağı kaydır |
| Dönerek hücum | F tuşuna bas veya basılı tut | Sağ alttaki ↻ düğmesine dokun veya basılı tut |
| Mola ver / sürdür | Esc veya P | Duraklat simgesi / Sefere Devam |

Oyunda altı menzil var: Kapalıçarşı, Haliç Tersanesi, Çinili Avlu, Galata Çatıları, Yerebatan Sarnıcı ve Lale Bahçesi. Her sefer tek bir menzilde geçer; virajlar aynı bölgenin içinden devam eder. Başta yalnızca Kapalıçarşı açıktır. Açık olan en son menzilde 800 metre koşunca sıradaki menzil açılır; bunu göstergede “AÇILDI” yazısı ve bir mehter vuruşu haber verir. Kilitli menziller menüde kilitle görünür ve Sefere Çık düğmesi kapanır. Menzil değiştirirken ekran kısa bir süre tamamen kararır, yeni menzil arkada kurulur ve ekran yeniden açılır. Menüde karakterin önündeki zemin ve virajların girişleri de bulundukları menzilin zeminiyle döşenir. Açılan menziller ve son seçilen menzil tarayıcının yerel depolamasında saklanır. İlk parkur her bölgeye özgüdür. İlerledikçe virajların yönü ve engel dizilimi değişir.

Sütunları geçmek için şerit değiştir. Kırmızı ve sarı işaretli boşlukların üzerinden zıpla. Havadayken aşağı hareketi hızlı iniş sağlar. Kayarken yerde toz kalkar. Üç mühür bir kalkan kazandırır. Kalkan tek çarpmada ya da düşüşte tüketilir. Mühürler virajlarda çıkar, ama hız ne olursa olsun aralarında en az 10 saniyelik koşu olur; böylece yüksek hızda kalkan sürekli yenilenip her engeli dağıtmaz.

F ile kendi şeridindeki eşkıyayı savurabilir veya sandığı kırabilirsin. Rıza her yeni hücumun başında bir kez “Hobaaa!” diye bağırır. F ya da ↻ basılı kaldığı sürece dönüş ve rüzgâr sesi kesintisiz sürer. Bırakınca son dönüşünü tamamlar. Aynı sırada yalnızca bir hedefe vurabilir. Hücum bir eşkıyayı savurduğunda, “Hobaaa!” bittikten sonra bir kez “Çekilin yoldan deyyuslar!” der. Aynı hücumda kaç eşkıya savrulursa savrulsun bu replik tek sefer çalar. Çaldıktan sonraki 10 saniye boyunca yeniden tetiklense de susar.

Engele çarpınca veya gedikten düşünce “Eyvah yandık!” der. Koşu sırasında önceki rekor geçildiği anda bir kez “Osmanlı durmaz!” duyulur. Menüde Pala Rıza'yı sürükleyerek döndürebilirsin. Bırakınca hızı azalır ve yüzünü yeniden kameraya döner. Döndürdüğünde kendi repliğini söyler; replik bitmeden yeniden başlamaz. Konuşurken başının yanında “Benim adım PALA RIZA” yazan üç boyutlu bir konuşma balonu belirir.

Koşu sırasında Rıza ara sıra `senisteben.mp3` ya da `fermanpadisahindir.mp3` repliğini söyler. İlki koşunun 25. ile 40. saniyeleri arasında, sonrakiler 30 ile 50 saniyede bir, rastgele seçilerek çalar. Aynı replik arka arkaya gelmez ve başka bir replik sürerken araya girmez.

Hücumla savrulan eşkıya ve kırılan sandık sesleri sentezlenir. Vuruşta önce kolun savrulması, ardından gövdeye inen pes bir darbe, uzaklaşan bir uçuş ve uzakta yere düşüş duyulur. Kırılmada çatırdama, düşen tahtalar ve pirinç çivilerin çınlaması gelir. İkisinin üzerinde kısa bir oda yankısı vardır.

Şan puanı her metrede bir artar. Her akçe 25 puan, kırılan her sandık veya sandık yığını 50 puan, savrulan her eşkıya 100 puan kazandırır. Sürat 8 m/s ile başlar ve bir üst sınırı yoktur: koşu sürdükçe artmaya devam eder (yaklaşık 770 m'de 80 km/sa, 2.000 m'de 170 km/sa). Hızlandıkça Rıza 80 km/sa'e kadar kademeli olarak 8 derece daha öne eğilir. Kameranın görüş açısı hızla genişler ama yavaşlayarak bir sınıra yaklaşır, böylece görüntü hiçbir hızda bükülmez. Simülasyon tek adımda 40 cm'den fazla ilerleyeceği hızlarda adımı böler, böylece çok yüksek hızda da engellerin ve akçelerin içinden geçilmez. Rekor, tarayıcı izin veriyorsa yerel depolamada saklanır.

Menüde Palace Courtyard Menu %75, koşuda Welcome Fanfare %100 seviyesinde döngü halinde çalar. Sefere çıkınca menü müziği susarken fanfar baştan başlayıp yükselir, otağa dönünce tersi olur. Açılışta iki replik boyunca müzik geçici olarak %23’e iner. Tarayıcı ilk açılışta otomatik çalmayı engellerse nota düğmesine dokunabilir veya oyuna başlamak için tıklayabilirsin. Nota düğmesi sadece müziği, hoparlör düğmesi bütün sesleri açıp kapatır. Tarayıcı müziği kendiliğinden durdurursa (telefon araması, başka bir uygulamanın sesi, iOS'un ses bağlamını kesmesi) oyun her saniye kontrol edip müziği yeniden başlatır. Yanınca müzik yavaşça susar. Yeni sefere çıkınca fanfar baştan başlar ve yavaşça yükselir.

Her bölgenin kendi ortam sesi vardır: Kapalıçarşı'da kalabalık uğultusu ve bakır şıngırtısı, Haliç'te dalga, martı ve kereste gıcırtısı, Çinili Avlu'da çeşme ve serçeler, Galata'da kiremitlerin üstünde rüzgâr, Yerebatan'da havuza damlayan su ve uğultu, Lale Bahçesi'nde kuş sesleri. Bölge değişince ortam sesleri birbirine yumuşakça geçer. Müzik de bölgeye göre renk alır: Yerebatan'da sarnıçta yankılanır, Haliç'te açılır.

Ayak sesleri zemine göre değişir: çarşıda taş, tersanede tahta, avluda çini, Galata'da kiremit, sarnıçta ıslak taş, bahçede çakıl. Hız arttıkça fanfarın vuruşuna oturan bir davul katılır: 45 km/sa'ten itibaren düm, 90 km/sa'ten itibaren aralara tek, 140 km/sa'ten sonra zil. Arka arkaya toplanan her akçe Hicaz makamında bir nota yükselir, 1,6 saniye ara verince seri baştan başlar. Rekor kırılınca kös, nakkare ve zilden oluşan bir mehter vuruşu, mühür alınca bir kös ve zil duyulur.

Bu seslerin hepsi `src/soundscape.js` içinde yükleme ekranı sırasında sentezlenir; ses dosyası eklemez. Davulun zamanlaması fanfarın ölçülen vuruşuna dayanır: periyot 0,5516 s, ilk vuruş 0,264 s.

Lale Bahçesi'nin kenarlarında çiçek açmış erguvanlar ve selviler durur. `src/trees.js` ikisini de üretir: erguvanın çatallanan gövdesi ve pembe çiçek kümeleri, selvinin ise üst üste binen ince yaprak katmanları vardır. Şeritteki selvi engeli de aynı modeli kullanır.

Ana ekrana eklendiğinde Pala Rıza'nın yüzü ikon olarak görünür (`apple-touch-icon.png`, `icons/`, `manifest.webmanifest`). Bu dosyaların oyunla aynı klasörde yayınlanması gerekir.

Sefere Çık dediğinde ekran kararır, kamera Rıza’nın arkasına geçer ve müzik eşliğinde yaklaşır. İlk koşu adımında “Hayde bre!”, ardından “Ezelim bakalım gafilleri!” duyulur. 3,35 saniyelik açılışın sonunda göstergeler görünür ve kontrol sana geçer. Açılışta Esc ile otağa dönebilirsin. Yeniden Sefere Çık ve Sefere Devam doğrudan koşuya geçer.

İlk viraj 72. metrede sağa, ikincisi sola döner. Pala Rıza yolu otomatik takip eder. Yön uyarısı açıkken viraj yönüne komut verirsen dönüşe biraz daha erken yatar. Ok tuşları, A ve D veya yana kaydırma virajın girişinde, içinde ve çıkışında şerit değiştirir. Yalnızca engellere çarptığında koşu biter.

## Dil

Sağ üstteki TR/EN düğmesi bütün menüleri, göstergeleri, ipuçlarını, yükleme ekranını ve konuşma balonunu Türkçe ile İngilizce arasında değiştirir. Seslendirmeler her iki dilde de Türkçe kalır, oyunun adı her iki dilde de Ottoman Run'dır. Seçim yerel depolamada saklanır; ilk açılışta tarayıcının dili kullanılır. Bütün yazılar `src/lang.js` içindedir.

## Pala Rıza

- `model/PalaRiza.html` modeli fare veya parmakla döndürüp yakınlaştırabileceğin bağımsız önizlemedir.
- Önizlemede **Koş** ve **Yan görünüm** ile adımları profilden incele. **Diğer yan** karşı tarafa geçer. **Ayaklara odaklan** çarıkları yakınlaştırır. **Yavaş çekim** oynatma hızını dörtte bire indirir.
- `model/PalaRiza.glb` tek bir iskelet, 20 kemik, 39.600 üçgen, iki malzeme ve gömülü JPEG doku içerir. Dört yerinde animasyon klibi `Idle`, `Run`, `Jump` ve `Slide` adlarını taşır. İleri hareket ve zıplama yüksekliği oyun mantığına aittir.
- `model/slippers.js` çarıkların deri gövdesini, tabanını, bilek kenarını ve lale işlemesini üretir. Ön ayak, itiş sırasında ayak bileğinden bağımsız bükülür. Koşuda ayak bileği hedeflerinden diz ve kalça açılarını iki parçalı ters kinematik ile hesaplıyoruz.
- `model/sculpt.js` üç görünüşten elle çıkarılan kesitlerden modeli üretir. `model/atlas.js` her parçayı çevreleyen silindirik UV koordinatları ve 2048 × 2048 piksel doku atlası oluşturur. Yüz, yelek ve sırt işlemeleri seçilen Higgsfield çiziminden gelir. Saç, kol, kuşak ve şalvarın dokuları kodla üretilir.
- Sağ ve sol köprücük, el ve ön ayak kemikleri ayrı hareket eder. Parmaklar el kemiğine bağlıdır. Kumaş iskeletle hareket eder, ayrı bir kumaş simülasyonu yoktur.
- Modelin bakış yönü +Z, yukarı ekseni +Y'dir. Oyun karakteri −Z yönüne çevirir. Başka bir motor için GLB dosyasını kendi glTF içe aktarıcısıyla alıp hareketleri oyun durumlarına bağla.

## Kara Eşkıya

- Şeritteki eşkıyalar `model/KaraEskiya.glb` modelidir: 14.000 üçgen, gömülü 2048 × 2880 piksel JPEG doku, iskeletsiz. Yerde dururlar. `src/hazards.js` içindeki bir köşe gölgelendiricisi göğsü ve göbeği nefesle şişirir, kolları omuzdan hafifçe sallar ve başı yavaşça çevirir. Her eşkıya durduğu yere göre kendi evresinde hareket eder.
- Model `konseptler/dusman-kara-eskiya.png` görünüş sayfasından (Higgsfield, Seedream 5.5) üretilir. Sayfa önden, soldan, sağdan ve arkadan dört görünüş içerir. İkinci seçenek `konseptler/dusman-kara-eskiya-2.png` dosyasındadır.
- `model/eskiya/masks.py` figürleri stüdyo fonundan ayırır. `model/eskiya/build.py` siluetlerden hacmi oyar, her yatay kesiti yuvarlar ve kolları omza kadar ayrı izler. Yüzeyi çıkarır, sadeleştirir ve her doku pikselini onu gören görünüşlerden açıya göre karıştırarak boyar. Hiçbir görünüşün düz göremediği yüzeyler (kolun gövdeye bakan iç yüzü, kolun arkasında kalan böğür) dokunun alt katmanlarında kendi yerini alır ve rengini en yakın iyi görülen komşularından alır.
- Yeniden üretmek için önce Python paketlerini kur: `pip install numpy scipy opencv-python scikit-image fast-simplification`. Sonra `python model/eskiya/build.py konseptler/dusman-kara-eskiya.png model/KaraEskiya.glb` çalıştır. `node model/eskiya/preview.mjs model/KaraEskiya.glb .checks/eskiya.png` beş açıdan önizleme çizer.

## Kaynak yapısı

- `src/runner.js` sabit adımlı simülasyonu, şeritleri, engelleri, skor ve çarpışmaları yönetir. Tarayıcıya ve Three.js'e bağımlılığı yoktur.
- `src/journey.js` menzilleri, menzil açma mesafesini, mühür aralığını, yükseklikleri, engel sıralarını ve hız eğrisini belirler. `src/architecture.js` ve `src/hazards.js` çevre, eşkıya ve engel modellerini oluşturur.
- `src/ornament.js` Higgsfield ile üretilen görselden hazırlanan `model/istanbul.jpg` içindeki 16 motifi yüzeylere uygular. Tekrarlanan desenlerde fiziksel ölçek sabittir. Uzun yüzeylerin kenarlarında son tekrar kesilir.
- `src/route.js` 12 metrelik yol parçalarını, 45° ve 90° virajların kademeli eğrilerini ve yerel koordinatları hesaplar. `src/districts.js` çarşı, kıyı, yelkenli, kule ve viraj modellerini oluşturur.
- `src/world.js`, `art.js` ve `shapes.js` parkuru, prosedürel dokuları, ışıkları ve nesneleri oluşturur.
- `src/motion.js` hem GLB kliplerini hem dinamik oyun hareketlerini üretir. Yere basışta çarığın ön bölümü kaldırım taşını izler. Ayak havadayken uyluk, diz ve ayak açıları ara karelerle hesaplanır. `src/hero.js` koşu evresini simülasyonun zamanı ve mesafesinden hesaplar.
- `src/main.js` girişleri, kamerayı ve oyun akışını yönetir. `src/audio.js` Web Audio ile efektleri ve replikleri çalar; ortam sesleri, adımlar, davul ve mehter `src/soundscape.js` içinde sentezlenir. `build.mjs` iki müziği, açılış repliklerini ve hücum nidasını `audio` klasöründen oyun HTML'ine gömer.
- `src/page.html` ve `src/style.css` arayüz kaynaklarıdır. Derlenmiş HTML dosyalarının üzerine her derlemede yeniden yazılır.

## Geliştirme

Node.js 22 ile test edildi. Kaynak kod değişirse proje klasöründe `npm ci`, ardından `npm run build` çalıştır. Model geometrisi ya da hareketleri değişirse önce `npm run model`, sonra `npm run build` çalıştır. Model üretimi yerelde gerçekleşir ve orijinal konsept PNG dosyasına ihtiyaç duyar.

Açılıştaki yükleme ekranı bütün bölgeleri ve engelleri önceden kurar, sesleri çözer, her modeli, efekti ve arayüz ekranını görünmeden bir kez çizdirir. Böylece gölgelendirici derlemesi ve GPU yüklemeleri koşu sırasında değil, yükleme sırasında olur. `node tests/hitches.mjs` gerçek ekran kartında üç koşuyu gerçek zamanlı oynar; açılışta veya koşuda 50 ms'yi aşan bir kare olursa başarısız olur.

`npm test` oyun mantığını, eklem ağırlıklarını, koşu açılarını ve dört animasyonda tabanların zemine uzaklığını denetler. Her başlangıç bölgesinden 500 engel sırası boyunca normal kontrollerle bir geçiş dener. `npm run smoke` oyun, müzik, parkur ve model önizlemesini Chrome'da sınar. Ön ayağın altındaki taşın boylamasına kaymasını dört hızda ölçer. Koşunun dört açıdan 15'er karesini `.checks` klasörüne kaydeder. `node tests/showcase.mjs` bölge önizlemelerini aynı klasöre yazar. Model üretimi ve tarayıcı testleri Windows'taki varsayılan Chrome yolunu kullanır. Başka bir konum için `CHROME_PATH` ortam değişkenini ayarla.

Three.js ve yazı tipi lisansları iki bağımsız HTML dosyasına eklenmiştir.
