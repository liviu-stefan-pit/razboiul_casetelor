# Master Plan — Războiul Casetelor

Implementare pe **7 faze**. Fiecare fază = un chat nou. Copiază promptul fazei respective. Agentul citește `SPEC.md` + acest fișier, implementează **doar** faza curentă, apoi actualizează secțiunile de mai jos.

**Implementation language:** English only for agents — code, comments, tests, commit messages, journal entries, and remaining phase prompts. Player-facing game text (chat templates, event journal, UI copy) stays Romanian. Do not write implementation prompts or code comments in Romanian.

**Documente:**
- [`SPEC.md`](SPEC.md) — sursa de adevăr tehnică
- [`Plan Implementare Joc Deduction 80s.md`](Plan%20Implementare%20Joc%20Deduction%2080s.md) — ton, umor, machete UI (referință)

**Stack:** Node.js + Express + Socket.io + HTML/CSS/JS vanilla. Teste: `node --test` + `test/simulate.js`.

---

## Stare curentă

| Câmp | Valoare |
|------|---------|
| **Fază următoare** | Faza 5 |
| **Ultimele faze DONE** | Faza 1, Faza 2, Faza 3, Faza 4, Faza 4.5, Faza 4.6 |
| **Ce merge deja** | Lobby + roles + game loop + bots + socket protocol + **full phone UI** + working TV + **template chat with intent, personas, belief/heat, delayed reactions, messy typing**. 500-game simulator. `npm test` passes. |
| **Cum se pornește** | `npm install && node server.js` — TV: `http://localhost:3000/tv.html`; telefon: QR sau `http://<IP>:3000/mobile.html`; teste: `npm test` |
| **Proiect complet** | Nu |

---

## Când poți testa manual cu telefonul

| Moment | Ce testezi |
|--------|------------|
| **După Faza 1** | Smoke: QR pe TV → telefon pe Wi-Fi → numele tău apare; refresh/lock = același slot; START umple cu boți. Cel mai frecvent punct de eșec (firewall / IP). |
| **După Faza 4** | **Testul real:** meci întreg 1 om + 19 boți. Ritmul (60s/120s), butoane cu o mână, boți credibili, buguri de UI/logică. |
| **După Faza 4.5** | Chatul botilor: nume prescurtate / injurături, reacție când ești acuzat, replici cu info de noapte. Parserul recunoaște `gina`, `basista`, typo-uri. Nu toți boții vorbesc odată. |
| **After Phase 4.6** | Bots wait, react, swear back, defend or agree; they remember accusations and shift night targets. Chat has more variety and small typos. |
| **După Faza 5** | Senzație TV de la ~3 m, tranziții zi/noapte, lizibilitate. |
| **După Faza 6** | Repetiție generală înainte de petrecere + rematch + AFK. |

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

---

## Buguri și ajustări din testarea manuală

_(Tu adaugi aici ce observi de pe telefon / TV. Faza următoare le preia.)_

- (gol)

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

## Phase 5 — Retro '80 TV look + mobile polish

**Status:** PENDING

**Goal:** CSS/UI only. Do not change game rules.

**Acceptance criteria:**
- [ ] TV readable at 1080p from a distance, one screen, no scroll
- [ ] Phone usable one-handed (targets ≥ 48px)
- [ ] Game still works (`npm test` + a smoke play)

### Copy-paste prompt (Phase 5)

```text
Read SPEC.md and MASTER_PLAN.md. Implement ONLY Phase 5 (retro '80 TV look + mobile polish). Do not change game logic.

Implementation language: English for code, comments, tests, commit message, and the journal. Player-facing UI copy stays Romanian.

- public/css/style.css: neon palette (amber, blood red, magenta on dark), pixel/mono font with a local fallback, light scanline/tape textures, no heavy dependencies.
- TV Main Stage from the design doc: top banner with phase + huge timer, 20 artists as audio cassettes with stage names, dead players greyscale with a red X and revealed role, bottom ticker mixing public chat and the event journal.
- Transitions: Night blacks out (power cut at the Casa de Cultură); Day comes back with a large morning recap for a few seconds before debate.
- Thematic victory screen, different per winning faction.
- 1080p TV: readable from ~3 meters, one screen, no scroll.
- Mobile polish: tap targets ≥ 48px, good contrast in a dark room, navigator.vibrate() on phase change, viewport that blocks accidental zoom.

Acceptance: TV looks right on 1080p and is readable from a distance; phone is comfortable one-handed; the game works as before.

At the end: update MASTER_PLAN.md (Phase 5 DONE, journal, current state → phase 6). Commit: "Phase 5: retro 80s look".
```

---

## Phase 6 — Robustness, debug tools, shipping

**Status:** PENDING

**Goal:** AFK→bot, rematch, debug panel, validation, balance, README.

**Acceptance criteria:**
- [ ] `npm test` + simulator pass
- [ ] Two matches in a row without a server restart (rematch)
- [ ] README is enough to run a party without opening the code
- [ ] Balance tweaks (if any) recorded in the Journal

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

At the end: update MASTER_PLAN.md — mark Phase 6 DONE, project complete = Yes, list remaining known bugs. Commit: "Phase 6: robustness, debug tools, README".
```

---

## How to use this plan

1. Open a **new chat**.
2. Copy the phase prompt from “Stare curentă → Fază următoare”.
3. After the agent finishes: check the criteria, test on a phone if needed, note bugs above.
4. Repeat until Phase 6. Phases 4.5 and 4.6 are inserts between 4 and 5; do not renumber.
