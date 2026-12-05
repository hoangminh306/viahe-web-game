# VIAHE Online — notes for Claude Code

An online Vietnamese sidewalk café ("quán cà phê vỉa hè") game in the browser, branded as the user's real café VIAHE. Players create a room, invite friends by link, walk on a Vietnamese street, sit on plastic stools, order from the VIAHE menu, chat, and pay with an optional donation (or a free bill). Real local time and real weather drive the scene.

The owner speaks Vietnamese: reply in Vietnamese. All in-game text is Vietnamese.

## Layout

- `shared/protocol.ts` — message types between client and server. Change it first when adding a feature that crosses the wire; both sides import it directly.
- `server/` — Node + `ws` realtime server (`src/index.ts`). Rooms are keyed by a code (`ROOM_RE`), max 12 players. The server validates everything (names, colours, seats, coordinates, chat rate) and broadcasts snapshots at 10 Hz plus instant `say`/`emo` events. `src/filter.ts` masks bad words (compare with diacritics kept, so "các", "buổi" stay).
- `client/` — Vite + TypeScript, plain Canvas 2D at a fixed 960×540 world scaled to the screen.
  - `src/config.ts` — world layout (tables, seats, counter), menu, shirt colours, cities.
  - `src/draw/street.ts` — the Vietnamese street (tube houses, balconies, signboards, power lines, sidewalk tiles, road). Static parts are painted once into an offscreen canvas; night lights are per frame.
  - `src/draw/people.ts` — chibi characters (nón lá / cap), name tags, speech bubbles.
  - `src/draw/vendors.ts` — street vendors, one draw style per kind (kem, bắp xào, bánh mì, chè, xôi gánh, bánh tráng trộn bicycle, vé số). Add a vendor = add a `VENDORS` entry + a `case` in `drawVendor`. Preview them all at `/dev/vendors.html`.
  - `src/draw/props.ts` — tables, stools, the café cat, motorbikes.
  - `src/weather.ts` — Open-Meteo (no key) by city or browser location; deterministic fallback when offline. The café follows the HOST's weather (first player in the room); others see the host's city.
  - `src/net.ts` — WebSocket client with reconnect. No server URL → offline mode with NPCs.
  - `src/main.ts` — game loop, actors, input, dialogs. Interactions live in the scene, not in buttons: click your own character for the radial menu (vẫy tay, cụng ly, cười, oẳn tù tì, chụp hình, tính tiền); the altar (`ALTAR` in `src/draw/spots.ts`) for xin xăm; the fortune teller (`TELLER`) for bói bài; the lion during Tết for lì xì.
  - `src/games/rps.ts` + `src/draw/hands.ts` — oẳn tù tì pick panel (hand pictures, 3 s bar) and the over-the-head reveal. Rules: losers drop out, winners replay until one champion, who jumps with confetti.
  - `src/games/photo.ts` — table photo: camera countdown, MediaPipe selfie segmentation (assets copied to `public/mediapipe` by `scripts/copy-mediapipe.mjs` on dev/build), oval fallback, composed into a VIAHE polaroid with each person's drink. Server relays parts (`photo_start`/`photo_call`/`photo_part`/`photo`) and keeps the last 8 photos per room in memory; photos stay inside the room.
  - `src/voice.ts` — push-to-talk: MediaRecorder (opus ~24 kbps, max 15 s) + browser SpeechRecognition (vi-VN) for the caption; server relays `voice` to the room (not stored).
  - `src/draw/emoji.ts` — 10 animated emoji reactions sent as emotes (`EMOJIS` in the protocol).
  - `src/permission.ts` — explains camera/mic use in our own popup before the browser prompt; shows how to re-enable when blocked.
  - `shared/games/` — table games written once as pure rules (`init`/`act`/`tick` on a plain state): `baucua.ts` (play coins only; the starter is nhà cái: shakes, then lifts the bowl; dice hidden until then), `caro.ts` (+ `caroBot`), `noitu.ts` (others can veto a made-up word), `hockey.ts` (server physics at 60 Hz, broadcast 30 Hz). The server hosts them per table (`game_start`/`game_act` → `game` with server time); `client/src/games/table.ts` shows the overlay and, offline, runs the same rules with NPCs (`LocalGame`). Also `dovui.ts` (8 questions from `dovui-questions.ts`, answer hidden until the reveal), `oanquan.ts` (+ `oaqBot`; moves carry a `trace` the view replays with a hand), `cotuong.ts` (full xiangqi rules incl. flying general, `xqBot` 2-ply), `tienlen.ts` (2–4 players, ranking only; hands are secret: an engine may define `view(s, id)` and the server then sends each player their own view). Screens live in `client/src/games/views/`. Started from the radial menu: your character → Trò chơi ›. `#dev` in the URL exposes `window.vh` (startGame, sit, pickDeck) for automated checks.
  - Tarot: at the teller you pick Bài Tây or Tarot (22 Major Arcana, original Vietnamese meanings) in `src/games/fortune.ts`.
  - Street info (`client/src/street-info.ts`, data via `server/src/feeds.ts` → `/api/news|radio|music|football`, cached): radio on the counter = one shared speaker per room (`radio` message, room.radio, sent on join; hls.js lazy-loaded for .m3u8), music tab = Jamendo CC tracks (needs `JAMENDO_CLIENT_ID` on the server), chú bán báo = RSS headlines + links only (VnExpress, Tuổi Trẻ, Thanh Niên, Dân trí), chalkboard = ESPN fixtures (VN team id 7349, eng.1, uefa.champions, esp.1). Preview build has no server, so these panels say so.
  - Photo cutout: frames are brightened when dark, the mask is thresholded and only big blobs kept (`hardMask`), so no grey haze. Weather labels come from `skyLabel()` (WMO code, night-aware).
  - Phones (<760px): `view` camera in main.ts — canvas shows full world height, drag sideways to pan (taps act on pointerup), camera follows you; chat bar fixed at the bottom, emoji row behind 😊, dialogs become bottom sheets. Header class is `.topbar` (`.bar` is the countdown bar).
  - VN fixtures: ESPN team 7349; when ESPN has no upcoming games, `KNOWN_VN` in feeds.ts (Asian Cup 2027) fills in — update it when new fixtures are announced.
  - Looks: `PlayerState.f` is a 7-char code (skin, hair, hair colour, eyes, nose, mouth, accessory; `FACE_OPTS` in draw/people.ts). Creator dialog #lookov, `look` message updates it live. People/scooters are code-drawn with dark outlines to sit with the painted art.
  - Camera bubbles (`src/cam.ts`): one-way WebRTC per sender→viewer, STUN only, server relays `rtc` (≤20 KB, rate-limited) and keeps `cam` flag in player state.
  - Room map (`src/rooms.ts`, Leaflet + OSM tiles, lazy-loaded): host publishes with `room_pub` (position rounded to 0.1°), `/api/rooms` lists them, visitors `knock` → host `knock_ans` → `knock_res` with the code. Host `kick` bans the browser token (`vh_tok`) for 10 min.
  - Lottery: `/api/lottery` parses xskt.com.vn RSS (MN/MT/MB); weekly schedule is read off recent draws. Opened from the vé số seller.
  - Chess: `shared/games/covua.ts` (perft-checked to depth 3, castling, en passant, promotion choice), `chessBot` 2-ply.
  - Vendors walk: `artWalk()` shears the seller's legs (boxes in `LEGS`, vendors.ts). Page background presets/own photo: `body[data-bg]`, image kept in localStorage only.
  - Café day (`src/schedule.ts`): hourly slots change vendor mix (`vendors`), traffic (`traffic`), evening guitarist Anh Tư (Karplus-Strong plucks, made-up pentatonic phrases), weekend chess cheers. Chip #evc opens the schedule.
  - Lịch âm (`src/lunar.ts`, UTC+7, Hồ Ngọc Đức method; checked against Tết 2025/2026/2027 and Trung thu 2025): lịch bloc on the wall (CAL) opens `openCalendar` in `src/cafe-day.ts` with can chi, giờ hoàng đạo, festivals.
  - Room life (`client/src/social.ts` + main.ts "room life" section; server `extras.ts`, `shared/cat.ts`): tap a person → mời nước (`treat`, staff delivers to them) / cụng ly; cheers chain at a table ends in "DZÔ!"; tap a table → đặt bàn / ghép bàn (`merge`, neighbours only, server `groupOf` makes merged tables one game table); cat needs (hunger/love/energy, favourite person) shared per room; notes wall (NOTEB) and bookings kept per room code in `data/cafe.json` (14 days). Rain: canopy over the middle tables (CANOPY), raincoats elsewhere and on riders.
  - Games added: `veve` (vẽ đoán chữ, strokes in state, word hidden by `view`, NPCs pass their drawing turn) and `loto` (9×9 cards, artist caller with original rhymes, KINH verified on the server).
  - Art: `src/draw/art.ts` swaps code drawings for PNGs listed in `client/public/art/manifest.json` (names, sizes and prompts in `ART.md`). People stay code-drawn (shirt colour per player).
  - Staff (`staffGo` in `main.ts`) walks out through the door to bring the drink and the bill, then returns behind the counter. The radial menu is a column of pills beside your character.
  - `src/tet.ts` — Tết season, decorations, múa lân troupe; characters wear áo dài during Tết; the `hoatet` vendor sells Tết flowers.

## Commands

```bash
npm install
npm run dev          # server on :2567 + client on :5173
npm run typecheck
npm run build        # client/dist for static hosting
npm run build:preview  # client/dist-preview/index.html: one offline file (used for the Claude artifact preview)
```

Client env: `VITE_SERVER_URL=wss://your-server.example` (see `client/.env.example`). In dev it defaults to `ws://<host>:2567`.

## Brand

Colours: espresso `#17140F`, terracotta `#C46A2B`, cream `#E8DCC4`, leaf `#2E5E3E` (optional). Font: Quicksand. Logo: lowercase "viahe" wordmark; plastic stool + glass mark.
Art direction decided: 2D "cozy", chibi characters, AI-generated art later replaces the code-drawn shapes. Keep shapes simple until then.

## Product decisions already made

- Real café not open yet: no vouchers, no "Giao thật" delivery button for now.
- Free hosting first: client on Cloudflare Pages (`viahe.pages.dev`), server on Render free. Not Vercel Hobby (non-commercial only).
- Don't use Grab / Xanh SM names or logos; call it "xe ôm công nghệ" / "xe xanh".
- Photos of real faces: room-only by default; public wall only if everyone in the photo agrees.
- Gambling-like games (bầu cua, tiến lên) use in-game coins only, never real money.
- Donation is optional and labelled as support for the maker, not payment.

## Roadmap (from the design doc)

1. MVP before Tết (6/2/2027): order flow ✅, cheers ✅, emotes ✅, vendors ✅, cat ✅, real weather ✅, rooms ✅. Tết decorations ✅ (`src/tet.ts`, auto 17 days before → 15 days after mùng 1), xin xăm ✅ and bói bài ✅ (`src/games/fortune.ts`, client-only, one quẻ per day), oẳn tù tì ✅ (server-authoritative per table in `server/src/rps.ts`, needs ≥2 people at the table; offline it plays against NPCs at the table), múa lân + áo dài + hoa Tết ✅, group photo ✅ (pulled forward from phase 2). Next: loyalty stamp card, VietQR donation (payOS webhook).
Table games ✅: bầu cua, cờ caro, nối từ, air hockey, đố vui, ô ăn quan, cờ tướng, tiến lên. Tarot ✅. Art override pipeline ✅ (waiting for real art).
2. After Tết: travel scene (xe ôm / xe máy / đi bộ, skippable after the first visit), tarot, cosmetics, paid private rooms.
3. Later: cờ tướng, tiến lên, ô ăn quan, live voice (push-to-talk ✅ already), more branches (beach, Đà Lạt), sponsors.

Design doc: https://claude.ai/artifact/SxM6DWrdUUxeM6Qg3tco8X · Idea board: https://claude.ai/artifact/BUTfFehB3qgN1niB7JZugM

## Conventions

- Never trust client input on the server; clamp numbers, cap strings, check seats.
- Text from other players goes on the canvas only (no innerHTML).
- Keep the world in 960×540 units; anything new is placed in those coordinates.
- Run `npm run typecheck` and `npm run build` before committing.

## Glow Up, lô tô sound, chess look (Dec 2026)
- `draw/spots.ts` `glowBox()/drawGlowHouse()`: the orange house left of the café is "Tiệm Glow Up" (GenZ makeover shop). Tap it → walk in (`goDo('glow')`), player hidden while `glowIn`, `openLook()` with GenZ labels; save or close → `glowOut()` (sparkles + line). The radial "Đổi diện mạo" item is gone; the hello dialog keeps `#lookb`. Separate coords for the painted street and the code-drawn fallback. Neon sign is redrawn after the night overlay.
- `games/sound.ts`: WebAudio drum/bell + `speechSynthesis` vi-VN voice (only if the device has one). Lô tô uses it per called number; mute stored as `vh_loto_mute`.
- Chess pieces are our own SVG shapes in `games/views/chesspieces.ts`; board has a wooden frame, a–h/1–8, last-move squares, a pulsing check square and player bars with captured pieces and material lead.
- Background photo: separate `#bgup` button; the "ảnh của tôi" option is hidden until a photo exists.
- Map tiles: OSM → OSM.de → OSM.fr, no keys (CARTO removed).

## Xem chung, đá cầu, bói tình duyên (Dec 2026)
- `client/src/watch.ts` + server `yt` message: one YouTube screen per room (`room.yt: YtState` = id, pos at server time `at`, playing). Clients follow it with the IFrame API (youtube-nocookie host); own play/pause/seek on the YouTube controls are sent back (ignored for 1.5 s after applying a remote change). Closing the dialog only mutes this device. Green house sign becomes a marquee while something is on (`drawMarquee`).
- `shared/games/dacau.ts`: timing game, shuttle flies to `to` landing at `land`; kick within EARLY/LATE ms; 3 hearts; solo = tâng cầu. NPC bots plan a kick time per flight.
- `client/src/games/love.ts`: two people → con giáp relations, can-year ngũ hành, zodiac element, life path → % (deterministic). Only the % is said aloud to the room.
- Lô tô: `{quit}` removes your card; "Nghỉ chơi lô tô" button; no sound while the dialog is closed. Radio has a "⚽ Tường thuật bóng đá" set (`sport`: VOV + football/sports tags); the football panel links to it.
- `#npvol` slider: styles reset (global input padding made the track's end unreachable).
- Watch-together player is one fixed `#ytstage` box (never moved in the DOM, moving an iframe reloads it): docked over `#ytdock` while the dialog is open, a draggable corner mini player (PiP) after closing the dialog or pressing "Thu nhỏ", hidden off-screen otherwise.
- `hotspots()` in main.ts lists every tappable place/person (keep in step with `tap()`); mouse hover draws a dashed glowing outline + name tag, and every 6–10 s one place glows by itself as a hint.
- `client/src/food.ts` "Ăn gì đây?": case-opening reel of dishes (tiers with weights 62/25/10/3), filters by meal/kind, local blacklist; the seed + pool go through the server (`roll`) so the room sees the same reel. Quick polls (`poll` new/vote/close; creator or host closes), kept in `room.poll`; offline the poll lives in main.ts with NPC votes.
- `client/src/stories.ts`: blackout once an evening (start 19:00 + hash(room|date) % 210 min, 7 min, same for the whole room without the server; `vh.blackout()` in #dev). Candles on tables, staff warns 5 min before. "Chuyện lạ có thật": curated real events/phenomena with a "Sự thật" explanation + source; "Chuyện lạ trên báo hôm nay" from `/api/strange` (keyword-filtered real headlines).
- Song requests (`ytq` add/vote/remove, max 5 each, 30 total) queue YouTube videos for the shared screen; a viewer whose video ends sends `yt` op `ended` with the id, the server plays the most-hearted request (dedup by id). Titles come from YouTube oEmbed on the server (`ytTitle`).
- Open polls are pinned over the street picture (`#pollpin` in `.cvwrap`), votable there; a closed poll stays 3 min. Dish photos: vi.wikipedia pageimages API (origin=*), cached in sessionStorage, emoji fallback.
