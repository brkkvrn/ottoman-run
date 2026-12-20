# Ottoman Run menzil manzaraları

Koşu manzaralarında [Osmanlı İstanbul’u silüetleri](../model/ufuk.jpg) ve [Payitaht](../model/payitaht.jpg) ana referanslardır. Yeni manzara üretirken bu paftaları doğrudan stil referansı olarak kullan. İlk [Boğaz paftası](../model/bogaz.jpg) renk ve çizim arşivinde kalır. Modern köprü, motorlu vapur, elektrik direği ve günümüz yapıları silüetlere girmez.

![Koşu için dört Osmanlı İstanbul’u silüeti](../model/ufuk.jpg)

## Çizim dili

- Uzaktan bakılan, yatay 16∶9 kompozisyonlar kullan. Büyük ve okunaklı silüetler, geniş renk alanları, yumuşak geçişler ve sade geometrik gölgeler çiz. Uzaktaki katmanlar pus içinde açılır.
- Dışarıda şeftali ve mercan tonlarında gün batımı, sağdan gelen sıcak ışık, mürdüm gölgeler, kiremit çatılar ve turkuaz su kullan. Gökyüzünde birkaç ince yatay fırça izi ve küçük martılar yeterli.
- Kapalıçarşı’da sıcak taş ve kehribar ışığı, Yerebatan’da lacivert kemerler, turkuaz su yansımaları ve küçük sıcak ışıklar kullan. Kemerlerin kaçış noktasını ortada tut.
- Karakter, yazı, logo, arayüz, engel veya ikinci bir koşu yolu çizme. Fotoğraf gerçekçiliğinden, parlak yüzeylerden ve yoğun süslemelerden kaçın. Yakındaki çini, halı ve tezgâh detayları için [mekan.jpg](../model/mekan.jpg) ve 3B yapılar kullanılıyor.
- Yeni sahnede mevcut paftanın renklerini, bakış mesafesini ve detay düzeyini koru. Yalnızca mekânı belirleyen mimariyi ve çevreyi değiştir. Paneller eşit boyutlu olmalı. Ayırıcılar dar ve düz olmalı.

## Ufuk ve dönem

Koşuda İstanbul’un uzaktaki kıyısı, kubbeler, minareler, ahşap yalılar, serviler, yelkenliler ve kayıklar görünür. Ufuk yaklaşık ortadan geçer. Alttaki su panelin iki yanına ve alt kenarına kadar devam eder. Kadrajın tamamını dokunun sınırlarında tut. Yerebatan ve Kapalıçarşı iç mekân resimleri yalnızca menüde kullanılır. Koşuda kapalı hacmi 3B dükkânlar, sütunlar ve tonozlar oluşturur.

## Oyun içindeki eşleşmeler

| Menzil | Menü | Koşu |
| --- | --- | --- |
| Kapalıçarşı | kemerler üst | ufuk sol üst, tarihî yarımada |
| Haliç Tersanesi | menziller sağ üst | ufuk sağ üst, Galata ve yelkenli |
| Çinili Avlu | menziller sol üst | ufuk sağ alt, saray ve yalılar |
| Galata Çatıları | menziller sol alt | ufuk sağ üst, Galata ve yelkenli |
| Yerebatan Sarnıcı | kemerler alt | ufuk sol alt, alacakaranlık |
| Lale Bahçesi | menziller sağ alt | ufuk sağ alt, saray ve yalılar |
| Suriçi | payitaht sol üst | ufuk sol üst, tarihî yarımada |
| Boğaz Köprüsü | payitaht sağ üst | ufuk sağ alt, saray ve yalılar |
| Galata Köprüsü | payitaht sol alt | ufuk sol üst, yakında 3B Galata Kulesi |
| Kız Kulesi | payitaht sağ alt | ufuk sağ üst, yakında 3B Kız Kulesi |

![Payitaht](../model/payitaht.jpg)

![Açık hava manzaraları](../model/menziller.jpg)

![İç mekân manzaraları](../model/kemerler.jpg)

## Uygulama ve kontrol

Dönüşlerde ve bitişik yol parçalarında menzilin mimarisini sürdür. Genel bir açık yol parçası ekleme. [curves.js](../src/curves.js) uzun yüzleri bölüp tonozları, cepheleri ve korkulukları parkurun eğrisine uydurur. Hareketli öğeleri kendi bağlantı noktalarından yerleştir.

Menzilin zemini düz yolda, viraj yaklaşımında, virajda ve çıkışta aynı kalır. Kapalıçarşı ile Çinili Avlu’nun orta halısı, Galata’nın kiremitleri ve Yerebatan’ın sığ suyu dönüş boyunca yolu izler. Yeni kaplamayı [architecture.js](../src/architecture.js) içindeki ortak `deck` işlevinde tanımla. Virajdaki taş taban yalnızca taşıyıcı yüzeydir. İlk kontrol için 72–84 metre arasındaki dönüşe bak.

[artwork.js](../src/artwork.js) paftaları böler ve kadrajı ayarlar. [world.js](../src/world.js) menzil ve kamera yönünü çizime aktarır. Yeni görsel ekledikten sonra `npm run build` ile oyunu güncelle. Yatay ve dikey ekranda menüyü, koşu başlangıcını ve virajı kontrol et. Menzilin simgesi okunmalı, komşu panelin kenarı görünmemeli ve engeller arka plandan ayırt edilebilmeli.
