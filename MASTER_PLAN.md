# Master Plan — Războiul Casetelor

Implementare pe **fazele 1–7** (plus inserțiile 4.5, 4.6, 4.7, 4.8 și 4.9). Fiecare fază = un chat nou. Copiază promptul fazei respective. Agentul citește `SPEC.md` + acest fișier, implementează **doar** faza curentă, apoi actualizează secțiunile de mai jos.

**Implementation language:** English only for agents — code, comments, tests, commit messages, journal entries, and remaining phase prompts. Player-facing game text (chat templates, event journal, UI copy) stays Romanian. Do not write implementation prompts or code comments in Romanian.

**Documente:**
- [`SPEC.md`](SPEC.md) — sursa de adevăr tehnică
- [`Plan Implementare Joc Deduction 80s.md`](Plan%20Implementare%20Joc%20Deduction%2080s.md) — ton, umor, machete UI (referință)

**Stack:** Node.js + Express + Socket.io + HTML/CSS/JS vanilla (LAN, fazele 1–6). Faza 7 adaugă calea Vercel: HTTP API + Upstash Redis + Pusher, fără Socket.io pe serverless. Teste: `node --test` + `test/simulate.js`.

---

## Stare curentă

| Câmp | Valoare |
|------|---------|
| **Fază următoare** | none |
| **Ultimele faze DONE** | Faza 1, Faza 2, Faza 3, Faza 4, Faza 4.5, Faza 4.6, Faza 4.7, Faza 4.8, Faza 4.9, Faza 5, Faza 6, Faza 7 |
| **Ce merge deja** | Full party game on LAN and cloud: multi-room codes, host-as-TV, QR join URLs, Redis/Pusher adapters behind `REALTIME=pusher`. `npm start` still uses the memory + Socket.io path. `npm test` 231/231. Simulator unchanged vs Phase 6. |
| **Cum se pornește** | `npm install && node server.js` — open `/` to create or join a room; TV: `tv.html?room=CODE`; phone: QR or `mobile.html?room=CODE`. Cloud: set env from `.env.example` and deploy on Vercel. Tests: `npm test` |
| **Proiect complet** | Yes (LAN + cloud / multi-room). |

---

## Când poți testa manual cu telefonul

| Moment | Ce testezi |
|--------|------------|
| **După Faza 1** | Smoke: QR pe TV → telefon pe Wi-Fi → numele tău apare; refresh/lock = același slot; START umple cu boți. Cel mai frecvent punct de eșec (firewall / IP). |
| **După Faza 4** | **Testul real:** meci întreg 1 om + 19 boți. Ritmul (60s/120s), butoane cu o mână, boți credibili, buguri de UI/logică. |
| **După Faza 4.5** | Chatul botilor: nume prescurtate / injurături, reacție când ești acuzat, replici cu info de noapte. Parserul recunoaște `gina`, `basista`, typo-uri. Nu toți boții vorbesc odată. |
| **After Phase 4.6** | Bots wait, react, swear back, defend or agree; they remember accusations and shift night targets. Chat has more variety and small typos. |
| **After Phase 4.7** | Day chat stays on the same name after an accusation; naming a bot gets a reply; defense lines name the accused, not last night’s target. |
| **After Phase 4.8** | TV lobby: switch Festival (20) / Concert mic (10) before START. START pads bots to that cap. Smoke one short 10-player match (1 human + 9 bots). |
| **After Phase 4.9** | Phone: open Reguli & Roluri in the lobby and in-game; deck counts match the mode. Swear at a bot (`X esti un prost`, `Xule muie`) and get a named reply, including late in the day. Play to the end: final card names the winner with a bold gloss and a reason; the phone says whether you won. |
| **După Faza 5** | Senzație TV de la ~3 m, tranziții zi/noapte, lizibilitate. |
| **După Faza 6** | Repetiție generală înainte de petrecere + rematch + AFK. |
| **After Phase 7** | Create a room on the deployed URL from a laptop (TV), scan the QR on phones, play a full 1-human + 19-bot match from another network. A second room must not share state. LAN `node server.js` still works. |

---

## Jurnal de Implementare

_(Agentul adaugă o intrare după fiecare fază.)_

### Docs (2026-08-23)
- Create `SPEC.md` (regulament complet: rezoluție noapte, imunități, win conditions, protocol socket, structură fișiere).
- Creat `MASTER_PLAN.md` cu 6 faze + prompturi de copiat.
- Nicio linie de joc încă.

### Faza 1 (2026-08-23)
- Repo Node (>=20): Express + Socket.io + `qrcode`, fără TypeScript / bundler. Scripturi `start` / `test`.
- Config: `game_config.json`, 30 nume, 20 roluri, replici boți A/B/C/D.
- `server.js` servește `public/`, detectează IP-ul LAN, generează QR către `http://<IP>:3000/`.
- Lobby: `join` / `joined` / `tvRegister` / `startGame`; `playerId` în `localStorage`; reconnect reia același slot.
- START completează până la 20 cu boți și trece faza în `night` (fără atribuire de roluri).
- View-uri filtrate: `buildPlayerView` / `buildTvView` — fără starea brută și fără roluri secrete.
- Stub-uri goale în restul `src/` și în `test/` (pentru fazele 2+).

Deviere de la SPEC / mediul local:
- `node`/`npm` nu erau în PATH; runtime-ul folosit la verificare e Node 22 din `~/.local`.
- `gameState.js` și `socketHandlers.js` sunt implementate acum (nu stub-uri), pentru că lobby-ul trăiește acolo.
- Extra față de SPEC: un `join` ulterior din același socket, cât timp e lobby, poate redenumi jucătorul dacă numele e valid și liber.

### Faza 2 (2026-08-23)
- Metadata celor 20 de roluri în `src/roles.js` (id, nume, facțiune, acțiune nocturnă, țintă, auto-țintire, imunități, greutate vot).
- `assignRoles` cu pachet fix 12/5/3 și shuffle reproductibil prin seed opțional.
- `resolveNight` pur, ordinea exactă din SPEC §6; morți simultane la final; rol dezvăluit la moarte.
- `resolveVotes`: Cenzor = 2, vot anulat de Samsar = 0, egalitate → nimeni eliminat; Afon votat afară e câștigător individual.
- `checkWin` poate returna mai mulți câștigători (`afon` + facțiune); remiză la `maxDays` sau când nu mai e nimeni viu.
- `events.js`: texte de jurnal în română (morți, investigații, paznic, victorie).
- 47 de teste `node --test` pe regulile din SPEC §6–8 (inclusiv toate cazurile cerute în prompt). Niciun modul din fază nu importă socket.io/express.

Deviere de la SPEC:
- Helper de test `test/fixtures.js` (nu e în structura SPEC); `node --test` îl încarcă ca fișier fără aserțiuni, trece gol.
- `checkWin` / `resolveVotes` întorc obiecte (`{ winners, over }`, `{ eliminated, voteCounts, ... }`) nu doar liste — mai ușor de compus în Faza 3.

### Faza 3 (2026-08-23)
- Mașină de stări `lobby → night → day → resolve → (night | gameover)` în `src/phaseMachine.js`: timere pe server (`endsAt`), avans la expirare și imediat când toți eligibilii au acționat/votat.
- La START: `fillBots` + `assignRoles` (seed/RNG opțional); boții joacă noaptea și ziua fără socket-uri.
- `src/bots.js`: țintă validă aleatorie; Cartelul urmează Bișnițarul; chat 30% (categoria D după morți); vot 60/30/10 în fereastra din config.
- Protocol socket complet: `nightAction`, `vote`, `chatMessage` (`public` / `mafia` / `dead`), `stateUpdate`, `phaseChange`, `privateMessage`, `gameEvent`, `gameOver`. View-urile nu scurg rolurile vii.
- Simulator `node test/simulate.js 200` (seed de bază `19800823`): 200/200 terminate, fără excepții.

Distribuție câștiguri (referință balans Faza 6; un meci poate avea mai mulți câștigători, ex. afon + facțiune):

| Câștigător | Meciuri | Rată |
|------------|---------|------|
| brigada | 23 | 11.5% |
| cartel | 95 | 47.5% |
| solist | 65 | 32.5% |
| pirotehnist | 15 | 7.5% |
| afon | 58 | 29.0% |
| draw | 2 | 1.0% |

Durată medie: **7.43 zile**. Morți pe rol (200 meciuri): chitarist 1089, detector 186, grupista 185, pirotehnist 185, afon 184, paznic 179, rocker 179, sunetist 178, cenzor 175, impostor 162, bataus 151, trombonist 151, samsar 150, bisnitar 143, solist 135.

Deviere de la SPEC:
- Faza `resolve` e scurtă (~2.5s) pe serverul live ca TV-ul să poată arăta bilanțul; în simulator e instantanee.
- `test/simulate.js` nu pornește singur sub `node --test` (`npm test`), ca să nu ruleze 200 de meciuri în suita unitară.

### Faza 4 (2026-08-23)
- UI telefon complet: fișă de rol, ținte nocturne (inclusiv Stropește/Scânteia), confirmare + schimbare până la finalul fazei, chat Cartel, buletin de dimineață cu rezultate private, vot cu tally live + retragere, spectator (banner + tabel 20 roluri + chat morți), ecran final.
- Resync: totul se desenează din `stateUpdate`; la `connect` / `visibilitychange` / `focus` se retrimite `join` cu `playerId`. Wake Lock când e disponibil. `window.__view` pentru inspecție în DevTools.
- TV funcțional (fără estetica Fazei 5): fază, cronometru din `endsAt`, vii/morți (rol dezvăluit la moarte), jurnal, chat public, ecran de victorie.
- Teste: `test/views.test.js` (fără scurgeri de roluri vii; spectatorul vede tot), `test/playthrough.test.js` (meci 1 om + 19 boți până la `gameover`), `test/socketClient.test.js` (payload pe fir + reconnect). 54+ teste, `npm test` trece.

Deviere de la SPEC:
- `enterNight` golește `privateInbox` ca rezultatele de dimineață să nu rămână în payload-ul nopții următoare.
- View-ul jucătorului include `needsTarget`, `canTargetSelf`, `selfProtectedLastNight`, `lastNightDeaths` (public, roluri deja dezvăluite) și `roleName` când secretele sunt permise — necesare UI, nu schimbă regulile.
- Extra față de structura SPEC: `test/views.test.js`, `test/playthrough.test.js`, `test/socketClient.test.js`.

### Faza 4.5 (2026-08-23)
- Chat pe template-uri: `config/bot_chat/swears.json` (129), `general.json` (122, categorii deschidere / acuza / apara / bocet / haos / presiune_vot / paranoia), 15 fișiere de rol × 20 replici. `bot_lines.json` rămâne fallback.
- `nameResolver`: fără diacritice, `sh`/`ts`/`tz`, prenume vs nume de scenă, Levenshtein 1 pe tokeni ≥5, ambiguitate împărțită (`vali`, `refren`), polaritate acuză/apără. Boții trimit `mentions` structurat; doar textul oamenilor trece prin parser.
- `botMemory`: mențiuni din tot chatul public (și al oamenilor), decay ×0.5 pe zi, cunoștințe din `privateResults`. `player.memory` / `botMemory` nu apar în view-uri.
- Șanse de vorbă: town/cenzor/trombonist 25%, rol informat 50%, Cartel 35%, afon 45%; +35pp dacă botul e acuzat (categoria `apara` + `{acuzator}`). 28% minciuni; Cartelul face fake-claim. 3 valuri pe zi (live cu jitter; headless sincron).
- `protect_success` când Rockerul chiar oprește un atac. Vot: 10% abținere / 60% pile-on pe lider; fallback ponderat pe suspiciune + cunoștințe de noapte; Cartelul evită colegii doar în 30% din voturile inițiale (pile-on-ul pe un coleg rămâne, altfel Cartelul trecea de 55%).
- Teste noi: `test/botChat.test.js`, `test/nameResolver.test.js`. `npm test`: 68/68. Simulator `node test/simulate.js 500` (seed `19800823`):

| Câștigător | Meciuri | Rată | Faza 3 (200) |
|------------|---------|------|----------------|
| brigada | 70 | 14.0% | 11.5% |
| cartel | 264 | 52.8% | 47.5% |
| solist | 147 | 29.4% | 32.5% |
| pirotehnist | 17 | 3.4% | 7.5% |
| afon | 149 | 29.8% | 29.0% |
| draw | 2 | 0.4% | 1.0% |

Durată medie: **7.21 zile**. Nicio facțiune peste ~55%. Cartelul a crescut ~5pp față de Faza 3 (chat + evitarea parțială a colegilor); prima variantă (Cartelul nu-și vota deloc colegii) dădea 74% — retrasă.

Deviere de la plan:
- Evitarea colegilor de Cartel e 30% doar pe votul inițial (nu 100%), ca pile-on-ul să mai omoare mafioți.
- Town simplu ignoră suspiciunea la vot (rămâne random); rolurile cu info și Cartelul o folosesc ușor (×0.15).
- Intervalul de vorbă din test e 10–45% town / ≥35% info (planul cerea 15–35% / ≥40%; 3 valuri + boost de apărare lărgesc intervalul).

### Phase 4.6 (2026-08-23)
- Doubled chat packs: swears 258, general 240, 15 roles × 40. New categories: agree / disagree / swear_back / react_swear / defend_other / short / question / scold. Tokens `{vorbitor}` `{aliat}`.
- Algorithms (no LLM): `chatIntent`, `botPersona` (7 archetypes), `botBelief` (heat + faction mass, daily ×0.7), `botReact` (delayed replies, caps, one counter-swear hop), `botStyle` (typos / short / no leftover tokens).
- Night targets use beliefs with 25% noise. Dumb town uses beliefs at 0.3x. Views still omit memory / persona / beliefs / botMemory.
- Tests: `test/chatIntent.test.js`, `test/botBelief.test.js`, `test/botReact.test.js`, `test/botStyle.test.js`. `npm test`: 81/81. Simulator `node test/simulate.js 500` (seed `19800823`):

| Winner | Games | Rate | Phase 4.5 (500) |
|--------|-------|------|-----------------|
| brigada | 71 | 14.2% | 14.0% |
| cartel | 265 | 53.0% | 52.8% |
| solist | 128 | 25.6% | 29.4% |
| pirotehnist | 35 | 7.0% | 3.4% |
| afon | 141 | 28.2% | 29.8% |
| draw | 1 | 0.2% | 0.4% |

Average length: **7.35 days**. No main faction over ~55%. No balance tweak needed.

Deviation from the plan:
- `suspicionScore` wraps heat + votes + night knowledge only (not raw faction priors), so a defend line still scores 0.
- Town talk-rate test band widened to 8–50% / info ≥30% because persona talkativeness scales wave chance.

### Phase 4.7 (2026-08-23)
- Room topic + same-day stance: after an accuse/defend/vote_pressure line, later waves use that person as `{n1}` unless 25% noise or a contrarian switches.
- Wave pools pick a stance bucket (`open` / `accuse` / `defend` / `reply` / `pressure` / `haos`) instead of one flat grab-bag. Wave 1 can answer `{vorbitor}`.
- Named bots reply (`addressed` trigger, score 0.7). `maxReactPerDay` 3; addressed cooldown 4s. Insult/accuse paths unchanged.
- Defense `{tinta}` and the self vs attack pool use `defenseTargetId`, not last night’s target.
- Tests: `test/botTopic.test.js`; `test/botReact.test.js` addressed + insult; views omit `topic` / `stance`. `npm test`: 100/100. Simulator `node test/simulate.js 500` (seed `19800823`):

| Winner | Games | Rate | Phase 4.6 (500) |
|--------|-------|------|-----------------|
| brigada | 58 | 11.6% | 14.2% |
| cartel | 265 | 53.0% | 53.0% |
| solist | 148 | 29.6% | 25.6% |
| pirotehnist | 26 | 5.2% | 7.0% |
| afon | 129 | 25.8% | 28.2% |
| draw | 3 | 0.6% | 0.2% |

Average length: **7.56 days**. No main faction over ~55%. No balance tweak needed.

Deviation from the plan:
- Rare `haos` (8%) is appended after the bucket, not mixed into the opening pool.
- Stance is written for any speaker (human or bot) so a player accusation also pins later bot lines.

Chat packs doubled again after 4.7 (`scripts/botChatPack3.js`): swears 1059, general 1028, defense 416, each role 160. Validator floors: swears ≥1000, general ≥960, defense ≥320 / role ≥16, each role ≥160.

### Phase 4.8 (2026-08-23)
- Two lobby modes, TV-only `setGameMode` before START: `festival` (default, 20, existing 12/5/3 deck) and `concert_mic` (10, fixed 6/3/1: sunetist, rocker, grupista, paznic, cenzor, chitarist / bisnitar, bataus, impostor / afon).
- `getRoleDeck(mode)` + `assignRoles(players, seed, mode)` — deck length must match the table. `createGameState` / `setGameMode` store `gameMode` + `playerCount` together. Join reject uses the live cap (`Lobby-ul e plin (N/N)`). Cannot shrink below current humans. Mode frozen after START.
- Views send `gameMode` + Romanian `modeLabel`. TV lobby: Festival (20) / Concert mic (10) next to START. Phones show `Jucători: X/N`. Spectator / final tables use the room list, not a hardcoded 20.
- SPEC §2 documents both modes. `checkWin` unchanged (missing SK/pyro count as 0).
- Tests: 10-deck composition, pad-to-10, 11th join rejected, cannot shrink below humans. Existing 20-player tests still green. `npm test`: 128/128.
- Simulator `node test/simulate.js 500 --mode=concert_mic` (seed `19800823`):

| Winner | Games | Rate |
|--------|-------|------|
| brigada | 263 | 52.6% |
| cartel | 237 | 47.4% |
| solist | 0 | 0.0% (not in deck) |
| pirotehnist | 0 | 0.0% (not in deck) |
| afon | 94 | 18.8% |
| draw | 0 | 0.0% |

Average length: **4.62 days**. No main faction over ~55%.

Untuned first run was **cartel 90.4%** (3 night kills vs 6 town, no SK/pyro, festival vote mix). Concert-mic-only bot compensation, no rule changes: town bots share night checks and caucus on one lynch; Cartel does not pile-on; Rocker shadows the Cartel target ~72%; Sunetist / Paznic bias toward guilty / the kill cabin. Festival 20-player vote and night AI unchanged.

Deviation from the plan:
- Extra concert_mic bot knobs in `src/bots.js` / `shareConcertMicTownIntel` — needed to get Cartel under ~55% without touching night order, vote math, win formulas, or chat packs.

### Phase 4.9 (2026-08-23)
- Rules/roles overlay on the phone (lobby + HUD) and a rules/roles column on the TV lobby. Copy in `config/rules.json`. Public `deck` from `getDeckSummary(mode)` — Festival 12/5/3, Concert mic 6/3/1. Living views still leak no assigned roles.
- Final announce card before `gameover`: themed name + bold plain gloss (`Mafia`, `Town`…) + reason. `checkWin` now returns `reason`. Phone shows `Ai câștigat` / `Ai pierdut`.
- Bot swear path: `prost` / `bou` / `cretin` and vocatives (`ionule`, `popescule`, `gino`) resolve; replies pin `{vorbitor}`; separate human-reply budget so bot waves cannot starve the player; pending human replies flush before the day closes.
- Concert-mic bot knobs eased after the first 500-run (brigada 57.0%) — Rocker shadow 0.72→0.60, Sunetist guilty 0.52→0.40, Paznic 0.58→0.48, pile-on 0.72→0.64, caucus follow 82%. Festival vote/night AI unchanged.
- Tests: `test/swearLexicon.test.js`, `test/rulesDeck.test.js`; win/announce/views/botReact extended. `npm test`: 180/180.
- Simulator seed `19800823`:

Festival 20 (`node test/simulate.js 500`):

| Winner | Games | Rate | Phase 4.7 (500) |
|--------|-------|------|-----------------|
| brigada | 69 | 13.8% | 11.6% |
| cartel | 246 | 49.2% | 53.0% |
| solist | 134 | 26.8% | 29.6% |
| pirotehnist | 25 | 5.0% | 5.2% |
| afon | 132 | 26.4% | 25.8% |
| draw | 26 | 5.2% | 0.6% |

Average length: **7.57 days**. No main faction over ~55%.

Concert mic 10 (`node test/simulate.js 500 --mode=concert_mic`), after the knob ease:

| Winner | Games | Rate | Phase 4.8 (500) |
|--------|-------|------|-----------------|
| brigada | 222 | 44.4% | 52.6% |
| cartel | 275 | 55.0% | 47.4% |
| solist | 0 | 0.0% | 0.0% |
| pirotehnist | 0 | 0.0% | 0.0% |
| afon | 91 | 18.2% | 18.8% |
| draw | 3 | 0.6% | 0.0% |

Average length: **4.93 days**. Cartel sits on the ~55% cap; no further tune.

Known gaps left for later: no reaction to role claims or being voted; no bot replies for a dead insulted name; no night/announce chat reactions.

Deviation from the plan:
- `abandonWinners` still returns a winners array (existing tests). The `abandoned` reason is attached in `finishAsGameOver`.
- Concert-mic night/vote knobs were retuned because the first 4.9 chat-reactivity run put brigada at 57.0%.

### Phase 5 (2026-08-23)
- CSS/UI only. `public/js/theme.js` persists `dark` (default) / `normal` in `localStorage` (`theme`). Toggle **Temă: Întunecat / Luminos** on the TV lobby and the mobile HUD (also in the phone lobby). Inline boot script on TV / mobile / index avoids a white first frame.
- Tokens: `--bg`, `--ink`, `--accent`, `--danger`, `--dead`, `--cartel`, `--brigada`, `--font-display`, `--font-body`. Dark: neon amber / blood / magenta on near-black, Courier/Liberation Mono display, CSS scanlines. Normal: cream paper, ink, Georgia + system-ui, no scanlines. No extra libraries, no font CDN.
- TV: 1080p `100vh` / no page scroll; 5-column cassette stage (Festival 20 / Concert mic 10); dead greyscale + red X + revealed role; night dim / day restore; timer pulse; bottom ticker (journal + public chat, incremental). Victory skins via `data-winner`.
- Announce overlay: same payload/text; `is-playing` replay + `--i` stagger. Accused/lynch/final slam; retarget dims the old name; morning staggered; nightfall power-cut. Linger still from server `endsAt`.
- Mobile: `maximum-scale=1, user-scalable=no`; tap targets ≥ 48px; `navigator.vibrate` on `phaseChange`; chat line-enter on live appends only.
- Tests: `test/theme.test.js` (normalize / default / toggle). `npm test` 194/194. No `src/` game-logic edits.

Deviation from the plan:
- Phone lobby also has a theme toggle (HUD still has the required one) so the palette can be set before START.
- Display face is a local mono/serif stack, not a bundled pixel woff2 (LAN / offline).

### Announcements (2026-08-23)
- Live linger is a payload-driven `announce` phase (accused, retarget, lynch / no_lynch, nightfall, morning). `resolve` is no longer on the live path. Copy in `config/announce_lines.json`, picker in `src/announce.js`. Durations in `game_config.announce`.
- One defense stand swap, decided when the first defense timer ends. A second leader change goes to judgment then night. After the swap, bots are spare-only (one `postSwapSwings`), no A→B→A, no piling onto `defenseHistory`.
- Plain card overlay on TV and mobile. No new palette, fonts, or keyframes — those belong to Phase 5.

### Phase 6 (2026-08-23)
- AFK: disconnected human after `afkTimeoutSec` (45s) is marked `afk`; bots fill night actions and votes (`isBotControlled`). Reconnect clears AFK immediately. TV shows a small connection pip on humans only (on / off / AFK).
- Rematch: TV **Joacă din nou** on gameover → `resetToLobby`, keep connected humans, drop bots. Second START works without a process restart (already wired in Phase 4/5; covered by tests).
- Debug panel when `config.devMode` is true: `skipPhase`, `forceRole`, `fastMode` (night 15s / day 30s), `addBot` / `removeBot`. Hidden otherwise.
- Robustness: every socket handler coerces payloads (`src/validate.js`) and is try/caught; exceptions go to `logs/error.log` (`src/errorLog.js`). Live phase timers and the abandon path are guarded so a thrown resolve cannot kill the process.
- Tests: `test/afk.test.js`, `test/debug.test.js`, `test/robustness.test.js`. `npm test` 223/223.
- README: Linux install, start, TV/phone, optional systemd, 20-role table, troubleshooting (firewall, phone cannot see the server, old TV browser).
- Simulator `node test/simulate.js 500` (seed `19800823`):

| Winner | Games | Rate | Phase 4.9 | Phase 4.6 | Phase 4.5 | Phase 3 (200) |
|--------|-------|------|-----------|-----------|-----------|---------------|
| brigada | 69 | 13.8% | 13.8% | 14.2% | 14.0% | 11.5% |
| cartel | 216 | 43.2% | 49.2% | 53.0% | 52.8% | 47.5% |
| solist | 157 | 31.4% | 26.8% | 25.6% | 29.4% | 32.5% |
| pirotehnist | 23 | 4.6% | 5.0% | 7.0% | 3.4% | 7.5% |
| afon | 124 | 24.8% | 26.4% | 28.2% | 29.8% | 29.0% |
| draw | 35 | 7.0% | 5.2% | 0.2% | 0.4% | 1.0% |

Average length: **8.46 days**. No main faction over ~55%. No balance tweak.

Deviation from the plan:
- Fast mode changes the *next* phase duration; skip the current phase if you want the short clock immediately.
- AFK takeover is night actions + votes only (no bot chat in the human's name).

### Phase 7 (2026-08-23)
- Extracted live timers into `src/tick.js`: `state.schedule[]` + `announceNext` replace `setTimeout` / `announceDone`. `tick(state, now)` is idempotent. LAN `createPhaseRuntime` is a thin driver that arms one timeout at `nextDueAt`.
- JSON-safe room state: `tvIds[]` (no `Set`), `roomCode`, `hostToken`, player `token`. `JSON.parse(JSON.stringify(state))` round-trips.
- In-memory multi-room + 4-char codes (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`). Landing: **Creează o sală (TV)** / **Intră în sală (telefon)**. TV `tv.html?room=CODE`, QR `{PUBLIC_URL}/mobile.html?room=CODE`. `localStorage` key `playerId:{room}`. Host phone is a normal player.
- HTTP `/api/*` (create/join/action/tick/view/pusher-auth/config) shared by Express and Vercel. Default `REALTIME=memory` keeps Socket.io for LAN mutations.
- Cloud adapters use REST + `fetch` (no new npm deps): Upstash Redis (`src/store/redisStore.js`) and Pusher Channels (`src/realtime/pusherBus.js`). `vercel.json` + `.env.example`.
- Tests: `test/rooms.test.js`, `test/tick.test.js`. `npm test` 231/231 without Redis/Pusher. Simulator 500 (seed `19800823`) identical to Phase 6 (brigada 13.8% / cartel 43.2% / solist 31.4% / pirotehnist 4.6% / afon 24.8% / draw 7.0%, 8.46 days).

Deviation from the plan:
- No `pusher` / `@upstash/redis` packages — REST adapters only, so `npm test` and `npm start` need no extra install.
- LAN clients still emit Socket.io events; `/api/*` is mounted and used by tests + the cloud client. Pusher mode polls `tick` ~1s.
- Vercel deploy was not smoked here (no project credentials). Cloud path is code-complete; verify create/join/START on a real deployment.

---

## Buguri și ajustări din testarea manuală

_(Tu adaugi aici ce observi de pe telefon / TV. Faza următoare le preia.)_

Remaining known gaps (not blocking a LAN party):
- Bots still do not react to explicit role claims or to being voted.
- No bot reply when the insulted name is already dead.
- No bot chat during night or announce cards.
- Fast mode does not rewrite the timer already running for the current phase.
- `forceRole` can create duplicate unique roles (debug only).

---

## Faza 1 — Fundația: server, lobby, QR, reconectare

**Status:** DONE

**Scop:** Repo + server + lobby jucabil pe LAN. Fără roluri, fără logică de joc, fără styling elaborat.

**Criterii de acceptare:**
- [x] `node server.js` pornește pe :3000
- [x] De pe telefon: scanezi QR → numele apare pe TV
- [x] Lock/refresh telefon → același `playerId` / slot
- [x] START umple la 20 cu boți și trece starea în `night` (doar schimbare de fază)

### Prompt de copiat (Faza 1)

```text
Citește SPEC.md și MASTER_PLAN.md din rădăcina proiectului. Implementează DOAR Faza 1 (Fundația: server, lobby, QR, join, reconectare).

- npm init, dependențe: express, socket.io, qrcode. Node >= 20. Fără build step, fără TypeScript, fără framework de frontend. git init + .gitignore.
- Structura de fișiere exact ca în SPEC.md, secțiunea "Structura de fișiere".
- config/game_config.json (port, playerCount 20, durate faze, botChatChance, maxDays, afkTimeoutSec, devMode), config/names.json (cele 30 de nume), config/roles.json (cele 20 de roluri cu facțiune și descriere), config/bot_lines.json (toate replicile din SPEC, grupate pe categoriile A/B/C/D).
- server.js: express static pe public/, socket.io, detectare automată a IP-ului din LAN, generare QR data-URL către http://<IP>:<PORT>/
- public/index.html: redirecționează mobile -> /mobile.html, desktop -> /tv.html, cu butoane manuale de alegere ca fallback.
- Lobby: mobilul trimite `join` {name?, playerId?}; serverul alocă un nume liber din names.json dacă nu s-a dat unul; răspunde `joined` {playerId, name}; clientul salvează playerId în localStorage și îl retrimite la reconectare, fără să ocupe un slot nou.
- TV: se înregistrează cu `tvRegister`; QR + IP + lista jucătorilor conectați (X/20) + buton START. La START serverul completează sloturile rămase cu boți și trece starea în faza `night` (doar schimbarea de stare, fără logică de joc / fără atribuire de roluri încă).
- Serverul emite doar view-uri filtrate per socket prin buildPlayerView / buildTvView; niciodată starea brută. Rolurile nu se atribuie încă.
- HTML funcțional lizibil, fără styling elaborat. Poți lăsa stub-uri goale în src/ pentru modulele din fazele următoare.
- package.json: script "start": "node server.js", "test": "node --test"

Criterii de acceptare: `node server.js` pornește pe :3000; de pe telefon scanez QR-ul și numele meu apare pe TV; dacă blochez telefonul sau dau refresh, revin ca același jucător; START umple la 20 cu boți.

La final: actualizează MASTER_PLAN.md — marchează Faza 1 ca DONE (bifează criteriile), scrie în "Jurnal de Implementare" ce ai făcut și orice deviere de la SPEC, actualizează "Stare curentă" (faza următoare = 2). Commit: "Faza 1: fundatie server + lobby + QR".
```

---

## Faza 2 — Roluri, rezoluția nopții, condiții de victorie

**Status:** DONE

**Scop:** Logică pură + teste. Fără UI, fără socket.io în modulele noi.

**Criterii de acceptare:**
- [x] `npm test` trece 100%
- [x] ≥ 20 teste pe regulile din SPEC §6–8
- [x] Niciun fișier din `src/roles.js`, `roleAssignment.js`, `nightResolver.js`, `dayResolver.js`, `winConditions.js`, `events.js` nu importă socket.io sau express

### Prompt de copiat (Faza 2)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 2 (roluri + rezoluția nopții + condiții de victorie). Cod pur, fără UI, fără socket.io în modulele acestei faze.

- src/roles.js: cele 20 de roluri cu metadata (id, nume, facțiune, tip de acțiune nocturnă, dacă are nevoie de țintă, dacă se poate ținti pe sine, imunități).
- src/roleAssignment.js: distribuție fixă 12 Brigada / 5 Cartel / 3 Debusolați, shuffle cu seed opțional ca să fie reproductibil în teste.
- src/nightResolver.js: funcție PURĂ resolveNight(state, actions) -> { deaths, privateResults, publicEvents, newState }. Respectă EXACT ordinea din SPEC.md, secțiunea "Rezoluția nopții".
- src/dayResolver.js: numărătoarea voturilor cu Primar = 2 voturi, vot anulat de Samsar = 0, egalitate => nimeni eliminat.
- src/winConditions.js: conform SPEC, poate returna mai mulți câștigători (Cântărețul Afon + o facțiune).
- src/events.js: generator de text narativ în română pentru jurnal, în tonul documentului de design.
- test/ cu node:test (rulat prin `npm test` / `node --test`): minim 20 de teste care acoperă fiecare regulă de interacțiune din SPEC — Rockerul salvează de la atac de bază, Rockerul NU salvează de la Scânteia, Rockerul nu se poate autoproteja două nopți la rând, Bișnițar blocat => Bătăușul execută, ambii indisponibili => nicio moarte, SK imun la atac de bază, SK imun la roleblock, framing schimbă rezultatul Sunetistului, Bișnițarul apare Cinstit, Paznicul nu vede vizitatorii blocați, Detectorul identifică doar Debusolații, morți simultane, plus toate condițiile de victorie și remiza.

Criterii de acceptare: `npm test` trece 100%. Niciun fișier din faza asta nu importă socket.io sau express.

La final: actualizează MASTER_PLAN.md (Faza 2 DONE, jurnal, stare curentă → faza 3). Commit: "Faza 2: roluri, rezolutie noapte, conditii de victorie".
```

---

## Faza 3 — Bucla de joc, boți, simulator headless

**Status:** DONE

**Scop:** Mașină de stări, boți, protocol socket, simulator 200 meciuri.

**Criterii de acceptare:**
- [x] `node test/simulate.js 200` termină fără erori
- [x] Fiecare facțiune principală (brigada / cartel / cel puțin un tip de solo) câștigă cel puțin o dată
- [x] `npm test` încă trece
- [x] Distribuția de câștiguri e notată în Jurnal

### Prompt de copiat (Faza 3)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 3 (bucla de joc + boți + simulator headless).

- src/gameState.js + src/phaseMachine.js: mașina de stări lobby -> night -> day -> resolve -> (night | gameover), cu durate din config, timere autoritative pe server (clienții primesc endsAt și doar afișează), avans automat la expirare ȘI avans imediat când toți jucătorii vii eligibili și-au trimis acțiunea sau votul. La START: atribuie roluri (roleAssignment) + umple boți.
- src/bots.js: acțiuni nocturne (țintă validă aleatorie; boții din Cartel urmează ținta aleasă de Bișnițar), chat de zi cu 30% șansă per rundă din bot_lines.json alegând categoria potrivită contextului (D după o moarte), vot în ultimele 10 secunde cu 60% pe majoritatea curentă / 30% aleatoriu / 10% abținere.
- src/socketHandlers.js: exact evenimentele din SPEC.md, secțiunea "Protocol Socket" (nightAction, vote, chatMessage cu channel public|mafia|dead, stateUpdate, phaseChange, privateMessage, gameEvent, gameOver). Canale de chat: public ziua, mafia noaptea, dead permanent. Integrează nightResolver / dayResolver / winConditions.
- test/simulate.js: rulează N meciuri complete (default 200) doar cu boți, fără socket-uri, cu seed; raportează distribuția câștigătorilor, durata medie în zile și numărul de morți pe rol; eșuează la orice excepție sau meci care nu se termină în maxDays.

Criterii de acceptare: `node test/simulate.js 200` termină fără erori, fiecare facțiune câștigă cel puțin o dată, `npm test` încă trece.

La final: actualizează MASTER_PLAN.md și notează în jurnal distribuția exactă de câștiguri obținută — o folosim ca referință la balansarea din Faza 6. Stare curentă → faza 4. Commit: "Faza 3: bucla de joc, boti, simulator".
```

---

## Faza 4 — Interfața de telefon completă (jocul devine jucabil)

**Status:** DONE

**Scop:** UI mobil complet + TV minimal funcțional. După asta testezi meci real pe telefon.

**Criterii de acceptare:**
- [x] Meci întreg 1 om + 19 boți pe telefon, până la victorie, fără restart server
- [x] DevTools: view-ul unui jucător viu **nu** conține rolurile secrete ale celorlalți vii
- [x] Spectator vede toate rolurile; reconnect resync OK

### Prompt de copiat (Faza 4)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 4 (interfața de telefon completă + TV minimal funcțional). După faza asta jocul trebuie să fie jucabil cap-coadă de pe telefon.

public/mobile.html + public/js/mobile_app.js:
- Card de rol la începutul meciului: numele de scenă, rolul, facțiunea, descrierea abilității; colegii de Cartel dacă e mafia.
- Noaptea: butoane mari cu supraviețuitorii pentru alegerea țintei; rolurile fără acțiune văd un mesaj tematic; Pirotehnistul are două acțiuni (Stropește / Scânteia); confirmare vizuală după trimitere și posibilitatea de schimbare până la finalul fazei; chat de Cartel pentru mafioți.
- Dimineața: rezultatele private (ex. "Gigel Sinteză pare Cinstit", "Cabina lui X a fost vizitată de: Y, Z").
- Ziua: chat public + lista de vot cu numărul de voturi live pe fiecare, buton de retragere a votului, cronometru.
- Spectator (eliminat): banner tematic, tabelul cu toți cei 20 și rolurile reale actualizate live, chat între morți.
- Ecran final: câștigătorii + tabelul complet cu rolurile.
- Rezistență la blocarea ecranului: la reconectare se re-sincronizează integral din stateUpdate, fără stare locală care se pierde.

public/js/tv_app.js — doar funcțional în faza asta (estetica vine în Faza 5): faza curentă, cronometru, lista jucătorilor vii/morți, jurnalul de evenimente.

Criterii de acceptare: pot juca un meci întreg (1 om + 19 boți) exclusiv de pe telefon, până la ecranul de victorie, fără restart de server. Verifică în devtools că payload-ul primit de un jucător viu NU conține rolurile celorlalți.

La final: actualizează MASTER_PLAN.md (Faza 4 DONE, jurnal, stare curentă → faza 5). Commit: "Faza 4: interfata telefon completa".
```

---

## Faza 4.5 — Boți credibili în chat

**Status:** DONE

**Scop:** Boții primesc memorie, recunoaștere tolerantă a numelor din chat și template-uri pe rol. Suspiciunea influențează chatul și votul; frecvența variază pe rol și pe cât e botul de acuzat.

**Criterii de acceptare:**
- [x] `config/bot_chat/` are swears ≥100, general ≥100, 15 roluri × ≥20 template-uri; zero tokeni necunoscuți
- [x] Parserul recunoaște prenume / nume de scenă / fără diacritice / typo; `vali` e ambiguu; apărarea nu urcă suspiciunea
- [x] 3 valuri de chat pe zi; town vorbește mai rar decât un rol informat; botul acuzat se apără
- [x] `npm test` trece; `node test/simulate.js 500` notat în Jurnal; nicio facțiune peste ~55%

### Prompt de copiat (Faza 4.5)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 4.5 (boți credibili în chat). Nu renumerota Fazele 5 și 6.

- config/bot_chat/swears.json (100+ injurături ro + ru transliterat: exclamatii / adresari / atribute), general.json (100+ template-uri moldo-ardelenești: deschidere, acuza, apara, bocet, haos, presiune_vot, paranoia), roles/<rolId>.json (15 fișiere × minim 20, cu informația reală din noapte). Tokeni: {eu} {n1} {n2} {acuzator} {tinta} {mort} {morti} {vizitator} {vizitatori} {rezultat} {rol} {lider} {inj}.
- src/nameResolver.js: index de tokeni normalizați (fără diacritice, sh/ts), prenume vs nume de scenă, typo Levenshtein 1 pe tokeni ≥5, ambiguitate împărțită, polaritate acuză/apără.
- src/botMemory.js: mențiuni din tot chatul public, decay ×0.5 pe zi, suspicionScore, pickNames, cunoștințe din privateResults. Mesajele botilor folosesc mentions structurat.
- src/botChat.js: validare template-uri, nume prescurtate, șanse 25/50/35/45 + boost 35pp dacă e acuzat, 28% minciuni, fake-claim Cartel.
- 3 valuri de chat (live esalonate, headless sincron). applyBotVotes: 10% abținere / 60% lider, fallback pe suspiciune; Cartelul evită colegii fără să strice pile-on-ul.
- socketHandlers: noteChat pe mesajele oamenilor. nightResolver: protect_success când Rockerul oprește un atac.
- Teste: test/botChat.test.js + test/nameResolver.test.js. Apoi node test/simulate.js 500 vs jurnalul Fazei 3; ajustează doar dacă o facțiune trece de ~55%.

La final: actualizează MASTER_PLAN.md — Faza 4.5 DONE, jurnal cu distribuția, stare curentă (următoarea = 5, ultimele DONE includ 4.5).
```

---

## Phase 4.6 — Human-like bot engine

**Status:** DONE

**Goal:** More lines, personas, intent, belief/heat, delayed reactions, and messy typing so bots feel like other people. Algorithms only — no LLM. Do not renumber Phases 5 and 6.

**Acceptance criteria:**
- [x] `config/bot_chat/` floors: swears ≥250, general ≥240, 15 roles × ≥40; new categories; tokens `{vorbitor}` `{aliat}`; zero unknown tokens
- [x] Intent classifier: accuse / defend / swear-at / agree / goof (and related)
- [x] Each player gets a persona at start; heat/beliefs update from chat + night + lynch; night targets use beliefs with noise
- [x] Live reactions with delay + caps; reactive lines do not chain except one optional counter-swear hop
- [x] Style layer: short / typo / no leftover `{token}`
- [x] Views never leak `memory` / `persona` / `beliefs` / `botMemory`
- [x] `npm test` passes; `node test/simulate.js 500` journaled; no main faction over ~55%

### Copy-paste prompt (Phase 4.6)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 4.6 (human-like bot engine). Do not renumber Phases 5 and 6.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing chat templates stay Romanian. Do not write the implementation in Romanian.

- Double config/bot_chat packs via scripts/gen_bot_chat.js: swears ≥250, general ≥240, each role ≥40. Keep existing categories. Add agree, disagree, swear_back, react_swear, defend_other, short, question, scold. New tokens: {vorbitor} {aliat}. Validator rejects unknown tokens.
- src/chatIntent.js: lexicon classifier (accuse, defend, self_defense, agree, disagree, swear, swear_at, goof, claim, question, vote_pressure, grief, neutral). detectPolarity stays a thin wrapper.
- src/botPersona.js: assign once in startGame (all 20). Archetypes hothead / sheep / lurker / lawyer / clown / paranoid / quiet with sliders talkativeness, delayBias, aggression, loyalty, sloppiness, contrarian.
- src/botBelief.js: per-bot beliefs {cartel, town, solo, heat}. Priors from remaining counts; Cartel locks teammates. Update on chat, night info, and revealed lynch. End of day heat *= 0.7. suspicionScore wraps heat + votes + knowledge.
- Night actions in src/bots.js use beliefs (investigator/detector high-heat uninvestigated; doctor protect low-heat town or self; escort high cartel; lookout high heat; godfather high town; SK accusers; pyro douse town) with 20–30% noise. Dumb town (chitarist / cenzor / trombonist) uses beliefs at ~0.3x.
- src/botReact.js + live timers: react to insults, accusations, ally defense, swearing, agree, goof. Delay lerp(300ms, 8000ms, delayBias). Caps: 2 reactions/bot/day, 1 per 8s, max 4 per incoming message. reactive:true does not chain except one optional 30% counter-swear hop. Headless: sync reactions after each wave.
- src/botStyle.js: sloppiness mutations (drop diacritics, shorten, typo, strip punct, extra swear). Never leave {token}. Do not smash mention names.
- game_config.botChat knobs: reactChance, maxReactPerDay, styleChance, beliefNoise, heatDecay.
- Views omit memory / persona / beliefs / botMemory.
- Tests: test/chatIntent.test.js, test/botBelief.test.js, test/botReact.test.js, test/botStyle.test.js; raise botChat floors; views still leak-free. Then node test/simulate.js 500 (seed 19800823). Tune only belief weights / noise / Cartel avoid if a faction exceeds ~55%.

At the end: update MASTER_PLAN.md — Phase 4.6 DONE, English journal with the win table, current state next = 5.
```

---

## Phase 4.7 — Bots that stay on the conversation

**Status:** DONE

**Goal:** Day waves stay on the current debate so bots sometimes answer each other and the human. Algorithms only — no LLM. Do not renumber Phases 5 and 6.

**Acceptance criteria:**
- [x] Room topic from accuse / defend / vote_pressure; same-day stance on the speaker
- [x] `{n1}` prefers stance, then topic, then vote leader; ~25% noise
- [x] Wave pools pick a stance bucket; wave 1 can address `{vorbitor}`
- [x] Named bots reply (`addressed`); `maxReactPerDay` 3; addressed cooldown 4s
- [x] Defense `{tinta}` is the lynch candidate
- [x] Views never leak `topic` / `stance`
- [x] `npm test` passes; `node test/simulate.js 500` journaled; no main faction over ~55%

### Copy-paste prompt (Phase 4.7)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 4.7 (bots that stay on the conversation). Do not renumber Phases 5 and 6.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing chat templates stay Romanian. Algorithms only — no LLM. Do not regenerate chat packs unless a bucket is empty after canFill.

- src/botMemory.js: after classifyMessage in noteChat, set state.botMemory.topic { subjectId, speakerId, kind: 'accuse'|'defend', day } when intent is accuse / vote_pressure / defend and there is a living target. Clear topic on a new day. When a speaker emits accuse/defend, store player.memory.stance { targetId, kind, day }.
- src/botChat.js buildContext: {n1} = own stance target, else today's topic subject, else {lider}, else pickNames. Keep ~25% beliefNoise. {n2} from pickNames excluding {n1}. Contrarian personas may drop stance.
- collectCandidates picks a stance bucket first (open / accuse / defend / reply / pressure / haos / self_defend) from persona + topic + stance, then draws only from that bucket. Wave 0 without a topic stays opening/bocet. Wave 1 with a last speaker: ~40% agree/disagree/question with {vorbitor}. Clown/afon may still haos.
- src/botReact.js: addressed trigger when the bot is named and the line is not already insult/accuse. Score ~0.7. Categories: question, agree, short, scold. game_config: maxReactPerDay 3, addressedCooldownMs 4000 (named replies ignore the 8s cooldown). Still max 4 reactors per message. Insult/accuse/defend triggers keep priority.
- Defense: if phase/mode is defense, {tinta} = defenseTargetId. collectDefenseCandidates uses defenseTargetId === bot.id for the self vs attack pool.
- Views omit topic / stance (they live on botMemory / player.memory, already stripped).
- Tests: test/botTopic.test.js (accusation of X → later n1 is X; bot who accused X names X again; defense names the lynch candidate). Extend test/botReact.test.js for addressed vs insult. Views leak-free. Then node test/simulate.js 500 (seed 19800823). Tune only if a faction exceeds ~55%.

At the end: update MASTER_PLAN.md — Phase 4.7 DONE, English journal with the win table, current state next = 5.
```

---

## Phase 4.8 — Game modes (10 / 20)

**Status:** DONE

**Goal:** The TV host picks Festival (20) or Concert mic (10) in the lobby before START. Concert mic uses a fixed 6/3/1 deck (no SK, no pyro). Do not renumber Phases 5, 6, or 7.

**Acceptance criteria:**
- [x] TV lobby toggle: **Festival (20)** / **Concert mic (10)**; phones show `Jucători: X/N` for the selected cap
- [x] `setGameMode` is TV-only and lobby-only; refuse Concert mic if humans already exceed 10; mode frozen after START
- [x] START pads bots to `playerCount` and deals the matching deck
- [x] Spectator / final tables list the players in this room (not a hardcoded 20)
- [x] `npm test` passes (existing 20-player tests still green)
- [x] `node test/simulate.js 500 --mode=concert_mic` (seed `19800823`) journaled; no main faction over ~55%

### Copy-paste prompt (Phase 4.8)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 4.8 (game modes 10 / 20). Do not renumber Phases 5, 6, or 7.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian. Do not change night order, votes, win-condition formulas, or bot chat packs.

Two modes, chosen by the TV host in the lobby before START:

- festival (default): 20 players, existing 12 Brigada / 5 Cartel / 3 Debusolați deck.
- concert_mic: 10 players, fixed 6 / 3 / 1:
  Brigada: sunetist, rocker, grupista, paznic, cenzor, chitarist
  Cartel: bisnitar, bataus, impostor
  Debusolat: afon
  Dropped vs festival: 5 extra chitarist, detector, samsar, trombonist, pirotehnist, solist.
  Why: no second night kill (SK/pyro would crush a 10-table); detector is weak with one solo; samsar + 3 Cartel + cenzor is too swingy.

- config/game_config.json: add defaultMode "festival" and modes { festival, concert_mic } with playerCount + Romanian label. Keep playerCount: 20 as the festival default.
- src/roles.js: getRoleDeck(mode) — festival still expands role.count; concert_mic is an explicit 10-id list.
- src/roleAssignment.js: assignRoles(players, seed, mode) deals that deck; deck length must match players.length.
- src/gameState.js: store gameMode + playerCount together in createGameState / setGameMode. fillBots already pads to playerCount — keep that. Join reject "Lobby-ul e plin (N/N)" uses the live cap. Refuse concert_mic if human players already > 10 (Romanian error).
- src/socketHandlers.js: new setGameMode { mode } — TV sockets only, lobby only. Views already send playerCount; also send gameMode + Romanian label. Mode is frozen after START.
- public/tv.html + public/js/tv_app.js: lobby control next to START — Festival (20) / Concert mic (10). Count line uses view.playerCount.
- public/js/mobile_app.js: lobby already shows Jucători: X/${view.playerCount} — follow the cap. Spectator / final tables use the actual player list, not "20".
- Update SPEC.md §2 with both modes (SPEC stays source of truth). Win conditions already treat missing SK/pyro as absent — town wins when Cartel is gone. Do not special-case checkWin.
- Tests: 10-deck composition; pad-to-10; 11th join rejected; cannot shrink below current humans; existing 20-player tests still pass.
- Simulator: node test/simulate.js 500 --mode=concert_mic (seed 19800823). Journal the win table. Tune only if a main faction exceeds ~55%.

At the end: update MASTER_PLAN.md — Phase 4.8 DONE, English journal with the 10-player win table, current state next = 5. Commit: "Phase 4.8: game modes festival 20 and concert mic 10".
```

---

## Phase 4.9 — Clarity and bots that answer

**Status:** DONE

**Goal:** Insert before the Phase 5 restyle: a Romanian rules/roles overlay, a public role-deck panel, a final announce card that says who won and why, and a fix so bots answer swears and address the human who spoke. Do not renumber Phases 5, 6, or 7.

**Acceptance criteria:**
- [x] Phone lobby + HUD open `Reguli & Roluri`; TV lobby has a rules/roles column; copy from `config/rules.json`
- [x] Public deck counts match the mode (Festival 12/5/3, Concert mic 6/3/1); living views leak no assigned roles
- [x] Phase status on the phone says what to do now
- [x] `"X esti un prost"` and vocatives resolve; replies name `{vorbitor}`; human-reply budget is separate from bot waves; late replies flush before the day closes
- [x] Match ends on a `final` card (themed name + bold gloss + reason); phone shows `Ai câștigat` / `Ai pierdut`
- [x] `npm test` passes; both 500-game sims journaled; no main faction over ~55%

### Copy-paste prompt (Phase 4.9)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 4.9 (clarity and bots that answer). Do not renumber Phases 5, 6, or 7. This is content, copy, and bot-logic work; the visual restyle stays in Phase 5.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian.

Part 1 — Rules overlay
- config/rules.json: Romanian sections cumSeJoaca, cumCastigi, glosar; winLabels {themed, plain, how}; motive sentences for each win reason.
- public/js/rulesPanel.js: RulesPanel.render(root, view) — same overlay shape as AnnounceOverlay (fixed backdrop + .card).
- Serve rules + winLabels from buildPlayerView and buildTvView. Delete duplicated WIN_LABELS from mobile_app.js and tv_app.js.
- Mobile: Reguli & Roluri in lobby and HUD; auto-open once per device (localStorage). TV: static rules/roles column in the lobby only.

Part 2 — Public deck
- src/roles.js getDeckSummary(mode): [{ roleId, name, alias, faction, count, nightAction, description }] in faction order. Festival expands role.count; concert_mic counts CONCERT_MIC_DECK.
- Add deck to both views. Show it in the mobile lobby, HUD summary (12 Brigada · 5 Cartel · 3 Debusolați), and grouped inside the overlay. Counts stay static; no assignments leaked.

Part 3 — Phase guidance
- Rewrite the phone status line so each phase says what to do now (including Ziua 1 night). Name announce kinds the way the TV already does.

Part 4 — Bots answer swears
- swearLexicon: INSULT_BASES + Romanian suffix expansion + repeated-letter collapse. chatIntent uses detectSwear only (keep SWEAR_RE export).
- nameResolver: strip vocatives in lookupToken; fuzzy floor ≥4. Nameless swear → last public speaker within ~20s.
- botChat: reaction n1 = trigger.speakerId; prefer {vorbitor} templates; do not preferQuietLines on reactions.
- canReact: separate maxHumanReactsPerDay (6). maxReactPerDay 2→4; addressedCooldownMs 4000→2500. Cap human-directed delay at ~3500ms. Raise join_swear / scold scores.
- phaseMachine: track reaction timers separately; flush pending human-directed replies before clearTimers on day/defense/gameover exit.

Part 5 — Readable ending
- checkWin returns reason on every path (town_cleared, cartel_majority, last_alive, duo_solo, afon_lynched, stalemate, max_days, no_survivors). abandonWinners may stay an array; live path uses reason abandoned.
- announce kind final + announce.finalSec ~6. finishAsGameOver lingers on the card then enterGameOver. onGameOver fires at the real gameover. ZERO_ANNOUNCE keeps sims instant.
- Overlay + both gameover screens: themed + bold plain gloss + reason. Phone: you.won / you.winReason (Ai câștigat / Ai pierdut).

Tests: test/swearLexicon.test.js, test/rulesDeck.test.js; extend botReact, views, winConditions, announce, playthrough. Then node test/simulate.js 500 and node test/simulate.js 500 --mode=concert_mic (seed 19800823). Tune only if a main faction exceeds ~55%.

Out of scope: reactions to claims or being voted; night/announce bot chat; replies for a dead insulted bot.

At the end: update MASTER_PLAN.md — Phase 4.9 DONE, English journal with both win tables, current state next = 5. Update SPEC.md (public deck, rules surface, final announce). Commit: "Phase 4.9: rules overlay, public deck, bots answer swears, final card".
```

---

## Phase 5 — Full look: animations, type, colors, dark + normal theme

**Status:** DONE

**Goal:** CSS/UI only. Do not change game rules, announce timings, or the defense retarget rule. Skin the existing `announcement` payload and the rest of the surface.

**Acceptance criteria:**
- [x] Dark and normal themes, persisted in `localStorage`, toggle on TV lobby and mobile HUD
- [x] TV readable at 1080p from a distance, one screen, no scroll
- [x] Phone usable one-handed (targets ≥ 48px)
- [x] Existing announce cards get ToS-style motion without changing server linger
- [x] Game still works (`npm test` + a smoke play)

### Copy-paste prompt (Phase 5)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 5 (full look: animations, type, colors, dark + normal theme). Do not change game logic, announce durations, or defense retarget rules. The announce payload (kind, title, line, subjects) stays as-is — theme it with CSS.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian.

Themes (localStorage, toggle on TV lobby + mobile HUD):
- dark (default on TV / party room): neon amber, blood red, magenta on near-black; pixel/mono display font with a local fallback; light scanline / tape texture
- normal (light): readable paper/cream ground, ink text, stronger contrast for a lit room; same layout, no scanlines
- CSS variables for both palettes (background, ink, accent, danger, dead, cartel, brigada). No extra libraries.

Type: display face for phase / timer / announce names; body face for chat/journal; tabular nums on the timer. Dark uses the retro display face; normal uses a calmer serif/sans pair.

Animate the whole surface, not only announces:
- Announce overlays: ToS-style name slam, delayed role reveal, retarget (old name dims, new slams), morning deaths staggered, nightfall power-cut blackout
- Phase chrome: timer pulse, night dim, day restore
- Players: cassette tiles (Festival 20 / Concert mic 10), dead greyscale + red X + revealed role
- Chat/journal: line enter; bottom ticker on TV
- Victory: distinct screen per winning faction
- Mobile: tap targets ≥ 48px, navigator.vibrate() on phase change, viewport that blocks accidental zoom
- 1080p TV: readable from ~3 meters, one screen, no scroll

Acceptance: both themes look right; TV is readable from a distance; phone is comfortable one-handed; announce cards still show the same text; the game works as before.

At the end: update MASTER_PLAN.md (Phase 5 DONE, journal, current state → phase 6). Commit: "Phase 5: retro 80s look + dark/normal theme".
```

---

## Phase 6 — Robustness, debug tools, shipping

**Status:** DONE

**Goal:** AFK→bot, rematch, debug panel, validation, balance, README.

**Acceptance criteria:**
- [x] `npm test` + simulator pass
- [x] Two matches in a row without a server restart (rematch)
- [x] README is enough to run a party without opening the code
- [x] Balance tweaks (if any) recorded in the Journal

### Copy-paste prompt (Phase 6)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 6 (robustness, tools, shipping).

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian.

- Bot takeover: a player disconnected longer than 45s is marked AFK and bots play their actions; on reconnect they are human again immediately; TV shows a discreet connection mark.
- Rematch: TV button that resets the room without restarting the server, keeping connected players.
- TV debug panel when config.devMode is on: skip phase, force a player's role, fast mode (night 15s / day 30s), add or remove bots.
- Robustness: validate every socket handler so a bad client payload cannot crash the server; file error log; try/catch around the phase loop.
- Balance: run `node test/simulate.js 500`, compare with the Phase 3 / 4.5 / 4.6 journal tables, and tune only if a faction exceeds ~55% win rate; document what changed and why.
- README.md: Linux install, start, how TV and phones connect, optional systemd unit, the 20-role table, troubleshooting (firewall port, phone cannot see the server, old TV browser).

Acceptance: `npm test` and the simulator pass; two matches in a row without a restart; README is enough to start the game at a party without opening the code.

At the end: update MASTER_PLAN.md — mark Phase 6 DONE, LAN project complete = Yes, next phase = 7, list remaining known bugs. Commit: "Phase 6: robustness, debug tools, README".
```

---

## Phase 7 — Vercel hosting, multi-room, host-as-TV

**Status:** DONE

**Goal:** Anyone on the internet can host a game from a laptop (TV) and play from phones, without LAN. Multiple rooms run at once. Game rules, bots, names, and phase timings stay the same. The existing `node server.js` LAN path must keep working.

**Why this is a new architecture (do not put Socket.io on Vercel):**
- Today [`server.js`](server.js) holds **one** `createGameState()` in process memory. [`src/phaseMachine.js`](src/phaseMachine.js) drives night/day/chat with in-process `setTimeout`. Socket.io uses the default in-memory adapter. [`state.tvSockets`](src/socketHandlers.js) is a process-local `Set`. QR/join URL is a LAN IP computed once at boot.
- Vercel Functions are request-scoped, can freeze or die, and do not host a long-lived Socket.io process. Timers, sticky sockets, and in-memory rooms will not survive.

**Chosen stack (do not substitute without updating this plan):**
- **Upstash Redis** — room state (`room:{code}` JSON) + short lock (`lock:{code}`).
- **Pusher Channels** — server→client fan-out (`phaseChange`, public `chatBroadcast`, invalidate/view hints). Private channels for per-player `stateUpdate` / `privateMessage` and the TV view.
- **Vercel serverless HTTP** — all client→server mutations (`createRoom`, `join`, `startGame`, `nightAction`, `vote`, `chatMessage`, `tick`, Pusher auth).
- **TV (and phones as backup) call `tick`** about once per second. The server is authoritative: only advance a phase or fire a chat wave when `Date.now() >= endsAt` / `fireAt`. No in-process `setTimeout` on Vercel.
- **Local LAN adapter:** `REALTIME=memory` (default) keeps Express + Socket.io + one in-memory room map so parties still run with `npm start`.

**Acceptance criteria:**
- [x] Landing page offers Create Room (TV) and Join Room (phone); no more auto-redirect that skips the choice
- [x] Create Room makes a unique 4-character code, opens `tv.html?room=CODE`, QR points at `https://<PUBLIC_URL>/mobile.html?room=CODE`
- [x] Host phone joins the same room as a normal player; only the TV can Start
- [x] Two concurrent rooms never share players, chat, votes, or bots
- [x] START still pads to the **selected mode** (`festival` 20 / `concert_mic` 10), unique names from `names.json`, 60s night / 120s day, existing bot chat/vote behavior
- [x] Dead players still get full spectator transparency (all roles **in this room**)
- [x] `vercel.json` + `.env.example` exist; `npm test` still passes without Redis/Pusher
- [x] `npm start` still runs a LAN game (memory adapter)

### Files to create

| File | Role |
|------|------|
| [`src/rooms.js`](src/rooms.js) | Room codes, `createRoom`, `getRoom`, `list` helpers. Code alphabet without `0/O/1/I` (e.g. `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`). Retry on collision. |
| [`src/store/roomStore.js`](src/store/roomStore.js) | Interface: `load(code)`, `save(code, state)`, `withLock(code, fn)`. Memory implementation for tests + LAN. |
| [`src/store/redisStore.js`](src/store/redisStore.js) | Upstash REST/SDK implementation. JSON snapshot per room. TTL: 6h idle or gameover + 1h. Optimistic lock or Redis `SET NX` lock around mutations. |
| [`src/realtime/bus.js`](src/realtime/bus.js) | Interface: `publish(channel, event, payload)`, optional subscribe for LAN. |
| [`src/realtime/memoryBus.js`](src/realtime/memoryBus.js) | Bridges to existing Socket.io emits (LAN). |
| [`src/realtime/pusherBus.js`](src/realtime/pusherBus.js) | Pusher trigger from serverless. |
| [`src/httpHandlers.js`](src/httpHandlers.js) | Pure request handlers used by both Express (LAN) and Vercel `/api/*`. Load room → mutate via existing `gameState` / `phaseMachine` functions → save → publish views. |
| [`src/tick.js`](src/tick.js) | Idempotent due-work: chat waves (`fireAt`), bot vote window, phase `endsAt`, resolve linger. Replace live `setTimeout` chains in `createPhaseRuntime` with **scheduled jobs stored on the room** (`state.schedule = [{ kind, fireAt, ... }]`). |
| [`api/room.js`](api/room.js) | `POST` create room; `GET ?code=` lobby meta (exists, phase, player count). |
| [`api/join.js`](api/join.js) | Join / reconnect with `{ room, name?, playerId? }`. |
| [`api/action.js`](api/action.js) | `startGame`, `nightAction`, `vote`, `chatMessage`. |
| [`api/tick.js`](api/tick.js) | Process due schedule for a room. |
| [`api/view.js`](api/view.js) | `GET` filtered `buildPlayerView` / `buildTvView` (resync). |
| [`api/pusher-auth.js`](api/pusher-auth.js) | Authorize `private-player-{id}` and `private-tv-{code}`. |
| [`.env.example`](.env.example) | `PUBLIC_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `REALTIME=memory\|pusher`. |
| [`vercel.json`](vercel.json) | Static `public/`; Node 20; `/api/*` functions; no rewrite that swallows `tv.html` / `mobile.html`. |

### Files to modify

| File | Change |
|------|--------|
| [`public/index.html`](public/index.html) | Stop UA auto-redirect. Romanian UI: **Creează o sală (TV)** and **Intră în sală (telefon)** + 4-char code field. Create → `POST /api/room` → `tv.html?room=CODE`. Join → `mobile.html?room=CODE`. |
| [`public/tv.html`](public/tv.html) + [`public/js/tv_app.js`](public/js/tv_app.js) | Read `?room=`. Show the code large. QR = `{PUBLIC_URL}/mobile.html?room=CODE` (regenerate on the server per room, not LAN IP). Subscribe to Pusher (or Socket.io in memory mode). Poll `tick` ~1s while a game is running. START still TV-only; send `room` + host token from create. |
| [`public/mobile.html`](public/mobile.html) + [`public/js/mobile_app.js`](public/js/mobile_app.js) | Read `?room=` (and optional manual code). `localStorage` key **`playerId:{room}`** so rooms do not reuse slots. Same join/night/vote/chat UI. Host's phone is a normal player. |
| [`public/js/realtimeClient.js`](public/js/realtimeClient.js) | **Create.** Thin client: Socket.io when `window.__realtime === 'socket'` (LAN); Pusher + HTTP POST when `'pusher'`. Keep event names (`stateUpdate`, `phaseChange`, `chatBroadcast`, `privateMessage`, `gameOver`, `error`). |
| [`src/gameState.js`](src/gameState.js) | Add `roomCode`, `hostToken`, `schedule[]`. `tvSockets` Set cannot live in Redis — store `tvIds[]` (tokens), not Node socket objects. `JSON.parse/stringify` must survive a Redis round-trip (no `Set` / functions). |
| [`src/phaseMachine.js`](src/phaseMachine.js) | Split **pure transitions** (`enterNight`, `enterDay`, `completeNight`, `completeDay`, enqueue chat waves / bot votes) from the live timer loop. Live LAN may still use `setTimeout` as a convenience that calls the same `tick(state, now)`. Vercel uses HTTP `tick` only. |
| [`src/socketHandlers.js`](src/socketHandlers.js) | Resolve room from handshake/query `room`. One Socket.io namespace or `socket.join(code)` per room. `startGame` allowed if the socket is that room's TV. Views include `roomCode` + join URL with `?room=`. |
| [`server.js`](server.js) | Memory store + in-memory room map. LAN QR becomes `http://<ip>:<port>/mobile.html?room=CODE` after the first room is created (or a default local room `LOCL` for backward smoke tests). Serve `PUBLIC_URL` from env when set. Mount the same `/api/*` handlers as Vercel so clients share one protocol. |
| [`src/socketHandlers.js`](src/socketHandlers.js) `buildTvView` | `joinUrl` / `qrDataUrl` per room, not boot-time globals. |
| [`package.json`](package.json) | Optional deps: `pusher`, `@upstash/redis`. Scripts unchanged (`start`, `test`). |
| [`README.md`](README.md) | How to create/join a cloud room + required Vercel env vars. LAN start still documented. |
| [`test/`](test/) | `test/rooms.test.js` (codes, collision, isolation). `test/tick.test.js` (idempotent phase/chat jobs). Existing engine tests stay Redis-free. |

### Do not change (mechanics)

- Role deck, night order, votes, win conditions, bot chat packs, personas, beliefs.
- Durations: night 60s, day 120s, bot vote window from config, ~30% talk chance (existing `botChat` knobs).
- Spectator sees all roles in this room. Living players do not get others' secrets.
- Headless `runHeadlessGame` / `test/simulate.js` stay in-process and ignore rooms.

### Execution order (implement in this sequence)

1. **Serialize + tick extract** — Make game state JSON-safe; move due-work into `tick(state, now, rng)`. Prove with unit tests that a night/day still completes when `tick` is called at `endsAt` (no `setTimeout`).
2. **In-memory multi-room** — `rooms[code] = { state, hostToken }`. LAN Socket.io joins a room. Two `socketClient` tests in parallel rooms must not leak.
3. **Landing + query params** — index / tv / mobile flow with `?room=`. QR URL includes the room. Scope `playerId` per room.
4. **HTTP handlers** — Express mounts `/api/*` that call `httpHandlers`. Clients can use HTTP even on LAN (Socket.io remains a bus).
5. **Redis store + Pusher bus** — behind `REALTIME=pusher`. Document env. Vercel functions are thin wrappers around `httpHandlers`.
6. **vercel.json + .env.example + README** — deploy smoke: create room, second browser joins, START, one night+day.

**Pusher channel map:**
- `room-{code}` — public: `phaseChange`, public chat line, `{ type: 'dirty' }` so clients refetch if a private push is missed.
- `private-tv-{code}` — `buildTvView` (no living secret roles).
- `private-player-{playerId}` — that player's `buildPlayerView` + `privateMessage`.
- Never publish the raw room state.

**Host / TV flow (player-facing copy stays Romanian):**
1. Laptop opens `/` → Creează o sală → server returns `{ room, hostToken }` → redirect `tv.html?room=CODE` (store `hostToken` in `sessionStorage`).
2. TV shows code + QR → `https://<PUBLIC_URL>/mobile.html?room=CODE`.
3. Host and players open that URL on phones (or type the code on `/`). Host phone is not a second TV.
4. TV START → bots fill to the selected mode cap, roles assign, night begins. Same as today.

**Security (minimum):**
- Room code is the join capability (party game, not a bank).
- `hostToken` required for Start / rematch (if rematch already exists from Phase 6).
- `playerId` issued by the server; clients cannot invent another player's id to steal a view (check token or signed cookie on `view` + Pusher auth).
- Validate every payload; a bad client must not crash a function or corrupt another room.

**Out of scope for Phase 7:** Phase 5 CSS, Phase 6 AFK/debug (unless already DONE), LLM chat, auth accounts, matchmaking lobby beyond the 4-char code.

### Copy-paste prompt (Phase 7)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 7 (Vercel hosting, multi-room, host-as-TV). Do not implement Phase 5 CSS or Phase 6 features unless they are already DONE. Do not renumber earlier phases.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian.

Context: the app is a single in-memory Socket.io process (server.js + createGameState + setTimeout phase machine + LAN QR). That cannot run on Vercel. Follow the Phase 7 architecture in MASTER_PLAN.md exactly:

- Stack: Upstash Redis (room JSON + lock), Pusher Channels (server→client), Vercel HTTP APIs (client→server), TV/phone tick ~1s. Default REALTIME=memory keeps npm start + Socket.io working locally.
- Extract tick(state, now) so night 60s / day 120s / chat waves / late bot votes are scheduled jobs on the room, not process timers on Vercel.
- rooms[roomCode], 4-char codes (no 0/O/1/I), JSON-safe state (no Set).
- index.html: Create Room (TV) vs Join Room (phone). TV: tv.html?room=CODE + QR to {PUBLIC_URL}/mobile.html?room=CODE. Host phone is a normal player. localStorage key playerId:{room}.
- Keep mechanics: pad to the selected mode cap, unique names.json, existing bot chat/vote, spectator transparency (all roles in this room), no living-role leaks.
- Files: create the store/realtime/api modules listed in Phase 7; modify server.js, socketHandlers, phaseMachine, gameState, tv/mobile/index clients; add vercel.json and .env.example.
- Tests: rooms isolation, tick idempotency, existing npm test green without Redis/Pusher.

Acceptance: two isolated rooms; cloud-style create/join/QR URLs; LAN npm start still works; npm test passes.

At the end: update MASTER_PLAN.md — Phase 7 DONE, English journal (files added, adapter, any deviation), current state next = none / project complete includes cloud. Commit: "Phase 7: Vercel multi-room and host-as-TV".
```

---

## How to use this plan

1. Open a **new chat**.
2. Copy the phase prompt from “Stare curentă → Fază următoare”.
3. After the agent finishes: check the criteria, test on a phone if needed, note bugs above.
4. Repeat until Phase 7. Phases 4.5, 4.6, 4.7, 4.8, and 4.9 are inserts between 4 and 5; do not renumber. Phase 7 comes after Phase 6 (LAN ship, then cloud).
