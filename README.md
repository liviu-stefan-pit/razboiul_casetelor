# Cântarea României '80: Războiul Casetelor

Joc de deducție pentru o petrecere. Poți rula totul pe Wi-Fi local (`npm start`) sau poți găzdui săli pe internet (Vercel + Redis + Pusher). Un ecran e TV-ul, telefoanele sunt controlere.

Pentru LAN ai nevoie de Linux, Node.js 20+ și aceeași rețea Wi-Fi. Pentru cloud, vezi secțiunea de mai jos.

## Instalare (Linux)

```bash
# Debian / Ubuntu
sudo apt update
sudo apt install -y nodejs npm

# Fedora
sudo dnf install -y nodejs npm
```

Verifică versiunea (`node -v` trebuie să fie 20 sau mai nou). Apoi, din folderul jocului:

```bash
npm install
```

## Pornire

```bash
npm start
# sau: node server.js
```

Serverul ascultă pe **portul 3000**, pe toate interfețele (`0.0.0.0`). În consolă apare IP-ul LAN detectat.

- **Start:** [http://localhost:3000/](http://localhost:3000/) — **Creează o sală (TV)** sau **Intră în sală (telefon)**
- **TV:** `http://localhost:3000/tv.html?room=COD` (sau sala implicită `LOCL`)
- **Telefoane:** scanează QR-ul de pe TV (`/mobile.html?room=COD`)

### Pe TV

1. De pe laptop, deschide `/` și apasă **Creează o sală (TV)** (ideal ecran plin, F11).
2. Alege **Festival (20)** sau **Concert mic (10)**.
3. Lasă QR-ul vizibil. Jucătorii apar în listă pe măsură ce se conectează.
4. Apasă **START**. Sloturile goale se umplu cu boți.
5. La final, **Joacă din nou** resetează camera fără să repornești serverul. Oamenii conectați rămân.

### Pe telefon

1. Aceeași rețea Wi-Fi ca serverul (nu date mobile).
2. Scanează QR-ul sau tastează URL-ul.
3. Primești un nume de scenă; îl poți schimba în lobby dacă e liber.
4. Ține ecranul deblocat când poți. Dacă te deconectezi, te întorci în același scaun. După 45 de secunde serverul te trece AFK și boții îți joacă acțiunile; când revii ești om imediat.

## systemd (opțional)

Ca jocul să pornească singur după reboot, copiază unitatea de mai jos în `/etc/systemd/system/razboiul-casetelor.service`. Înlocuiește `User` și `WorkingDirectory` cu contul și calea reale.

```ini
[Unit]
Description=Razboiul Casetelor (LAN party)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=liviu
WorkingDirectory=/opt/razboiul_casetelor
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=3
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now razboiul-casetelor
```

Loguri: `journalctl -u razboiul-casetelor -f`. Erorile de joc se mai scriu și în `logs/error.log`.

## Cele 20 de roluri (Festival)

| Facțiune | Rol | Ce face noaptea |
|----------|-----|-----------------|
| Brigada | Sunetistul Surd de la Mixer (Investigator) | Verifică un om: Cinstit / Suspect |
| Brigada | Rockerul Nespălat cu Plete (Doctor) | Protejează; nu se autoprotejează două nopți la rând |
| Brigada | Grupista Agasantă (Escort) | Blochează acțiunea țintei |
| Brigada | Tovarășul Cenzor (Mayor) | Nimic noaptea; votul ziua contează dublu |
| Brigada | Paznicul cu Insomnie (Lookout) | Vede cine a vizitat cabina |
| Brigada | Detectorul de Falsități | Află dacă ținta e Debusolat |
| Brigada | Chitarist de Acompaniament ×6 | Fără putere de noapte |
| Cartel | Bișnițarul Șef (Godfather) | Alege ținta Cartelului; pare Cinstit |
| Cartel | Impostorul (Framer) | Ținta pare Suspect la Sunetist |
| Cartel | Bătăușul de Turneu (Mafioso) | Lovește dacă șeful e blocat/mort |
| Cartel | Samsar de Bilete | Anulează votul țintei a doua zi |
| Cartel | Trombonistul Fals | Fără putere de noapte |
| Debusolați | Cântărețul Afon (Jester) | Câștigă dacă e votat afară |
| Debusolați | Pirotehnistul (Arsonist) | Stropește sau aprinde (Scânteia) |
| Debusolați | Solistul Rebutat (Serial Killer) | Omoară singur; imun la atac de bază |

**Concert mic (10):** Sunetist, Rocker, Grupistă, Paznic, Cenzor, Chitarist / Bișnițar, Bătăuș, Impostor / Afon. Fără SK, Pirotehnist, Detector, Samsar, Trombonist.

## Diagnostic

**Firewall — portul 3000 e închis.** Telefoanele nu văd serverul. Deschide portul pe interfața Wi-Fi:

```bash
# firewalld (Fedora)
sudo firewall-cmd --add-port=3000/tcp --permanent
sudo firewall-cmd --reload

# ufw (Ubuntu)
sudo ufw allow 3000/tcp
```

**Telefonul nu vede serverul.** Verifică: același Wi-Fi (nu guest / „client isolation”), IP-ul din QR e cel al laptopului (`ip addr` / `hostname -I`), nu e VPN pornit, nu e hotspot care izolează clienții. De pe telefon, încearcă `http://<IP>:3000/` în browser. Dacă merge pe laptop dar nu pe telefon, e rețeaua, nu jocul.

**Browser vechi pe TV.** Folosește un Chrome / Chromium / Firefox recent. Browserul din televizor (Tizen, WebOS, Android TV vechi) poate bloca Socket.io. Soluție: un laptop sau un stick HDMI (Chromecast with Google TV, Raspberry Pi) deschide `tv.html` și ieșirea merge pe HDMI.

**QR-ul duce la 127.0.0.1.** Serverul n-a găsit un IP LAN. Conectează laptopul la Wi-Fi, repornește `node server.js`, sau tastează manual `http://<IP>:3000/mobile.html?room=COD` pe telefoane.

## Cloud (Vercel)

Oricine de pe internet poate deschide URL-ul, crea o sală și juca de pe telefon. Nu e nevoie de LAN.

1. Creează un proiect [Vercel](https://vercel.com) din acest repo (Node 20).
2. În Upstash, fă un Redis (REST URL + token).
3. În Pusher Channels, fă o aplicație (app id, key, secret, cluster).
4. Copiază `.env.example` în variabilele de mediu Vercel:

```
PUBLIC_URL=https://your-app.vercel.app
REALTIME=pusher
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
PUSHER_APP_ID=...
PUSHER_KEY=...
PUSHER_SECRET=...
PUSHER_CLUSTER=eu
```

5. Deploy. Laptopul deschide URL-ul → **Creează o sală (TV)**. Telefoanele scanează QR-ul sau tastează codul de 4 caractere.

`REALTIME=memory` (implicit) păstrează `npm start` + Socket.io pe laptop, fără Redis sau Pusher.

**Ecran alb / temă greșită.** Pe TV și telefon există **Temă: Întunecat / Luminos**. Implicit e întunecat (camera de petrecere).

**Un jucător a căzut.** Punctul de pe casetă se stinge; după 45s e AFK și masa merge mai departe. La reconectare revine în același rol.

**Al doilea meci.** Nu reporni serverul. Pe TV, la ecranul final, **Joacă din nou**.

**Teste (doar dacă dezvolți):** `npm test` și `node test/simulate.js 500`. Nu cer Redis sau Pusher.

Detalii de regulament: `SPEC.md`.
