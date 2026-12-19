# Ottoman Run — Pala Rıza

**Oyunu açmak için `index.html` dosyasına çift tıkla.** WebGL 2 destekli bir tarayıcı yeterli. Three.js, Pala Rıza modeli, dokular ve yazı tipleri HTML içine gömülüdür. İnternet bağlantısı ve yerel sunucu gerekmez.

## Oynanış

| Hareket | Klavye | Dokunmatik |
| --- | --- | --- |
| Sefere çık / yeniden başla | Enter veya Boşluk | Sefere Çık |
| Şerit değiştir | ← → veya A D | Yana kaydır |
| Sandığın üzerinden atla | ↑, W veya Boşluk | Yukarı kaydır |
| Tentenin altından kay | ↓ veya S | Aşağı kaydır |
| Dönerek hücum | F tuşuna bas veya basılı tut | Sağ alttaki ↻ düğmesine dokun veya basılı tut |
| Mola ver / sürdür | Esc veya P | Duraklat simgesi / Sefere Devam |

Başlangıç bölgesini menüdeki oklarla seç. Kapalıçarşı, Haliç Tersanesi, Çinili Avlu, Galata Çatıları, Yerebatan Sarnıcı ve Lale Bahçesi sırayla birbirine bağlanır. İlk parkur her bölgeye özgüdür. İlerledikçe virajların yönü ve engel dizilimi değişir.

Sütunları geçmek için şerit değiştir. Kırmızı ve sarı işaretli boşlukların üzerinden zıpla. Havadayken aşağı hareketi hızlı iniş sağlar. Kayarken yerde toz kalkar. Üç mühür bir kalkan kazandırır. Kalkan tek çarpmada ya da düşüşte tüketilir.

F ile kendi şeridindeki eşkıyayı savurabilir veya sandığı kırabilirsin. Rıza her yeni hücumun başında bir kez “Hobaaa!” diye bağırır. F ya da ↻ basılı kaldığı sürece dönüş ve rüzgâr sesi kesintisiz sürer. Bırakınca son dönüşünü tamamlar. Aynı sırada yalnızca bir hedefe vurabilir.

Şan puanı her metrede bir artar. Her akçe 25 puan, kırılan her sandık veya sandık yığını 50 puan, savrulan her eşkıya 100 puan kazandırır. Sürat 8 m/s ile başlar ve 80 km/sa değerine ulaşır. Hızlandıkça Rıza kademeli olarak 8 derece daha öne eğilir. Rekor, tarayıcı izin veriyorsa yerel depolamada saklanır.

Welcome Fanfare menüde %75, koşuda %100 seviyesinde döngü halinde çalar. Açılışta iki replik boyunca müzik geçici olarak %23’e iner. Tarayıcı ilk açılışta otomatik çalmayı engellerse nota düğmesine dokunabilir veya oyuna başlamak için tıklayabilirsin. Nota düğmesi sadece müziği, hoparlör düğmesi bütün sesleri açıp kapatır.

Sefere Çık dediğinde ekran kararır, kamera Rıza’nın arkasına geçer ve müzik eşliğinde yaklaşır. İlk koşu adımında “Hayde bre!”, ardından “Ezelim bakalım gafilleri!” duyulur. 3,35 saniyelik açılışın sonunda göstergeler görünür ve kontrol sana geçer. Açılışta Esc ile otağa dönebilirsin. Yeniden Sefere Çık ve Sefere Devam doğrudan koşuya geçer.

İlk viraj 72. metrede sağa, ikincisi sola döner. Pala Rıza yolu otomatik takip eder. Yön uyarısı açıkken viraj yönüne komut verirsen dönüşe biraz daha erken yatar. Ok tuşları, A ve D veya yana kaydırma virajın girişinde, içinde ve çıkışında şerit değiştirir. Yalnızca engellere çarptığında koşu biter.

## Pala Rıza

- `model/PalaRiza.html` modeli fare veya parmakla döndürüp yakınlaştırabileceğin bağımsız önizlemedir.
- Önizlemede **Koş** ve **Yan görünüm** ile adımları profilden incele. **Diğer yan** karşı tarafa geçer. **Ayaklara odaklan** çarıkları yakınlaştırır. **Yavaş çekim** oynatma hızını dörtte bire indirir.
- `model/PalaRiza.glb` tek bir iskelet, 20 kemik, 39.600 üçgen, iki malzeme ve gömülü JPEG doku içerir. Dört yerinde animasyon klibi `Idle`, `Run`, `Jump` ve `Slide` adlarını taşır. İleri hareket ve zıplama yüksekliği oyun mantığına aittir.
- `model/slippers.js` çarıkların deri gövdesini, tabanını, bilek kenarını ve lale işlemesini üretir. Ön ayak, itiş sırasında ayak bileğinden bağımsız bükülür. Koşuda ayak bileği hedeflerinden diz ve kalça açılarını iki parçalı ters kinematik ile hesaplıyoruz.
- `model/sculpt.js` üç görünüşten elle çıkarılan kesitlerden modeli üretir. `model/atlas.js` her parçayı çevreleyen silindirik UV koordinatları ve 2048 × 2048 piksel doku atlası oluşturur. Yüz, yelek ve sırt işlemeleri seçilen Higgsfield çiziminden gelir. Saç, kol, kuşak ve şalvarın dokuları kodla üretilir.
- Sağ ve sol köprücük, el ve ön ayak kemikleri ayrı hareket eder. Parmaklar el kemiğine bağlıdır. Kumaş iskeletle hareket eder, ayrı bir kumaş simülasyonu yoktur.
- Modelin bakış yönü +Z, yukarı ekseni +Y'dir. Oyun karakteri −Z yönüne çevirir. Başka bir motor için GLB dosyasını kendi glTF içe aktarıcısıyla alıp hareketleri oyun durumlarına bağla.

## Kaynak yapısı

- `src/runner.js` sabit adımlı simülasyonu, şeritleri, engelleri, skor ve çarpışmaları yönetir. Tarayıcıya ve Three.js'e bağımlılığı yoktur.
- `src/journey.js` bölge sırasını, yükseklikleri, engel sıralarını ve hız eğrisini belirler. `src/architecture.js` ve `src/hazards.js` çevre, eşkıya ve engel modellerini oluşturur.
- `src/ornament.js` Higgsfield ile üretilen görselden hazırlanan `model/istanbul.jpg` içindeki 16 motifi yüzeylere uygular. Tekrarlanan desenlerde fiziksel ölçek sabittir. Uzun yüzeylerin kenarlarında son tekrar kesilir.
- `src/route.js` 12 metrelik yol parçalarını, 45° ve 90° virajların kademeli eğrilerini ve yerel koordinatları hesaplar. `src/districts.js` çarşı, kıyı, yelkenli, kule ve viraj modellerini oluşturur.
- `src/world.js`, `art.js` ve `shapes.js` parkuru, prosedürel dokuları, ışıkları ve nesneleri oluşturur.
- `src/motion.js` hem GLB kliplerini hem dinamik oyun hareketlerini üretir. Yere basışta çarığın ön bölümü kaldırım taşını izler. Ayak havadayken uyluk, diz ve ayak açıları ara karelerle hesaplanır. `src/hero.js` koşu evresini simülasyonun zamanı ve mesafesinden hesaplar.
- `src/main.js` girişleri, kamerayı ve oyun akışını yönetir. `src/audio.js` Web Audio ile efektleri ve replikleri çalar. `build.mjs` müziği, açılış repliklerini ve hücum nidasını `audio` klasöründen oyun HTML'ine gömer.
- `src/page.html` ve `src/style.css` arayüz kaynaklarıdır. Derlenmiş HTML dosyalarının üzerine her derlemede yeniden yazılır.

## Geliştirme

Node.js 22 ile test edildi. Kaynak kod değişirse proje klasöründe `npm ci`, ardından `npm run build` çalıştır. Model geometrisi ya da hareketleri değişirse önce `npm run model`, sonra `npm run build` çalıştır. Model üretimi yerelde gerçekleşir ve orijinal konsept PNG dosyasına ihtiyaç duyar.

`npm test` oyun mantığını, eklem ağırlıklarını, koşu açılarını ve dört animasyonda tabanların zemine uzaklığını denetler. Her başlangıç bölgesinden 500 engel sırası boyunca normal kontrollerle bir geçiş dener. `npm run smoke` oyun, müzik, parkur ve model önizlemesini Chrome'da sınar. Ön ayağın altındaki taşın boylamasına kaymasını dört hızda ölçer. Koşunun dört açıdan 15'er karesini `.checks` klasörüne kaydeder. `node tests/showcase.mjs` bölge önizlemelerini aynı klasöre yazar. Model üretimi ve tarayıcı testleri Windows'taki varsayılan Chrome yolunu kullanır. Başka bir konum için `CHROME_PATH` ortam değişkenini ayarla.

Three.js ve yazı tipi lisansları iki bağımsız HTML dosyasına eklenmiştir.
