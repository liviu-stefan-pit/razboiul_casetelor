# Cântarea României '80: Războiul Casetelor

Joc de deducție pentru o petrecere pe rețeaua Wi-Fi locală. Un laptop sau mini-PC ține serverul, un televizor arată masa, telefoanele sunt controlere.

Nu trebuie să deschizi codul. Ai nevoie de Linux, Node.js 20+ și aceeași rețea Wi-Fi pentru TV și telefoane.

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

- **TV (laptop / stick / browser pe televizor):** [http://localhost:3000/tv.html](http://localhost:3000/tv.html)
- **Telefoane:** scanează QR-ul de pe TV sau deschide `http://<IP-LAN>:3000/mobile.html`

Pagina de start (`http://<IP>:3000/`) redirecționează automat: telefon → mobil, desktop → TV.

### Pe TV

1. Deschide `tv.html` (ideal pe ecran plin, F11).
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

**QR-ul duce la 127.0.0.1.** Serverul n-a găsit un IP LAN. Conectează laptopul la Wi-Fi, repornește `node server.js`, sau tastează manual `http://<IP>:3000/mobile.html` pe telefoane.

**Ecran alb / temă greșită.** Pe TV și telefon există **Temă: Întunecat / Luminos**. Implicit e întunecat (camera de petrecere).

**Un jucător a căzut.** Punctul de pe casetă se stinge; după 45s e AFK și masa merge mai departe. La reconectare revine în același rol.

**Al doilea meci.** Nu reporni serverul. Pe TV, la ecranul final, **Joacă din nou**.

**Teste (doar dacă dezvolți):** `npm test` și `node test/simulate.js 500`.

Detalii de regulament: `SPEC.md`.
