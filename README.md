# Tebas

A rhythm game that runs in the browser. Your phone is the sword and your laptop is the stage: blocks fly in on the beat, and you swing your real hand to cut them in the direction they point. No phone nearby? Play with the mouse. Want company? Send a link and everyone on the same Wi-Fi cuts the same song.

*Tebas* is Indonesian for "slash".

**Play it now: [tebas-five.vercel.app](https://tebas-five.vercel.app)**

![Cutting a block in the cloud temple](docs/images/temple.jpg)

| Neon harbour tunnel | Desert of amplifiers | Ice lake and aurora |
|---|---|---|
| ![Neon tunnel](docs/images/tunnel.jpg) | ![Amplifier desert](docs/images/desert.jpg) | ![Ice lake](docs/images/ice.jpg) |

Built with JavaScript, Three.js, WebGL shaders, Web Audio, WebRTC and WebSockets. Node.js serves it. There is no game engine and no UI framework.

## What is interesting inside

**A phone as a motion controller, with no app.** The phone opens a web page and sends its orientation to the laptop over a WebRTC data channel, with a WebSocket relay as a fallback. The laptop estimates the offset between the two clocks and predicts the rotation forward by the age of the data, so the blade follows the hand. Blade sweeps are checked between frames, so a fast swing cannot pass through a block.

**Timing comes from the audio clock.** Blocks are drawn from the moment the song is *heard*, including speaker delay, not from a frame counter. A swing that is certain to hit gets its sound scheduled in advance, so the cut lands on the beat.

**Block maps come from the song itself.** Drop an audio file on the window. Python tools find the tempo, drum hits, drops and key, then write the blocks, the light show and a matching world. If a drummer plays behind the grid, the blocks follow the drummer.

**Multiplayer through a shared link.** A small room server relays messages and hands out one start time. Each player measures the offset to the server clock, loads the song, and starts at the same moment. In tests with two windows on one laptop, both songs stayed within 6 ms of each other. Scores are live, and a pause stops everyone.

**It adapts to weak graphics chips.** Five resolution levels are allocated up front, so the game can switch between them mid-song without a freeze. On integrated graphics the sky is painted once per frame and reused for the water reflection. On an AMD integrated GPU at 1920x1000 this more than doubled the frame rate of the heaviest scenes.

**Every song has its own place.** Eleven worlds, each with its own sky shader, buildings, floor, colours and drop effect. All shapes, shaders and sound effects are made in code. Lyrics stand inside the 3D world and appear word by word.

![Main menu](docs/images/menu.jpg)

## Run it

You need Node.js 22 or newer, and Chrome, Edge or Brave. Phone play also needs `openssl`, which comes with Git for Windows.

```
npm install
npm start
```

Open http://127.0.0.1:4196. On Windows you can double-click `Main Tebas.cmd` instead: it installs what is missing and opens the game full screen on the faster graphics card.

**With a phone**

1. Click **Copy phone link** and send it to your phone, or scan the code. Both devices must be on the same Wi-Fi.
2. The phone warns about the address, because your laptop made the certificate itself. Choose Advanced, then Proceed. On iPhone: Show Details, then visit this website.
3. Tap **Start**, point the top edge of the phone at the screen, and tap once.

Use Chrome on Android or Safari on iPhone. Brave on Android blocks motion sensors.

**With the mouse**

Click **Play with the mouse**. The blade follows the cursor; swing it through each block. Space pauses, Esc goes back.

**With friends**

Open **With friends**, copy the link and send it to up to seven people on the same Wi-Fi. They join from any browser and play with a mouse or a finger. The host picks the song.

## Online version

`node tools/online.mjs` builds a static site into `online/`, and `vercel.json` deploys it as is. There is no game server: the phone and friends connect straight to the host's browser over WebRTC, and `api/pos.js` is only a mailbox for the introduction. If a network blocks direct connections, multiplayer messages go through that mailbox instead. On a phone you can also play with a finger.

Only the five free tracks are deployed. The commercial songs play from the official recording on YouTube: every player streams the video in their own browser, and the blocks follow the video's clock. An advertisement, if there is one, runs before the countdown. **Add songs** loads your own files into your browser's storage, where they stay. With the local server running, http://127.0.0.1:4196/kirim does it in one click. `node tests/online.mjs <image folder>` tests all of this.

## Rules

- The mark on a block points the way to cut. Yellow is sideways, pink is up or down, orange is slanted.
- Cuts are scored by timing. A wrong direction scores little and breaks the combo.
- The big block on the drop can be cut from any side.
- Mistakes drain your energy. When it is empty, the song winds down and the screen cracks. You can turn this off in **Settings**.
- Three levels: Easy, Normal and Hard.

## Songs

Five free tracks are included. To add your own, drag an audio file onto the window (mp3, m4a, flac, wav or ogg, 30 seconds to 15 minutes). This needs Python with NumPy, plus ffmpeg, and takes about half a minute.

Some maps in `hp/peta/` belong to commercial songs. Those recordings and their lyrics are **not** in this repository, and the server never sends them to other players: in local multiplayer, guests hear the music from the host's laptop, and online each player streams it from YouTube.

Lyrics can be pasted or dropped in as `.lrc` files from the **Lyrics** menu. `tools/lirik_waktu.py` and `tools/lirik_pas.py` can time a plain text file to the singing with a speech model that runs on your own computer.

## Privacy

- Motion data goes from the phone to the laptop and is never stored.
- The phone page and the friends page each need a random key from their link. The friends page stays closed until you open a room.
- The local version makes no requests to outside servers. The online version asks public STUN servers (Google, Cloudflare) for its network address so that two devices can connect. It contacts YouTube only when you pick a song that plays from there.

## Code map

| Path | What it does |
|---|---|
| `hp/server.mjs`, `hp/ruang.js` | Local server with separate doors for laptop, phone and friends; the multiplayer room |
| `hp/layar.js`, `hp/bareng.js` | Game flow, menus, input, live ranking |
| `hp/gerak.js`, `hp/nilai.js` | Motion prediction and clock sync; scoring and block patterns |
| `hp/dunia.js`, `hp/panggung.js`, `hp/tempat.js`, `hp/cahaya.js` | The 3D world, scenery, sky shaders, and bloom |
| `hp/potong.js`, `hp/kata.js`, `hp/suara.js` | Mesh cutting, 3D lyrics, synthesised sound |
| `hp/hp.html` | The page on the phone |
| `tools/` | Song analysis and lyric timing, in Python |
| `src/` | Shared parts, plus an earlier webcam version |

File names, code comments and the [design log](docs/KONSEP.md) are in Indonesian.

## Tests

`npm test` runs the unit tests. With the server running, browser robots play the real game from start to finish:

```
node tests/hp-alur.mjs <image folder>             # phone: connect, menus, lesson, reconnect
node tests/hp-lagu.mjs <image folder> 7 normal    # phone: pick a song, play it, check score and timing
node tests/hp-tikus.mjs <image folder>            # mouse, alone
node tests/hp-tikus.mjs <image folder> bareng     # two players through the shared link
node tests/hp-suara.mjs                           # loudness and timing of the cut sounds
```

Run them one at a time. Some need the commercial songs that are not included.

## Credits

- Flying Temple, Ascend, Vessel of Eternity, Lost Utopia: Tricks & Traps, [Free Rhythm Game Music Pack 1](https://opengameart.org/content/free-rhythm-game-music-pack-1) (CC0).
- Black Diamond: Joth, [OpenGameArt](https://opengameart.org/content/black-diamond) (CC0).
- Hand model in `model/`, used by the earlier webcam version: Google MediaPipe Hand Landmarker (Apache 2.0).
- Typefaces from [Fontsource](https://fontsource.org).
