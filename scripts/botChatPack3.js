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

const swears = {
  exclamatii: [
    'Mă lasă', 'Hai gata', 'Serios acum', 'Ei na', 'Ce treabă e asta',
    'Aoleu', 'Bine mă', 'Hai sictir', 'Păi da\'', 'Gata cu teatrul',
    'Futu-i treaba', 'Dă-l încolo', 'Vai de mine', 'Ce căcat', 'Pizdec',
    'Blyat', 'Nahui', 'Suka', 'Bag-o', 'Să-mi bag picioarele',
    'Dă-i pace', 'Futu-ți gura', 'Aoleu bleat', 'Zaebis', 'Huyovo',
    'Doamne sictir', 'Gata bleat', 'Ce rahat', 'Na hui', 'Blya gata',
  ],
  adresari: [
    'mă', 'băi', 'măi', 'băiatule', 'tovarășe',
    'frate', 'soro', 'șmechere', 'artistule', 'campionule',
    'prostule', 'deșteptule', 'puiule', 'nene', 'boss',
    'mă playbackule', 'băi casetofonule', 'mă afonule', 'băi clownule', 'mă durakule',
    'băi turmă', 'mă judecătorule', 'băi martirule', 'mă avocatule', 'băi acuzatule',
    'mă tăcutule', 'băi vorbărețule', 'mă sfântule', 'băi țapule', 'mă mielule',
  ],
  atribute: [
    'degeaba', 'pe față', 'ca proștii', 'fără cap', 'de doi lei',
    'ca la bufet', 'de pomană', 'pe bune', 'ca dracu', 'de râs',
    'ca o oaie', 'de ultima speță', 'pe playback', 'cu gura mare', 'fără probe',
    'ca un teatru', 'de turmă', 'pe scurt', 'ca ieri', 'de rușine',
    'ca la ședință', 'de carton', 'pe tăcute', 'ca un alibi', 'de foame',
    'ca un vot orb', 'de lene', 'pe nervi', 'ca o casetă goală', 'de ajuns',
  ],
};

const general = {
  deschidere: lines([
    'Gata, vorbim. Tăcerea nu ține de cald.',
    'Cine tace azi e suspect. Așa e regula.',
    'Hai cu un nume, nu cu poezie.',
    'Sala e trează? Atunci ziceți ceva folositor.',
    'Io am băut cafeaua. Voi aveți un vinovat?',
    'Nu începem cu „poate”. Începem cu cine.',
    'Dacă iar murim noaptea, e că ziua suntem moi.',
    'Unul dintre voi e prea odihnit. Ăla e problema.',
    'Mă, mai puțini, aceleași minciuni. Hai.',
    'Cine n-a vorbit ieri, azi îl ascult primul.',
    'Tăceți două minute și Cartelu\' își face cruce.',
    'Bună. Avem morți. Avem gură. Folosiți-o.',
    'Io nu mai stau cuminte. Cumințenia omoară.',
    'Zâmbiți? La înmormântare de casete? Hm.',
    'Hai să deosebim prostul de vinovat.',
    'Curentu\' e pornit. Creierele, nu prea.',
  ]),
  acuza: lines([
    '{n1} tace de se aude. Aia e vină, nu rușine.',
    'Io îl simt pe {n1}. Nu-mi trebuie mixer.',
    '{n1} e prea vesel pentru câți am pierdut.',
    'Votez {n1}. Restu\' e zgomot.',
    '{n1} schimbă vorba de fiecare dată. Classic.',
    'Nu-l înghit pe {n1}. Fața lui muncește noaptea.',
    '{n1} n-a întrebat de morți. A întrebat de suc.',
    'Prea curat {n1}. Curatul ăsta e vopsea.',
    '{n1} a zâmbit la bilanț. Io nu zâmbesc la cadavre.',
    'Uitați-vă la {n1}. Dă din cap la tot. Turmă ori șef.',
    '{n1} are alibi de bufet. Bufetu\' nu e martor.',
    'Hai s-o tăiem scurt: {n1} e ăla.',
    '{n1} a zis „noi”. Cine e noi?',
    'Io nu zic mafia. Zic că {n1} arată a mafia. Ajunge.',
    '{n1} tacea când trebuia să țipe.',
    'Prea multe „poate” de la {n1}.',
  ]),
  apara: lines([
    'Lăsați-l pe {n1}. E prea prost pentru Cartel.',
    'Nu {n1}. E ușor, de-aia îl vreți.',
    '{n1} s-a bâlbâit. Cartelu\' recită, nu se bâlbâie.',
    'Io îl țin pe {n1}. Dacă greșesc, e pe capu\' meu.',
    '{n1} a întrebat de morți. Ăia curați întreabă.',
    'Nu-l scoateți pe {n1} din lene.',
    '{n1} plânge urât. Urât e cinstit.',
    '{acuzator} dă în {n1} ca să scape el.',
    'Păi {n1} a vorbit. Ăia răi tac.',
    '{n1} e zgomot. Vinovatul e tăcere.',
    'Nu. {n1} rămâne. Căutați alt țap.',
    '{n1} s-a înroșit. Aia e omenește, nu crimă.',
  ]),
  bocet: lines([
    'Păcat de {mort}. Voi ați uitat deja.',
    '{mort} a căzut. Acum un nume, nu un minut de teatru.',
    'Încă un scaun gol. {mort} nu se întoarce la bis.',
    'Dacă {mort} era vinovat, de ce-a murit noaptea?',
    '{mort} n-are microfon. Voi aveți. Folosiți-l.',
    'Sărmanul {mort}. Noi bem, ăla e rece.',
    '{morti}. Auziți lista? Aia e treaba lor.',
    'Casa se golește. {mort} a plătit biletul.',
    '{mort} e rece. Cineva e cald și minte.',
    'Tăceți un minut pentru {mort}. Gata. Cine?',
    'Azi-noapte {mort}. Azi, dacă tăcem, încă unul.',
    '{mort} era cinstit. Deci ucigașu\' e tot aici.',
  ]),
  haos: lines([
    'Cine a băut sucu\' din culise? Să iasă.',
    'Dacă se stinge lumina, io țip, nu cânt.',
    'Mi-e foame. Foamea nu e Cartel. Tăcerea da.',
    'Cablu\' e încurcat. Ca noi.',
    'După vot, parizer. Promisiune de campanie.',
    'Toaleta e mai periculoasă decât Cartelu\'.',
    'Dacă mai tace cineva, încep un solo. Nu vreți.',
    'Am un nod. E salamu\' ori e sala.',
    'Cine cântă pe nas e vinovat. Stai, ăla sunt io.',
    'Bufetu\' e mai cinstit. Acolo știi ce bei.',
    'S-a rupt un scaun. Nimeni nu-l leagă. Classic.',
    'Pixu\' a dispărut. Fără pix, fără adevăr.',
    'Visam Eurovision. M-am trezit aici. Realism.',
    'Cineva a furat zahărul. Asta e crima zilei.',
    'Irina Loghin ne-ar calma. N-avem caseta.',
    'Mă, s-a topit rujul pe scaun. Cineva a plâns. Ori a mâncat.',
  ]),
  presiune_vot: lines([
    'Gata. {n1} și închidem gura.',
    'Timpul fuge. {n1} jos.',
    'Dacă nu votăm, murim frumos. Io prefer urât: {n1}.',
    'Țineți {lider}. Nu mai fiți originali.',
    '{n1} ori murim. Alegeți.',
    'Cronometru\' urlă. Și io: {n1}.',
    'Huiduială scurtă. {n1}. Apoi noapte.',
    'Egalitatea ne omoară. Spargeți-o pe {n1}.',
    'Nu mai vorbim. Vorbitu\' i-a salvat. {n1}.',
    'Mâna sus. Cine n-are e mort ori e {n1}.',
    'Ultimul refren: {n1} afară.',
    'Se închid urnele. {n1}, gata.',
  ]),
  paranoia: lines([
    'Toți zâmbesc. Zâmbetu\' e armă. Mai ales al lu\' {n1}.',
    'Dacă {n1} e curat, io sunt județeană. Nu sunt.',
    '{n1} are prea multe pauze. Le-am numărat.',
    'Nu mai cred pe nimeni. Mai ales pe {n1}.',
    'Sala e capcană. {n1} ține ușa.',
    'Dacă tace {n1}, e vinovat. Dacă țipă, tot.',
    'Paranoia mea are program: {n1} dimineața, {n1} seara.',
    'Aud pași. Aud casete. Aud vină.',
    'Cineva rescrie banda. Cred că e {n1}.',
    'Simt un microfon în perete. Simt o minciună.',
    '{n1} a zis ieri una, azi alta. Același om.',
    'Socoteala nu iese. Cineva minte de îngheață cablurile.',
  ]),
  agree: lines([
    'Da. {vorbitor} a tăiat-o scurt.',
    'Așa e. {vorbitor} n-a inventat, a arătat.',
    'De acord. Rar zic asta.',
    'Ține-l, {vorbitor}. Turma uită.',
    'Corect. Restu\' e fâșâit.',
    'Da boss. Aia e.',
    'Exact. Nu mai complicați.',
    'Bravo. Azi am auzit ceva cu cap.',
    'Semnez. Ce-a zis {vorbitor} ține.',
    'Da. Gata discuția.',
    '{vorbitor} e semnal. Restu\' e zgomot.',
    'Așa. Io dau din cap, ăla a dat din argumente.',
  ]),
  disagree: lines([
    'Ba nu. Te-ai încurcat.',
    'Prostii. Asta e diversiune.',
    'Nu e așa. Tragi de microfon în gol.',
    'Nu cred. Ești prea grăbit.',
    'Aiurea. Vorbesti ca să te auzi.',
    'Nu ține. Nu e probă, e zgomot.',
    'Ba minciună. Căutați altundeva.',
    'Nu-l votați pe ăla doar că urlă {vorbitor}.',
    'Te înșeli, {vorbitor}.',
    'Nu. Asta e vânătoare, nu ședință.',
    '{vorbitor} arată cu degetu\' ca să nu-l întrebe nimeni.',
    'Nu e {aliat}. Lăsați-l.',
  ]),
  swear_back: lines([
    'Tu pe mine? Curajos de departe.',
    '{vorbitor}, ai gură mare și argumente puține.',
    'Mai zici o dată și te votez din principiu.',
    'Io am venit să cânt, nu să te-ascult.',
    'Înapoi la tine. Și o huiduială.',
    'Nu-mi vorbi de sus. N-ai scenă.',
    'Hai sictir. Nu-s covorul tău.',
    '{vorbitor}, tu cine ești, cenzoru\' de la toaletă?',
    'Ți-a căzut un rahat din gură. L-ai numit argument.',
    'Pe mine? {inj}. Cute.',
    'Zi-mi iar, să-ți număr dinții cu microfonu\'.',
    'Îți dau dreptate la o chestie: ești {inj}.',
  ]),
  react_swear: lines([
    'A început cu înjurături. Semn că n-are argumente.',
    '{vorbitor} înjură. Ăia curați explică.',
    'Frumos vocabular. Acum zi un nume.',
    'Sala a devenit toaletă. Mulțumim.',
    'Lasă-l să se răcească. Căldura e de la vină.',
    'Da, {inj}. Acum un nume, nu fum.',
    'Cine înjură primul n-are probe.',
    'Gata, ne-am descărcat. Acum vot.',
    'Înjurătura nu e probă. E zgomot.',
    '{vorbitor} are nervi. Nervii mint.',
    'Io râd. Te crezi judecător.',
    'Dicționar de Cartel, nu de ședință.',
  ]),
  defend_other: lines([
    'Lăsați-l pe {aliat}. E de-al nostru.',
    'Nu {aliat}. Dacă-l scoatem, rămânem proști.',
    'Io îl apăr pe {aliat}. Gata.',
    '{aliat} a vorbit. Ăia răi tac.',
    '{vorbitor} trage de {aliat} ca să scape.',
    '{aliat} n-are față de noapte. Are față de foame.',
    'Nu dați în {aliat}. Căutați-l pe ăla care tace.',
    'Dacă {aliat} era Cartel, tăcea.',
    '{aliat} plânge urât. Urât e cinstit.',
    'Lasă-l. {n1} e altă discuție.',
    'Diversiune. Nu {aliat}.',
    '{aliat} e zgomot. Vinovatul e tăcere.',
  ]),
  short: lines([
    'da', 'ok', 'nu', 'hmm', 'ce',
    'serios', 'vot', 'gata', 'poate', 'hai',
    'taceti', 'io tac', 'da boss', 'ba nu', 'ok mă',
    'bis', 'urnă', 'egal nu', 'gazoasă', 'pix',
    'da da', 'nu nu', 'mă da', 'hai gata', 'scurt',
    'votez {n1}', '{n1}', '{n1} afara', 'nu {n1}',
    'da {vorbitor}', 'lasati-l',
  ]),
  question: lines([
    '{n1}, unde-ai fost noaptea? Scurt.',
    'Cine l-a văzut pe {n1}? Să iasă.',
    '{n1}, tu cânti ori minți?',
    'De ce taci, {n1}?',
    '{vorbitor}, tu ce-ai făcut noaptea?',
    'Cine votează {n1} din cap, cine din turmă?',
    '{n1}, ai dormit ori ai umblat?',
    'Cine e {rol} de-adevăratelea? Că s-au anunțat doi.',
    '{aliat}, tu ce zici? Io nu mai înțeleg.',
    '{n1}, de ce nu-l aperi pe {n2}?',
    'Păi și tu, {vorbitor}? Ai zis și-ai fugit?',
    '{n1}, ești {rol} ori te prefaci?',
  ]),
  scold: lines([
    'Gata cu {inj}. Zi un nume.',
    'Nu e toaletă, e scenă. Calmați-vă.',
    'Destul. {inj} nu e argument.',
    '{vorbitor}, lasă înjurăturile.',
    'Un pic de cap. Avem morți.',
    'Nu vă mai scuipați. Ăia râd în culise.',
    'Argumente, nu vocabular.',
    'Gata teatrul. Votul.',
    '{vorbitor}, ești artist, nu portar.',
    'Un minut de liniște. Apoi un nume.',
    'Dacă mai înjurați, votez la întâmplare.',
    'Avem {n1} de discutat, nu dicționarul.',
  ]),
};

const defense = {
  generic: lines([
    'Lăsați-l pe {tinta}. E prea ușor.',
    '{tinta} se apără urât. Urât e cinstit.',
    'Nu-l scoateți pe {tinta} din lene.',
    'Io îl țin pe {tinta}. Pe capu\' meu.',
    '{tinta} e zgomot. Vinovatul tace.',
    'Turma vrea sânge ieftin. Nu fiți ieftini.',
    '{acuzator} l-a băgat pe {tinta} ca să scape.',
    'Dacă-l scoatem pe {tinta}, râd ăia în culise.',
    '{n1} e mai suspect decât {tinta}.',
    'Un ultim cuvânt nu e vină. E că mai respiră.',
    '{tinta} a vorbit. Cartelu\' lasă turma să vorbească.',
    'Nu. {tinta} rămâne.',
  ]),
  self: lines([
    'Pe mine? Am omorât note, nu oameni.',
    'Mă huiduiți că e ușor. Ușoru\' nu e dreptate.',
    'Dacă eram Cartel, tăceam. Vorbesc.',
    'N-am alibi frumos. Am somn prost.',
    '{acuzator} are nevoie de un țap. Nu sunt io.',
    'Am frică. Frică e permisă. Crima nu.',
    'Dacă mă scoateți, rămâne vinovatul. Și râde.',
    'Mă apărez urât că n-am text scris.',
    'Turma s-a oprit pe mine. Turma a greșit și ieri.',
    'Cine tace lângă mine e mai interesant.',
    'Sunt {eu}. Asta e tot.',
    '{acuzator}, zi-mi ce-am făcut noaptea. Nu poți.',
  ]),
  attack: lines([
    '{tinta}, gata teatrul. Zi unde-ai fost.',
    'Te aperi prea frumos. Frumos e suspect.',
    'Nu te cred, {tinta}.',
    'Plânsu\' tău se aude a bandă.',
    'Tăceai când trebuia să țipi. Acum țipi. Târziu.',
    'Alibi de bufet. Bufetu\' e beat.',
    'Huiduială pe {tinta}. Nu mai stați.',
    '{tinta} n-a plâns la morți. Plânge la vot.',
    'Reciți. Recitatul e Cartel.',
    '{tinta} se uită la ușă. Semn.',
    'Lăsați-l să vorbească. Apoi-l scoateți.',
    '{inj} {tinta}, ai față de noapte.',
  ]),
  roles: {},
};

function roleDefense(who, extras) {
  return lines([
    `Sunt ${who}. N-am omorât. Am meserie.`,
    `Dacă mă scoateți, pierdeți un ${who}. Ăia aplaudă.`,
    `{acuzator} vrea ${who} jos. E ușor. E greșit.`,
    `N-am fost la cabine. Am fost la treaba mea.`,
    `Luați-mă și rămâne vinovatul. Bravo.`,
    `{n1} e altă discuție. Io sunt ${who}.`,
    ...extras,
  ]);
}

defense.roles = {
  sunetist: roleDefense('Sunetistu\'', [
    'Mixerul nu omoară. Urechea nu e cuțit.',
    'Am zis ce-am auzit. Asta e tot.',
  ]),
  rocker: roleDefense('Rockerul', [
    'Am stat în ușă, nu în gâtul cuiva.',
    'Dacă pic, rămâneți goi noaptea.',
  ]),
  grupista: roleDefense('Grupista', [
    'Coru\' nu omoară. Coru\' aude.',
    'Criminalii cântă singuri noaptea. Io nu.',
  ]),
  cenzor: roleDefense('Cenzorul', [
    'Votu\' meu e greu. Gura voastră e ușoară.',
    'Cenzura taie ziua, nu noaptea.',
  ]),
  paznic: roleDefense('Paznicul', [
    'Am pândit uși, nu gâturi.',
    'Ușa n-a mințit. Nici io.',
  ]),
  detector: roleDefense('Detectorul', [
    'Bip nu înseamnă cuțit.',
    'Aparatu\' e pentru nebuni, nu pentru crime.',
  ]),
  chitarist: roleDefense('Chitaristul', [
    'O coardă, zero cadavre.',
    'N-am informație. Am somn. Ajunge.',
  ]),
  bisnitar: roleDefense('Bișnițaru\'', [
    'Conduc formația, nu noaptea.',
    'Lanțu\' e de festival, nu de gât.',
  ]),
  impostor: roleDefense('Impostoru\'', [
    'O casetă, un cap. Meserie, nu crimă.',
    'N-am încurcat oameni. Am încurcat benzi.',
  ]),
  bataus: roleDefense('Bătăușu\'', [
    'Am pumni. N-am noapte.',
    'Sudoare, nu sânge.',
  ]),
  samsar: roleDefense('Samsaru\'', [
    'Vând locuri, nu vieți.',
    'Am anulat un loc, nu un om.',
  ]),
  trombonist: roleDefense('Trombonistu\'', [
    'Alamă falsă, om adevărat.',
    'N-am putere noaptea. Asta e regulament.',
  ]),
  afon: roleDefense('Afonu\'', [
    'Dacă mă scoateți, am câștigat io. Gândiți-vă.',
    'Cânt fals. Nu omor.',
  ]),
  pirotehnist: roleDefense('Pirotehnistu\'', [
    'Aprind scenă, nu oameni.',
    'Carbid de show, nu de cabină.',
  ]),
  solist: roleDefense('Solistu\'', [
    'Cânt singur. Omor metafore. Nu oameni.',
    'Cartelu\' nu mă poate lua noaptea. Voi mă puteți lua degeaba.',
  ]),
};

const extrasByRole = {
  sunetist: [
    'Cablu\' nu minte. Oamenii da.',
    'Io am auzit. Voi ați visat.',
    'Nu strigați în microfon.',
    '{n1} e zgomot. Mixerul tace când e cinstit.',
    'Dacă pic eu, rămâneți surzi.',
  ],
  rocker: [
    'Scutul e greu. Gura voastră e ușoară.',
    'Am ținut ușa, nu gâtul.',
    'Dacă pic, rămâneți goi noaptea.',
    '{n1} vrea sânge. Io vreau un om viu dimineața.',
    'Pletele nu mint. {n1} da.',
  ],
  grupista: [
    'Eu vorbesc. Ăia omoară. E diferență.',
    'Am ținut pe cineva în loc. Asta e meseria.',
    '{n1} cântă singur noaptea. Io nu.',
    'Coru\' aude. Folosiți-l.',
    'Nu sunt agasantă. Sunt utilă. {n1} e problema.',
  ],
  cenzor: [
    'Două voturi, o conștiință. {n1}.',
    'Ștampila nu e cuțit.',
    'Un vinovat pe zi. Nu doi.',
    'Eu cânt la urne. {n1} cântă la alibiuri.',
    'Se aprobă huiduiala. Se respinge mila.',
  ],
  paznic: [
    'Am pândit. {n1} s-a plimbat.',
    'Bâta nu minte.',
    'Ușa care nu scârțâie e alta.',
    'Am insomnie și o listă. Lista zice {n1}.',
    'Dacă pic, rămâneți orbi.',
  ],
  detector: [
    'Eu găsesc nebuni, nu mafia. Învățați.',
    'Bip nu e cuțit.',
    '{n1} e pe listă. Nu neapărat pe aparat.',
    'Dacă nu mă credeți, rămâneți cu bănuieli.',
    'Aparatu\' clipeste. Sala urlă.',
  ],
  chitarist: [
    'Trei corzi, zero informații, un nume: {n1}.',
    'Io zic {n1} că așa simt.',
    'N-am solo noaptea. Am gură ziua.',
    'Prost de serviciu, da\' văd că {n1} e strâmb.',
    'Acompaniez orice, mai puțin minciuna.',
  ],
  bisnitar: [
    'Conduc formația. {n1} conduce tăcerea.',
    'Lanțu\' e de unchi, nu de geantă.',
    'Par cinstit la ureche. {n1} nu.',
    'Dacă tot căutați șefu\', uitați-vă la {n1}.',
    'Sacou e show. Show-ul nu e cadavru.',
  ],
  impostor: [
    'O casetă, un cap. {n1} are două fețe.',
    'Eu arăt a artist. {n1} arată a copie.',
    'N-am încurcat oameni. Am încurcat benzi.',
    'Banda mea e una.',
    '{n1} e copia. Ardeți copia.',
  ],
  bataus: [
    'Am pumni la vedere. {n1} lovește pe tăcute.',
    'Sudoare, nu sânge.',
    'Cine fuge cu ochii e {n1}.',
    'Pumnu\' stă în buzunar noaptea.',
    '{n1} n-are mușchi. Are vină.',
  ],
  samsar: [
    'Vând locuri. {n1} vinde suflete.',
    'Am anulat un loc, nu un om.',
    'Urna e a noastră. {n1} o vrea goală.',
    'Cerneala mea e pe bilet.',
    'Biletele nu mint. {n1} da.',
  ],
  trombonist: [
    'Alamă falsă, om adevărat.',
    'N-am putere noaptea. {n1} are.',
    'Suflu în alamă. {n1} suflă în alibiuri.',
    'Ușor de votat. Greu de acuzat pe drept.',
    'Falsu\' e instrumentul, nu noaptea.',
  ],
  afon: [
    'Dacă rămân, cânt. Asta e amenințarea.',
    'Pilele sunt reale. Vocea nu. Votați vocea.',
    'Nu mă apărați. Apărarea mă omoară.',
    'Sunt fals. {n1} se preface cinstit. Ăla e periculos.',
    'O huiduială, vă rog. Ori pe mine, ori pe {n1}.',
  ],
  pirotehnist: [
    'Aprind scenă, nu oameni.',
    'Fumu\' meu e de show. Al lu\' {n1} e de cadavru.',
    'Beau. Da. N-aprind oameni.',
    '{n1} e incendiu fără autorizație.',
    'Carbid de scenă, nu de cabină.',
  ],
  solist: [
    'Cânt singur. {n1} omoară oameni.',
    'Preselecția m-a tăiat. Tăiați-l pe {n1}.',
    'Cartelu\' nu mă poate lua noaptea. Pe {n1} da.',
    'Rebutatu\' rămâne. {n1} nu merită refren.',
    'Omor metafore. Nu oameni.',
  ],
};

const roles = {
  sunetist: {
    info: lines([
      '{tinta} iese {rezultat}. Urechea n-a obosit.',
      'A doua oară: {tinta} → {rezultat}. Nu e coincidență.',
    ]),
    lie: lines([
      'Am legat greșit un cablu. Zic că {n1} e curat. Poate.',
      '{n1} nu sună a brigadă. Asta vând azi.',
    ]),
    filler: lines([
      'Cine trage de jack, îi tai diurna.',
      'Unii cântă. Unii mint. Unii fac amândouă.',
    ]),
    apara: lines([
      'Mă dați afară pe ureche? Atunci cine vă mai zice adevăru\'?',
      '{acuzator} vrea mixerul mut.',
    ]),
  },
  rocker: {
    info: lines([
      '{tinta} trebuia să cadă. N-a căzut. Scutul a ținut.',
      'Am acoperit pe {tinta}. Atacu\' s-a spart.',
    ]),
    lie: lines([
      'Zic că am salvat pe {n1}. Ori n-au atacat, ori sunt zeu.',
    ]),
    filler: lines([
      'Vreau un om viu dimineața. Voi vreți sânge.',
      'Nu mă protejez pe mine două nopți. Regulament.',
    ]),
    apara: lines([
      '{acuzator} vânează doctoru\'. Vrea noapte fără ușă.',
      'Dacă pic, vă pup fără scut.',
    ]),
  },
  grupista: {
    info: lines([
      'L-am ținut pe {tinta}. N-a ieșit, n-a omorât.',
      '{tinta} n-a putut face treabă. Am vorbit eu.',
    ]),
    lie: lines([
      'Am vorbit cu cineva. A tăcut ca un miel. Nu zic cu cine.',
    ]),
    filler: lines([
      'Noaptea vorbesc mai tare. Asta e meseria.',
      '{n1} e problema. Io sunt zgomotul util.',
    ]),
    apara: lines([
      '{acuzator} mă acuză că vorbesc. Păi asta fac.',
      'Dacă plec, nimeni nu mai ține pe nimeni în cabină.',
    ]),
  },
  cenzor: {
    info: lines([
      'Ștampila e pe {n1}. Dublu.',
    ]),
    lie: lines([
      'Am un dosar pe {n1}. E secret. E și comod.',
    ]),
    filler: lines([
      'Un vinovat pe zi, nu doi.',
      'Eu cânt la urne. {n1} la alibiuri.',
    ]),
    apara: lines([
      'Mă votați pe omul cu două voturi? Meritați noaptea.',
      '{acuzator} taie cenzura. Nelogic.',
    ]),
  },
  paznic: {
    info: lines([
      'La {tinta} a venit {vizitator}. Nu era curtoazie.',
      'Am pândit {tinta}. Musafiri: {vizitatori}.',
    ]),
    lie: lines([
      'Cabina lu\' {tinta} a fost pustie. Moartea are alte uși.',
    ]),
    filler: lines([
      'Am insomnie, bâta și o listă.',
      'Ușa care nu scârțâie e alta.',
    ]),
    apara: lines([
      '{acuzator} are gură. Io am proces-verbal.',
      'Dacă pic, rămâneți fără ochi.',
    ]),
  },
  detector: {
    info: lines([
      '{tinta} e {rezultat}. Nu e glumă.',
      '{tinta} → {rezultat}. Debusolat nu e Cartel. E mai rău.',
    ]),
    lie: lines([
      '{n1} e de la Melody. Ori îmi e foame.',
    ]),
    filler: lines([
      'Eu găsesc nebuni, nu mafia.',
      '{n1} e pe listă. Nu neapărat pe bip.',
    ]),
    apara: lines([
      '{acuzator} n-are aparat, are invidie.',
      'Mă dați afară, rămâneți cu bănuieli.',
    ]),
  },
  chitarist: {
    info: lines([
      'N-am putere noaptea. Gura tot zice {n1}.',
    ]),
    lie: lines([
      'Am visat că {n1} e vinovat. Visul e politică acum.',
    ]),
    filler: lines([
      'Prost de serviciu, da\' {n1} e strâmb.',
      'Trei corzi, un nume: {n1}.',
    ]),
    apara: lines([
      '{acuzator} dă în chitarist. Classic. Ăla fără putere e țapul.',
      'Dorm ca un bou. N-am cum omorî.',
    ]),
  },
  bisnitar: {
    info: lines(['Holurile zic: {n1} e uns.']),
    lie: lines(['Zic drept: io sunt {rol}. {n1} e problema.']),
    filler: lines(['Conduc formația. {n1} conduce tăcerea.']),
    apara: lines(['Dacă eram ăla, tăceam. Vorbesc.']),
  },
  impostor: {
    info: lines(['Am văzut casetă dublă la {n1}.']),
    lie: lines(['Sunt {rol}. Copia e {n1}.']),
    filler: lines(['O casetă, un cap. {n1} are două fețe.']),
    apara: lines(['{acuzator} zice impostor și înțelege criminal. E lene.']),
  },
  bataus: {
    info: lines(['Azi e nevoie de {n1} afară, nu de pumnii mei.']),
    lie: lines(['Sunt {rol}. Pumnu\' stă. {n1} nu.']),
    filler: lines(['Sudoare, nu sânge. {n1} e invers.']),
    apara: lines(['{acuzator} vrea bătăușul jos. E ușor. E greșit.']),
  },
  samsar: {
    info: lines(['Biletele nu mint. {n1} da.']),
    lie: lines(['Sunt {rol}. Urna e curată. {n1} nu.']),
    filler: lines(['Vând locuri. {n1} vinde suflete.']),
    apara: lines(['Dacă ți-e frică de vot, ești vinovat.']),
  },
  trombonist: {
    info: lines(['Alama e falsă, omul nu. {n1} e invers.']),
    lie: lines(['Sunt {rol}. N-am putere noaptea. Gura zice {n1}.']),
    filler: lines(['Suflu în alamă. {n1} suflă în alibiuri.']),
    apara: lines(['{acuzator} vrea un fals ușor. Io sunt fals de scenă.']),
  },
  afon: {
    info: lines(['O huiduială, vă rog. Ori pe mine, ori pe {n1}.']),
    lie: lines(['Pilele sunt reale. Vocea nu. Votați vocea.']),
    filler: lines(['Dacă rămân, cânt. {n1} e alternativa.']),
    apara: lines(['Dacă mă scoateți, am câștigat io. Gândiți-vă.']),
  },
  pirotehnist: {
    info: lines(['Carbid de scenă. {n1} n-a înțeles.']),
    lie: lines(['Beau. Da. N-aprind oameni. {n1} e treaz.']),
    filler: lines(['Fumu\' meu e de show. Al lu\' {n1} e de cadavru.']),
    apara: lines(['{acuzator} a auzit pirotehnist și a înțeles piroman.']),
  },
  solist: {
    info: lines(['Preselecția m-a tăiat. Tăiați-l pe {n1}.']),
    lie: lines(['Imun noaptea la Cartel. Ziua, {n1} nu e.']),
    filler: lines(['Cânt singur. {n1} omoară oameni.']),
    apara: lines(['{acuzator} vrea un solist jos. Asta ajută noaptea, nu sala.']),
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
