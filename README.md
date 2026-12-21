# Ottoman Run — Pala Rıza

Windows’ta menü müziğinin oyun içinde tıklama gerektirmeden başlaması için `Sesli Baslat.cmd` dosyasını aç. Bu başlatıcı Chrome veya Edge'i ayrı bir oyun profiliyle açar. Normal tarayıcı profilinin ayarları değişmez. Rekor ve tercihler profiller arasında paylaşılmaz. HTML dosyasını doğrudan açtığında tarayıcı otomatik sesi engellerse ilk tuş veya dokunuş müziği başlatır.

**Oyunu açmak için `index.html` dosyasına çift tıkla.** WebGL 2 destekli bir tarayıcı yeterli. Three.js, Pala Rıza modeli, dokular ve yazı tipleri HTML içine gömülüdür. İnternet bağlantısı ve yerel sunucu gerekmez.

## Grafik testleri

Tarayıcı testleri Windows'ta Direct3D 11 ile açılır. `tests/graphics.mjs` her testin başında WebGL 2 aygıtını yazdırır. Aygıt bulunamazsa veya bilinen bir yazılım çizicisi algılanırsa test durur. Ekran kartı olmayan ortamlarda yalnızca ihtiyaç halinde `OTTOMAN_RENDERER=software` ile SwiftShader seçilebilir.

`npm run test:game` ve `npm run smoke` test dosyalarını sırayla çalıştırır. Python model üretiminde OpenCV için iki, OpenMP ve BLAS kitaplıkları için birer iş parçacığı ayarlanır. Bu ayarlar yalnızca ilgili Python sürecinde geçerlidir.

## Menzil Atlası ve günlük parkurlar

Ana menüde menzil adına dokun veya **M** tuşuna bas. Her menzilin resmini, engel ipucunu, rekorunu ve kilit şartını burada görebilirsin. Oklarla gez. **Bu menzili seç** düğmesiyle otağa dönüp normal bir sefere çıkabilirsin.

**Günün parkuru** seçtiğin menzili hemen başlatır. Her menzilin virajları ve engelleri aynı hız ayarıyla o gün boyunca aynı sırada gelir. Tarih cihazın yerel saatine göre değişir. Günlük rekor her menzil ve iki hız ayarı için ayrı tutulur. Deneme ve normal kayıtlar da ayrıdır. **Aynı parkur** ile tekrar oynarsan önceki seferin hızı ve yol düzeni korunur.

Her menzilde **Firuze, Yakut ve Lacivert** olmak üzere üç nişan var. Ekranda nişan göründüğünde belirtilen şeride geç. Virajın sonundaki akçeleri izleyip nişana ayakta dokun. Her nişan 5 akçe kazandırır. Mehter Marşı sırasında ödül ikiye katlanır. Yarım kalan seferde aldığın nişanlar da atlasta kalır.

## Menzil rehberi

Yeni arka planlar için [menzil manzaralarının görsel stiline ve panel eşleşmelerine](konseptler/menzil-manzaralari.md) bak.

| Menzil | Parkurda neye dikkat etmeli? |
| --- | --- |
| Kapalıçarşı | Devrilen meyve tezgâhının üzerinden atla. Seyyar satıcı yol değiştirirken akçelerin olduğu tarafta kal. |
| Haliç Tersanesi | Sallanan iskele çökerken atla. Beşli yük sağa sola, tekli sandıklar ileri geri sallanır. Altlarından kay veya tekli sandığı hücumla kır. |
| Çinili Avlu | Açılan çinili kapıdan geç. Kalkanlı muhafızı F veya ↻ ile savur. |
| Galata Çatıları | Kiremitler dökülürken karşı çatıya atla. Mahyayı aş, çamaşırların altından kay. |
| Yerebatan Sarnıcı | Sığ suyun içindeki akçeleri topla. Yükselen dalganın üzerinden atla. Sütunlar kayarken okların gösterdiği şeride geç. |
| Lale Bahçesi | Çitlerin arasında açık yolu seç ya da daha fazla akçe için çiçekliğin üzerinden atla. |
| Suriçi | Surların üzerinde kalkanlı muhafızlara karşı dön, çivili kütüğün üzerinden atla. |
| Boğaz Köprüsü | Askı halatları arasındaki açılır bariyerin altından kay. |
| Galata Köprüsü | Seyyar satıcılara dikkat et ve balık ağlarının altından kay. |
| Kız Kulesi | Dalgalar ve yükselen iskele zincirlerinin üzerinden atla. |

Tek ok bir şerit, çift ok iki şerit değiştirmen gerektiğini gösterir. Viraj çıkışları sürate göre uzar. Her menzilde dört özel engel dizisi karışık sırayla gelir. İlk tanıtım bölümünden sonra tüm dizileri görmeden aynı dizi tekrar etmez.

Yeni hareketli engellerde mavi yukarı ok zıplamayı, kırmızı aşağı ok kaymayı gösterir. Engelin yanında daima bir geçiş şeridi bulunur.

| Hareket | Menzile özgü engeller |
| --- | --- |
| Zıpla | Haliç Tersanesi’nde ırgat, Galata Çatıları’nda rüzgârgülü, Yerebatan’da su çarkı, Suriçi’nde kalkanlar, Galata Köprüsü’nde balık tezgâhı |
| Kay | Kapalıçarşı’da dokuma tezgâhı, Çinili Avlu’da çini göbek, Lale Bahçesi’nde çiçek kemeri, Boğaz Köprüsü’nde makara, Kız Kulesi’nde asma fener |

## Menzil düşmanları

Kapalıçarşı’da Baharatçı, Haliç’te Tersaneci, Çinili Avlu’da Çinici, Galata çatılarında Çatı Hırsızı, Yerebatan’da Sarnıç Bekçisi, Lale Bahçesi’nde Laleci, Suriçi’nde Topçu, Boğaz Köprüsü’nde Boğaz Akıncısı, Galata Köprüsü’nde Balıkçı ve Kız Kulesi’nde Kule Beyi karşına çıkar. Her menzilde ayrıca kalkanlı nöbetçiler bulunur.

Higgsfield ile üretilen dört açılı kaynaklar `konseptler/dusmanlar` altında. `model/dusmanlar/build.py` sabit modelleri üretir. Hazır modeller üzerinde `npm run rig:enemies` komutu Pala Rıza'nın 20 kemikli hiyerarşisini uygular. Hareketleri oyun sırasında `src/enemies.js` yönetir. Sonrasında `npm run build` ile HTML dosyalarını yenile. `npm run test:game` kontrolleri ve iskeletleri sınar.

## Oynanış

| Hareket | Klavye | Dokunmatik |
| --- | --- | --- |
| Menüde Pala Rıza’dan replik dinle | Karaktere tıkla | Karaktere dokun |
| Menüde Pala Rıza'yı döndür | Fareyle sürükle | Parmakla sürükle |
| Sefere çık / yeniden başla | Enter veya Boşluk | Sefere Çık |
| Menzil Atlası | M | Otağda menzil adına dokun |
| Sonuç ekranında aynı parkuru tekrarla | R | Aynı parkur |
| Şerit değiştir | ← → veya A D | Yana kaydır |
| Sandığın üzerinden atla | ↑, W veya Boşluk | Yukarı kaydır |
| Tentenin altından kay | ↓ veya S | Aşağı kaydır |
| Dönerek hücum | F veya sol fare tuşuna bas ya da basılı tut | Oyun alanına çift dokun veya ↻ düğmesini kullan |
| Gazap doldur (deneme) | G | Gazap göstergesine dokun |
| Şahi Topu (deneme) | C | Gazap menüsünde Şahi Topu kartını seç |
| Diğer kudretler (deneme) | V Truva, Z Zırh, K Kese, M Mehter | Gazap kartlarından seç |
| Ok Yağmuru (deneme) | O | Gazap menüsünde Ok Yağmuru kartını seç |
| Dört avuç doldur (deneme) | H | Gazap yanındaki +4 Avuç düğmesine dokun |
| Osmanlı Tokadı | T | Dört avuç topladıktan sonra avuç simgesine dokun |
| Mola ver / sürdür | Esc veya P | Duraklat simgesi / Sefere Devam |

**Geçici deneme modu açık.** On menzilin tamamını oynayabilirsin. Deneme seferleri rekorunu, açtığın menzilleri ve son menzil seçimini değiştirmez. Kalıcı ilerlemeyle oynamak için adresi `index.html?test=0` ile bitir. Bu modda başta Kapalıçarşı açıktır. Yeni menzil için ilk hedef 800 metredir. Hedef her menzilde 150 metre artar. Galata Köprüsü’nde 2.000 metreyi tamamlayınca Kız Kulesi açılır.

**Ayarlar** içinden bir sonraki yeni sefer için **80 km/sa sınırı** açılabilir. Varsayılan sürat artışı korunur. Sol el seçeneği hücum ve tokat düğmelerini sola taşır. Dokunmatik ekranlarda parmak kaydırma mesafesini kısa, normal veya uzun seçebilirsin. Engel ipucunun altındaki çizgi en yakın temas yaklaştıkça kısalır.

### Standart oyun kolu

- Otağda sağ ve sol ile menzili değiştir, Y ile atlası aç. Atlasta A seçer, Y günlük parkuru başlatır, B geri döner.
- Koşuda sol çubuk veya yön tuşlarıyla şerit değiştir. A veya yukarı ile zıpla, B veya aşağı ile kay. X basılıyken hücum sürer. Tokat hazırsa Y ile vur.
- Gazap kartını sağ ve sol ile seç, A ile onayla. Start mola verir. Sonuç ekranında X aynı parkuru tekrarlar. A ana düğmeyi çalıştırır, B otağa döner.
- Harfler Xbox düzenindeki fiziksel konumları gösterir. Tarayıcıda standart düğme eşlemesi gerekir. Kol koparsa koşu duraklar. Bedesten ve ayarların tamamını kullanmak için fare veya dokunmatik ekran gerekir.

### Yol ayrımı ve hünerler

İşlemeli yollara geldiğinde solda güvenli, sağda daha çok akçeli ve engelli yol var. **Gizli geçit** için yol ayrımı uyarısı görünürken ortada dön ve köprünün başına kadar ortada kal. Üst geçit açıldığında iki yoldaki akçeler ortada birleşir.

Duvar koşusu ve tenteden sekme için işaretli yan şeritte, ipe tutunmak için orta şeritte zıpla. Bu üç etapta bir şerit normal koşuya açık kalır. Havadayken dönerek kendi şeridine hücum edebilir, aşağı komutuyla yere sert inebilirsin. Yerde şerit değiştirirken yakındaki bir hedefe omuz atarsın. Yüksekten inişte Rıza kendiliğinden takla atar.

Her menzil 2.000 metrede tamamlanır. İlk yıldızı menzile vardığında, ikincisini 8.500 şanda, üçüncüsünü 12.500 şanda kazanırsın. Sonuç ekranı mesafe, akçe, savrulan eşkıya, kırılan engel ve kudret puanlarını ayrı ayrı gösterir. Menüde menzil adının üstünde en iyi yıldız derecen görünür. Deneme ve normal sefer dereceleri ayrı kaydedilir.

### Otağ

- **Bedesten** içinden başlık, gömlek, yelek, kuşak, şalvar, çarık, tespih, kolye, bıyık, dönüş izi, ses, Osmanlı Tokadı ve hücum seçeneklerini deneyebilirsin. Rıza’yı sürükleyerek çevir. Ses seçenekleri aynı kayıtların farklı hız ve tondaki yorumlarıdır. Deneme kesen 1.500 akçeyle başlar. Envanter, kese ve rütbe normal profilden ayrı tutulur.
- **Fermanlar** her gün dört görev verir. Tamamladığın fermanın ödülünü buradan al. Toplam şanla Acemi’den Serdar’a kadar sekiz rütbede ilerlersin. Akçe harcamak rütbeni düşürmez.
- **Hava** menüsünde gün doğumu, öğle, gün batımı, mehtap, yağmur, kar veya sis seç. Son seçimin bu tarayıcıda saklanır. Kapalıçarşı’nın örtülü bölümlerinde ve sarnıçta yağış içeri girmez.

- **Ayarlar** içinden müzik, replik, çevre ve efekt seviyelerini ayrı ayrı ayarla. Dil, görüntü kalitesi, kamera sarsıntısı ve yol ipuçları tarayıcıda saklanır.
- **Ayarlar → Görüntü** menüsünde **Otomatik** telefonda kare süresine göre çözünürlüğü ayarlar. **En yüksek** ayrıntıları ve gölgeleri tam kalitede tutar, ekran çözünürlüğünü otomatik düşürmez. **Pil tasarrufu** daha düşük çözünürlük ve daha hafif gölgeler kullanır.
- **Akçe Kesesi** Bedesten’deki bakiyeye dokununca açılır. Gerçek para ile satış henüz kapalıdır.

### Bedesten takımları

Zümrüt, Safir, Mercan, Bal Taşı, Ametist ve Oltu renklerinden birini seç. **Takımı dene** düğmesi başlığı, gömleği, yeleği, kuşağı, şalvarı, çarığı, tespihi, bıyık bağlarını ve dönüş izini aynı renkte gösterir. **Tek parça** ile seçtiğin ürüne geri dönebilir, her parçayı farklı renkte kuşanabilirsin.

İşlemeli keten gömlek 55, sırma paçalı şalvar 60 akçedir. Krem gömleğini ve klasik şalvarını ücretsiz kuşanabilirsin. Dokuz parçalık takım 750 akçedir. Bedesten aynı renkteki mevcut parçalarının bedelini toplamdan düşer. Eski yedi parçalık takımını 115 akçeye tamamlayabilirsin. Yalnızca kesenden akçe harcandığında kasa sesi duyarsın.

Tespih sol elde başparmakla işaret parmağı arasında tutulur. 33 taneli zincirin serbest kısmı koşarken sallanır. Has Sarık şekli 180 akçedir. Şekli aldıktan sonra başlığın rengini değiştirebilirsin.

Kolyeler takımdan ayrı alınır. Altı taş renginin her biri için Hilâl 145, Şems 195 akçedir. Çıkar düğmesini seçip kuşanarak kolyeyi kaldırabilirsin. Satın aldığın rengi tekrar kuşanmak ücretsizdir.

### Osmanlı Tokadı

Deneme modunda koşarken **H** veya **+4 Avuç** ile tek vuruşluk hak al. **T** ile vur veya avuç düğmesine dokun. Her vuruştan sonra tekrar doldurabilirsin. Bu işlem akçe harcamaz ve satın alma olarak kaydedilmez.

Normal modda Bedesten’den 1.000 akçeye kalıcı olarak açılır. Parkurdaki dört avucu topla, **T** tuşuna bas veya ekrandaki avuca dokun. Rıza 3,6 saniye güç toplarken parkur ve diğer kudretlerin süreleri durur. Tokat üç şeritte, virajlar dahil **200 metre** boyunca düşmanları savurur ve engelleri kırar. Boşluklardan yine atlaman gerekir. Düşmanlar havalanırken oyun kısa süreliğine ağır çekime geçer ve ardından önceki hızına döner. Yeni tokat için dört avuç daha topla. Bedesten’deki Dene düğmesi el hareketini gösterir.

### Gazap ve kudret kartları

Sefer sırasında deneme tuşları kart hakkı harcamaz. Normal ilerleme modunda (`?test=0`) kapalıdır. Ana menüde M hâlâ Menzil Atlası’nı açar. Şahi Topu’nun ateşlenmesi sırasında parkur durur. Atış Rıza’nın kartı seçtiği andaki şeridini izler ve kutu, sütun ya da düşmanla temas ettiğinde isabet kaydedilir. İkinci bir kart seçme hakkı varsa atış tamamlanana kadar saklanır.

Kartlar açıldığında dönüş rüzgârı, adımlar ve ortam sesleri durur. Müzik sürer ve başlamış replik tamamlanır. Kart seçerken dönüş tuşunu bırakırsan rüzgâr tekrar başlamaz.

Her beş düşmanda zaman yavaşlar ve seçim için durur. Üç karttan birine dokun veya 1, 2, 3 tuşlarından birine bas. Kart hemen etkinleşir. Serinin başında güçler aşağıdaki değerlerle çalışır. Her seçimle birlikte sonraki kartların kademe değeri artar.

| Kudret | İlk kademe |
| --- | --- |
| Truva Modu | 6 saniye büyür, hasar almadan engelleri ezersin. |
| Mehter Marşı | 8 saniye süreyle zamanı %30 yavaşlatır. Akçe ve şan ikiye katlanır. |
| Şahi Topu | Bulunduğun şeritte 65 metreyi temizler. |
| Ok Yağmuru | Üç şeride altı salvo halinde 90 ok yağar. İlk iki saniye boyunca görüşe giren düşmanlar da hedef alınır. Her ek kademede düşman başına 25 şan daha kazanırsın. |
| Yeniçeri Zırhı | İki ek can verir. |
| Kese-i Hümayun | 10 saniye boyunca tüm şeritlerdeki akçeleri çeker. |

Tokat ve top gedikleri kapatmaz. Menzil, dönüş süresi, mühür sıklığı ve seri hücum bonusları o sefer boyunca birikir. Her bonus en fazla beş kademe alır. Yeni sefere başlayınca bu güçler sıfırlanır.

Sütunları geçmek için şerit değiştir. Kırmızı ve sarı işaretli boşlukların üzerinden zıpla. Havadayken aşağı hareketi hızlı iniş sağlar. Kayarken yerde toz kalkar. Üç mühür bir kalkan kazandırır. Kalkan tek çarpmada ya da düşüşte tüketilir. Mühürler virajlarda çıkar, ama mühür sıklığı bonusu yoksa aralarında en az 10 saniyelik koşu olur; böylece yüksek hızda kalkan sürekli yenilenip her engeli dağıtmaz.

F ile kendi şeridindeki eşkıyayı savurabilir veya sandığı kırabilirsin. Rıza her yeni hücumun başında bir kez “Hobaaa!” diye bağırır. F ya da ↻ basılı kaldığı sürece dönüş ve rüzgâr sesi kesintisiz sürer. Bırakınca son dönüşünü tamamlar. Aynı sırada yalnızca bir hedefe vurabilir. Hücum bir eşkıyayı savurduğunda konuşma kanalı boşsa iki zafer nidasından biri duyulur. Nida aynı hücumda tekrarlanmaz. Yeniden duyulması için en az 10 saniye geçer.

Çarpışmada ahşap, metal veya gövdeye göre bir vuruş sesi gelir. Konuşma kanalı boşsa ardından “Eyvah yandık!” duyulur. Gediklerde suya düşüş sesi ayrıdır. Koşu sırasında önceki rekor geçildiği anda bir kez “Osmanlı durmaz!” duyulur. Menüde Pala Rıza'yı sürükleyerek döndürebilirsin. Bırakınca hızı azalır ve yüzünü yeniden kameraya döner. Ana menüde ses açıldıktan 3 saniye sonra kendiliğinden “Benim adım Pala Rıza” der. Menü replikleri 35–55 saniye arayla sırayla çalar. Ayarlarda ve alt menülerde sayaç durur.

Koşu sırasında Rıza beş farklı replikten birini söyler. İlki koşunun 25. ile 40. saniyeleri arasında, sonrakiler 30 ile 50 saniyede bir, rastgele seçilerek çalar. Aynı replik arka arkaya gelmez ve başka bir replik sürerken araya girmez.

Hücumla savrulan eşkıya ve kırılan sandık sesleri sentezlenir. Vuruşta önce kolun savrulması, ardından gövdeye inen pes bir darbe, uzaklaşan bir uçuş ve uzakta yere düşüş duyulur. Kırılmada çatırdama, düşen tahtalar ve pirinç çivilerin çınlaması gelir. İkisinin üzerinde kısa bir oda yankısı vardır.

Şan puanı her metrede bir artar. Her akçe 25 puan, kırılan her sandık veya sandık yığını 50 puan, savrulan her eşkıya 100 puan kazandırır. Sürat 8 m/s ile başlar ve bir üst sınırı yoktur: koşu sürdükçe artmaya devam eder (yaklaşık 770 m'de 80 km/sa, 2.000 m'de 170 km/sa). Hızlandıkça Rıza 80 km/sa'e kadar kademeli olarak 8 derece daha öne eğilir. Kameranın görüş açısı hızla genişler ama yavaşlayarak bir sınıra yaklaşır, böylece görüntü hiçbir hızda bükülmez. Simülasyon tek adımda 40 cm'den fazla ilerleyeceği hızlarda adımı böler, böylece çok yüksek hızda da engellerin ve akçelerin içinden geçilmez. Rekor, tarayıcı izin veriyorsa yerel depolamada saklanır.

Menüde Palace Courtyard Menu %75, koşuda Welcome Fanfare %100 seviyesinde döngü halinde çalar. Sefere çıkınca menü müziği susarken fanfar baştan başlayıp yükselir, otağa dönünce tersi olur. Açılışta iki replik boyunca müzik geçici olarak %23’e iner. Tarayıcı ilk açılışta otomatik çalmayı engellerse nota düğmesine dokunabilir veya oyuna başlamak için tıklayabilirsin. Nota düğmesi sadece müziği, hoparlör düğmesi bütün sesleri açıp kapatır. Tarayıcı müziği kendiliğinden durdurursa (telefon araması, başka bir uygulamanın sesi, iOS'un ses bağlamını kesmesi) oyun her saniye kontrol edip müziği yeniden başlatır. Yanınca müzik yavaşça susar. Yeni sefere çıkınca fanfar baştan başlar ve yavaşça yükselir.

Çarşı kalabalığı ve su kayıtları kısa aralıklarla yumuşakça yükselip söner. Menzile göre martı, serçe, su damlası, örs, tahta, kılıç veya davul duyulur. Yapay rüzgâr yalnızca Rıza hücum için dönerken çalar. Müzik Yerebatan’da yankılanır, Haliç’te açılır.

Ayak sesleri zemine göre değişir: çarşıda taş, tersanede tahta, avluda çini, Galata'da kiremit, sarnıçta ıslak taş, bahçede çakıl. Hız arttıkça fanfarın vuruşuna oturan bir davul katılır: 45 km/sa'ten itibaren düm, 90 km/sa'ten itibaren aralara tek, 140 km/sa'ten sonra zil. Arka arkaya toplanan her akçe Hicaz makamında bir nota yükselir, 1,6 saniye ara verince seri baştan başlar. Rekor kırılınca kös, nakkare ve zilden oluşan bir mehter vuruşu, mühür alınca bir kös ve zil duyulur.

Adımlar ve davul sesleri `src/soundscape.js` içinde yükleme ekranı sırasında sentezlenir. Davulun zamanlaması fanfarın ölçülen vuruşuna dayanır: periyot 0,5516 s, ilk vuruş 0,264 s.

Lale Bahçesi'nin kenarlarında çiçek açmış erguvanlar ve selviler durur. `src/trees.js` ikisini de üretir: erguvanın çatallanan gövdesi ve pembe çiçek kümeleri, selvinin ise üst üste binen ince yaprak katmanları vardır. Şeritteki selvi engeli de aynı modeli kullanır.

Ana ekrana eklendiğinde Pala Rıza'nın yüzü ikon olarak görünür (`apple-touch-icon.png`, `icons/`, `manifest.webmanifest`). Bu dosyaların oyunla aynı klasörde yayınlanması gerekir.

Sefere Çık dediğinde ekran kararır, kamera Rıza’nın arkasına geçer ve müzik eşliğinde yaklaşır. İlk koşu adımında “Hayde bre!”, ardından “Ezelim bakalım gafilleri!” duyulur. 3,35 saniyelik açılışın sonunda göstergeler görünür ve kontrol sana geçer. Açılışta Esc ile otağa dönebilirsin. Yeniden Sefere Çık ve Sefere Devam doğrudan koşuya geçer.

İlk viraj 72. metrede sağa, ikincisi sola döner. Pala Rıza yolu otomatik takip eder. Yön uyarısı açıkken viraj yönüne komut verirsen dönüşe biraz daha erken yatar. Ok tuşları, A ve D veya yana kaydırma virajın girişinde, içinde ve çıkışında şerit değiştirir. Yalnızca engellere çarptığında koşu biter.

## Dil

Sağ üstteki TR/EN düğmesi bütün menüleri, göstergeleri, ipuçlarını ve yükleme ekranını Türkçe ile İngilizce arasında değiştirir. Seslendirmeler her iki dilde de Türkçe kalır, oyunun adı her iki dilde de Ottoman Run'dır. Seçim yerel depolamada saklanır; ilk açılışta tarayıcının dili kullanılır. Bütün yazılar `src/lang.js` içindedir.

## Pala Rıza

Tüm fes renklerinde püskül baş kemiğindeki sabit düğüme bağlıdır. Kordon ve ipek teller koşuya, şerit değişimine, zıplamaya ve dönüşe gecikmeli tepki verir. Bedesten’de sarık seçilince püskül gizlenir. Dört açıdan hareket kontrolü için `node tests/fez.mjs` çalıştırılabilir.

- `model/PalaRiza.html` modeli fare veya parmakla döndürüp yakınlaştırabileceğin bağımsız önizlemedir.
- Önizlemede **Koş** ve **Yan görünüm** ile adımları profilden incele. **Diğer yan** karşı tarafa geçer. **Ayaklara odaklan** çarıkları yakınlaştırır. **Yavaş çekim** oynatma hızını dörtte bire indirir.
- `model/PalaRiza.glb` tek bir iskelet, 20 kemik, 56.480 üçgen, üç malzeme ve gömülü JPEG doku içerir. Dört yerinde animasyon klibi `Idle`, `Run`, `Jump` ve `Slide` adlarını taşır. İleri hareket ve zıplama yüksekliği oyun mantığına aittir.
- `src/honours.js` menzil sonundaki yıldızları ve puan dökümünü hazırlar. `src/sunlight.js` ışığı viraj ve hava durumuna göre konumlandırır. `src/charge-shot.js` avuç simgesini ve özel hücum kamerasını çizer.
- `src/treasury.js` yerel bakiyeyi veya `createPalace` içine verilen `commerce` bağlantısını kullanır. Gelecekteki hizmet `snapshot()` ile kazanılan ve satın alınan bakiyeleri, envanteri, paketleri ve hesap sürümünü verir. `checkout(packId)` ile ödeme, `redeem(items, revision)` ile harcama yapılır. Canlı satıştan önce sunucuda fiyat, kazanım ve ödeme doğrulaması, tekil işlem kaydı ve hesap eşitlemesi gerekir. Deneme profili bu hizmeti kullanmaz.
- `src/strand.js` tespih hareketini, `src/necklace.js` zincir ve madalyon modellerini, `src/field-audio.js` menzile göre altı çevre kaydını yönetir.
- `src/slap.js` gövde, omuz, dirsek ve bileği koşu sırasında hareket ettirir. Sağ el `OpenPalm` şekil anahtarı ile açılır. Tokat hareketini oyun anında hesaplarız.
- `model/slippers.js` çarıkların deri gövdesini, tabanını, bilek kenarını ve lale işlemesini üretir. Ön ayak, itiş sırasında ayak bileğinden bağımsız bükülür. Koşuda ayak bileği hedeflerinden diz ve kalça açılarını iki parçalı ters kinematik ile hesaplıyoruz.
- `model/sculpt.js` üç görünüşten elle çıkarılan kesitlerden modeli üretir. `model/atlas.js` her parçayı çevreleyen silindirik UV koordinatları ve 2048 × 2048 piksel doku atlası oluşturur. Yüz, yelek ve sırt işlemeleri seçilen Higgsfield çiziminden gelir. Saç, kol, kuşak ve şalvarın dokuları kodla üretilir.
- Sağ ve sol köprücük, el ve ön ayak kemikleri ayrı hareket eder. Parmaklar el kemiğine bağlıdır. Kumaş iskeletle hareket eder, ayrı bir kumaş simülasyonu yoktur.
- Modelin bakış yönü +Z, yukarı ekseni +Y'dir. Oyun karakteri −Z yönüne çevirir. Başka bir motor için GLB dosyasını kendi glTF içe aktarıcısıyla alıp hareketleri oyun durumlarına bağla.

## Kaynak yapısı

- `src/runner.js` sabit adımlı simülasyonu, şeritleri, engelleri, skor ve çarpışmaları yönetir. Tarayıcıya ve Three.js'e bağımlılığı yoktur.
- `src/journey.js` menzilleri, menzil açma mesafesini, mühür aralığını, yükseklikleri, engel sıralarını ve hız eğrisini belirler. `src/architecture.js` ve `src/hazards.js` çevre ve engel modellerini oluşturur. `src/roster.js` düşmanları menzil sırasıyla listeler.
- `src/ornament.js` Higgsfield ile üretilen görselden hazırlanan `model/istanbul.jpg` içindeki 16 motifi yüzeylere uygular. Tekrarlanan desenlerde fiziksel ölçek sabittir. Uzun yüzeylerin kenarlarında son tekrar kesilir.
- `src/route.js` 12 metrelik yol parçalarını, 45° ve 90° virajların kademeli eğrilerini ve yerel koordinatları hesaplar. `src/districts.js` çarşı, kıyı, yelkenli, kule ve viraj modellerini oluşturur.
- `src/world.js`, `art.js` ve `shapes.js` parkuru, prosedürel dokuları, ışıkları ve nesneleri oluşturur.
- `src/motion.js` hem GLB kliplerini hem dinamik oyun hareketlerini üretir. Yere basışta çarığın ön bölümü kaldırım taşını izler. Ayak havadayken uyluk, diz ve ayak açıları ara karelerle hesaplanır. `src/hero.js` koşu evresini simülasyonun zamanı ve mesafesinden hesaplar.
- `src/main.js` girişleri, kamerayı ve oyun akışını yönetir. `src/audio.js` Web Audio ile efektleri ve replikleri çalar; ortam sesleri, adımlar, davul ve mehter `src/soundscape.js` içinde sentezlenir. `build.mjs` iki müziği, açılış repliklerini ve hücum nidasını `audio` klasöründen oyun HTML'ine gömer.
- `src/page.html` ve `src/style.css` arayüz kaynaklarıdır. Derlenmiş HTML dosyalarının üzerine her derlemede yeniden yazılır.

- `src/expedition.js` yol ayrımları ve hünerler için düzlükleri paylaştırır. `src/expedition-art.js` bu etapların modellerini ve hava efektlerini sahneye bağlar.
- `src/palace.js` Bedesten, Fermanlar ve Hava menülerini bağlar. `src/personality.js` ve `src/replies.js` Rıza’nın mimiklerini ve düşmanların söz balonlarını yönetir.
- `src/bedesten.js` ürünleri, takım önizlemesini ve envanteri yönetir. `src/garments.js` gömlek ve şalvarı modelin kumaş dokusu üzerinde renklendirir.

## Geliştirme

- `node tests/slap-panels.mjs` üç yatay yakın planın açılışını, molayı, kapanışı ve oyun kamerasına geçişi masaüstü ve telefon boyutlarında sınar.
- `node tests/slap-direction.mjs` sağ el, omuz ve gövdenin vuruşun ortasında yön değiştirmediğini denetler. Önden, yandan ve üstten görünümleri `.checks/slap-direction.jpg` dosyasına kaydeder.
- `node tests/controller.mjs` sanal bir kol ile menüyü, kartları ve bağlantı kaybını denetler. `node tests/restore.mjs` WebGL görüntüsünün kaybını ve geri dönmesini sınar.
- `npm run test:atlas` menzil seçimlerini, günlük seferi, aynı yolu tekrar oynamayı, Türkçe ve İngilizce gösterimi, kayıt ayrımını ve küçük telefon ekranlarını sınar.
- `npm run test:calendar -- 2028` bir yıl boyunca gün gün tüm menzilleri iki hız ayarıyla sınar. Bu uzun test normal testlerden ayrı çalışır.
- `node --test tests/route-safety.mjs` her menzili her iki hız kuralıyla kalkan yardımı olmadan koşar. `ROUTE_RUNS` her kombinasyon için kaç farklı yol sınanacağını belirler.
- `npm run test:soak -- auto phone deneme` on menzili Chrome'da arka arkaya koşar. Testte ses kapalıdır. Ekran görüntüleri ve ölçüm örnekleri `.checks/deneme` altında tutulur. İlk parametre `auto`, `eco` veya `high`, ikinci parametre `phone` veya `desktop` olabilir. Varsayılan test kamerayı, animasyonları ve nişanları incelemek için çarpışma koruması kullanır. `PILOT=1` ile oyun girdileri üzerinden, normal çarpışma kurallarıyla oynar. `LIMITED=1` sürat sınırını açar. Testi tek başına çalıştırmak yaklaşık 17–21 dakika sürer. Çizim sıklığı sınırlandığından bu testin sonuçlarıyla cihazın en yüksek kare hızını ölçemezsin.

`npm run test:expedition` parkur, hüner, menzil bitişi, tokat ve görev mantığını sınar. Ardından tarayıcıda sahneleri, Bedesten’i, profil ayrımını ve hava seçimini kontrol eder. `node tests/powers.mjs` Gazap menüsünde dönüş sesini tuş basılıyken ve tuş bırakıldığında sınar.

Node.js 22 ile test edildi. Kaynak kod değişirse proje klasöründe `npm ci`, ardından `npm run build` çalıştır. Model geometrisi ya da hareketleri değişirse önce `npm run model`, sonra `npm run build` çalıştır. Model üretimi yerelde gerçekleşir ve orijinal konsept PNG dosyasına ihtiyaç duyar.

Açılıştaki yükleme ekranı bütün bölgeleri ve engelleri önceden kurar, sesleri çözer, her modeli, efekti ve arayüz ekranını görünmeden bir kez çizdirir. Böylece gölgelendirici derlemesi ve GPU yüklemeleri koşu sırasında değil, yükleme sırasında olur. `node tests/hitches.mjs` gerçek ekran kartında üç koşuyu gerçek zamanlı oynar; açılışta veya koşuda 50 ms'yi aşan bir kare olursa başarısız olur.

`node tests/slides.mjs` her menzilde klavye ve dokunmatik kaydırmayı, ardından mola verip koşuya dönmeyi dener. `node tests/performance.mjs` yükleme adımlarını, tarayıcının WebGL tamponlarına gönderdiği toplam veriyi, çizim sayısını ve kare sürelerini kaydeder. Toplam veri miktarı anlık ekran kartı bellek kullanımını göstermez. Ölçümleri karşılaştırırken aynı tarayıcıyı ve ekran ayarlarını kullan.

`npm test` oyun mantığını, eklem ağırlıklarını, koşu açılarını ve dört animasyonda tabanların zemine uzaklığını denetler. Her başlangıç bölgesinden 150 engel sırası boyunca normal kontrollerle bir geçiş dener. `npm run smoke` oyun, müzik, parkur ve model önizlemesini Chrome'da sınar. Ön ayağın altındaki taşın boylamasına kaymasını dört hızda ölçer. Koşunun dört açıdan 15'er karesini `.checks` klasörüne kaydeder. `node tests/showcase.mjs --districts` ve `node tests/showcase.mjs --powers` bölge önizlemelerini aynı klasöre yazar. Model üretimi ve tarayıcı testleri Windows'taki varsayılan Chrome yolunu kullanır. Başka bir konum için `CHROME_PATH` ortam değişkenini ayarla.

Three.js ve yazı tipi lisansları iki bağımsız HTML dosyasına eklenmiştir.
