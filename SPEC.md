# Cântarea României '80: Războiul Casetelor — SPEC

Sursa de adevăr tehnică pentru implementare. Documentul original `Plan Implementare Joc Deduction 80s.md` rămâne referință de ton și umor; acest fișier prevalează la conflicte.

**Stack:** Node.js (>= 20) + Express + Socket.io + HTML/CSS/JS vanilla. Fără build step, fără TypeScript, fără framework de frontend. Teste cu `node --test` + simulator headless.

---

## 1. Viziunea sistemului

Aplicație web self-hosted pe Linux (laptop / mini PC / Raspberry Pi) în rețeaua Wi-Fi locală.

```
                    [ Rețea Wi-Fi Locală ]
                              |
        +---------------------+---------------------+
        |                                           |
  [ Ecran TV ]                               [ Telefoane ]
  Browser — Tabloul Mare                     Controllers (fără auth)
        |                                           |
        +---------------------+---------------------+
                              |
                    [ Server Linux ]
                    Node.js + Express + Socket.io
```

### Componente

| Componentă | Rol |
|---|---|
| **Server** | Stare autoritativă, game loop, boți, QR pe IP LAN (`http://<IP>:3000`) |
| **TV Display** | Lobby (QR), cronometre, animații zi/noapte, eliminări, chat public, victorie |
| **Mobile Controller** | Nume de scenă, rol secret, acțiuni nocturne, vot, spectator cu roluri vizibile |
| **Boți** | La START, umplu sloturile până la `playerCount` al modului ales (20 Festival / 10 Concert mic) |

O singură cameră de joc pe instanță de server.

---

## 2. Moduri de joc și distribuția rolurilor

Gazda TV alege modul în lobby, înainte de START (`setGameMode`). După START modul e înghețat. `checkWin` nu se specialează: SK/Pirotehnist lipsă = 0 vii, deci Brigada câștigă când Cartelul e eliminat.

| id | Label (RO) | Jucători | Pachet |
|----|------------|----------|--------|
| `festival` (default) | Festival (20) | 20 | 12 Brigada / 5 Cartel / 3 Debusolați |
| `concert_mic` | Concert mic (10) | 10 | 6 Brigada / 3 Cartel / 1 Debusolat |

```
Festival — 20 jucători
  ├── 12 × Brigada „Cântăm pe O Ciorbă și Trei Aplauze” (brigada)
  ├──  5 × Cartelul „Mișcă Buzele că Merge Banda” (cartel)
  └──  3 × Debusolații de la Barul Melody (debusolati)

Concert mic — 10 jucători
  ├──  6 × Brigada
  ├──  3 × Cartel
  └──  1 × Debusolat (afon)
```

### Facțiunea 1 — Brigada (12)

*Obiectiv: eliminarea întregului Cartel + SK + Pirotehnist.*

| # | id | Nume de scenă (rol) | Tip acțiune nocturnă |
|---|-----|---------------------|----------------------|
| 1 | `sunetist` | Sunetistul Surd de la Mixer (Investigator) | `investigate` — țintă → `Cinstit` / `Suspect/Playbackist` |
| 2 | `rocker` | Rockerul Nespălat cu Plete (Doctor) | `protect` — țintă; nu se poate autoproteja două nopți la rând |
| 3 | `grupista` | Grupista Agasantă (Escort) | `roleblock` — țintă; blochează acțiunea nocturnă |
| 4 | `cenzor` | Tovarășul Cenzor de la Județeană (Mayor) | niciuna; votul ziua = **2** |
| 5 | `paznic` | Paznicul cu Insomnie și Bâtă (Lookout) | `lookout` — țintă → lista vizitatorilor |
| 6 | `detector` | Detectorul de Falsități | `detect_neutral` — țintă → este / nu e Debusolat |
| 7–12 | `chitarist` ×6 | Chitarist de Acompaniament (Vanilla) | niciuna |

### Facțiunea 2 — Cartel (5)

*Obiectiv: greutatea de vot a Cartelului > restul, sau ≥ restul dacă mai există kill de noapte; și niciun SK/Pirotehnist viu. Membrii își cunosc identitățile de la start.*

| # | id | Nume | Tip acțiune nocturnă |
|---|-----|------|----------------------|
| 13 | `bisnitar` | Bișnițarul Șef cu Lanț (Godfather) | `mafia_kill` — decide ținta Cartelului; apare `Cinstit` la Sunetist; **nu** imun la atac |
| 14 | `impostor` | Impostorul cu Casetofon Dublu (Framer) | `frame` — ținta verificată în aceeași noapte apare `Suspect/Playbackist` |
| 15 | `bataus` | Bătăușul de Turneu (Mafioso) | execută atacul dacă Bișnițarul e blocat/mort/indisponibil |
| 16 | `samsar` | Samsar de Bilete | `cancel_vote` — anulează votul țintei în ziua următoare |
| 17 | `trombonist` | Trombonistul Fals | niciuna |

### Facțiunea 3 — Debusolați (3)

*Obiective individuale.*

| # | id | Nume | Tip acțiune / victorie |
|---|-----|------|------------------------|
| 18 | `afon` | Cântărețul Afon cu Pile (Jester) | niciuna noaptea; câștigă **doar** dacă e votat afară ziua |
| 19 | `pirotehnist` | Pirotehnistul Beat Criță (Arsonist) | `douse` pe țintă **sau** `ignite` (Scânteia) pe toți stropiți; câștigă dacă e ultimul viu |
| 20 | `solist` | Solistul Rebutat la Preselecție (SK) | `sk_kill`; imun la atac de bază și la roleblock; câștigă dacă e ultimul viu |

### Concert mic — pachetul de 10

Fix, fără `role.count`. Roluri:

| Facțiune | id-uri |
|----------|--------|
| Brigada (6) | `sunetist`, `rocker`, `grupista`, `paznic`, `cenzor`, `chitarist` |
| Cartel (3) | `bisnitar`, `bataus`, `impostor` |
| Debusolat (1) | `afon` |

Scoase față de Festival: 5× `chitarist` extra, `detector`, `samsar`, `trombonist`, `pirotehnist`, `solist`.

De ce: un al doilea kill de noapte (SK / Pirotehnist) strivește o masă de 10; Detectorul e slab cu un singur solo; Samsar + 3 Cartel + Cenzor e prea volatil.

---

## 3. Nume de scenă (30 fixe)

La join, serverul alocă un nume liber din `config/names.json` (fără duplicate în cameră). Jucătorul poate propune un nume; dacă e liber și în dicționar sau suficient de scurt/unic, e acceptat — altfel se alocă automat.

```json
[
  "Gigel Sinteză", "Rodica Refren", "Doru Magnetofon", "Tanti Nuți Discotecă",
  "Vasile Casetofon", "Fănel Amplificator", "Gina Basistă", "Rica Voce-Spartă",
  "Stelică Sintetizator", "Bibi Vinil", "Tanța de la Lumini", "Dorina Șușă",
  "Sandu Chitară-Rece", "Giani Microfonistul", "Vali Playback", "Dan Șlagăr",
  "Mitică de la Boxe", "Neluță Acordeon", "Gigi Tamburină", "Vivi Melodia",
  "Mișu Orgă", "Nelu Pirotehnică", "Vali Vobler", "Costel Plete",
  "Marcel Tobă-Mare", "Aurică Refren", "Bebe Solistul", "Jan Bateristul",
  "Mircea Microfonie", "Săndel Tambur"
]
```

---

## 4. Boți

### Acțiuni nocturne
Țintă validă aleatorie. Boții din Cartel urmează ținta aleasă de Bișnițar (dacă Bișnițarul e bot sau a trimis deja ținta).

### Chat de zi
30% șansă per rundă (`botChatChance`) să trimită un mesaj din `config/bot_lines.json`:
- **A** — acuzații
- **B** — defensivă
- **C** — comentarii generale
- **D** — reacții la moarte (preferat după bilanțul de dimineață cu morți)

### Vot de zi
În ultimele **10 secunde**:
- 60% — votează liderul curent al voturilor
- 30% — țintă aleatorie
- 10% — se abține

### Fără oameni vii
Jocul se închide tot instant (fără cronometre live). Înainte de cardul `final`, boții derulează restul de nopți și zile pe loop-ul headless; jurnalul ține minte ce-au făcut. `abandonWinners` rămâne doar ca referință de test, nu ca cale live.

### Replici (minim în `bot_lines.json`)

**A — Acuzații**
- "Tovarășe, la cum ai cântat ieri, cred că ți-a rămas un mic în gât!"
- "Vă zic eu, ăsta n-are față de solist, miroase a geantă de bișnițar cu dolari!"
- "Uitați-vă la el cum tace! S-a blocat banda la cenzură sau ce ai?"
- "Are sacou cu pernițe la umeri... clar e din Cartelul Playback!"
- "Aseară l-am văzut derulând o casetă cu pixul BIC în spatele scenei!"
- "Prea dă din cap la refren... încearcă să ascundă ceva!"
- "Oameni buni, omul ăsta a cântat playback până și la proba de sunet!"
- "Nu vă lăsați păcăliți, a luat diurnă dublă de la Casa de Cultură și acum tace!"
- "Miroase a tutun ieftin și benzină de la o poștă lângă cabina lui!"
- "Prea se uită des la ceas. Ce e, tovarășe, se taie curentul la bloc?"

**B — Defensivă**
- "Nu mai dați în mine, eu doar curățam capul de redare cu spirt și vată!"
- "Lăsați-mă în pace, eu am cântat la rece toată noaptea, am bătături la degete!"
- "Sunt nevinovat! Am fost în debara să schimb siguranțele arse!"
- "De ce mă bănuiți pe mine? Nici măcar nu știu unde e butonul de Puse/Play!"
- "Eu doar am adus sucul la plic pentru formație, n-am nicio treabă!"
- "Jur pe chitara mea Iris că n-am ieșit din cabină toată noaptea!"
- "Dacă mă eliminați pe mine, n-are cine să mai pună fumul pe scenă!"
- "Să vină cenzorul să controleze, eu am versurile aprobate de la județ!"

**C — Generale**
- "Auzit-ați zgomotul ăla de tobe sparte de azi-noapte?"
- "Dacă se taie iar curentul, eu mă duc să bag nechezolul la încălzit."
- "Cine a băut toată gazoasa din culise? Să iasă la rampă!"
- "Iar s-a încurcat cablul de la microfon... ce organizare de șușă!"
- "Nu trageți în pianist, a băut și el un Cico stricat!"
- "Mai bine chemăm Miliția și terminăm festivalul mai devreme."
- "Cine a lăsat magnetofonul pe pauză? Se aude un fâșâit ciudat."
- "Se dă parizer la bufet după vot sau stăm degeaba aici?"
- "Ăsta nu e festival, e ședință de demascare în toată regula!"

**D — Moarte**
- "Păcat de el, avea o voce de bariton... și o geacă frumoasă de blugi."
- "Încă o victimă a playback-ului mecanic! Până când, tovarăși?"
- "I s-a tăiat microfonul definitiv. Dumnezeu să-l ierte!"
- "A rămas fără bandă la casetofon exact când era soloul mai frumos."

---

## 5. Fluxul jocului și cronometrele

```
LOBBY (QR, join, START → umple boți → atribuie roluri)
  → NIGHT (60s default)
  → ANNOUNCE morning
  → DAY (120s: chat + vot simultan)
  → ANNOUNCE accused (dacă există lider unic)
  → DEFENSE (25s)
  → [dacă liderul s-a schimbat, o singură dată] ANNOUNCE retarget → DEFENSE (25s)
  → ANNOUNCE lynch / no_lynch
  → ANNOUNCE nightfall
  → NIGHT | ANNOUNCE final → GAMEOVER
```

| Fază | Durată default | Note |
|------|----------------|------|
| `lobby` | — | START de pe TV |
| `night` | 60s | Acțiuni pe telefon; boții acționează |
| `announce` | 3–6s (config `announce`) | Pauză cu card de text (acuzat / retarget / bilanț / noapte / dimineață / **final**). Fără chat public, fără vot, fără acțiuni de noapte. |
| `day` | 120s | Chat public + vot; boții votează în ultimele 10s |
| `defense` | 25s | Acuzatul vorbește; votul rămâne schimbabil |
| `gameover` | — | Ecran final cu nume tematic + glosă clară + motiv; Rematch (Faza 6) |

**Apărare, o singură mutare:** la finalul primei apărări, dacă `peekLynchTarget` e alt jucător viu, acuzatul coboară și noul lider primește un stand complet (25s) + card `retarget`. O a doua schimbare de lider **nu** deschide un al treilea stand: se merge la bilanț, apoi noapte. Boții după retarget pot doar să părăsească noul acuzat (spare-only, un swing), nu să se întoarcă sau să îngrămădească.

`resolve` nu mai e fază live; linger-ul e `announce`. Închiderea meciului trece prin cardul `final` (~6s) înainte de `gameover`. `checkWin` întoarce și `reason` (`town_cleared`, `cartel_majority`, `last_alive`, `duo_solo`, `afon_lynched`, `stalemate`, `max_days`, `no_survivors`). Când nu mai e niciun om viu, boții joacă instant restul de zile (același loop headless); jurnalul primește nopțile, morțile și huiduielile, iar câștigătorii vin din `checkWin` — nu dintr-o victorie automată.

Timerele sunt **autoritative pe server**. Clienții primesc `endsAt` (timestamp ms) și doar afișează. Avans automat la expirare **și** avans imediat când toți jucătorii vii eligibili și-au trimis acțiunea/votul.

`maxDays` default **20** → remiză (plasă pentru simulator).

---

## 6. Rezoluția nopții (ordine strictă)

```
0. Reset flaguri de noapte (blocked, framed, protected, visits)
1. Roleblock — Grupista
2. Framing — Impostorul
3. Protecție — Rockerul
4. Stropire SAU Scânteia — Pirotehnistul (înregistrează douse / marchează ignite)
5. Atacuri simultane — Cartel, SK, Scânteia (aplicare pe țintele stropite)
6. Rezultate info — Sunetist, Detector
7. Lista vizitatori — Paznicul
8. Înregistrare anulare vot — Samsarul (pentru ziua următoare)
```

Morțile se aplică **simultan** la finalul rezoluției. Rolul se **dezvăluie public** la moarte.

### Reguli de interacțiune (fiecare = test unitar)

1. Jucătorul **blocat** nu execută acțiunea **și** nu apare în lista Paznicului.
2. **SK** (`solist`) este imun la roleblock și la atacurile de bază (Cartel, SK pe SK). Grupista care încearcă să-l blocheze nu pățește nimic.
3. **Bișnițarul** apare `Cinstit` la Sunetist, dar **nu** e imun la atac. Dacă e blocat sau mort: atacul e executat de **Bătăuș**. Dacă ambii sunt indisponibili: Cartelul nu ucide.
4. **Rockerul** anulează atacurile de bază (Cartel, SK). **Nu** anulează Scânteia. Nu se poate autoproteja două nopți consecutive.
5. **Sunetistul** → `Suspect/Playbackist` pentru: Cartel (fără Bișnițar), SK, Pirotehnist, ținte `framed` în noaptea aceea. Restul → `Cinstit`.
6. **Detectorul** → true doar dacă ținta e din facțiunea `debusolati`.
7. **Scânteia** omoară toți jucătorii cu flag `doused` (și poate include noi stropiți din noaptea curentă dacă acțiunea a fost douse+ignite în aceeași noapte — implementare: Scânteia omoară setul curent de `doused` **după** douse-ul nopții curente dacă Pirotehnistul a ales doar `ignite`; dacă alege `douse`, doar stropește; nu face ambele în aceeași noapte).
8. Vizitator = jucător care a vizat o țintă cu o acțiune nocturnă și **nu** a fost blocat.

### Acțiuni nocturne pe rol (payload client)

```js
// nightAction { targetId?, action?: 'douse'|'ignite' }
```

- Roluri fără acțiune: nu trimit / serverul ignoră.
- Pirotehnist: `action: 'douse'` + `targetId` **sau** `action: 'ignite'` (fără țintă).
- Cartel: doar Bișnițarul (sau Bătăușul dacă GF indisponibil la rezolvare) contează pentru kill; ceilalți mafioți pot totuși frame/cancel_vote.

---

## 7. Ziua — vot

- Fază unică 120s: chat public + vot simultan.
- Primarul (`cenzor`): greutate vot = **2**.
- Vot anulat de Samsar (setat noaptea anterioară): greutate = **0**.
- Egalitate la maxim → **nimeni eliminat**.
- Votul se poate schimba / retrage până la finalul fazei.
- La eliminare prin vot: dacă victima e `afon` → marcat câștigător individual; jocul **continuă**.

---

## 8. Condiții de victorie

Verificate după fiecare rezolvare de noapte și după fiecare eliminare de zi.

| Câștigător | Condiție |
|------------|----------|
| **brigada** | 0 cartel / 0 `solist` / 0 `pirotehnist` vii ȘI cel puțin un membru Brigadă viu |
| **cartel** | 0 `solist` / 0 `pirotehnist` vii ȘI vot Cartel **≥ rest + 2**. Cenzorul = 2. Un vot diferență (3v3, 3v2, 2v1, 3 Cartel vs Cenzor) → se joacă ziua; Rocker / Grupista mai țin noaptea. Kill-ul nu închide singur. |
| **solist** | e singurul jucător viu |
| **pirotehnist** | e singurul jucător viu |
| **afon** | a fost votat afară (câștig individual; nu blochează victoria Brigăzii) |
| **draw** | `dayNumber >= maxDays` fără alt câștigător |

`checkWin(state)` poate returna **mai mulți** câștigători (ex. `afon` + `brigada`).

Prioritate la conflict SK vs Pirotehnist ultimii doi: dacă unul îl omoară pe celălalt noaptea, câștigă atacatorul; dacă ambii mor simultan, **draw** (sau ambii eliminați → verifică restul).

---

## 9. Arhitectură și securitate

- Stare **doar pe server**. Clientul primește exclusiv proiecții prin `buildPlayerView(playerId)` / `buildTvView()`.
- **Niciodată** nu se emite starea brută (roluri secrete vizibile în DevTools pentru jucători vii).
- `playerId` (UUID) în `localStorage`; la reconnect reintră în același slot.
- Deconectat > **45s** (`afkTimeoutSec`) → `AFK`; boții îi joacă acțiunile de noapte și votul. La reconnect e imediat om din nou. TV-ul arată un punct discret de conexiune (conectat / deconectat / AFK) pe oamenii, nu pe boți.
- Chat canale: `public` (ziua), `mafia` (noaptea, doar cartel), `dead` (permanent între eliminați; spectatorii văd toate rolurile).

### `buildPlayerView(playerId)` — principii

**Jucător viu:** propriul rol + descriere; colegii de Cartel dacă e mafia; lista publică (nume, alive, revealedRole dacă mort); faza, `endsAt`, chat permis; rezultate private ale nopții anterioare; voturi agregate (fără cine a votat pe cine, opțional doar tally pe ținte); **pachet public** `deck` + `rules` + `winLabels` (fără atribuiri); **fără** rolurile secret ale celorlalți vii. La `gameover`: `you.won` + `you.winReason` (calculate pe server).

**Spectator / mort:** toate rolurile; chat `dead`.

**TV:** faza, cronometru, toți jucătorii (nume, alive, revealedRole dacă mort), jurnal evenimente, chat public, QR în lobby, câștigători la final. Fără roluri secrete ale viilor.

---

## 10. Protocol Socket

### Client → Server

| Event | Payload | Când |
|-------|---------|------|
| `join` | `{ name?, playerId? }` | Lobby / reconnect |
| `tvRegister` | `{}` | TV se înregistrează ca display |
| `startGame` | `{}` | TV, doar în lobby |
| `setGameMode` | `{ mode: 'festival'\|'concert_mic' }` | TV, doar în lobby; refuză `concert_mic` dacă sunt deja >10 oameni |
| `nightAction` | `{ targetId?, action? }` | night |
| `vote` | `{ targetId \| null }` | day / defense (`null` = retrage) |
| `chatMessage` | `{ channel: 'public'\|'mafia'\|'dead', text }` | canal permis |
| `rematch` | `{}` | TV, doar gameover |
| `debug` | `{ cmd, ... }` | TV, doar dacă `devMode` |

`debug.cmd`:

| cmd | Payload | Efect |
|-----|---------|-------|
| `skipPhase` | — | Termină imediat faza curentă (night / day / defense / announce) |
| `forceRole` | `{ playerId, role }` | Schimbă rolul după START |
| `fastMode` | `{ on? }` | Noapte 15s / zi 30s (`config.fastMode`); fără `on` = toggle |
| `addBot` | — | Adaugă un bot (până la capul mesei) |
| `removeBot` | — | Scoate ultimul bot |

Payload-urile invalide sunt respinse; o excepție în handler sau în bucla de fază se scrie în `logs/error.log` și nu oprește procesul.

### Server → Client

| Event | Payload |
|-------|---------|
| `joined` | `{ playerId, name }` |
| `stateUpdate` | view filtrat (player sau TV) |
| `phaseChange` | `{ phase, endsAt, dayNumber }` |
| `privateMessage` | `{ kind, text, data? }` (rezultate info) |
| `gameEvent` | `{ text, type? }` (jurnal public) |
| `chatBroadcast` | `{ channel, from, text, at }` |
| `gameOver` | `{ winners: string[], roles: [...] }` |
| `error` | `{ message }` |

---

## 11. Config (`config/game_config.json`)

```json
{
  "port": 3000,
  "playerCount": 20,
  "defaultMode": "festival",
  "modes": {
    "festival": { "playerCount": 20, "label": "Festival (20)" },
    "concert_mic": { "playerCount": 10, "label": "Concert mic (10)" }
  },
  "nightDurationSec": 60,
  "dayDurationSec": 120,
  "botVoteWindowSec": 10,
  "botChatChance": 0.3,
  "afkTimeoutSec": 45,
  "maxDays": 20,
  "devMode": false,
  "fastMode": {
    "nightDurationSec": 15,
    "dayDurationSec": 30
  }
}
```

---

## 12. Structura de fișiere

```
razboiul_casetelor/
├── SPEC.md
├── MASTER_PLAN.md
├── README.md
├── package.json
├── server.js
├── .gitignore
├── config/
│   ├── names.json
│   ├── roles.json
│   ├── bot_lines.json
│   ├── announce_lines.json
│   ├── rules.json
│   └── game_config.json
├── src/
│   ├── gameState.js
│   ├── announce.js
│   ├── phaseMachine.js
│   ├── roles.js
│   ├── rulesCopy.js
│   ├── roleAssignment.js
│   ├── nightResolver.js
│   ├── dayResolver.js
│   ├── winConditions.js
│   ├── bots.js
│   ├── events.js
│   └── socketHandlers.js
├── test/
│   ├── nightResolver.test.js
│   ├── dayResolver.test.js
│   ├── winConditions.test.js
│   └── simulate.js
└── public/
    ├── index.html
    ├── tv.html
    ├── mobile.html
    ├── css/
    │   └── style.css
    └── js/
        ├── announceOverlay.js
        ├── rulesPanel.js
        ├── tv_app.js
        └── mobile_app.js
```

### Responsabilități module

| Fișier | Rol |
|--------|-----|
| `server.js` | HTTP static, Socket.io, IP LAN, QR, boot |
| `gameState.js` | Starea camerei, players, flags, mutatori |
| `phaseMachine.js` | Tranziții de fază + timere |
| `roles.js` | Metadata roluri + `getDeckSummary(mode)` (public, fără atribuiri) |
| `rulesCopy.js` | Copie de reguli / glose de victorie din `config/rules.json` |
| `roleAssignment.js` | Shuffle + alocare fixă (seed opțional) |
| `nightResolver.js` | `resolveNight(state, actions)` pur |
| `dayResolver.js` | `resolveVotes(state, votes)` pur |
| `winConditions.js` | `checkWin(state)` → `{ winners, over, reason }` |
| `bots.js` | Decizii boți |
| `events.js` | Texte narative RO pentru jurnal |
| `announce.js` | Carduri de anunț (picker + durate); pachet `config/announce_lines.json` |
| `socketHandlers.js` | Bind evenimente + validare + view builders |

---

## 13. UI — cerințe funcționale

### TV
- Lobby: QR + IP + listă jucători X/N (N = `playerCount` al modului) + Festival (20) / Concert mic (10) + START + coloană reguli / roluri (pachetul public al modului)
- In-game: banner fază + cronometru; N „casete” cu nume; morți alb-negru + X + rol dezvăluit; ticker chat + jurnal
- Noapte: ecran „se stinge curentul”; Zi: bilanț dimineață apoi dezbatere
- Anunțuri: card simplu (kicker + nume + linie) pe TV și telefon în faza `announce` — animațiile vin la Faza 5. Dimineața / huiduiala: ucis de cine, cu glosă clară (`Mafia`, `Serial Killer`, `Arsonist`, `Lynch`)
- Game over: tematic per facțiune + glosă clară în paranteze (`Mafia`, `Town`…) + motivul închiderii
- Card `final` înainte de ecranul de victorie

### Mobile
- Lobby + HUD: `Reguli & Roluri` (overlay: cum se joacă, cum câștigi, glosar, lista de roluri din pachetul curent, cu numere)
- HUD: rezumat `12 Brigada · 5 Cartel · 3 Debusolați` (static pe tot meciul)
- Card rol la start (nume, rol, facțiune, abilitate; colegi Cartel)
- Noapte: butoane mari ținte; Pirotehnist douse/ignite; confirmare + schimbare până la final fază
- Dimineață: cine a căzut, ucis de cine (Cartel/Mafia, Solist/SK, Scânteie/Arsonist), rol dezvăluit, rezultate private
- Zi: chat + vot cu tally live + retragere
- Spectator: toate rolurile din cameră (lista reală, nu un 20 hardcodat) + chat morți
- Reconnect: resync complet din `stateUpdate`

### Estetică (Faza 5)
Două teme (`dark` default pe TV, `normal` luminos), persistate în `localStorage`, toggle pe lobby TV și HUD mobil. Variabile CSS pentru paletă (fundal, cerneală, accent, danger, dead, cartel, brigada). Fără biblioteci extra.

- **Dark:** neon chihlimbar / roșu sângeriu / magenta pe aproape-negru; font display pixel/mono cu fallback local; scanline / bandă subtilă
- **Normal:** hârtie/crem, cerneală, contrast bun într-o cameră luminată; același layout, fără scanline
- **Type:** față display pentru fază / timer / nume de anunț; față de corp pentru chat/jurnal; cifre tabulare pe timer
- **Animații pe toată suprafața:** carduri announce (slam nume, reveal întârziat, retarget, morți de dimineață eșalonate, blackout nightfall); pulse timer; noapte se stinge / zi se aprinde; casete jucători (Festival 20 / Concert mic 10), morți greyscale + X roșu + rol; chat/jurnal enter; ticker jos pe TV; ecran de victorie per facțiune
- 1080p TV lizibil de la ~3 m, un ecran, fără scroll; mobil: ținte ≥ 48px, `navigator.vibrate` la schimbare fază, viewport fără zoom accidental
- Toggle-ul de temă nu schimbă payload-ul `announcement` — același obiect, alt CSS

---

## 14. Testare

- Unit: `npm test` → `node --test` pe night/day/win (≥ 20 cazuri de interacțiune din §6–8).
- Simulator: `node test/simulate.js [N] [--mode=festival|concert_mic]` — N meciuri full-bot, seed, raport win distribution; eșuează la excepție sau meci > `maxDays` neterminat.
- Manual telefon: după Faza 1 (smoke QR), după Faza 4 (meci 1+19), după Faza 5 (TV), după Faza 6 (petrecere).

---

## 15. Ghid rapid de rulare (detaliat în README la Faza 6)

```bash
npm install
node server.js
# TV: http://localhost:3000/tv.html
# Telefon: scanează QR sau http://<IP-LAN>:3000/mobile.html
```
