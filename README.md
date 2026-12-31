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

## Modlar ve haritalar
Deathmatch, Takım Savaşı, Banka Soygunu, Öğlen Düellosu. Haritalar: Tozluk, Kartal İstasyonu, Kızıl Maden. Maç sonunda 1, 2, 3 ile harita oylanır.
Özel odada odayı açan kişi mod, harita, süre, hedef, silah, dinamit ve bot sayısını seçer, oyuncu atabilir (oyun içinde Esc).
Sohbet: Enter herkese, T takıma, V hazır mesajlar.

## Neyi nereden değiştirirsin
- `rules.js`: `WEP` (hasar, atış hızı, saçılma, tepme), `MODES` (hedef puan, bot sayısı, süre), `MAPS` (kasa, kaçış, düello yerleri), `DUEL` (düello ateş aralığı, savrulma, tutukluk), silahlarda `pen` (ince tahtadan geçince kalan hasar) ve `body` (arkadaki kişiye kalan hasar), hazır mesajlar, maç akışı. Tarayıcı ve sunucu aynı dosyayı kullanır.
- `game.js` en üst: `MOVE` (yürüme, koşma, zıplama). Hızı artırırsan `hakem.js` içindeki `move` sınırını da artır.
- `world.js`: Tozluk ve ortak yapı parçaları, `maps.js`: diğer iki harita. Kutu değiştirince `node araclar/disa-aktar.js` çalıştır (gcc gerekir): sunucunun duvar verisi `haritalar.json` ve gölge hacimleri `vol.js` yeniden üretilir.
- `actors.js`: karakter renkleri, silah tutuşları, yürüme ve düşme hareketleri
- `ragdoll.js`: düşme fiziği (her silahın savurma gücü `makeCorpse` içinde)
- `models.js`: karakter ve silah modelleri, `sounds.js`: ses kayıtları, `audio.js`: seslerin çalınması, uzaklık ve menü müziği

## Ses kaynakları
- Silahlar: The Free Firearm Sound Library, kaydedenler Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney. CC0. https://opengameart.org/content/the-free-firearm-sound-library
  Altıpatlar: Smith & Wesson 642 ve 1911. Çift altıpatlar: Smith & Wesson 642 ve Ruger Single Six. Winchester: Winchester Model 1894. Sharps: Springfield 1917. Çifte: Winchester Model 12. Dinamit bu kayıtlardan yavaşlatılarak hazırlandı.
- Tahta ve taş adımı, darbe, bıçak, çan, para, kasa: Kenney, Impact Sounds ve RPG Audio. CC0. https://kenney.nl
- Fitil: Minetest Game, tnt modu (TumeniNodes, steveygos93, theneedle.tv, frankelmedico). CC0. https://github.com/minetest/minetest_game
- Rüzgâr, kum adımı, karga: Moodist içindeki kayıtlar, Pixabay İçerik Lisansı veya CC0. https://github.com/remvze/moodist
- Menü müziği (`muzik/`): Kovboy ve Çöl, Umplix, Wild West Music. CC0. https://opengameart.org/content/wild-west-music
  Spagetti western: Spring Spring (Julie Damsgaard), Spaghetti Western. CC0. https://opengameart.org/content/spaghetti-western

## Hileye karşı
Kendi sunucunda can, ölüm, puan, takım ve maç saatini `hakem.js` tutar. Her vuruşta atış hızı, mermi, silah, menzil, nişan yönü ve arada duvar olup olmadığı, her harekette hız, uçma ve duvar içi kontrol edilir. `node test/hile.js` bunları sınar, `HAKEM_LOG=1 node server.js` sayaçları yazar.
Kapsamadığı şeyler: başkası yerine nişan alan programlar (aimbot), duvar arkasını gösteren programlar ve botları çalıştıran oyuncunun botlara müdahalesi.
