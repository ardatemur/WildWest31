# Altıpatlar

Kovboy temalı, tarayıcıda oynanan online FPS. Dış kütüphane yok, `npm install` gerekmez.

## Kendi bilgisayarında çalıştır
1. Node.js 18 veya üstünü kur (nodejs.org).
2. Bu klasörde terminal aç: `node server.js`
3. Tarayıcıda `http://localhost:3000` adresini aç. Aynı ağdakiler `http://BILGISAYARININ-IP-ADRESI:3000` ile girer.

## Hep açık sunucu
### Render (en kolayı)
1. Bu klasördeki dosyaları bir GitHub deposuna yükle (dosyalar deponun en üstünde olsun).
2. render.com'da GitHub ile giriş yap, **New > Web Service** de ve depoyu seç.
3. Runtime `Node`, Region `Frankfurt`, Build Command boş (zorunluysa `echo tamam`), Start Command `node server.js`.
4. Ücretsiz planda kimse yokken uyur, ilk giren bir süre bekler. Ücretli planda uyumaz.

### Kendi VPS'in (Ubuntu)
Dosyaları `/opt/altipatlar` içine koy, `sudo apt install -y nodejs` ile Node kur, sonra `/etc/systemd/system/altipatlar.service`:
```
[Service]
WorkingDirectory=/opt/altipatlar
ExecStart=/usr/bin/node server.js
Environment=PORT=3000
Restart=always
DynamicUser=yes
[Install]
WantedBy=multi-user.target
```
`sudo systemctl enable --now altipatlar` ile başlar, yeniden başlatmalarda kendiliğinden açılır.

Notlar: Port `PORT` değişkeninden okunur (yoksa 3000). Tek kopya çalıştır, odalar bellekte tutulur. HTTPS arkasında bağlantı kendiliğinden `wss` olur. `/saglik` adresi sunucunun ayakta olduğunu gösterir. Dosya değiştirince sunucuyu yeniden başlat.

## Neyi nereden değiştirirsin
- `game.js` en üst: `MOVE` (yürüme, koşma, zıplama), `WEP` (hasar, atış hızı, saçılma, tepme), `MODES` (hedef puan, bot sayısı), `MATCH` (maç süresi)
- `world.js`: kasaba, merdivenler (`ladder`), doğuş noktaları. Bina eklersen `vol.js` içindeki ortam gölgesi eski yerleşime göre kalır.
- `actors.js`: karakter renkleri, silah tutuşları, yürüme ve düşme hareketleri
- `ragdoll.js`: düşme fiziği (her silahın savurma gücü `makeCorpse` içinde)
- `models.js`: karakter ve silah modelleri, `sounds.js`: silah sesleri, `audio.js`: diğer sesler ve menü müziği

## Ses kaynağı
Silah sesleri: The Free Firearm Sound Library, kaydedenler Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney. Lisans CC0 (telifsiz, ticari kullanım serbest).
https://opengameart.org/content/the-free-firearm-sound-library
Altıpatlar: Smith & Wesson 642 ve 1911. Çift altıpatlar: Smith & Wesson 642 ve Ruger Single Six. Winchester: Winchester Model 1894. Sharps: Springfield 1917. Çifte: Winchester Model 12. Dinamit, isabet ve düşme sesleri bu kayıtlardan yavaşlatılarak ve süzülerek hazırlandı.

## Bilmen gereken
İsabeti vuran oyuncunun tarayıcısı hesaplar; sunucu yalnızca mesajları dağıtır. Bu, nişanı gecikmeden etkilenmez yapar ama hileye karşı koruma sağlamaz. Büyük, herkese açık bir oyun için isabet kontrolünün sunucuya taşınması gerekir.
