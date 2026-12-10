# Gaya Low-Poly PS2 (Three.js) — pipeline skrip → TTS → video

Contoh pertama: "Penjual Tisu Buta" (composition `PenjualTisuButa`, 1080x1920, 30fps, ≤45s).

## Aliran
```
script.txt ──npm run tts──▶ public/audio/lines/NNN.wav + src/data/lines.json ──Studio/render──▶ video.mp4
                                                   ▲
                       src/lowpoly/storyboard.tsx (set, watak, kamera setiap baris)
```

1. **Skrip** — `video/script.txt`, satu baris = satu ayat: `WATAK: ayat`. Baris kosong / `#` diabaikan.
2. **TTS** — `cd video && npm run tts`
   - Gemini TTS (`gemini-3.8-flash-tts`, jatuh ke model lama bila kena had 429). Key `GEMINI_API_KEY` dalam `.env` (tidak dicommit).
   - Suara + nada setiap watak: `VOICES` dalam `scripts/tts.ts`. Watak baru → tambah di situ.
   - Senyap depan/belakang dipotong, tempo watak diguna. Kalau `jumlah + 1s > 45s` skrip beri amaran.
   - Word timestamps: whisper.cpp (`@remotion/install-whisper-cpp`, model `small`, dipasang dalam `video/.whisper/`). Teks caption ikut ejaan skrip; whisper beri masa sahaja.
   - Cache ikut hash (watak + ayat + suara): ubah satu ayat → hanya baris itu dijana semula.
     `--force` semua, `--only=3,8` baris tertentu, `--reuse` guna wav sedia ada kalau lines.json hilang.
3. **Storyboard** — `src/lowpoly/storyboard.tsx`: `STORYBOARD['001'] = [shot, shot?]`. Setiap shot: `camera(ctx)`, `scene(ctx)`, `focus` (DOF), `fadeOut`, `black`.
   `ctx` beri `t`, `p` (0..1), `mouth` (amplitud suara baris), `fps`. Baris tanpa storyboard guna `autoShot`.
   Shot 2–3 saat: baris panjang → 2 shot (dibahagi sama rata). Cut ikut baris VO.
4. **Preview / render**
   - `npm run studio` → `PenjualTisuButa` (atau `HamidPreview` untuk watak).
   - Semak susun atur: render dengan `--props='{"debugCamera":{"from":[0,1.6,5.5],"look":[0,1,0]}}'`.
   - Render cloud: `npx remotion render src/index.ts PenjualTisuButa ../content/<slug>/video.mp4 --gl=swangle --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --concurrency=4`
   - Hantar: `scripts/telegram.sh send`.

## Fail (`src/lowpoly/`, boleh guna semula)
| Fail | Isi |
|---|---|
| `Character.tsx` | Rig watak + `LOOKS` (hamid, isteri, lelaki, doktor, orang1-3, budak1-2). Pose: kepala, lengan (+siku), kaki (+lutut), mulut, senyum, sedih, lantun, cermin mata. |
| `Sets.tsx` | `stall` (gerai malam, mentol berkelip), `pelamin`, `home` (hangat), `dusk`, `clinic`, `bedroom` (cahaya bulan, `warm` 0..1). Fizik paket tisu `fall()`. |
| `Camera.tsx` | `ShotCamera` (dolly/push-in licin), `orbitShot`, `CinemaOverlay` (letterbox, grain, vignette). |
| `Captions.tsx` | Caption perkataan demi perkataan (aktif kuning) + `SpeechBubble`. |
| `Story.tsx` | Enjin: Sequence setiap baris, mulut ikut `visualizeAudio`, muzik auto-duck, DOF, fade. |
| `storyboard.tsx` | Shot khusus cerita semasa. |

## Peraturan gaya
- Semua dari primitive (box, icosahedron, cylinder, cone, sphere) + `flatShading`. **Tiada gambar.**
- PS2: `dpr` rendah (0.42) + `imageRendering: pixelated`, tanpa antialias.
- Watak: kepala besar, lengan/kaki masuk dalam badan, joint cap bulat di bahu/siku/lutut.
- Palet sejuk biru-ungu; hangat hanya untuk montaj bahagia & babak akhir. Key + rim + fill, fog, DOF.
- Kamera sentiasa bergerak. Frame 9:16 sempit (lebar ≈ 0.35 × jarak): `cam()` darab jarak dengan `DIST` 1.75.
- Isteri bukan bahan lawak: pose lembut dan bermaruah.
- Muzik: letak `public/audio/music.mp3` (volume 0.15, duck automatik). Tiada fail = tiada muzik.
- Panjang = jumlah baris VO + 1s sunyi. Maksimum 45s.

## Video baru
1. Tulis `script.txt` → `npm run tts`.
2. Tulis semula `STORYBOARD` (atau kosongkan dan guna `autoShot`), tambah `LOOKS`/set jika perlu.
3. Daftar composition baru dalam `src/Root.tsx` jika mahu simpan yang lama.
