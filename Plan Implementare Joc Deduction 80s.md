# **🎙️ Cântarea României '80: Războiul Casetelor**

**Plan de Arhitectură, Regulament și Specificații Tehnice**

## **1\. Viziunea Generală și Structura Sistemului**

Jocul este o aplicație web locală (*Self-Hosted*) destinată rulării pe un echipament cu sistem de operare Linux (ex: Laptop, mini PC sau Raspberry Pi) conectat la rețeaua Wi-Fi locală.

                         \[ Rețea Wi-Fi Locală \]  
                                   |  
           \+-----------------------+-----------------------+  
           |                                               |  
  \+--------v-------+                              \+--------v-------+  
  |   Ecran TV     |                              | Telefoane Mobil|  
  | (Browser TV)   |                              | (Jucători Umani|  
  | Tabloul Mare   |                              | Controller UI) |  
  \+--------^-------+                              \+--------^-------+  
           |                                               |  
           \+-----------------------+-----------------------+  
                                   | (WebSocket / HTTP)  
                          \+--------v-------+  
                          |   Server Linux |  
                          | Node.js Engine |  
                          \+----------------+

### **Componente Cheie:**

* **Server Central (Linux Host):** Rulează backend-ul în Node.js (Express \+ Socket.io) sau Python (FastAPI \+ WebSockets). Generarea codului QR la pornire se bazează pe IP-ul local al mașinii (http://\<IP\_LINUX\>:3000).  
* **Ecranul Principal (TV Display):** Afișează codul QR în lobby, cronometrele, animațiile fazelor de joc (Noapte/Zi), anunțurile despre cine a fost eliminat, chat-ul public și ecranul final de victorie.  
* **Telefoanele Mobilități (Controllers):** Interfață web minimalistă adaptată pentru mobil (Responsive, Fără Auth). Permite introducerea unui nume de scenă sau atribuirea automată, vizualizarea rolului secret, utilizarea abilităților pe timp de noapte, votul direct ziua și spectarea meciului (cu vizibilitate totală a rolurilor) în caz de eliminare.  
* **Modulul de Roboți (AI Bots):** Dacă numărul jucătorilor umani conectați la apăsarea butonului *START* este ![][image1] (![][image2]), serverul instanțiază automat ![][image3] roboți pentru a completa sloturile.

## **2\. Distribuția Fixă a celor 20 de Roluri**

Meciul este calibrat pentru fix 20 de jucători (Umani \+ Bots) împărțiți în 3 facțiuni:

Total: 20 Jucători  
  ├── 12 x Brigada „Cântăm pe O Ciorbă și Trei Aplauze” (Town)  
  ├──  5 x Cartelul „Mișcă Buzele că Merge Banda” (Mafia)  
  └──  3 x Debusolații de la Barul Melody (Neutri)

### **Facțiunea 1: Brigada „Cântăm pe O Ciorbă și Trei Aplauze” (12 Jucători)**

*Obiectiv: Eliminarea tuturor membrilor Cartelului și a Neutrilor Periculoși.*

1. **Sunetistul Surd de la Mixer (Investigator):** Verifică noaptea un jucător. Află dacă este *„Cinstit”* sau *„Suspect/Playbackist”*.  
2. **Rockerul Nespălat cu Plete (Doctor/Protector):** Alege noaptea un jucător pe care îl protejează de atacuri. Nu se poate proteja pe sine două nopți la rând.  
3. **Grupista Agasantă (Escort/Roleblocker):** Distrage atenția unui jucător noaptea; ținta nu își poate folosi abilitatea nocturnă.  
4. **Tovarășul Cenzor de la Județeană (Mayor):** Nu are acțiuni noaptea. Ziua, votul său la huiduială valorează **2 voturi**.  
5. **Paznicul cu Insomnie și Bâtă (Lookout):** Pândește cabina unui jucător noaptea și primește lista cu toți cei care l-au vizitat.  
6. **Detectorul de Falsități (Sheriff Secundar):** Verifică noaptea dacă o țintă face parte din facțiunea Neutrilor.  
7.   
   *   
     12. **Chitarist de Acompaniament x 6 (Vanilla Town):** Fără abilități speciale nocturne. Participă la dezbaterile de zi și votează.

### **Facțiunea 2: Cartelul „Mișcă Buzele că Merge Banda” (5 Jucători)**

*Obiectiv: Egalarea sau depășirea numărului de jucători cinstiți. Membrii își cunosc identitățile de la început.*

13. **Bișnițarul Șef cu Lanț (Godfather):** Decide atacul nocturn al Cartelului. Apare drept *„Cinstit”* dacă este verificat de Sunetist.  
14. **Impostorul cu Casetofon Dublu (Framer):** Încurcă casetele unui jucător cinstit noaptea; dacă victima este verificată în aceeași noapte, va apărea ca *„Playbackist”*.  
15. **Bătăușul de Turneu (Mafioso):** Execută atacul direct asupra țintei alese dacă Bișnițarul Șef este blocat de Grupistă.  
16. **Samsar de Bilete (Manipulator Vot):** Poate anula în taină votul unui jucător ales pentru runda de zi următoare.  
17. **Trombonistul Fals (Mafia Helper):** Votant de rezervă pentru Cartel; nu are abilitate activă noaptea.

### **Facțiunea 3: Debusolații de la Barul Melody (3 Jucători)**

*Obiectiv: Fiecare membru are propriul condițional de victorie individual.*

18. **Cântărețul Afon cu Pile (Jester):** Câștigă **exclusiv** dacă reușește să fie votat afară la huiduiala de zi de către ceilalți jucători.  
19. **Pirotehnistul Beat Criță (Arsonist):** Noaptea toarnă carbid/gaz pe boxele unui jucător (fără ca acesta să știe). În orice noapte, poate alege acțiunea *„Scânteia”* pentru a elimina simultan toate țintele stropite anterior.  
20. **Solistul Rebutat la Preselecție (Serial Killer):** Ucide noaptea independent de Cartel. Este imun la atacurile nocturne de bază. Câștigă dacă rămâne ultimul supraviețuitor.

## **3\. Generarea Numelor de Scenă (30 de Nume Fixe)**

La inițializarea camerei, serverul extrage 20 de nume aleatorii din fișierul de configurare (names\_dictionary.json). Numele nu se pot repeta în cadrul aceleiași runde.

\[  
  "Gigel Sinteză", "Rodica Refren", "Doru Magnetofon", "Tanti Nuți Discotecă",  
  "Vasile Casetofon", "Fănel Amplificator", "Gina Basistă", "Rica Voce-Spartă",  
  "Stelică Sintetizator", "Bibi Vinil", "Tanța de la Lumini", "Dorina Șușă",  
  "Sandu Chitară-Rece", "Giani Microfonistul", "Vali Playback", "Dan Șlagăr",  
  "Mitică de la Boxe", "Neluță Acordeon", "Gigi Tamburină", "Vivi Melodia",  
  "Mișu Orgă", "Nelu Pirotehnică", "Vali Vobler", "Costel Plete",  
  "Marcel Tobă-Mare", "Aurică Refren", "Bebe Solistul", "Jan Bateristul",  
  "Mircea Microfonie", "Săndel Tambur"  
\]

## **4\. Modulul de Inteligență și Replicile Roboților**

Roboții simulează prezența umană pe parcursul fazei de zi.

### **Logica de Acțiune a Roboților:**

1. **Acțiuni Nocturne:** Își folosesc abilitatea la întâmplare pe o țintă validă sau urmează priorități simple (ex: Mafia-Bot votează ținta indicată de Bișnițarul Șef).  
2. **Chat de Zi:** Au o șansă de **30% per rundă** să trimită un mesaj pe ecranul public. Mesajele sunt extrase din dicționarul tematic de replici.  
3. **Votul de Zi:** Așteaptă ultimele **10 secunde** ale numărătorii inverse:  
   * 60% șansă: Votează cu jucătorul care a adunat deja cele mai multe voturi (majoritatea).  
   * 30% șansă: Votează un jucător aleatoriu din listă.  
   * 10% șansă: Se abțin (nu votează pe nimeni).

### **Dicționar Extins de Replici (50+ Replică Sarcastică '80)**

#### **A. Acuzații și Atacuri direct la Persoană**

* *"Tovarășe, la cum ai cântat ieri, cred că ți-a rămas un mic în gât\!"*  
* *"Vă zic eu, ăsta n-are față de solist, miroase a geantă de bișnițar cu dolari\!"*  
* *"Uitați-vă la el cum tace\! S-a blocat banda la cenzură sau ce ai?"*  
* *"Are sacou cu pernițe la umeri... clar e din Cartelul Playback\!"*  
* *"Aseară l-am văzut derulând o casetă cu pixul BIC în spatele scenei\!"*  
* *"Prea dă din cap la refren... încearcă să ascundă ceva\!"*  
* *"Oameni buni, omul ăsta a cântat playback până și la proba de sunet\!"*  
* *"Nu vă lăsați păcăliți, a luat diurnă dublă de la Casa de Cultură și acum tace\!"*  
* *"Miroase a tutun ieftin și benzină de la o poștă lângă cabina lui\!"*  
* *"Prea se uită des la ceas. Ce e, tovarășe, se taie curentul la bloc?"*

#### **B. Defensivă și Declinarea Responsabilității**

* *"Nu mai dați în mine, eu doar curățam capul de redare cu spirt și vată\!"*  
* *"Lăsați-mă în pace, eu am cântat la rece toată noaptea, am bătături la degete\!"*  
* *"Sunt nevinovat\! Am fost în debara să schimb siguranțele arse\!"*  
* *"De ce mă bănuiți pe mine? Nici măcar nu știu unde e butonul de Puse/Play\!"*  
* *"Eu doar am adus sucul la plic pentru formație, n-am nicio treabă\!"*  
* *"Jur pe chitara mea Iris că n-am ieșit din cabină toată noaptea\!"*  
* *"Dacă mă eliminați pe mine, n-are cine să mai pună fumul pe scenă\!"*  
* *"Să vină cenzorul să controleze, eu am versurile aprobate de la județ\!"*

#### **C. Comentarii Generale / Distragerea Atenției**

* *"Auzit-ați zgomotul ăla de tobe sparte de azi-noapte?"*  
* *"Dacă se taie iar curentul, eu mă duc să bag nechezolul la încălzit."*  
* *"Cine a băut toată gazoasa din culise? Să iasă la rampă\!"*  
* *"Iar s-a încurcat cablul de la microfon... ce organizare de șușă\!"*  
* *"Nu trageți în pianist, a băut și el un Cico stricat\!"*  
* *"Mai bine chemăm Miliția și terminăm festivalul mai devreme."*  
* *"Cine a lăsat magnetofonul pe pauză? Se aude un fâșâit ciudat."*  
* *"Se dă parizer la bufet după vot sau stăm degeaba aici?"*  
* *"Ăsta nu e festival, e ședință de demascare în toată regula\!"*

#### **D. Reacții la Moarte / Bilanțul de Dimineață**

* *"Păcat de el, avea o voce de bariton... și o geacă frumoasă de blugi."*  
* *"Încă o victimă a playback-ului mecanic\! Până când, tovarăși?"*  
* *"I s-a tăiat microfonul definitiv. Dumnezeu să-l ierte\!"*  
* *"A rămas fără bandă la casetofon exact când era soloul mai frumos."*

## **5\. Fluxul Jocului și Cronometrele**

\+-------------------------------------------------------------------+  
|                            LOBBY                                  |  
| (Jucători conectați prin QR \-\> Apăsare START \-\> Populare Boti)    |  
\+-------------------------------------------------------------------+  
                                  |  
                                  v  
\+-------------------------------------------------------------------+  
|               FAZA NOAPTE (Duration: 60 secunde)                  |  
| \- Se taie curentul la Casa de Cultură (Ecran TV întunecat)        |  
| \- Telefoanele afișează butoane de acțiune specifice rolului       |  
| \- Boti execută acțiuni aleatorii / programate                     |  
\+-------------------------------------------------------------------+  
                                  |  
                                  v  
\+-------------------------------------------------------------------+  
|               FAZA ZI \- DEZBATERI (Duration: 120 secunde)         |  
| \- TV arată cine a fost eliminat noaptea                           |  
| \- Chat deschis pe telefoane (Roboții trimit mesaje 30% șansă)     |  
| \- Numărătoare inversă pe TV și telefoane                          |  
\+-------------------------------------------------------------------+  
                                  |  
                                  v  
\+-------------------------------------------------------------------+  
|              FAZA ZI \- VOT DIRECT (Inclus în cele 120 sec)        |  
| \- Fiecare jucător alege o țintă de pe telefon                     |  
| \- Roboții votează în ultimele 10 secunde                          |  
| \- Jucătorul cu cele mai multe voturi este eliminat direct         |  
| \- Egalitate de voturi \=\> Nimeni nu este eliminat                  |  
\+-------------------------------------------------------------------+  
                                  |  
                                  v  
\+-------------------------------------------------------------------+  
|                    VERIFICARE CONDIȚIE VICTORIE                   |  
| \- Dacă o facțiune a câștigat \-\> Ecran Final pe TV                 |  
| \- Dacă NU \-\> Se revine la FAZA NOAPTE                             |  
\+-------------------------------------------------------------------+

## **6\. Specificații Interfață (UI/UX)**

### **Ecranul Mare (TV / Main Stage View)**

* **Design Visual:** Estetică Retro '80, culori neon sângeriu/chihlimbar pe fundal închis, fonturi tip Pixel / Tape Recorder.  
* **Elemente:**  
  * Banner Superior: Faza Curentă \+ Cronometru Uriaș (ex: NOAPTE \- 00:42).  
  * Zona Centrală: Scena cu avatarurile celor 20 de artiști. Cei eliminați au un filtru alb-negru și o cruce roșie peste avatar.  
  * Ticker Inferior: Chat-ul public și jurnalul evenimentelor (ex: *"Doru Magnetofon a fost găsit fără suflare lângă difuzoare"*).

\+-------------------------------------------------------------------+  
| NOAPTE \- 00:45                                                     |  
|                                                                   |  
| \[📷 QR Code\]       \[ 🎼 SCENA PRINCAPALĂ \- 20 ARTIȘTI \]           |  
|  Conectare                                                        |  
|  192.168.1.50      \[Gigel\] \[Rodica\] \[❌ Doru\] \[Vasile\] \[Gina\] ...  |  
|                                                                   |  
\+-------------------------------------------------------------------+  
| RECENT: Doru Magnetofon a fost eliminat noaptea trecută.          |  
\+-------------------------------------------------------------------+

### **Ecranul Personal (Telefon Controller View)**

* **Vedere Jucător Viu:**  
  * Titlu: Numele tău de scenă \+ Rolul tău (ex: *"Ești: Sunetistul Surd"*).  
  * Noaptea: Lista cu ceilalți jucători supraviețuitori sub formă de butoane mari, ușor de apăsat (\[ Alege Ținta \]).  
  * Ziua: Casetă pentru trimis mesaje scurte în chat \+ Interfața de Vot direct (\[ Votează pentru Huiduială \]).  
* **Vedere Spectator (Jucător Eliminat):**  
  * Banner: *"Ai fost scos din concert\! Ești spectator backstage."*  
  * Tabel de Transparență Totală: Arată lista tuturor celor 20 de jucători și rolul secret real al fiecăruia (actualizat în timp real).  
  * Chat Moarte: Chat privat între spectatorii eliminați.

## **7\. Structura Fișierelor Proiectului**

Pentru a respecta cerința de simplitate fără supra-inginerie, proiectul este structurat într-o arhitectură Node.js monolit minimalistă:

cantarea-80-game/  
├── package.json  
├── server.js               \# Logica principală, Socket.io events, Game Loop, AI logic  
├── config/  
│   ├── names.json          \# Lista celor 30 de nume amuzante  
│   ├── roles.json          \# Definiția celor 20 de roluri și facțiuni  
│   └── bot\_lines.json      \# Dicționarul cu cele 50+ replici de bot  
└── public/  
    ├── index.html          \# Pagina de decizie (Redirecționează către TV sau Controller)  
    ├── tv.html             \# Interfața pentru Ecranul Mare (TV)  
    ├── mobile.html         \# Interfața pentru Telefoane  
    ├── css/  
    │   └── style.css       \# Stiluri CSS 80s Retro Neon  
    └── js/  
        ├── tv\_app.js       \# Logica client pentru TV  
        └── mobile\_app.js   \# Logica client pentru Telefoane

## **8\. Ghid de Rulare pe Linux (Quick Start)**

1. **Instalare Dependențe de Bază:**  
   sudo apt update && sudo apt install \-y nodejs npm

2. **Inițializare Proiect:**  
   mkdir cantarea-80-game && cd cantarea-80-game  
   npm init \-y  
   npm install express socket.io qrcode

3. **Pornire Server Local:**  
   node server.js

4. **Deschidere pe TV:**  
   În browserul televizorului sau al PC-ului conectat la TV se accesează http://localhost:3000/tv.html.  
5. **Conectare Telefoane:**  
   Jucătorii scanează codul QR afișat pe TV pentru a deschide interfața mobilă (http://\<IP-LINUX\>:3000/mobile.html).

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABMAAAAaCAYAAABVX2cEAAABRUlEQVR4Xu2Rr0sDYRjHJ4jFOSzHCR73Aw5OLpkGDjEYFkzmpVn2B2zVYllZG4aFgcEkCyZBsS2JDATDZnPFpSWDxTA/L7zTd8+d5gn3hS/3vN/v93mf5+5yuQzLA8/zSvAevsIZfJAZ13Vv0T+1P/F9/0xmFkDDHcGxagiCoCh99DqZC6knYNv2OuERE6t6+rXMoJ3DQ6knwCZlgu04jteM7SIzw6BH5ZtaKmhuET7WdUNv1577XMzRu/np+AMEB2EYFlRtWVae8xS+M2BTaXyrGuf6YlcKmGrT1Dc1mpt6u4Y641/BXTOTChoq8NTUaNxC+4BvURRt8Hwx/V9BsAtLUme7jt7uUlH6qSA45LEqdbbb0ZfNqE+knwDBI/hEuSI9BbyeusxxnG3pfYNX2Cc0mE+GY37Egcyh77HVs9QzZPjX+AL7dk/I+L9wDAAAAABJRU5ErkJggg==>

[image2]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEMAAAAaCAYAAADsS+FMAAADhElEQVR4Xu2XSWgUQRSGO+47KoaR2bqHDIyOCsK4kOCCgoqCuJ6C4gKK5GaC6EEhgogQVIgRFyJuQQ0iehEVIaIY1BARPbgeEhQVQi56EFQkfi9TnakpZpLOJBelf3hU1//+elX1uqq62rJ8+PDxPyIej4+MRqOnbdvuwD5hDaFQKGzqHMeZiu8c9gD9M2yHqfnnweSuYidisViAch32DWsjSRNcTTAYnEIyXsFXSL2kpCTC8we46p5AvQFxGXZfAmNd2FNTQ3bvwv9W/i8EP2hqCgFxHJmYyZtAs4QxPOSxSOMq1HhqNO6oJMOtC6jvgu9MpVLDdb5X0Nk9GrVLB2R/numHr0Rz3uQLQSQSmUm8S5JkBrvC9JtAtxf9L7S7XU62iEpGm8vJ+NE0unXFLRUdfS7U+bwIBAJjafCGQFtVBzdNDVydBDb5/oAkJ4jRgDXR1xrTnw/oK2Vc+svgeZIaa4fUnfRZ0UV5JtOyW5dSuv06nxcMcjni2mQyOcLOrI6ErqGTFvHrnFcQL0b7i5R3KOeb/r4gS5x2W/TzgfpiNckmqfPm56h6XaalZYXD4VnCe17ViGsIvlY9V6mgta6fxFC1b2daeAMDDDKIU7R9TLnM9A8E6ssiK6F7m2nJyUoGuqTiG3Q+LxC2ulkvLi4eR70T+04HE4Uj4E7qldmt8oO3MZm2R2jTRNvVpn+gIPY0Yv/BDrgcz6W5kkF9uvCyMnU+J+RThfCRzjGBwypwldTxN2KzdU1voN12YnykXG/6Bgo+n2OI+9Jc9uo8kjGf1Hl1WMs2Oa7zOYGw3DYOFyd9GP3APicSifGUb3W/F8gWsdOXnye2h8+nRxQR64rE5Xmo7pA7hkqG+HrAOOYqvmcV5QWieqzM5N09iV0WM/1ewZaJq1jNlBst7a7QX/CSqolxi8chLqe/cfzv6eeGWxdQX6nmsUrncwLRa4phJq/2pQSR/bbN9PcXarUdw1qZwGZLm5AX0G4DMVrkGuBy8nWLpi9jruYQ9s7Kvpztwb72eemSbGEvrDxvC991SQZvN2T6CoVaKdec9LW53PKQFPQz7PT1+7mdvi1LQuVM+mlrq5aYo6g3O+rLSF+jZbWg3ZSJZgDnAgkoE1XWzgG0yNTBl8qgTX4woFZevePhlEdXo401yxzj10B9yfYxxwv4z9qDd1758OHDhw8fPnz4KBR/AVh4/yzzHjE3AAAAAElFTkSuQmCC>

[image3]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAaCAYAAAAHfFpPAAADCElEQVR4Xu2WX4jMURTHx9rY8p/G0Mzsb/5p1iRExOa/opTy4oHyL/GgpHZ5IuXFy5Y0efCgyJJ/hQfy90Fam7Yt8mCF2o1I2ajdWsnD+pyZe/3OXmPHy/5q6/et073ne86555w793fvRCIhQoQQpFKp1UiH53n9Ztzr+gjq6+t3YLuHtCPX0+m05/qMOtDUYpp+i6yJx+MJ9Ks0N4gc1n7oB5CX2Wx2pok7jv7F6qMWNPGI5jdaPZfLjYfrRgaYR4Xjl46h/6DprX5kpAbuI3JEcYGAnI1St6lzEHnu+lDrffhfxv6ZHk+4PgJpoh95l8lkpliS4LMmsPQpyCg6GzHfDy3xjyWR5oIEuR9QQ4+pbalrh2/C57zLa9Ti9FUWSCQSOUuinxKO4INGPyM6xz3ph5b4m1753qjTfBCIxWITyN1F7t1SG3LL9TF1r3P5IWDnFrhOLPrQbMB60WVx0eFnaT97XySTyazmgwB1byB3sVAojPP8U5DXPnKhi11zVcFCaeQn0oY6Rji7Ie4GwF0WHpmr+SBAzhbq2WLmzaaOorXLCwXu+hH/CYIu8st+kBdBcXf+sQGXhOfzmaP5IEDeTi7pyTKPRqMT0XuRPmqcKhw97EdvGhpVBQRvI+gbR3qe5uFazQ7PdvgrwrNZMzQ/0pBXiVqfao6GT5oam0XHfg1ZqH2GhfwfILib5pe4NhY6bRZPa56Y28IzrdG8hfxC5qaWJ6uqkGeZu0Yl4LsdOaY5OZ1wA8infD4/ifGNtg8Lud0JeE/zKy2HvtZ+Y4y7vPIGLPKjSj5tyDPNBQFynkMaXV4933JiW117RdBcHdIhx1/zLHCUBTfLnHEaeh/jTms3t28v3CE/KhiQ9zVDrcvTQ4PZALmv9rj2iqCBCwR898rH8AnSJY2ZRRqsn5wGuHamY03cPvQXsoF/FgsA5NwkeSPmhXKB7YbUzsUcd21/Qb5Ru2OVxH1Dzdvb4pWPWJEk07V9JMGGryBnp6qvh3pWuX7wy/lRXrl8iBAhQoQIESJECIXfgi7pfWr4BO8AAAAASUVORK5CYII=>