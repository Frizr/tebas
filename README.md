# Tebas

Game ritme browser. HP jadi pedang, layar laptop jadi panggungnya. Tanpa HP bisa pakai mouse, dan teman bisa ikut lewat tautan. Balok terbang di atas jalur cahaya dan sampai di garis tepat pada ketukan; tebas searah tandanya. Setiap lagu punya dunianya sendiri. Keputusan dan riwayatnya ada di `docs/KONSEP.md`.

Versi webcam sekarang proyek terpisah. Sebagian kodenya masih ada di `src/` karena menu, kertas, lirik, dan pemutar lagunya dipakai bersama.

## Main

Klik dua kali `Main Tebas.cmd`. Jendela gamenya terbuka layar penuh dan musiknya langsung bunyi tanpa klik. Di laptop berkartu grafis dua, jendela ini memakai yang kencang; browser biasa sering memakai yang lambat. Butuh Chrome atau Edge; tutup jendelanya dengan Alt+F4. Pertama kali saja: `npm install`.

Tanpa jendela khusus: `npm start`, lalu buka http://127.0.0.1:4196 di browser mana pun. Di sana musiknya perlu satu klik.

1. Klik **Copy phone link**, kirim ke HP (misalnya lewat WhatsApp ke diri sendiri), lalu buka di sana. Atau scan kode QR. HP dan laptop di Wi-Fi yang sama.
2. HP memperingatkan soal alamatnya, karena sertifikatnya dibuat laptop ini sendiri. Pilih Advanced, lalu Proceed. Di iPhone: Show Details, lalu visit this website.
   Pakai Chrome di Android atau Safari di iPhone. Brave di Android menutup sensor gerak tanpa bertanya.
3. Ketuk **Start**, arahkan ujung atas HP ke layar, ketuk sekali. Pertama kali, HP bergetar dan bertanya **Feel this?** Kalau tidak terasa, pilih **No** dan ikuti daftarnya.
4. Menu: naik turunkan HP untuk pindah pilihan. **Ketuk layar HP** atau ayun ke samping untuk OK. Tombol **Back**, atau tunjuk lantai sebentar, untuk kembali. **Straighten** meluruskan pedang.
5. Lagu pertama didahului latihan enam langkah. Ulangi dari **How to play**.
6. Jeda: tunjuk lantai sebentar, atau tombol **Pause** di HP. Mouse dan keyboard tetap bisa, tapi tidak perlu.

### Pakai mouse

Klik **Play with the mouse**. Pedangnya mengikuti kursor; ayunkan kursor menembus balok searah tandanya, tanpa menekan tombol. Spasi untuk jeda, Esc untuk kembali. Begitu HP tersambung, pedangnya pindah ke HP.

### Main bareng

1. Menu **With friends**, lalu **Copy link**. Kirim ke teman di Wi-Fi yang sama. Sampai tujuh teman.
2. Teman membukanya di browser apa saja, mengisi nama, dan main dengan mouse atau jari.
3. Tuan rumah memilih lagu. Semua memuat dulu, lalu mulai di saat yang sama. Urutan skor terlihat selama lagu. Siapa pun yang menjeda, semuanya berhenti.

Lagu milik sendiri tidak dikirim ke teman: layarnya bisu dan musiknya terdengar dari laptop tuan rumah. Lagu bebas ikut berbunyi di kedua sisi. Saat main bareng tidak ada yang kalah di tengah lagu. Tautannya mati setelah **Close room** atau server dihentikan.

## Aturan

- Tanda di balok melebar di sisi masuk dan meruncing ke arah tebasan. Kuning mendatar, pink tegak, oranye miring.
- Arah salah tepat di ketukan bernilai kecil dan memutus combo. Ayunan ancang-ancang sebelum balok sampai tidak dihitung.
- Balok besar di drop boleh ditebas dari arah mana saja, dan seluruh panggungnya ikut meledak.
- **Tenaga** ada di garis bawah layar. Kena mengisi, salah arah dan meleset menguras. Habis berarti kalah: lagunya melambat sampai berhenti dan layarnya retak. Deretan tiga balok yang meleset dihitung ringan, bukan tiga kali. Mau latihan tanpa kalah: **Settings > Losing**.
- **Easy**: sekitar satu balok per detik, semua arah dihitung. **Normal**: arah dihitung. **Hard**: lebih rapat.

## Getar

HP bergetar pendek di setiap ayunan, panjang saat kena, dua kali saat arahnya salah, dan putus-putus saat meleset. Laptop mengirim aba-aba sesaat sebelum pedangnya sampai, supaya motornya sudah berputar saat balok terbelah. Browser tidak bisa mengatur keras getaran, hanya lamanya.

**Settings > Vibration** berisi kekuatan, uji getar, dan **Rumble**: dentuman rendah lewat pengeras suara HP yang terasa di telapak tangan. Browser yang tidak punya fitur getar (Safari di iPhone) memakai Rumble saja.

Tidak terasa juga? Mode senyap, Do Not Disturb, hemat baterai, dan setelan getar sentuh atau media di HP bisa memblokirnya diam-diam.

## Lagu dan lirik

| Lagu | Berkas di `lagu/` | Dunia | Ketukan per menit |
|---|---|---|---|
| ...Baby One More Time, Britney Spears | `one-more-time.mp3` | Lorong loker sesudah bel pulang | 93 |
| Hong Kong, The Weeknd | `hong-kong.mp3` | Terowongan bawah laut ke pelabuhan malam | 138 |
| Hey Jude, The Beatles | `hey-jude.mp3` | Aula beludru, lilin, dan penonton yang mengangkat lampu | 74, bergeser |
| Do I Wanna Know?, Arctic Monkeys | `do-i-wanna-know.mp3` | Gurun malam, tumpukan ampli, kabel telepon jadi senar | 85 |
| In Love With Myself | `in-love.mp3` | Laut bulan | 111, bergeser |
| Watson | `watson.mp3` | Kota hujan | 135, bergeser |
| Flying Temple | `flying-temple.mp3` | Kuil di atas awan senja | 128 |
| Black Diamond | `black-diamond.mp3` | Danau es dan aurora | 143 |
| Ascend | `ascend.mp3` | Orbit di atas kota malam | 130 |
| Vessel of Eternity | `vessel.mp3` | Kawah gunung berapi | 150 |
| Lost Utopia | `lost-utopia.mp3` | Gerhana di laut mati | 127 |

**Menambah lagu: seret berkasnya ke jendela game.** Bisa mp3, m4a, flac, wav, atau ogg, 30 detik sampai 15 menit. Kira-kira setengah menit kemudian lagunya muncul di **Songs**, lengkap dengan balok, lampu, dan drop. Empat lagu pertama di tabel dikenali dari nama berkasnya (misalnya `hey jude.mp3`) dan langsung masuk ke dunianya; lagu lain mendapat dunia yang cocok dengan tangga nada, tempo, dan kepadatannya. Ini butuh Python dengan numpy, dan ffmpeg.

Peta otomatis salah tempo atau drop? Tambahkan namanya di `tools/lagu.json` (`bpm`, `drop`), lalu jalankan `python tools/peta_lagu.py <nama>`.

Lima lagu terakhir ada di **Songs > Free tracks**; lisensinya CC0. Yang lain berhak cipta dan hanya untuk demo pribadi; jangan diunggah. Berkasnya tidak ada di repo ini: pakai salinan sendiri. Lagunya hanya dilayani ke laptop ini, tidak ke HP atau teman, diabaikan git, dan tidak ikut hasil build. Tanpa lirik, panggungnya memakai seruan pendek buatan sendiri; itu bukan lirik lagunya.

Menambah lirik: menu **Lyrics**, pilih lagunya, lalu tempel katanya atau jatuhkan berkas `.lrc`. Kalau belum ada waktunya, lagunya diputar sekali dan HP diketuk tiap satu baris mulai. Hasilnya tersimpan di `lagu/` dengan nama lagunya dan akhiran `.lrc`, dan yang lama disisihkan menjadi `.lrc.lama`. Format yang dibaca: waktu per baris (`[00:12.30]kata kata`), per kata (`<00:12.30>`), dan `[offset:]`.

Punya teks lirik tapi belum ada waktunya? `tools/lirik_waktu.py` mendengarkan lagunya di laptop sendiri (butuh `faster-whisper` dan modelnya), lalu `tools/lirik_pas.py` mencocokkannya dengan teks di `lagu/<nama>.txt` dan menulis `.lrc` berwaktu per kata.

Bunyi terasa lebih awal atau lambat, misalnya memakai speaker Bluetooth? Geser di **Settings > Sync**.

## Sambungan dan privasi

Halaman HP hanya terbuka dengan kunci acak di tautan atau kode QR-nya, yang tetap sama sampai `hp/.kunci` dihapus. Data gerak langsung dari HP ke laptop dan tidak disimpan. Butuh `openssl` (ikut Git for Windows). Kalau alamat Wi-Fi salah tebak: `HP_IP=192.168.x.x npm start`. Hanya satu tab laptop dan satu HP yang tersambung; yang terbaru menang.

## Tes

`npm test` untuk hitungannya. Dengan server menyala, satu per satu:

```
node tests/hp-alur.mjs <folder gambar> [tanpa-langsung]
node tests/hp-kendali.mjs <folder gambar>
node tests/hp-izin.mjs <folder gambar>
node tests/hp-suara.mjs
node tests/hp-tempat.mjs <folder gambar> [id dunia ...]
node tests/hp-kalah.mjs <folder gambar>
node tests/hp-bunyi.mjs
node tests/hp-berat.mjs [folder versi pembanding]
node tests/hp-masuk.mjs <folder gambar>
node tests/hp-tikus.mjs <folder gambar> [bareng]
node tests/hp-lagu.mjs <folder gambar> [0-6] [easy|normal|hard] [penuh]
```

`tests/hp-robot.mjs` adalah HP tiruannya. Komputer yang sedang sibuk membuat robotnya telat; jangan jalankan bersama pekerjaan berat lain.

## Sumber luar

- Flying Temple, Ascend, Vessel of Eternity, Lost Utopia: Tricks & Traps, [Free Rhythm Game Music Pack 1](https://opengameart.org/content/free-rhythm-game-music-pack-1) (CC0).
- Black Diamond: Joth, [OpenGameArt](https://opengameart.org/content/black-diamond) (CC0).
- MediaPipe Hand Landmarker dari Google (Apache 2.0), modelnya di `model/`.
- three.js (MIT).
- Fon Bungee, Oleo Script Swash Caps, dan Archivo (OFL).
- Tangan uji di `tests/tangan/` dirender dari `@webxr-input-profiles/assets` (MIT).
