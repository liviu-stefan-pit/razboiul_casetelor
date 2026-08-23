'use strict';

function T(t, need) {
  return need && need.length ? { t, need } : { t };
}

function needOf(text) {
  const need = [];
  for (const tok of [
    'n1', 'n2', 'acuzator', 'tinta', 'mort', 'morti',
    'vizitator', 'vizitatori', 'rezultat', 'rol', 'lider',
    'vorbitor', 'aliat', 'eu',
  ]) {
    if (String(text).includes(`{${tok}}`)) need.push(tok);
  }
  return need;
}

function lines(list) {
  return list.filter(Boolean).map((t) => T(t, needOf(t)));
}

function cross(lefts, rights, join = ' ') {
  const out = [];
  for (const a of lefts) {
    for (const b of rights) out.push(`${a}${join}${b}`);
  }
  return out;
}

const swears = {
  exclamatii: cross(
    [
      'Futu-i', 'Dă-l în', 'Vai de', 'Ce rahat de', 'Pizdec de',
      'Blya de', 'Nahui de', 'Suka de', 'Bag', 'Să-mi bag',
      'Dă-i în', 'Futu-ți', 'Aoleu de', 'Zaebis de', 'Huyovo de',
    ],
    [
      'urna goală', 'scaunul ăla', 'huiduiala rece', 'bufetu\' ud',
      'mixeru\' mut', 'caseta ruptă', 'banda invers', 'cabina goală',
      'holu\' fără bec', 'curentu\' tăiat', 'siguranța arsă', 'microfonu\' mort',
      'diurna tăiată', 'ședința asta', 'alibiul de Cico', 'plânsu\' de carton',
      'votu\' de turmă', 'egalitatea murdară', 'cronometru\' beat', 'partitura falsă',
      'nechezolu\' rece', 'parizeru\' vechi', 'gazoasa plată', 'toaleta închisă',
    ],
  ),
  adresari: cross(
    ['mă', 'băi'],
    [
      'artist de urnă udă', 'voce de hol gol', 'umbră de cabină', 'rege de tăcere lungă',
      'prinț de minciună udă', 'conte de Cico cald', 'baron de parizer vechi', 'general de huiduială slabă',
      'soldat de vot furat', 'dezertor de noapte lungă', 'spion de mixer mut', 'preot de casete goale',
      'călugăr de bufet rece', 'diavol de carbid ud', 'sfânt de rock spălat', 'doctor de urechi false',
      'pacient de scenă goală', 'infirmier de morți uitați', 'gropar de roluri', 'poet de injurii slabe',
      'cântăreț de minciuni ude', 'dansator de vină', 'actor de apărare recitată', 'regizor de crime tăcute',
      'spectator de sânge ieftin', 'critic de cadavre', 'juriu de proști grăbiți', 'gazda festivalului gol',
      'oaspete nedorit de noapte', 'invitat de cabină', 'stafie de hol', 'miel de huiduială dublă',
      'lup de urnă șchioapă', 'oaie de microfon mort', 'sfânt de diurnă', 'drac de ședință',
      'înger de nechezol', 'diavol de gazoasă', 'martor de toaletă', 'jude de bufet cald',
    ],
  ),
  atribute: cross(
    ['de', 'ca un', 'ca o', 'ca la'],
    [
      'huiduială cumpărată ieri', 'vot de foame rece', 'urnă de carton ud', 'ședință fără cap',
      'demascare de bufet', 'martor de gazoasă plată', 'cronometru beat rău', 'alibi de toaletă',
      'lacrimă de scenă recitată', 'apărare de casetă goală', 'ultimul cuvânt furat', 'turmă grăbită iarăși',
      'noapte fără martori', 'cabină fără ușă', 'hol fără lumină', 'curent tăiat dinadins',
      'siguranță arsă de voie', 'cablu smuls pe tăcute', 'mixer mut din vină', 'caseta rescrisă de două ori',
      'bandă tăiată la refren', 'voce care se preface cuminte', 'lanț de plastic ud', 'plete ude de frică',
      'sacou cu pernițe de vină', 'ruj pe scaunul mortului', 'pix fără adevăr', 'ștampilă pe cadavru',
    ],
  ),
};

const openLeft = [
  'Mă, iar', 'No, hai', 'Băi, azi', 'Păi da\'', 'Io zic',
  'Tăceți, că', 'Fraților,', 'Aoleu,', 'Gata,', 'Ascultați:',
];
const openRight = [
  'începe ședința și creieru\' e pe pauză.',
  'avem mai puțini și aceleași minciuni.',
  'sala e mai mică, gura e mai mare.',
  'cine n-a vorbit e suspect, legea sălii.',
  'Cartelu\' așteaptă tăcerea ca pe un bis.',
  'unul dintre voi e prea odihnit.',
  'curentu\' e pornit, voi nu.',
  'bem nechezol și ne prefăcem cinstiți.',
  'cine zâmbește la bilanț are treabă.',
  'hai cu un nume, nu cu poezie.',
  'morții n-au microfon, voi aveți.',
  'dacă tăcem două minute, ăia își fac cruce.',
];

const accuseRight = [
  'a schimbat subiectu\' de trei ori. Așa fac ăia cu cadavre.',
  'se apără prea frumos. Manualul e vină.',
  'n-a întrebat de morți. A întrebat de bufet.',
  'are alibi de Cico. Cico nu e martor.',
  'dă din cap la tot. Turmă ori șef.',
  'tacea când trebuia să țipe.',
  'e prea vesel pentru câți am pierdut.',
  'se uită la ușă. Vrea să plece înaintea huiduielii.',
  'a zis „noi”. Cine e noi, tovarășe?',
  'își drege vocea când zicem noapte.',
  'a dat din umeri la morți. Umărul ăla e vinovat.',
  'are prea multe „poate”. Cartelu\' iubește „poate”.',
];

const defendRight = [
  'e prea prost pentru Cartel și prea cinstit pentru scenă.',
  's-a bâlbâit. Cartelu\' recită, nu se bâlbâie.',
  'a întrebat de morți. Ăia curați întreabă.',
  'n-are față de noapte. Are față de autobuz ratat.',
  'e zgomot. Vinovatul e tăcere.',
  'a vorbit împotriva turmei. Ăia de Cartel merg cu turma.',
  's-a înroșit. Înroșitul e omenește.',
  'a zis un lucru prost. Prostia nu e crimă.',
  'plânge urât. Plânsu\' urât e adevărat.',
  'n-are timp de crime. Are timp de foame.',
];

const general = {
  deschidere: lines(cross(openLeft, openRight)),
  acuza: lines([
    ...cross(['{n1}'], accuseRight),
    ...cross(['Io pe {n1} nu-l înghit:'], accuseRight),
    '{n1} și {n2} râd pe sub mustață. Alegeți unul, io îl iau pe {n1}.',
    'Nu {n2} e șeful. {n1} e ăla care dă ordine cu sprânceana.',
    'Votez {n1} că e prea curat ca să fie curat.',
    '{inj} {n1}, tu miroși a noapte și a benzină ieftină.',
    'Băi, {n1} a fost liniștit la morți. Liniștea aia e tactică.',
    'Măi, {n1} vorbește prea rotund. Rotundu\' e de la județeană.',
  ]),
  apara: lines([
    ...cross(['Lăsați-l pe {n1},'], defendRight),
    ...cross(['Nu dați în {n1}:'], defendRight),
    '{acuzator} urlă la {n1} ca să nu-l întrebe nimeni pe el.',
    '{acuzator} are nevoie de un țap. {n1} e ieftin, nu e vinovat.',
    'Io îl apăr pe {n1}. Dacă greșesc, îmi beau nechezolu\' rece.',
    'Nu-l scoateți pe {n1} ca să vă simțiți eroi. E lene.',
    'Păi {n1} e de-al nostru, ori e cel mai bun actor. Pun pe primul.',
  ]),
  bocet: lines(cross(
    ['Păcat de {mort}.', 'Încă un scaun gol: {mort}.', '{mort} a căzut.', 'Sărmanul {mort}.'],
    [
      'Voi ați uitat numele deja.',
      'Noi bem gazoasă, ăla e rece.',
      'Azi cineva o să apuce să se apere. Folosiți gura.',
      'Vocea lui era mai cinstită decât a noastră.',
      'Dacă era vinovat, de ce-a murit noaptea?',
      'Casa de Cultură se golește pe banii lui.',
      'Lista e partitura Cartelului.',
      '{n1} e cald. Caldu\' e viu și poate fi vinovat.',
    ],
  ).concat([
    '{morti} — auziți lista? Asta e bisul lor, nu al nostru.',
    'Tăceți un minut pentru {mort}. Gata. Acum un nume.',
  ])),
  haos: lines(cross(
    ['Cine', 'Mă, cineva', 'Întrebare:', 'Aoleu,'],
    [
      'a furat zahărul de la nechezol iar?',
      'a lăsat o casetă goală pe mixer?',
      'a topit rujul pe scaunul ăla?',
      'a închis toaleta, cenzură ori igienă?',
      'a încurcat cablu\' de la microfon dinadins?',
      'bea Cico-ul meu și se preface artist?',
      'a furat pixu\' BIC cu care derulam benzile?',
      'cântă pe nas și dă vina pe mixer?',
      'visează Eurovision și se trezește la huiduială?',
      'lasă parizer pe partitură ca semn?',
    ],
  ).concat([
    'Dacă se stinge lumina, io nu mai cânt. Io țip.',
    'După vot, parizer. Promisiune de campanie internă.',
    'Bufetu\' e mai cinstit decât sala. Acolo măcar știi ce bei.',
    'S-a rupt un scaun. Ca noi. Nimeni nu-l leagă.',
    'Irina Loghin ne-ar calma. N-avem caseta. Avem nervi.',
    'Dacă mai tace cineva, încep un solo. Amenințare nucleară.',
  ])),
  presiune_vot: lines(cross(
    ['Gata.', 'Hai.', 'Ultima șansă:', 'Cronometru\' urlă.'],
    [
      '{n1} jos și închidem gura.',
      '{n1} ori murim frumos. Io prefer urât.',
      '{n1} sau {n2}. Io n-am nervi. {n1}.',
      'țineți {lider}, nu mai fiți originali.',
      'huiduială scurtă, noapte lungă. {n1}.',
      'egalitatea ne omoară. Spargeți-o pe {n1}.',
      'mâna sus. Cine n-are mână e mort ori e {n1}.',
      'nu mai vorbim. Vorbitu\' i-a salvat. {n1}.',
    ],
  )),
  paranoia: lines(cross(
    ['Văd', 'Aud', 'Simt', 'Număr'],
    [
      'umbre și pe {n1} cum se preface om.',
      'pauzele lu\' {n1}. Are prea multe.',
      'un microfon în perete și un cuțit în vorbă.',
      'zâmbete. {n1} are unul în plus.',
      'pași, casete, vină. Apoi iar pe {n1}.',
      'că {n1} și {n2} respiră la fel. Formațiune ori bandă?',
    ],
  ).concat([
    'Dacă {n1} e curat, atunci io sunt județeană. Nu sunt.',
    'Paranoia mea are program: dimineața {n1}, seara tot ăla.',
    'Dacă tace {n1}, e vinovat. Dacă țipă, tot.',
    'Sala e capcană. {n1} ține arcul.',
    'Nu mai cred mixerul. Mai cred un pic în foame. Și în {n1}.',
  ])),
  agree: lines(cross(
    ['Da.', 'Așa e.', 'Corect.', 'De acord.', 'Exact.', 'Bravo.'],
    [
      '{vorbitor} a tăiat-o scurt, ca un cablu bun.',
      '{vorbitor} n-a inventat, a arătat.',
      '{vorbitor} are dreptate, io am doar voce.',
      'ține-l, {vorbitor}, că turma uită.',
      '{vorbitor} a nimerit ușa, nu peretele.',
      '{vorbitor} e semnal, restu\' e fâșâit.',
      'ce-a zis {vorbitor} ține și la nechezol rece.',
      '{vorbitor} a închis discuția. Gata.',
    ],
  )),
  disagree: lines(cross(
    ['Ba nu.', 'Prostii.', 'Aiurea.', 'Nu cred.', 'Nu ține.'],
    [
      '{vorbitor} s-a încurcat ca o bandă invers.',
      '{vorbitor} trage de microfon în gol.',
      '{vorbitor} vrea să scape pielea lui.',
      '{vorbitor} e prea grăbit, grăbitu\' e vinovat.',
      '{vorbitor} arată cu degetu\' ca să nu-l întrebe nimeni.',
      'asta e vânătoare de {aliat}, nu ședință.',
      '{aliat} n-are treabă. Căutați altundeva.',
      'teoria lu\' {vorbitor} e de bufet.',
    ],
  )),
  swear_back: lines(cross(
    ['{inj} {vorbitor},', '{vorbitor} {inj}.', 'Hai sictir, {vorbitor}.'],
    [
      'tu pe mine? Io îți arăt playback-ul pe față.',
      'ai gură mare și creier de casetă goală.',
      'nu-mi vorbi de sus, că n-ai scenă.',
      'mai zici o dată și te votez din principiu.',
      'ești curajos când e departe.',
      'io am venit să cânt, nu să te-ascult.',
      'cine ești, cenzoru\' de la toaletă?',
      'ți-a căzut un rahat din gură și l-ai numit argument.',
    ],
  )),
  react_swear: lines(cross(
    ['Aoleu,', 'Notați:', 'Frumos,', 'Gata,'],
    [
      '{vorbitor} a început cu {inj}. Semn că n-are argumente.',
      '{vorbitor} înjură. Ăia curați explică.',
      '{vorbitor} are dicționar de Cartel, nu de ședință.',
      '{vorbitor} e beat, vinovat, ori amândouă.',
      'sala a devenit toaletă. Mulțumim, {vorbitor}.',
      '{vorbitor} să se răcească. Căldura e de la vină.',
      '{vorbitor} {inj} și se crede judecător.',
      'injurăturile lu\' {vorbitor} nu sunt probe.',
    ],
  )),
  defend_other: lines(cross(
    ['Lăsați-l pe {aliat}.', 'Nu {aliat}.', 'Io îl apăr pe {aliat}.'],
    [
      'E de-al nostru, simt io, nu-mi trebuie mixer.',
      '{vorbitor} trage de el ca să scape.',
      'Dacă-l scoatem, rămânem proști.',
      'A fost cu mine la bufet. Ori bem amândoi, ori e nevinovat.',
      'Plânge de-adevăratelea. Cartelu\' nu plânge.',
      '{vorbitor} dă în el ca la manual. Prea frumos.',
      'N-are față de criminal, are față de notă ratată.',
      'Dacă era Cartel, tăcea. A vorbit.',
    ],
  ).concat([
    'Lasă-l pe {aliat}. {n1} e altă discuție.',
    'Nu dați în {aliat}, {inj}. Căutați-l pe ăla care tace.',
  ])),
  short: lines([
    'da boss', 'ok mă', 'votez {n1} azi', '{n1} jos', '{inj} da',
    'hmm da', 'ba nu', '{n1} afară azi', 'da {vorbitor} da',
    'lăsați {aliat}', 'ce mă', 'serios?', '{n1} e', 'tăceți un pic',
    'vot acum', '{inj} {n1} da', 'nu {n1} nu', 'poate {n1}',
    'io tac azi', 'hai {n1}', 'ok {vorbitor}', 'nu {vorbitor}',
    '{lider} da', 'egal nu', 'gazoasă', 'nechezol', 'parizer',
    'cico', 'pix', 'urnă', 'bis', 'gata vot',
    '{n1} și gata', 'ține {lider}', 'apăr {aliat}', 'întreb {n1}',
    'da da', 'nu nu', '{inj} gata', 'mă da',
  ]),
  question: lines(cross(
    ['{n1},', '{vorbitor},', 'Cine', 'Păi'],
    [
      'unde-ai fost azi-noapte? Exact, nu poezie.',
      'de ce taci acum? Ai zis și-ai fugit?',
      'l-a văzut pe {n1} la cabină? Să iasă.',
      'ești {rol} ori te prefaci? Zi o dată.',
      'de ce {n1} și {n2} se uită unul la altul?',
      'votează {n1} din convingere ori din turmă?',
      'ai dormit? Ori ai umblat? Răspuns scurt.',
      'ce-ai făcut noaptea, mă, fără metafore?',
    ],
  ).concat([
    '{aliat}, tu ce zici? Că io nu mai înțeleg sala.',
    'Cine e {rol} de-adevăratelea? Că s-au anunțat doi.',
    '{n1}, de ce nu-l aperi pe {n2}? Frică ori tactică?',
    'Mă, {n1}, tu cânti ori minți? Alege una.',
  ])),
  scold: lines(cross(
    ['Gata cu {inj}.', 'Destul.', '{vorbitor}, calmează-te.'],
    [
      'Vorbiți ca oamenii, că avem morți.',
      'Zi un nume sau taci.',
      'Nu e toaletă, e scenă.',
      'Dacă mai înjurați, votez la întâmplare.',
      '{inj} nu e argument.',
      'Ești artist, nu portar.',
      'Avem {n1} de discutat, nu vocabularul.',
      'Cartelu\' râde în culise cât vă scuipați.',
    ],
  )),
};

const defense = {
  generic: lines(cross(
    ['Lăsați-l pe {tinta}.', 'Nu-l scoateți pe {tinta}.', 'Io îl țin pe {tinta}.'],
    [
      'E prea vizibil ca să fie ăla.',
      'Se apără urât. Urât e cinstit.',
      'Ușoru\' e capcană, nu justiție.',
      'N-are față de noapte, are față de frică.',
      'Dacă greșesc, greșesc cu capu\' meu.',
      'Turma vrea sânge ieftin. Nu fiți ieftini.',
      'E zgomot. Vinovatul tace lângă el.',
      'A vorbit. Cartelu\' lasă turma să vorbească.',
    ],
  ).concat([
    '{acuzator} l-a băgat pe {tinta} ca să scape pielea lui.',
    '{n1} e mai suspect decât {tinta}. Nu vă orbiți.',
    'Un ultim cuvânt nu e dovadă de vină. {tinta} respiră.',
    'Dacă-l scoatem pe {tinta}, râd ăia în culise.',
  ])),
  self: lines(cross(
    ['Pe mine?', 'Mă huiduiți?', 'Io n-am omorât.'],
    [
      'Am omorât doar note, nu oameni.',
      'E ușor. Ușoru\' nu e dreptate.',
      'Dacă eram Cartel, tăceam. Vorbesc.',
      'N-am noapte în sânge. Am frică.',
      'Am față de notă ratată, nu de crimă.',
      'N-am alibi frumos. Am somn prost.',
      'Mă apărez urât că n-am text scris.',
      'Turma s-a oprit pe mine. Turma a greșit și ieri.',
    ],
  ).concat([
    '{acuzator} are nevoie de un țap. Nu sunt io țapul.',
    '{acuzator}, zi-mi ce-am făcut noaptea. Exact. Nu poți.',
    'Sunt {eu}. Asta e tot. Nu e rol de criminal.',
    'Cine tace lângă mine e mai interesant decât mine.',
  ])),
  attack: lines(cross(
    ['{tinta},', 'Nu te cred, {tinta}.', '{inj} {tinta},'],
    [
      'gata teatrul. Zi unde-ai fost, nu poezie.',
      'ultimul cuvânt sună a casetă învățată.',
      'te aperi prea frumos. Frumos e suspect.',
      'ai față de om care a lucrat noaptea.',
      'plânsu\' tău e de playback. Se aude banda.',
      'dai vina pe turmă. Vinovații iubesc cuvântul ăsta.',
      'tăceai când trebuia să țipi. Acum țipi. Târziu.',
      'alibi de Cico. Cico e beat, nu martor.',
    ],
  ).concat([
    '{tinta} se uită la ușă. Vrea să plece înaintea urnei.',
    'Huiduială pe {tinta}. Nu mai stați pe gânduri.',
    '{tinta} n-a plâns la morți, plânge la vot. Classic.',
    'Lăsați-l să vorbească. Apoi-l scoateți. {tinta} e ăla.',
  ])),
  roles: {},
};

function roleDefense(who, extras) {
  return lines([
    `Sunt ${who}. N-am omorât. Am meserie. Nu confundați.`,
    `Dacă mă scoateți, pierdeți pe ${who}. Cartelu\' aplaudă.`,
    `{acuzator} vrea ${who} jos. E ușor. E greșit.`,
    `{n1} e altă discuție. Io sunt ${who}, nu criminal.`,
    `N-am fost la cabine să omor. Am fost la treaba mea de ${who}.`,
    `Luați-mă și rămâne vinovatul. Bravo, proștilor.`,
    `Huiduiți-mă din lene. Lenea omoară noaptea, nu pe ${who}.`,
    `Gura lu\' {acuzator} e ieftină. Meseria mea nu e.`,
    ...extras,
  ]);
}

defense.roles = {
  sunetist: roleDefense('Sunetistu\'', [
    'Mixerul meu nu omoară. Urechea nu e cuțit.',
    'Am zis ce-am auzit. Asta e tot.',
    'Cablu\' e cinstit. {acuzator} e fâșâit.',
  ]),
  rocker: roleDefense('Rockerul', [
    'Am stat în ușă, nu în gâtul cuiva.',
    'Scutul e pentru voi. Dacă pic, rămâneți goi.',
    'Lanțu\' e scenă, nu armă de noapte.',
  ]),
  grupista: roleDefense('Grupista', [
    'Coru\' nu omoară. Coru\' aude.',
    'Am cântat cu voi. Criminalii cântă singuri noaptea.',
    'Tăcerea de pe scenă e disciplină, nu vină.',
  ]),
  cenzor: roleDefense('Cenzorul', [
    'Votu\' meu e greu. Gura voastră e ușoară.',
    'Cenzura taie ziua, nu noaptea.',
    'Dacă pic, urna rămâne șchioapă.',
  ]),
  paznic: roleDefense('Paznicul', [
    'Am pândit uși, nu gâturi.',
    'Cabina văzută mă face martor, nu criminal.',
    'Ușa n-a mințit. Nici io.',
  ]),
  detector: roleDefense('Detectorul', [
    'Bip nu înseamnă cuțit. Bip înseamnă altceva.',
    'Aparatu\' e pentru nebuni, nu pentru crime.',
    'Debusolat nu sunt. Vinovat nu sunt. Turmă sunteți.',
  ]),
  chitarist: roleDefense('Chitaristul', [
    'O coardă, zero cadavre. Asta e CV-ul.',
    'N-am informație. Am somn. Somnu\' e alibi prost și adevărat.',
    'Acorduri simple: nu eu.',
  ]),
  bisnitar: roleDefense('Bișnițaru\'', [
    'Conduc formația, nu noaptea.',
    'Sacou și pernițe sunt show. Show-ul nu e cadavru.',
    'Lanțu\' e de festival, nu de gât.',
  ]),
  impostor: roleDefense('Impostoru\'', [
    'O casetă, un cap. Meserie, nu crimă.',
    'Două capete de bandă, un cap de om.',
    'N-am încurcat oameni. Am încurcat benzi.',
  ]),
  bataus: roleDefense('Bătăușu\'', [
    'Am pumni. N-am noapte. Pumnu\' stă în buzunar.',
    'Sudoare, nu sânge. E diferență.',
    'Lovesc pe scenă, se aude. Noaptea e tăcută.',
  ]),
  samsar: roleDefense('Samsaru\'', [
    'Vând locuri, nu vieți. Biletul nu omoară.',
    'Am anulat un loc, nu un om. E hârtie.',
    'Cerneala mea e pe bilet. Biletul e aici.',
  ]),
  trombonist: roleDefense('Trombonistu\'', [
    'Alamă falsă, om adevărat. Falsu\' e instrumentul.',
    'N-am putere noaptea. Asta e regulament, nu scuză.',
    'Suflu în alamă. {n1} suflă în minciuni.',
  ]),
  afon: roleDefense('Afonu\'', [
    'Vreau huiduială, da\' nu pe minciuna voastră.',
    'Dacă mă scoateți, am câștigat io. Gândiți-vă.',
    'Cânt fals. Nu omor. E meserie urâtă, nu crimă.',
  ]),
  pirotehnist: roleDefense('Pirotehnistu\'', [
    'Carbid de scenă, nu de cabină.',
    'Aprind scenă, nu oameni. E autorizat, e urât, e legal.',
    'Scânteia e meserie. Noaptea e a lor.',
  ]),
  solist: roleDefense('Solistu\'', [
    'Preselecția m-a tăiat. Voi nu trebuie să mă tăiați și voi.',
    'Imun noaptea la Cartel. Huiduiala ziua e treaba lor.',
    'Cânt singur. Omor metafore. Nu oameni.',
  ]),
};

const ROLE_IDS = Object.keys(defense.roles);

function extrasFor(who, flavor) {
  const heads = [
    `Io, ${who}, zic clar:`,
    `${who} raportează:`,
    `Din partea lu' ${who}:`,
    `Ascultați-l pe ${who}:`,
    `Notați de la ${who}:`,
    `${who} n-are răbdare:`,
    `Meseria lu' ${who} zice:`,
    `Urechea lu' ${who}:`,
    `Gura lu' ${who}, scurt:`,
    `${who} de la scenă:`,
  ];
  const tails = [
    '{n1} e strâmb și sala e oarbă.',
    'nu-l înghit pe {n1} nici cu zahăr.',
    '{n1} tace ca o casetă goală.',
    'dacă tăceți, câștigă {n1}.',
    '{n1} are față de noapte, io am față de meserie.',
    'lăsați-l pe {aliat}, luați-l pe {n1}.',
    '{vorbitor} trage-n gol, {n1} e ținta.',
    'gura lu\' {acuzator} e ieftină, {n1} e scump de vină.',
    'am somn prost și un nume: {n1}.',
    'dacă pic io, rămâne {n1}. Gândiți.',
    '{n1} e vesel la cadavre. Nu-mi place.',
    '{n2} e momeală, {n1} e treaba serioasă.',
    'țineți {lider} ori luați-l pe {n1}, nu stați pe egal.',
    'apăr pe {aliat} și acuz pe {n1}. Asta e tot.',
    ...flavor,
  ];
  const stamps = ['Azi.', 'Gata.', 'Fără poezie.', 'Scurt.', 'Am zis.'];
  const out = [];
  for (const line of cross(heads, tails)) {
    out.push(line);
    for (const stamp of stamps) out.push(`${line} ${stamp}`);
  }
  return out;
}

const extrasByRole = {};
for (const id of ROLE_IDS) extrasByRole[id] = [];

extrasByRole.sunetist = extrasFor('sunetistu\'', [
  'cablu\' nu minte. {n1} da.',
  'mixerul hârâie când mințiți.',
  '{tinta} a ieșit {rezultat}, restu\' e zgomot.',
]);
extrasByRole.rocker = extrasFor('rockeru\'', [
  'scutul e greu, gura voastră e ușoară.',
  'am ținut ușa, nu gâtul.',
  'dacă pic, rămâneți goi noaptea.',
]);
extrasByRole.grupista = extrasFor('grupista', [
  'coru\' aude. {n1} se preface surd.',
  'am blocat guri, nu vieți.',
  'armonia nu e alibi, e meserie.',
]);
extrasByRole.cenzor = extrasFor('cenzoru\'', [
  'două voturi, o conștiință, un nume: {n1}.',
  'ștampila nu e cuțit. {n1} e problema.',
  'se aprobă huiduiala, se respinge mila.',
]);
extrasByRole.paznic = extrasFor('paznicu\'', [
  'am pândit uși. {n1} s-a plimbat.',
  'bâta nu minte. {n1} da.',
  'proces-verbal: {n1} e umbră.',
]);
extrasByRole.detector = extrasFor('detectoru\'', [
  'bipu\' e pentru nebuni. {n1} e altă discuție.',
  'aparatu\' clipeste, sala urlă.',
  'nu găsesc mafia, găsesc mincinoși. {n1}.',
]);
extrasByRole.chitarist = extrasFor('chitaristu\'', [
  'trei corzi, zero informații, un nume: {n1}.',
  'acompaniez orice, mai puțin minciuna lu\' {n1}.',
  'stomacu\' zice {n1} e greu de digerat.',
]);
extrasByRole.bisnitar = extrasFor('bișnițaru\'', [
  'lanțu\' e de unchi, nu de geantă. {n1} are geantă.',
  'conduc formația. {n1} conduce tăcerea.',
  'par cinstit la ureche. {n1} nu.',
]);
extrasByRole.impostor = extrasFor('impostoru\'', [
  'o casetă, un cap. {n1} are două fețe.',
  'eu arăt a artist. {n1} arată a copie.',
  'banda mea e una. A lu\' {n1} e dublă.',
]);
extrasByRole.bataus = extrasFor('bătăușu\'', [
  'am pumni la vedere. {n1} lovește pe tăcute.',
  'sudoare, nu sânge. {n1} e invers.',
  'turneele m-au învățat cine fuge. {n1} fuge.',
]);
extrasByRole.samsar = extrasFor('samsaru\'', [
  'vând locuri. {n1} vinde suflete.',
  'cerneala mea e pe bilet. A lu\' {n1} e pe oameni.',
  'urna e a noastră. {n1} o vrea goală.',
]);
extrasByRole.trombonist = extrasFor('trombonistu\'', [
  'alamă falsă, om adevărat. {n1} e invers.',
  'suflu în alamă. {n1} suflă în alibiuri.',
  'n-am putere noaptea. {n1} are.',
]);
extrasByRole.afon = extrasFor('afonu\'', [
  'pilele sunt reale. Vocea nu. Votați vocea ori votați-mă.',
  'dacă rămân, cânt. {n1} e alternativa civilizată.',
  'sunt fals. {n1} se preface cinstit. Ăla e periculos.',
]);
extrasByRole.pirotehnist = extrasFor('pirotehnistu\'', [
  'carbid de scenă. {n1} e incendiu fără autorizație.',
  'fumu\' meu e de show. Fumu\' lu\' {n1} e de cadavru.',
  'beau, da\' n-aprind oameni. {n1} e treaz și periculos.',
]);
extrasByRole.solist = extrasFor('solistu\'', [
  'preselecția m-a tăiat. Voi tăiați pe {n1}.',
  'imun noaptea la Cartel, nu ziua la {n1}.',
  'cânt singur. {n1} omoară oameni. E diferență.',
]);

const roles = {
  sunetist: {
    info: lines([
      'A doua expertiză: {tinta} iese {rezultat}. Urechea n-a obosit.',
      'Am dat banda lu\' {tinta} înapoi. Tot {rezultat}. Nu e coincidență.',
      '{tinta} la treapta a doua sună {rezultat}. Scrieți de două ori.',
      'Jack-ul n-a mințit: {tinta} → {rezultat}. Gata, n-am a treia ureche.',
    ]),
    lie: lines([
      'Am legat greșit un cablu. Zic totuși că {n1} e curat. Poate.',
      'Mixerul a clipit. {n1} ar fi suspect, dacă nu eram beat.',
      'N-am auzit bine, da\' {n1} nu sună a brigadă. Asta e tot ce vând azi.',
    ]),
    filler: lines([
      'Cine trage de jack iar, îi tai diurna și microfonu\'.',
      'Io stau la mixer și vă aud. Unii cântă, unii mint, unii fac amândouă.',
    ]),
    apara: lines([
      'Mă dați afară pe mine, urechea? Atunci cine vă mai zice {rezultat}?',
      '{acuzator} vrea mixerul mut. Asta e program de noapte, nu de ședință.',
    ]),
  },
  rocker: {
    info: lines([
      'A doua oară: {tinta} trebuia să cadă și n-a căzut. Scutul a ținut.',
      'Am acoperit pe {tinta} și atacul s-a spart. Asta e raport, nu laudă.',
      '{tinta} e viu din cauza lanțului meu. Cine voia altfel, să iasă.',
    ]),
    lie: lines([
      'Zic că am salvat pe {n1}. Ori n-au atacat, ori sunt zeu. Alegeți.',
      'Pletele au oprit ceva. Un cuțit, o chitară, o minciună. Nu jur.',
    ]),
    filler: lines([
      'Nu mă spăl, nu mă protejez pe mine două nopți. Regulament, nu igienă.',
      'Vreau țuică și un om viu dimineața. Voi vreți sânge. Diferență.',
    ]),
    apara: lines([
      '{acuzator} vânează doctoru\'. Vrea noapte fără ușă. Classic.',
      'Dacă pic rockeru\', vă pup fără scut. Țineți minte, {acuzator}.',
    ]),
  },
  grupista: {
    info: lines([
      'L-am ținut pe {tinta} la taclale. N-a ieșit, n-a omorât, n-a cântat.',
      '{tinta} a fost roleblock, cum zic ăștia. Adică n-a putut face treabă.',
      'Am închis ușa pe {tinta}. Dacă e Cartel, bravo mie. Dacă nu, iertați.',
    ]),
    lie: lines([
      'Am vorbit cu cineva. A tăcut ca un miel. Nu zic cu cine, că e mai frumos.',
      'Zic că l-am blocat pe {n1}. Eram obosită. Poate am visat. Poate nu.',
    ]),
    filler: lines([
      'Noaptea vorbesc mai tare. Ziua tot. Asta e meseria, nu vina.',
      'M-au făcut agasantă. Mulțumesc. E jobul. {n1} e problema.',
    ]),
    apara: lines([
      '{acuzator} mă acuză că vorbesc. Păi asta fac. Restu\' omoară.',
      'Dacă plec, nimeni nu mai ține pe nimeni în cabină. Bravo, strategie.',
    ]),
  },
  cenzor: {
    info: lines([
      'Ștampila e pe {n1}. Dublu. Ați auzit? Dublu.',
      'Cenzura a semnat: {n1} iese din program. Fără milă de bufet.',
    ]),
    lie: lines([
      'Am un dosar pe {n1}. E secret. E și comod. E și posibil minciună.',
    ]),
    filler: lines([
      'Un vinovat pe zi, nu doi. Linia partidului, nu a Cartelului.',
      'Eu cânt la urne. {n1} cântă la alibiuri.',
    ]),
    apara: lines([
      '{acuzator} taie cenzura la mijloc de festival. Nelogic, deci vinovat.',
      'Mă votați pe omul cu două voturi? Atunci meritați noaptea.',
    ]),
  },
  paznic: {
    info: lines([
      'A doua pândă: la {tinta} a venit {vizitator}. Nu era curtoazie.',
      'Proces-verbal dublu: {tinta} a avut musafiri {vizitatori}.',
      'Am stat cu bâta la {tinta}. Pași: {vizitatori}. Gata, n-am a treia noapte de minciuni.',
    ]),
    lie: lines([
      'Cabina lu\' {tinta} a fost pustie. Ori e plictisitor, ori ucigașu\' a bătut altundeva.',
      'Niciun pas la {tinta}. Moartea are alte uși. Sau mint ca să dorm.',
    ]),
    filler: lines([
      'Am insomnie, bâta și o listă. Lista începe cu {n1}.',
      'Ușa care nu scârțâie e ușa pe care n-am fost io.',
    ]),
    apara: lines([
      '{acuzator} are gură. Io am proces-verbal. Alegeți hârtia.',
      'Dacă pic paznicu\', rămâneți fără ochi. {acuzator} vrea întuneric.',
    ]),
  },
  detector: {
    info: lines([
      'A doua mirosire: {tinta} e {rezultat}. Nu e glumă de salam.',
      '{tinta} → {rezultat}. Debusolat nu e Cartel, e mai rău. Învățați.',
      'Aparatu\' a țipat la {tinta}: {rezultat}. Scrieți, nu uitați până la vot.',
    ]),
    lie: lines([
      '{n1} e de la Melody. Ori îmi e foame. Salamu\' și nebunia se-aseamănă.',
      '{n1} a ieșit cuminte. Prea cuminte. Detectoru\' a clipit și-a tăcut.',
    ]),
    filler: lines([
      'Eu nu găsesc mafia. Găsesc nebuni. {n1} e pe listă, nu neapărat pe bip.',
      'Melody e aproape. Neon, rom prost, {n1} vesel.',
    ]),
    apara: lines([
      '{acuzator} n-are aparat, are invidie. Io am bip.',
      'Mă dați afară, pierdeți singuru\' om care distinge nebunu\' de mafiot.',
    ]),
  },
  chitarist: {
    info: lines([
      'N-am putere noaptea. Am gura. Gura tot zice {n1}.',
    ]),
    lie: lines([
      'Am visat că {n1} e vinovat. Visul a devenit politică. Așa e la noi în sat.',
    ]),
    filler: lines([
      'Prost de serviciu, da\' văd că {n1} e strâmb.',
      'Nu știu note, știu fețe. Fața lu\' {n1} e falsă.',
    ]),
    apara: lines([
      '{acuzator} dă în chitarist. Ăla fără putere e țapul. Classic de turmă.',
      'Dorm ca un bou. N-am cum omorî. {acuzator} minte ca un solo.',
    ]),
  },
  bisnitar: {
    info: lines([
      'Holurile zic: {n1} e uns. Nu zic cine a zis. Holurile au urechi.',
    ]),
    lie: lines([
      'Zic drept: io sunt {rol}. Cine nu crede, să-mi vadă mâinile goale.',
      'Claim {rol}. Am zis-o. {n1} e problema, nu io.',
    ]),
    filler: lines([
      'Conduc formația. Crimele, dacă tot le căutați, uitați-vă la {n1}.',
      'Lanțu\' e de unchi. Geanta e a lu\' {n1}.',
    ]),
    apara: lines([
      'Șefu\' de scenă nu se dă afară prima zi. {acuzator} e grăbit.',
      'Dacă eram ăla, tăceam. Vorbesc. {acuzator} n-a citit pagina unu.',
    ]),
  },
  impostor: {
    info: lines([
      'Am văzut casetă dublă la {n1}. Două fețe, un zâmbet.',
    ]),
    lie: lines([
      'Sunt {rol}. Copia e {n1}. Ardeți copia, nu originalu\'.',
      'Claim {rol}. Gata. Acum uitați-vă la {n1}.',
    ]),
    filler: lines([
      'Nu eu încurc benzile. {n1} încurcă oamenii.',
      'Casetofonu\' meu e unul. Al lu\' {n1} are două capete.',
    ]),
    apara: lines([
      '{acuzator} zice impostor și înțelege criminal. E lene de dicționar.',
      'Mă face copie. Ironia e că ăla e cuvântul lui, nu fapta mea.',
    ]),
  },
  bataus: {
    info: lines([
      'Dacă e nevoie de mână, am mână. Azi e nevoie de {n1} afară.',
    ]),
    lie: lines([
      'Sunt {rol}. Pumnu\' stă. {n1} nu stă.',
      'Claim {rol}. {n1} are oase de om care lovește pe tăcute.',
    ]),
    filler: lines([
      'Turneele m-au învățat cine fuge cu ochii. {n1}.',
      'Am pumni, n-am vină. {n1} n-are pumni, are vină.',
    ]),
    apara: lines([
      '{acuzator} vrea bătăușul jos ca să rămână el cu pumnu\'.',
      'Sudoare, nu sânge. {acuzator} n-a înțeles diferența de vestiar.',
    ]),
  },
  samsar: {
    info: lines([
      'Biletele nu mint. {n1} mint. Am numărat de două ori.',
    ]),
    lie: lines([
      'Sunt {rol}. Urna e curată. {n1} nu.',
      'Claim {rol}. Cine se joacă cu urnele e {n1}, nu samsaru\'.',
    ]),
    filler: lines([
      'Eu vând locuri. {n1} vinde suflete. Diferență de preț.',
      'Am anulat un loc, nu un om. {n1} anulează oameni.',
    ]),
    apara: lines([
      '{acuzator} zice că-i anulez votu\'. Dacă ți-e frică de vot, ești vinovat.',
      'Cerneala mint când e a lor. A mea e pe bilet.',
    ]),
  },
  trombonist: {
    info: lines([
      'Alama e falsă, omul nu. {n1} e invers, simt io.',
    ]),
    lie: lines([
      'Sunt {rol}. N-am putere noaptea, am gură ziua. Gura zice {n1}.',
      'Claim {rol}. Falsu\' e instrumentul. Falsu\' de om e {n1}.',
    ]),
    filler: lines([
      'Suflu în alamă. {n1} suflă în alibiuri. Se aude diferența.',
      'Ușor de votat, greu de acuzat pe drept. Nu fiți proști cu mine, fiți cu {n1}.',
    ]),
    apara: lines([
      '{acuzator} vrea un fals ușor. Io sunt fals de scenă, nu de noapte.',
      'N-am putere noaptea. Asta e regulament. {acuzator} n-a citit.',
    ]),
  },
  afon: {
    info: lines([
      'O huiduială, vă rog. Ori pe mine, ori pe {n1}. Grăbiți-vă.',
    ]),
    lie: lines([
      'Pilele sunt reale. Vocea nu. Votați vocea. Ori votați-mă.',
    ]),
    filler: lines([
      'Dacă rămân, cânt. Asta e amenințarea. {n1} e alternativa.',
      'Nu mă apărați. Apărarea mă omoară. {n1} se apără prea bine.',
    ]),
    apara: lines([
      'Dacă mă scoateți, am câștigat io. Ăia din culise tot. Voi proști.',
      '{acuzator} mă vrea jos că e ușor. Ușoru\' meu e vocea, nu noaptea.',
    ]),
  },
  pirotehnist: {
    info: lines([
      'Carbid de scenă. {n1} n-a înțeles diferența de autorizație.',
    ]),
    lie: lines([
      'Beau, da\' n-aprind oameni. {n1} e treaz. Treazul e periculos.',
    ]),
    filler: lines([
      'Fumu\' de scenă e al meu. Fumu\' de cadavru e al lu\' {n1}.',
      'Nu stropesc oameni. {n1} se stropește cu alibiuri.',
    ]),
    apara: lines([
      '{acuzator} a auzit pirotehnist și a înțeles piroman. Lene de dicționar.',
      'Scânteia e meserie. Meseria nu e noapte. Noaptea e a lor.',
    ]),
  },
  solist: {
    info: lines([
      'Preselecția m-a tăiat. Echitate: tăiați-l pe {n1}.',
    ]),
    lie: lines([
      'Imun noaptea la Cartel. Ziua, {n1} nu e. Luați-l.',
    ]),
    filler: lines([
      'Cânt singur, omor metafore. {n1} omoară oameni.',
      'Rebutatu\' rămâne. {n1} nu merită refren.',
    ]),
    apara: lines([
      '{acuzator} vrea un solist jos. Solistu\' mort ajută noaptea, nu sala.',
      'Vocea mea e tăiată de comisie, nu de mine pe la cabine.',
    ]),
  },
};

module.exports = {
  T,
  swears,
  general,
  extrasByRole,
  defense,
  roles,
};
