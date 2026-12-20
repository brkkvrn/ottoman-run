# Menzil düşmanları

Her GLB, aynı numaralı `konseptler/dusmanlar/<numara>/` klasöründeki tek PNG paftasından üretilir. Kaynaklar Higgsfield Nano Banana Pro ile 2K ve 21:9 ayarında üretildi. Paftadaki sıra önden, burnu sağa bakan profil, burnu sola bakan profil ve arkadan görünüm şeklindedir.

| GLB | Menzil | Karakter |
| --- | --- | --- |
| 0 | Kapalıçarşı | Baharatçı |
| 1 | Haliç Tersanesi | Tersaneci |
| 2 | Çinili Avlu | Çinici |
| 3 | Galata Çatıları | Çatıların Hırsızı |
| 4 | Yerebatan Sarnıcı | Sarnıç Bekçisi |
| 5 | Lale Bahçesi | Laleci |
| 6 | Suriçi | Topçu |
| 7 | Boğaz Köprüsü | Boğaz Akıncısı |
| 8 | Galata Köprüsü | Balıkçı |
| 9 | Kız Kulesi | Kule Beyi |

Şerit değiştiren seyyar satıcı ayrı bir karakterdir. `konseptler/dusmanlar/satici/` içindeki paftayı kullanır. `python -B model/dusmanlar/build.py 10` ile `satici.glb` dosyasını, ardından `node model/rig-enemies.mjs satici` ile iskeletli modeli üretin. Meyve arabası ve yürüyüş animasyonu `src/vendor.js` içindedir.

## Yeniden üretim

Proje kökünden `python -B model/dusmanlar/build.py` komutu tüm statik GLB dosyalarını yeniler. Yalnızca belirli modeller için numaraları komutun sonuna boşlukla ekleyin. Örneğin `python -B model/dusmanlar/build.py 0 9` ilk ve son menzili yeniler. Gereken Python paketleri NumPy, OpenCV, SciPy, scikit-image ve fast-simplification.

`masks.py` dört silueti hizalar. `shape.py` içinde her düşmana özel omuz, kol, çene ve bacak ölçüleri bulunur. Ölçü birimi boyun binde biridir. `bake.py` görünür yüzey renklerini tek bir 1536 × 1024 dokuya aktarır. `vendor.py` satıcının yüzünü, sarığını, giysilerini ve arabayı tutan ellerini ayrı şekillendirir. Satıcı için 1024 × 1024 doku ve kemik bağlantılarını tanımlayan bölge bilgileri üretir. `export.py` dokuyu GLB içine gömer.

Her dosya tek statik ağ içerir. Yükseklik 2,5 m, iki taban Y=0, yüz +Z, yatay eksen X. Konumlar ve normaller float32, UV değerleri normalize edilmiş uint16 biçimindedir. Kemik bağlama ayrı bir aşamadır.
