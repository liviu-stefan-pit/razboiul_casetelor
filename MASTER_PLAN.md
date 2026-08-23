# Master Plan — Războiul Casetelor

Implementare pe **6 faze**. Fiecare fază = un chat nou. Copiază promptul fazei respective. Agentul citește `SPEC.md` + acest fișier, implementează **doar** faza curentă, apoi actualizează secțiunile de mai jos.

**Documente:**
- [`SPEC.md`](SPEC.md) — sursa de adevăr tehnică
- [`Plan Implementare Joc Deduction 80s.md`](Plan%20Implementare%20Joc%20Deduction%2080s.md) — ton, umor, machete UI (referință)

**Stack:** Node.js + Express + Socket.io + HTML/CSS/JS vanilla. Teste: `node --test` + `test/simulate.js`.

---

## Stare curentă

| Câmp | Valoare |
|------|---------|
| **Fază următoare** | Faza 5 |
| **Ultimele faze DONE** | Faza 1, Faza 2, Faza 3, Faza 4 |
| **Ce merge deja** | Lobby + roluri + bucla de joc + boți + protocol socket + **UI telefon complet** (rol, noapte, vot, spectator, final) + TV funcțional (fază, cronometru, vii/morți, jurnal). Simulator 200 meciuri. `npm test` trece. |
| **Cum se pornește** | `npm install && node server.js` — TV: `http://localhost:3000/tv.html`; telefon: QR sau `http://<IP>:3000/mobile.html`; teste: `npm test` |
| **Proiect complet** | Nu |

---

## Când poți testa manual cu telefonul

| Moment | Ce testezi |
|--------|------------|
| **După Faza 1** | Smoke: QR pe TV → telefon pe Wi-Fi → numele tău apare; refresh/lock = același slot; START umple cu boți. Cel mai frecvent punct de eșec (firewall / IP). |
| **După Faza 4** | **Testul real:** meci întreg 1 om + 19 boți. Ritmul (60s/120s), butoane cu o mână, boți credibili, buguri de UI/logică. |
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

## Faza 5 — Estetica retro '80 pe TV + polish mobil

**Status:** PENDING

**Scop:** Doar UI/CSS. Nu schimba logica de joc.

**Criterii de acceptare:**
- [ ] TV lizibil pe 1080p de la distanță, un ecran fără scroll
- [ ] Telefon confortabil cu o mână (ținte ≥ 48px)
- [ ] Jocul funcționează ca înainte (`npm test` + un smoke play)

### Prompt de copiat (Faza 5)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 5 (estetica retro '80 pe TV + polish mobil). Nu schimba logica de joc.

- public/css/style.css: paletă neon (chihlimbar, roșu sângeriu, magenta pe fundal închis), font pixel/mono cu fallback local, texturi subtile de scanline/bandă magnetică, fără dependențe grele.
- TV Main Stage conform machetei din documentul de design: banner sus cu faza + cronometru uriaș, zona centrală cu cei 20 de artiști ca "casete audio" purtând numele de scenă, cei eliminați în alb-negru cu X roșu și rolul dezvăluit dedesubt, ticker jos cu chat public întrepătruns cu jurnalul de evenimente.
- Tranziții: la intrarea în Noapte ecranul se "stinge" (se taie curentul la Casa de Cultură); la Zi revine și afișează bilanțul de dimineață mare, câteva secunde, înainte de dezbatere.
- Ecran final de victorie tematic, diferit per facțiune câștigătoare.
- Optimizat pentru 1080p pe TV: text lizibil de la 3 metri, totul într-un ecran, fără scroll.
- Polish mobil: ținte de atingere de minim 48px, contrast bun într-o cameră întunecată, navigator.vibrate() la schimbarea fazei, viewport care blochează zoom-ul accidental.

Criterii de acceptare: TV-ul arată bine pe 1080p și e lizibil de la distanță; telefonul e confortabil cu o mână; jocul funcționează exact ca înainte.

La final: actualizează MASTER_PLAN.md (Faza 5 DONE, jurnal, stare curentă → faza 6). Commit: "Faza 5: estetica retro 80s".
```

---

## Faza 6 — Robustețe, unelte de debug, livrare

**Status:** PENDING

**Scop:** AFK→bot, rematch, debug panel, validare, balansare, README.

**Criterii de acceptare:**
- [ ] `npm test` + simulator trec
- [ ] Două meciuri consecutive fără restart (rematch)
- [ ] README suficient pentru petrecere fără a deschide codul
- [ ] Ajustări de balans (dacă e cazul) documentate în Jurnal

### Prompt de copiat (Faza 6)

```text
Citește SPEC.md și MASTER_PLAN.md. Implementează DOAR Faza 6 (robustețe, unelte, livrare).

- Preluare de către bot: jucătorul deconectat mai mult de 45s e marcat AFK și boții îi joacă acțiunile; la reconectare redevine uman imediat; TV-ul arată discret starea de conexiune a fiecăruia.
- Rematch: buton pe TV care resetează camera fără restart de server, păstrând jucătorii conectați.
- Panou de debug pe TV, activat de config.devMode: sari peste fază, forțează rolul unui jucător, mod accelerat (noapte 15s / zi 30s), adaugă sau scoate boți.
- Robustețe: validare pe toate handler-ele de socket, astfel încât un payload invalid de la client să nu poată doborî serverul; log de erori în fișier; try/catch în jurul buclei de fază.
- Balansare: rulează `node test/simulate.js 500`, compară cu distribuția notată în jurnalul Fazei 3 și ajustează dacă o facțiune depășește ~55% win rate; documentează în MASTER_PLAN.md exact ce ai schimbat și de ce.
- README.md: instalare pe Linux, pornire, cum se conectează TV-ul și telefoanele, unitate systemd opțională, tabelul complet al celor 20 de roluri cu regulile, secțiune de depanare (port blocat de firewall, telefon care nu vede serverul, TV cu browser vechi).

Criterii de acceptare: `npm test` și simulatorul trec; pot rula două meciuri consecutive fără restart; README-ul e suficient ca să pornesc jocul la o petrecere fără să deschid codul.

La final: actualizează MASTER_PLAN.md — marchează Faza 6 DONE, proiect complet = Da, listează bugurile cunoscute rămase. Commit: "Faza 6: robustete, unelte de debug, README".
```

---

## Cum folosești acest plan

1. Deschide un **chat nou**.
2. Copiază **promptul** fazei din „Stare curentă → Fază următoare”.
3. După ce agentul termină: verifică criteriile, testează pe telefon dacă e cazul, notează buguri în secțiunea de mai sus.
4. Repetă până Faza 6.
