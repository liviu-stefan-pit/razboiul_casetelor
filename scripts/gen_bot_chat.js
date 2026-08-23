'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'config', 'bot_chat');

const pack2 = require('./botChatPack2');
const pack3 = require('./botChatPack3');

function writeJson(rel, data) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`);
}

const swears = {
  exclamatii: [
    'Ba bleat', 'Blyat', 'Cyka bleat', 'Suka blyat', 'Pizdec', 'Pizdet',
    'Na hui', 'Nahui', 'Futu-i', 'Futu-ți dumnezeii', 'Futu-i muma-n cot',
    'Futu-i morții', 'Doamne-suka', 'Aoleu bleat', 'Vai de capu meu',
    'Mă-n căcat', 'În pula mea', 'Bag pula', 'Să-mi bag picioarele',
    'Ei na hui', 'Davai blyat', 'Zaebis', 'Huyovo', 'Yob tvoiu mat',
    'Blya', 'Pizda mă-sii', 'Ce căcat', 'Ce pizdec', 'Hai sictir',
    'Sictir', 'Dă-l în mortii lui', 'Du-te-n pula', 'Du-te-n pizda mă-tii',
    'Ce pula mea', 'Pe mă-ta', 'Mă-sa', 'Pe bune bleat', 'E-nebunie',
    'Tvoi mat', 'Idi nahui', 'Să te fut', 'Muie', 'Căcat',
    'Să-mi bag pula', 'În pizda mă-sii', 'Futu-ți gura', 'Dă-l naibii',
    'Vai de pula mea', 'Aoleu pizdec',
  ],
  adresari: [
    'mă cyka', 'băi prostu\' dracu\'', 'băi dobitocule', 'mă ebanatule',
    'mă durakule', 'băi căcaciosule', 'mă nătărăule', 'băi boule',
    'mă prostule', 'băi idiotule', 'băi pizda mă-tii', 'mă golanule',
    'băi șmechere', 'mă băiatule', 'băi tovarășe', 'mă nene',
    'băi frate', 'mă soro', 'băi puiule', 'mă animalule',
    'băi lichea', 'mă pungașule', 'băi playbackistule', 'mă banditule',
    'băi canalie', 'mă ticălosule', 'băi scursule', 'mă parazitule',
    'băi trântorule', 'mă papagalule', 'băi clownule', 'mă kretinule',
    'băi deșteptule', 'mă campionule', 'băi sucitule', 'mă leșinatule',
    'băi afonule', 'mă bisnițarule', 'băi tovarășa', 'mă puișorule',
  ],
  atribute: [
    'nahui', 'de doi lei', 'de căcat', 'de rahat', 'de pizda',
    'la hui', 'în pula', 'ca un bou', 'ca o capră', 'degeaba',
    'de pomană', 'ca dracu', 'ca naiba', 'de doi bani', 'de trei lei',
    'ca pula', 'în halu\' ăsta', 'fără creier', 'cu capu\' gol',
    'ca un ebanat', 'de kkt', 'de doamne-ajută', 'de râsul lumii',
    'de rușinea festivalului', 'pe față', 'pe față bleat', 'până-n mă-sa',
    'până la os', 'de căcat curat', 'de doi lei și-o gogoașă',
    'de trei ruble', 'ca la colhoz', 'ca la Melody', 'de doi corbi',
    'cu creieru\' pe pauză', 'cu banda invers', 'pe playback',
    'cu muie cu tot', 'de ultima speță', 'ca un durak',
  ],
};

swears.exclamatii.push(
  'Hui s nim', 'Ebanat', 'Naher', 'Blyatish', 'Pizdec total',
  'Futu-ți neamul', 'Dă-l în praznic', 'Vai de mine bleat', 'Ce naiba',
  'Să-mi bag tălpile', 'Du-te-n colhoz', 'Mă-n priză', 'Aoleu nahui',
  'Pizdec de festival', 'Suka de treabă', 'Blya ce jale', 'Futu-i scena',
  'Dă-i în playback', 'Ce rahat e ăsta', 'Bag mitingul', 'Să te ia dracu',
  'Yob tvoyu', 'Cyka nahui', 'Pizda festivalului', 'Mă doare-n pix',
  'Futu-ți caseta', 'Dă-l în magnetofon', 'Ce kkt', 'Sictir bleat',
  'Na hui sala', 'Pizdec uscat', 'Blyat de dimineață', 'Futu-i microfonu',
  'Dă-i în județeană', 'Vai de scena mea', 'Mă-n Cico', 'Ei na',
  'Zaebis de tot', 'Huyovo rău', 'Doamne-bleat', 'Să-mi bag diurna',
  'Futu-ți pletele', 'Dă-l în bufet', 'Ce căcat de vot', 'Pizdec liniștit',
  'Blya tovarăși', 'Nahui cu totu', 'Suka de noapte', 'Futu-i cenzura',
);
swears.adresari.push(
  'mă sucitule', 'băi casetofonule', 'mă playbackule', 'băi nechezolule',
  'mă parizerule', 'băi magnetofonule', 'mă diurnă', 'băi județeană',
  'mă cico stricat', 'băi plete goale', 'mă microfon mort', 'băi bandă ruptă',
  'mă colhoznicule', 'băi rublă falsă', 'mă șușă', 'băi scenă goală',
  'mă bufetule', 'băi gazoasă caldă', 'mă salam uscat', 'băi pix bic',
  'mă tovarăș beat', 'băi artist de carton', 'mă voce de lemn', 'băi corzi false',
  'mă mixer mut', 'băi jack rupt', 'mă scaun scârțâit', 'băi casetă goală',
  'mă durak de scenă', 'băi cyka de hol', 'mă ebanat de vestiar', 'băi kretin de urnă',
  'mă pui de cartel', 'băi miel de brigadă', 'mă afonule dragă', 'băi solist rebutat',
  'mă paznic adormit', 'băi rocker spălat', 'mă grupistă tăcută', 'băi cenzor beat',
);
swears.atribute.push(
  'de trei kkt', 'ca la șușă', 'de doi nechezoli', 'ca un jack rupt',
  'de casetă goală', 'ca la toaletă', 'de scenă udă', 'ca un vot anulat',
  'de diurnă tăiată', 'ca la județeană beată', 'de microfon mort', 'ca o bandă invers',
  'de plete ude', 'ca un Cico cald', 'de gazoasă plată', 'ca un parizer vechi',
  'de rublă ruptă', 'ca un colhoz noaptea', 'de pix fără pastă', 'ca o huiduială slabă',
  'de playback umed', 'ca un mixer beat', 'de cabină goală', 'ca o ușă care scârțâie',
  'de lanț de plastic', 'ca un bilet fals', 'de trombon spart', 'ca o ștampilă ștearsă',
  'de carbid ud', 'ca un solist tăiat', 'de voce de lemn', 'ca o chitară cu o coardă',
  'de noapte lungă', 'ca un paznic beat', 'de dimineață urâtă', 'ca un festival fără curent',
  'de ultimă casetă', 'ca un refren furat', 'de huiduială cinstită', 'ca un bis nedorit',
);

function T(t, need) {
  return need && need.length ? { t, need } : { t };
}

const general = {
  deschidere: [
    T('{inj}, io m-am trezit și deja îmi vine să dau cu microfonu-n perete.'),
    T('Băi oameni, cine-a tras de curent azi-noapte, că io n-am închis un ochi.'),
    T('No, tătă lumea tace. Așa începe ședința de demascare, nu festivalu\''),
    T('Păi da\' voi ați văzut ce s-a întâmplat ori stați ca proștii la bufet?'),
    T('Io zic să vorbim, că dacă tăcem ne mănâncă Cartelu\' pe pâine.'),
    T('Mă, miroase a casetă arsă în sală. Cineva a făcut treabă noaptea.'),
    T('Hai că n-avem toată ziua, se taie curentu\' la două și rămânem proști.'),
    T('Aoleu, iar ședință. Da\' io am venit să cânt, nu să dau oameni afară.'),
    T('{inj}, cineva dintre noi cântă playback și se preface cinstit.'),
    T('Io beu nechezol și mă uit la voi. Unu\' minte, sigur minte.'),
    T('Fraților, hai să nu ne facem de râs în fața județenei.'),
    T('Sandu, nu Sandu... mă, oricum. Cineva e vinovat, simt io.'),
    T('Tăceți că aud militsia pe hol. Ori vorbim noi, ori vorbesc ăia.'),
    T('No, hai frumos, fiecare zice ce știe, nu ce-a visat.'),
    T('Io am o bănuială de azi-dimineață și dacă n-o zic îmi plesnește capu\''),
    T('Băi, sala e plină de vinovați și de proști. Hai să-i deosebim.'),
  ],
  acuza: [
    T('{inj}, {n1} are față de om care vinde casete la colț. Io îl simt.', ['n1']),
    T('Io zic {n1}. De ce? Așa simt io, mă manâncă-n ceafă când vorbește.', ['n1']),
    T('Băi da\' {n1} și {n2} se apără unul pe altul de dimineață. Ori îs frați, ori îs de la Cartel.', ['n1', 'n2']),
    T('{n1}, tu de ce taci, {inj}? Cine tace-n ședința asta are ceva de ascuns.', ['n1']),
    T('Uitați-vă la {n1}. Prea dă din cap la refren. Încearcă să ascundă ceva.', ['n1']),
    T('Io pe {n1} nu-l înghit. Are sacou cu pernițe, clar e din Cartelul Playback.', ['n1']),
    T('{n1} s-a uitat de trei ori la ceas. Ce e, tovarășe, se taie curentu\' la bloc?', ['n1']),
    T('Mă, {n1} a cântat playback până și la proba de sunet. Nu mă păcăliți voi pe mine.', ['n1']),
    T('Da\' {n1} de ce nu zice nimic de {n2}? Apără pe cine trebuie, ași e?', ['n1', 'n2']),
    T('Votez {n1} și gata. M-am săturat de teatrul ăsta de amatori.', ['n1']),
    T('{inj} {n1}, tu miroși a tutun ieftin și benzină. Ce-ai făcut noaptea, mă?', ['n1']),
    T('Nu {n2}, băiatule, uită-te la {n1}. Ăla e șeful, ăla râde pe sub mustață.', ['n1', 'n2']),
    T('Io l-aș da afară pe {n1} numai pentru fața aia de bisnițar.', ['n1']),
    T('{n1} a luat diurnă dublă și acum tace. Așa fac ăștia de la Cartel.', ['n1']),
    T('Băi, {n1} a fost prea liniștit când a murit lumea. Asta nu e omenie, e tactică.', ['n1']),
    T('Păi {n1} a zis azi-noapte că se duce după siguranțe. Siguranțe, auzi.', ['n1']),
    T('Măi ardeleni, {n1} nu e de-al nostru. Vorbește prea frumos ca să fie cinstit.', ['n1']),
    T('{n1} și {n2} s-au uitat unul la altul când a căzut primul. Io am văzut.', ['n1', 'n2']),
    T('Dă-l încolo pe {n1}, ăsta cântă de când s-a trezit numai ca să nu-l întrebăm.', ['n1']),
    T('Hai s-o tăiem scurt: {n1} e vinovat, restu\' sunt zgomot de fond.', ['n1']),
    T('No, {n1}, dacă ești curat, zi-ne unde-ai fost azi-noapte. Exact.', ['n1']),
    T('Io nu zic că {n1} e mafia. Io zic că arată a mafia și-mi ajunge.', ['n1']),
  ],
  apara: [
    T('Lăsați-l pe {n1}, e curat ca lacrima. Vă uitați aiurea, {inj}.', ['n1']),
    T('Nu dați în {n1}, că ăla nici nu știe unde e butonu\' de Pause/Play.', ['n1']),
    T('{n1} a fost cu mine la bufet. Ori bea și el Cico stricat, ori e nevinovat.', ['n1']),
    T('Băi, {n1} plânge de-adevăratelea. Cartelu\' nu plânge, Cartelu\' rânjește.', ['n1']),
    T('Io îl apăr pe {n1}. Dacă-l scoatem, rămânem proști și ăia râd în culise.', ['n1']),
    T('{acuzator} dă în {n1} ca să scape pielea lui. Ați observat, nu?', ['acuzator', 'n1']),
    T('Mă, nu fiți capre. {n1} n-are față de criminal, are față de om care a ratat o notă.', ['n1']),
    T('Păi dacă {n1} era Cartel, de ce-ar fi vorbit atâta? Ăia tac și votează.', ['n1']),
    T('Lăsați-l, {inj}, {n1} e de-al nostru. Simt io, nu-mi trebuie mixer.', ['n1']),
    T('Nu-l votăm pe {n1}. Asta e diversiune de la județeană, clar.', ['n1']),
    T('{n1} e cuminte. Prea cuminte. Da\' cuminte nu înseamnă vinovat, băi proștilor.', ['n1']),
    T('Apăr pe {n1} și dacă greșesc îmi tai pletele. Așa, ați auzit.', ['n1']),
    T('Băi {acuzator}, ți-e frică de {n1} că te-a prins cu mâța-n sac.', ['acuzator', 'n1']),
    T('Oameni buni, {n1} a cântat la rece toată noaptea, are bătături, nu cadavre.', ['n1']),
    T('Da\' voi sunteți nebuni? {n1} abia vorbește românește de emoție, nu de vină.', ['n1']),
    T('Io zic nu. {n1} rămâne. Căutați-l pe ăla care tace și zâmbește.', ['n1']),
  ],
  bocet: [
    T('Păcat de {mort}, avea o voce de bariton... și o geacă frumoasă de blugi.', ['mort']),
    T('{inj}, {mort} a rămas fără bandă la casetofon exact când era soloul mai frumos.', ['mort']),
    T('Încă o victimă a playback-ului mecanic. Până când, tovarăși? {mort} n-o mai cântă.', ['mort']),
    T('I s-a tăiat microfonu\' definitiv lu\' {mort}. Dumnezeu să-l ierte și pe cenzor să-l ierte și el.', ['mort']),
    T('Azi-noapte a picat {mort}. Io am plâns, da\' am și numărat cine n-a plâns.', ['mort']),
    T('{morti}... auziți? Așa se golește festivalu\'. Cineva dintre noi lucrează.', ['morti']),
    T('Sărmanul {mort}. Noi bem gazoasă, ăla e rece. Și voi tot tăceți.', ['mort']),
    T('Băi, {mort} n-a făcut nimănui nimic. Asta e treabă de Cartel, nu de accident.', ['mort']),
    T('Mă, când a căzut {mort}, {n1} a zâmbit. Io am văzut, nu sunt beat... nu foarte.', ['mort', 'n1']),
    T('Aoleu {mort}. Casa de Cultură rămâne fără un scaun și cu un vinovat în plus.', ['mort']),
    T('No, {mort} s-a dus. Hai să nu-l urmăm ca oile. Cineva trebuie dat afară azi.', ['mort']),
    T('{mort} era cinstit, simt io. Deci ucigașu\' e tot printre noi, {inj}.', ['mort']),
    T('I-au luat caseta lu\' {mort} și i-au luat și viața. Asta nu e muzică, e crimă.', ['mort']),
    T('Tăceți un minut pentru {mort}. Gata minutul. Acum ziceți cine.', ['mort']),
    T('Dacă {mort} a murit, înseamnă că cineva a câștigat noaptea. Nu noi.', ['mort']),
    T('{inj} ce treabă e asta, {mort} jos și noi ne certăm pe suc la plic.', ['mort']),
  ],
  haos: [
    T('Cine a băut toată gazoasa din culise? Să iasă la rampă.'),
    T('Dacă se taie iar curentu\', io mă duc să bag nechezolu\' la încălzit.'),
    T('Iar s-a încurcat cablu\' de la microfon... ce organizare de șușă.'),
    T('Se dă parizer la bufet după vot ori stăm degeaba aici?'),
    T('Asta nu e festival, e ședință de demascare în toată regula.'),
    T('Cine a lăsat magnetofonu\' pe pauză? Se aude un fâșâit ciudat.'),
    T('Io am bătături la degete și voi mă întrebați de mafia. Mă lăsați?'),
    T('Mai bine chemăm Miliția și terminăm festivalu\' mai devreme.'),
    T('Nu trageți în pianist, a băut și el un Cico stricat.'),
    T('Mă, mi-e foame. Da\' dacă zic că mi-e foame, ziceți că sunt Cartel. Taci, foame.'),
    T('Azi-noapte am visat că cântam la Eurovision. M-am trezit în Botoșani. {inj}.'),
    T('Cineva a furat pixu\' BIC cu care derulam casetele. Asta e crimă, nu omoru\''),
    T('Io zic să punem o Irina Loghin și să ne calmează nervii.'),
    T('Băi, toaleta de la Casa de Cultură e mai periculoasă decât Cartelu\''),
    T('Dacă mai tace cineva, încep să cânt eu. Și nu vreți asta, credeți-mă.'),
    T('No, în Ardeal la noi se bea și se votează. Aici numai se votează. Slab.'),
    T('Am un nod în gât. Ori e emoție, ori e salamul de azi-dimineață.'),
    T('Cine cântă pe nas ăla e vinovat. Stai, ăla sunt io. Scuze.'),
    T('Mă, s-a topit rujul pe scaun. Asta da indiciu. Cineva a stat și a plâns... ori a sărutat.'),
    T('Întrebare sinceră: după festival mai prindem autobuzu\' spre târg?'),
  ],
  presiune_vot: [
    T('Hai că se termină timpul. Votez {n1} și n-am chef de discuții.', ['n1']),
    T('{inj}, duceți-l pe {n1} jos de pe scenă, că ne mănâncă noaptea iar.', ['n1']),
    T('Ultima șansă: {n1} sau {n2}. Io mă duc pe {n1}, e mai suspect.', ['n1', 'n2']),
    T('Nu vă mai frecați pe la butoane. {lider} are cele mai multe, hai după ăla.', ['lider']),
    T('Băi, dacă nu votăm pe cineva, noaptea vine cu toporu\'. {n1}, gata.', ['n1']),
    T('Timpul fuge ca banda când e stricată. {n1} afară, restu\' cântăm.'),
    T('Io m-am hotărât: {n1}. Cine nu votează e laș ori e coleg cu ăla.', ['n1']),
    T('Hai, tovarăși, o huiduială sănătoasă pe {n1} și ne vedem la bufet.', ['n1']),
    T('Se închide urnele, cum zice cenzoru\'. {n1} e alegerea mea, {inj}.', ['n1']),
    T('Nu mai schimbați votu\' ca pe casete. Țineți-l pe {lider}.', ['lider']),
    T('{n1} trebuie să plece AZI. Mâine poate fi târziu și fără microfon.', ['n1']),
    T('Mă, votați odată. {n2} e momeală, {n1} e treaba serioasă.', ['n1', 'n2']),
    T('Dacă iese egal, rămânem toți și murim frumos. Așa că {n1}, dați-i.'),
    T('No, gata vorba. Mâna sus pe {n1}. Cine n-are mână e mort ori e mafia.', ['n1']),
    T('Ultimul refren: {n1} e vinovat. Bis. Bis. Afară.', ['n1']),
    T('Cronometru\' urlă. Io url și io: {n1} jos.', ['n1']),
  ],
  paranoia: [
    T('Văd umbre. Văd playback. Văd pe {n1} cum se preface om.', ['n1']),
    T('Cineva dintre noi cântă pe buze. Io aud banda, nu vocea.'),
    T('{inj}, parcă toți îs vinovați. Asta e, am înnebunit ori am dreptate.'),
    T('Mă uit la {n1} și {n2} și nu știu pe cine să urăsc prima dată.', ['n1', 'n2']),
    T('Azi-noapte a bătut cineva la ușa mea. Ori a fost Grupista, ori am visat, ori amândouă.'),
    T('Dacă {n1} e curat, atunci io sunt Ceaușescu. Și nu sunt.', ['n1']),
    T('Paranoia mea are nume: {n1}. Și o voce. Și un lanț de aur, parol.', ['n1']),
    T('Nu mai cred pe nimeni. Nici pe mine. Mai ales pe {n1}.', ['n1']),
    T('Băi, ăsta nu e festival, e capcană. Și {n1} ține ușa.', ['n1']),
    T('Am numărat morții, am numărat vorbele, nu iese socoteala. Cineva minte de îngheață cablurile.'),
    T('Dacă tace {n1}, e vinovat. Dacă vorbește {n2}, e vinovat. Io sunt obosit.', ['n1', 'n2']),
    T('Mă, s-a pus cenzura pe noi. Ori Cartelu\'. Ori amândouă, {inj}.'),
    T('Simt un microfon ascuns. Simt un cuțit. Simt că {n1} râde.', ['n1']),
    T('De ce zâmbește {n1}? Oamenii cinstiți nu zâmbesc la înmormântare de casete.', ['n1']),
    T('Io unul nu mai dorm. Paznicu\' doarme, Cartelu\' nu. Alegeți.'),
    T('Azi câștigă ăla care minte mai frumos. Deci nu io. Deci {n1}.', ['n1']),
    T('Mă, dacă {n1} e curat, atunci sala e Vatican. Nu e.', ['n1']),
    T('Aud pași. Aud casete. Aud pe {n1} cum înghite aer.', ['n1']),
    T('Noaptea e lungă, ziua e scurtă, {n1} e prea vesel.', ['n1']),
    T('Cineva a schimbat banda. Cineva a schimbat fața. {n1}.', ['n1']),
  ],
  agree: [
    T('De acord cu {vorbitor}. A zis-o mai bine decât mine.', ['vorbitor']),
    T('Așa e, {vorbitor}. Ține-l, nu-l slăbi.', ['vorbitor']),
    T('Corect. {vorbitor} are dreptate, io doar dau din cap.', ['vorbitor']),
    T('Da, boss. Ce-a zis {vorbitor}, aia e.', ['vorbitor']),
    T('Și io zic la fel. {vorbitor} n-a inventat, a văzut.', ['vorbitor']),
    T('Exact. Nu mai complicați, {vorbitor} a tăiat nodu\'.', ['vorbitor']),
    T('Bravo, {vorbitor}. Rareori aud ceva cu cap azi.', ['vorbitor']),
    T('Da frate, {vorbitor} a nimerit-o. Restu\' e zgomot.', ['vorbitor']),
    T('Tine-l. {vorbitor} a pus degetu\' unde trebuie.', ['vorbitor']),
    T('De acord. Dacă {vorbitor} minte, mint și mixeru\'.', ['vorbitor']),
    T('Așa-i. Io semnez ce-a zis {vorbitor}.', ['vorbitor']),
    T('Da. Scurt: {vorbitor} are dreptate, gata.', ['vorbitor']),
  ],
  disagree: [
    T('Ba nu, {vorbitor}. Te-ai încurcat ca o bandă invers.', ['vorbitor']),
    T('Prostii, {vorbitor}. Asta e diversiune de bufet.', ['vorbitor']),
    T('Nu e așa. {vorbitor} trage de microfon în gol.', ['vorbitor']),
    T('Hai sictir cu teoria lu\' {vorbitor}. Nu ține.', ['vorbitor']),
    T('Nu-l votați pe ăla. {vorbitor} vrea să scape pielea lui.', ['vorbitor']),
    T('Aiurea. {vorbitor} vorbește ca să se audă, nu ca să aibă dreptate.', ['vorbitor']),
    T('Nu cred. {vorbitor} e prea grăbit, grăbitu\' e vinovat.', ['vorbitor']),
    T('Ba minciună. {aliat} n-are treabă, căutați altundeva.', ['vorbitor', 'aliat']),
    T('Nu țineți ce zice {vorbitor}. E zgomot, nu probă.', ['vorbitor']),
    T('Te înșeli, {vorbitor}. Io am stat lângă {aliat}, e curat.', ['vorbitor', 'aliat']),
    T('Nu e el. {vorbitor} arată cu degetu\' ca să nu-l întrebe nimeni.', ['vorbitor']),
    T('Ba nu. Asta e ședință, nu vânătoare de {aliat}.', ['aliat']),
  ],
  swear_back: [
    T('{inj} {vorbitor}, tu pe mine? Io îți arăt playback-ul pe față.', ['vorbitor']),
    T('Zi-mi iar, {vorbitor}, să-ți număr dinții cu microfonu\'.', ['vorbitor']),
    T('{vorbitor}, {inj}. Ai gură mare și creier de casetă goală.', ['vorbitor']),
    T('Înapoi la tine, {vorbitor}. {inj} și-o huiduială.', ['vorbitor']),
    T('Mă, {vorbitor}, {inj}. Nu-mi vorbi mie de sus, că n-ai scenă.', ['vorbitor']),
    T('{inj}. {vorbitor} a deschis gura și a căzut un rahat.', ['vorbitor']),
    T('Hai sictir, {vorbitor}. Io nu-s covorul tău de la bufet.', ['vorbitor']),
    T('{vorbitor} {inj}. Mai zici o dată și te votez din principiu.', ['vorbitor']),
    T('Pe mine? {inj}. {vorbitor} e curajos când e departe.', ['vorbitor']),
    T('Futu-ți gura, {vorbitor}. Io am venit să cânt, nu să te-ascult.', ['vorbitor']),
    T('{inj} da\' tu cine ești, {vorbitor}? Cenzoru\' de la toaletă?', ['vorbitor']),
    T('Îți dau dreptate la o chestie, {vorbitor}: ești {inj}.', ['vorbitor']),
  ],
  react_swear: [
    T('Aoleu, {vorbitor} a început cu {inj}. Semn că n-are argumente.', ['vorbitor']),
    T('{vorbitor} înjură. Ăia curați explică. Notați-vă.', ['vorbitor']),
    T('Frumos vocabular, {vorbitor}. Cartelu\' are dicționar?', ['vorbitor']),
    T('Dacă {vorbitor} înjură așa, e fie beat, fie vinovat. Ori amândouă.', ['vorbitor']),
    T('{inj}, sala a devenit toaletă. Mulțumim, {vorbitor}.', ['vorbitor']),
    T('Îl las pe {vorbitor} să se răcească. Căldura e de la vină.', ['vorbitor']),
    T('Da, {vorbitor}, {inj}. Acum zi și un nume, nu doar fum.', ['vorbitor']),
    T('Cine înjură primul e {vorbitor}. Cine minte, tot ăla.', ['vorbitor']),
    T('Hai că ne-am descărcat. Acum vot, nu {inj}.', []),
    T('{vorbitor} are nervi. Nervii mint noaptea, ziua se văd.', ['vorbitor']),
    T('Înjurătura lu\' {vorbitor} nu e probă. E zgomot de fond.', ['vorbitor']),
    T('Io râd. {vorbitor} {inj} și se crede judecător.', ['vorbitor']),
  ],
  defend_other: [
    T('Lăsați-l pe {aliat}. E de-al nostru, simt io, nu-mi trebuie mixer.', ['aliat']),
    T('{aliat} e curat. {vorbitor} trage de el ca să scape.', ['aliat', 'vorbitor']),
    T('Nu {aliat}. Dacă-l scoatem, rămânem proști.', ['aliat']),
    T('Io îl apăr pe {aliat}. Dacă greșesc, îmi tai pletele.', ['aliat']),
    T('{aliat} a fost cu mine la bufet. Ori bem amândoi, ori e nevinovat.', ['aliat']),
    T('Băi, {aliat} plânge de-adevăratelea. Cartelu\' nu plânge.', ['aliat']),
    T('Nu dați în {aliat}, {inj}. Căutați-l pe ăla care tace.', ['aliat']),
    T('{vorbitor} dă în {aliat} ca la manual. Prea frumos ca să fie cinstit.', ['vorbitor', 'aliat']),
    T('{aliat} n-are față de criminal, are față de om care a ratat o notă.', ['aliat']),
    T('Păi dacă {aliat} era Cartel, de ce-ar fi vorbit? Ăia tac.', ['aliat']),
    T('Lasă-l pe {aliat}. Diversiune de județeană, clar.', ['aliat']),
    T('Io zic nu. {aliat} rămâne. {n1} e altă discuție.', ['aliat', 'n1']),
  ],
  short: [
    T('da'),
    T('ok'),
    T('votez {n1}', ['n1']),
    T('{n1}', ['n1']),
    T('{inj}'),
    T('hmm'),
    T('nu'),
    T('{n1} afara', ['n1']),
    T('da {vorbitor}', ['vorbitor']),
    T('lasati-l pe {aliat}', ['aliat']),
    T('ce'),
    T('serios'),
    T('{n1} e ăla', ['n1']),
    T('taceti'),
    T('vot'),
    T('{inj} {n1}', ['n1']),
    T('nu {n1}', ['n1']),
    T('poate'),
    T('io tac'),
    T('gata'),
  ],
  question: [
    T('{n1}, unde-ai fost azi-noapte? Exact, nu poezie.', ['n1']),
    T('{vorbitor}, tu de ce taci acum? Ai zis și-ai fugit?', ['vorbitor']),
    T('Cine l-a văzut pe {n1} la cabină? Să iasă la rampă.', ['n1']),
    T('{n1}, ești {rol} ori te prefaci? Zi o dată.', ['n1', 'rol']),
    T('De ce {n1} și {n2} se uită unul la altul? Ce-aveți?', ['n1', 'n2']),
    T('{aliat}, tu ce zici? Că io nu mai înțeleg sala.', ['aliat']),
    T('Cine votează {n1} din convingere și cine din turmă?', ['n1']),
    T('{n1}, ai dormit? Ori ai umblat? Răspuns scurt.', ['n1']),
    T('Păi și {vorbitor}? Tu ce-ai făcut noaptea, mă?', ['vorbitor']),
    T('Cine e {rol} de-adevăratelea? Că s-au anunțat doi.', ['rol']),
    T('{n1}, de ce nu-l aperi pe {n2}? Frică ori tactică?', ['n1', 'n2']),
    T('Mă, {n1}, tu cânti ori minți? Alege una.', ['n1']),
  ],
  scold: [
    T('Gata cu {inj}. Vorbiți ca oamenii, că avem morți.'),
    T('{vorbitor}, lasă înjurăturile. Zi un nume sau taci.', ['vorbitor']),
    T('Nu e toaletă, e scenă. {vorbitor}, calmează-te.', ['vorbitor']),
    T('Destul. Dacă mai înjurați, votez la întâmplare și meritați.'),
    T('Băi, un pic de cap. {inj} nu e argument.', []),
    T('{vorbitor}, ești artist, nu portar. Vorbește frumos ori deloc.', ['vorbitor']),
    T('Tăceți cu rahaturile. Avem {n1} de discutat, nu vocabularul.', ['n1']),
    T('Io nu stau la ședință de piețe. Argumente, {vorbitor}.', ['vorbitor']),
    T('Gata, {inj}. Acum votul, nu teatrul.'),
    T('Lăsați-l pe {vorbitor} să se răcească. Restu\', la treabă.', ['vorbitor']),
    T('Nu vă mai scuipați. Cartelu\' râde în culise.'),
    T('Un minut de liniște. Apoi {n1} sau altcineva, dar cu cap.', ['n1']),
  ],
};

general.deschidere.push(
  T('Mă, iar am visat curent tăiat. Asta e, începem.'),
  T('Bună dimineața, criminalilor. Glumesc. Ori nu.'),
  T('Cine are cafea, cine are vină. Eu am doar gură.'),
  T('Hai, treziți-vă, că noaptea n-a fost pauză.'),
);
general.acuza.push(
  T('{n1} a zâmbit la bilanț. Io nu zâmbesc la cadavre.', ['n1']),
  T('Prea curat {n1}. Curatul ăsta e vopsea.', ['n1']),
  T('Io îl țin minte pe {n1} de ieri. A tăcut atunci, tace și azi.', ['n1']),
);
general.haos.push(
  T('Cineva a furat zahărul de la nechezol. Asta e crima zilei.'),
  T('Dacă se stinge iar lumina, io cânt. Amenințare reală.'),
  T('Am un nod. Ori e emoție, ori e parizerul de ieri.'),
);

function roleFile(info, lie, filler, apara) {
  return { info, lie, filler, apara };
}

const roles = {};

function padRole(id, data, extras) {
  const all = [...data.info, ...data.lie, ...data.filler, ...data.apara];
  let i = 0;
  while (all.length + data.filler.length - [...data.info, ...data.lie, ...data.filler, ...data.apara].length < 0) {
    /* keep eslint quiet */
    break;
  }
  while (countTemplates(data) < 40) {
    data.filler.push(T(extras[i % extras.length]));
    i += 1;
    if (i > 80) break;
  }
  return data;
}

roles.sunetist = roleFile(
  [
    T('{inj}, l-am pipăit pe {tinta} azi-noapte și iese {rezultat}. Nu-mi bag io picioarele degeaba.', ['tinta', 'rezultat']),
    T('Fraților, io va zic sincer: {tinta} e {rezultat}. Mixerul nu minte, oamenii mint.', ['tinta', 'rezultat']),
    T('Am ascultat banda lu\' {tinta}. Verdict: {rezultat}. Cine zice altfel n-are urechi.', ['tinta', 'rezultat']),
    T('Sunetistul raportează: {tinta} → {rezultat}. Scrieți-vă, că io nu repet.', ['tinta', 'rezultat']),
    T('Noaptea trecută am fost la {tinta}. {rezultat}, ași. Acum faceți ce vreți.', ['tinta', 'rezultat']),
    T('{tinta} la mixer sună {rezultat}. Dacă-l votați degeaba, nu mă mai ascultați a doua oară.', ['tinta', 'rezultat']),
    T('Io sunt ăla de la cabluri. {tinta} e {rezultat}, restu\' e zgomot.', ['tinta', 'rezultat']),
    T('Am pus caseta lu\' {tinta} pe treaptă. Iese {rezultat}. Gata expertiza.', ['tinta', 'rezultat']),
  ],
  [
    T('Am verificat io pe {n1}. Pare cinstit, prea cinstit. Da\' nu zic mai mult.', ['n1']),
    T('Mixerul a fost beat. Zice că {n1} e suspect. Poate e, poate am legat greșit cablu\'.', ['n1']),
    T('Între noi: {n1} mi-a ieșit playback. Nu jur, da\' a ieșit.', ['n1']),
    T('N-am auzit bine, da\' {n1} nu sună a om de-al nostru.', ['n1']),
    T('Zic și io o prostie: {n1} e curat. Sau nu. Am uitat să dau pe play.', ['n1']),
  ],
  [
    T('Cablurile astea hârâie. Ca și mincinoșii din sală.'),
    T('Nu strigați în microfon, că io sunt surd, nu prost.'),
    T('Dacă mai trage cineva de jack, îi tai diurna.'),
    T('Io stau la mixer și vă aud pe toți. Unii cântă, unii mint.'),
  ],
  [
    T('{acuzator}, tu pe mine mă bagi la zgomot? Io sunt urechea festivalului, nu Cartelu\'.', ['acuzator']),
    T('Mă acuzați pe mine, sunetistu\'? Atunci cine vă mai spune cine e {rezultat}? Gândiți.', ['rezultat']),
    T('Dacă mă dați afară, rămâneți orbi și surzi. Bravo, {acuzator}.', ['acuzator']),
  ],
);

roles.rocker = roleFile(
  [
    T('Azi-noapte am ținut scutu\' pe {tinta}. Și a ținut, {inj}. Cineva a vrut să-l stingă.', ['tinta']),
    T('Rockerul raportează: {tinta} trebuia să moară și n-a murit. Mulțumiți pletelor.', ['tinta']),
    T('L-am acoperit pe {tinta}. Atacu\' a venit și s-a spart de mine. Asta e informație, nu laudă.', ['tinta']),
    T('{tinta} e viu din cauza mea. Gândiți-vă cine voia să nu fie.', ['tinta']),
    T('Scutul a mers. {tinta} a scăpat. Cartelu\' s-a enervat, simt io mirosu\' de lanț.', ['tinta']),
    T('Am salvat pe {tinta} azi-noapte. Dacă-l mai acuzați, mă oftic și-l las data viitoare.', ['tinta']),
  ],
  [
    T('Am stat pe {n1} și n-a pățit nimic. Ori n-au atacat acolo, ori sunt zeu.', ['n1']),
    T('Zic că am salvat pe cineva. Nu zic pe cine. Vă place misterul, nu?'),
    T('Pletele mele au oprit un cuțit. Sau o chitară. Nu mai știu, eram beat.'),
  ],
  [
    T('Nu mă pot spăla două zile la rând, nu mă pot proteja două nopți pe mine. Regulament de rocker.'),
    T('Cineva vrea sânge. Io vreau țuică și un om viu dimineața.'),
    T('Dacă mă blochează Grupista, muriți ca proștii. Țineți-o minte.'),
    T('Am bătături, am plete, am o treabă. Nu mă întrebați de partitură.'),
    T('No, în vestiar miroase a spirt și a frică. Frica nu e a mea.'),
  ],
  [
    T('{acuzator} dă în mine, doctoru\'. Vrea să moară lumea, ași e?', ['acuzator']),
    T('Mă votați pe mine, rockeru\'? Atunci noaptea viitoare vă pup. Fără scut.', ['acuzator']),
    T('Io salvez oameni, {acuzator} îi vânează cu gura. Alegeți.', ['acuzator']),
    T('Dacă pic eu, nu mai are cine să țină ușa. Gândiți, {inj}.'),
  ],
);

roles.grupista = roleFile(
  [
    T('Azi-noapte am stat la taclale cu {tinta}. N-a mai făcut el treabă, garantez.', ['tinta']),
    T('L-am blocat pe {tinta}. Dacă a murit cineva, nu e din cauza lu\' ăla. Sau ba, dacă ăla e nevinovat.', ['tinta']),
    T('{tinta} a fost cu mine toată noaptea. Nu-mi mulțumiți, mi-a fost și mie silă.', ['tinta']),
    T('Grupista raportează: {tinta} n-a putut să iasă din cabină. Am vorbit de fuste și de crime.', ['tinta']),
    T('Am închis ușa pe {tinta}. Dacă ăla e Cartel, am făcut bine. Dacă nu, iertați-mă.', ['tinta']),
    T('{inj}, {tinta} a fost roleblock, cum zic ăștia deștepți. Adică n-a putut omorî pe nimeni.', ['tinta']),
  ],
  [
    T('Am vorbit cu cineva. Nu zic cu cine. A tăcut frumos, ca un miel.'),
    T('Zic că l-am blocat pe {n1}. Poate l-am blocat, poate am visat. Eram obosită.', ['n1']),
    T('N-am blocat pe nimeni important. Sau am blocat exact pe cine trebuia. Haha.'),
  ],
  [
    T('Nu vă uitați așa, io doar vorbesc. Noaptea vorbesc mai tare.'),
    T('Dacă mă țineți în viață, țin și io pe cineva în loc. Asta e târgul.'),
    T('Am voce, am picioare, am o listă. Nu e lista voastră.'),
    T('Cineva m-a făcut agasantă. Mulțumesc, e jobul meu.'),
    T('În Ardeal la noi se stă la masă până cade ăla. Aici se stă în cabină.'),
  ],
  [
    T('{acuzator}, tu mă acuzi pe mine că vorbesc? Păi asta fac, {inj}.', ['acuzator']),
    T('Dacă plec io, nimeni nu mai ține Cartelu\' pe loc. Bravo, {acuzator}, strategie de geniu.', ['acuzator']),
    T('Io nu omor, io enervez. {acuzator} n-a înțeles diferența.', ['acuzator']),
  ],
);

roles.cenzor = roleFile(
  [
    T('Votul meu contează dublu. Țineți minte când vă uitați la {n1}.', ['n1']),
    T('Cenzura zice: {n1} iese din program. Am semnat, am ștampilat.', ['n1']),
  ],
  [
    T('Am un dosar pe {n1}. Nu vi-l arăt. E secret de județeană.', ['n1']),
  ],
  [
    T('Tovarăși, păstrați linia partidului: un vinovat pe zi, nu doi.'),
    T('Eu nu cânt noaptea. Eu cânt la urne. Și cânt tare.'),
    T('Dacă egalați, rămâneți toți. Eu nu accept egal la huiduială.'),
    T('Cenzoru\' e treaz. Cartelu\' speră că dorm. Nu dorm.'),
    T('Am ștampilă, am nervi, am două voturi. Folosiți-mă ca lumea.'),
    T('Nu-mi place playback-ul. Nu-mi place tăcerea. Nu-mi place {n1}.', ['n1']),
    T('Județeana mă întreabă cine e vinovat. Io zic {n1} și semnez.', ['n1']),
    T('Un vot de-al meu face cât două guri. {n1}, te-am numărat de două ori.', ['n1']),
    T('Nu sunt doctor, nu sunt mixer. Sunt birou. Și biroul zice afară cu {n1}.', ['n1']),
    T('Se aprobă huiduiala pe {n1}. Se respinge mila.', ['n1']),
  ],
  [
    T('{acuzator} vrea să taie cenzura. Asta e linie dușmană, tovarăși.', ['acuzator']),
    T('Mă votați pe mine, omul cu două voturi? Atunci meritați noaptea.', ['acuzator']),
    T('Dosarul meu e curat. Al lu\' {acuzator} nu. Simt miros de tuș și de minciună.', ['acuzator']),
    T('Cenzoru\' nu se dă afară la mijlocul festivalului. E nelogic, e {acuzator}.', ['acuzator']),
  ],
);

roles.paznic = roleFile(
  [
    T('Am pândit cabina lu\' {tinta}. Au bătut la ușă: {vizitatori}. Notați-vă.', ['tinta', 'vizitatori']),
    T('{tinta} a avut musafir: {vizitator}. Noaptea nu se fac vizite de curtoazie.', ['tinta', 'vizitator']),
    T('Paznicu\' raportează: la {tinta} a venit {vizitator}. Ăla n-avea treabă acolo.', ['tinta', 'vizitator']),
    T('Am stat cu bâta la {tinta}. Vizitatori: {vizitatori}. Gata procesu\'-verbal.', ['tinta', 'vizitatori']),
    T('Cine a fost la {tinta}? {vizitatori}. Cine minte că n-a fost, e prost ori e vinovat.', ['tinta', 'vizitatori']),
    T('{inj}, {vizitator} s-a plimbat la {tinta} azi-noapte. Io nu dorm, ăla nu e înger.', ['tinta', 'vizitator']),
  ],
  [
    T('Am păzit pe {tinta} și n-a venit nimeni. Ori e plictisitor, ori ucigașu\' a fost altundeva.', ['tinta']),
    T('Cabina lu\' {tinta} a rămas pustie. Asta e și o veste, nu numai tăcere.', ['tinta']),
    T('Niciun pas la {tinta}. Deci moartea a bătut la altă ușă.', ['tinta']),
  ],
  [
    T('Am insomnie și bâta. Voi aveți vinovați. Târg corect.'),
    T('Nu mă întrebați ce-am visat. N-am visat. Am pândit.'),
    T('Ușa care nu scârțâie e ușa pe care n-am fost io.'),
    T('Casa de Cultură are un paznic. Are și morți. Paznicu\' e treaz, morții nu.'),
  ],
  [
    T('{acuzator} zice că mint. Io am proces-verbal. El are gură.', ['acuzator']),
    T('Dacă pic paznicu\', rămâneți fără ochi. {acuzator} vrea întuneric, ași e?', ['acuzator']),
    T('Bâta mea nu minte. {acuzator} minte. Alegeți unealta.', ['acuzator']),
  ],
);

roles.detector = roleFile(
  [
    T('L-am mirosit pe {tinta}: {rezultat}. Detectoru\' nu e de geantă, e de nebuni.', ['tinta', 'rezultat']),
    T('{tinta} iese {rezultat}. Dacă e de la Melody, nu e neapărat Cartel, e mai rău.', ['tinta', 'rezultat']),
    T('Raport: {tinta} → {rezultat}. Debusolații cântă singuri și omoară singuri.', ['tinta', 'rezultat']),
    T('Am pus detectoru\' pe {tinta}. {rezultat}. Scrieți, nu uitați.', ['tinta', 'rezultat']),
    T('{inj}, {tinta} are aer de {rezultat}. Nu e glumă de bufet.', ['tinta', 'rezultat']),
    T('Nu e mafia, e altceva: {tinta} e {rezultat}. Nu confundați, băi proștilor.', ['tinta', 'rezultat']),
  ],
  [
    T('Zic că {n1} e de la Melody. Sau îmi e foame și îl confund cu salamu\'.', ['n1']),
    T('{n1} mi-a ieșit cuminte. Prea cuminte. Detectoru\' a clipit, da\' n-a țipat.', ['n1']),
    T('N-am înțeles aparatu\'. {n1} e... ceva. Nu Cartel, nu om. Ceva.', ['n1']),
  ],
  [
    T('Eu nu găsesc mafia. Eu găsesc nebuni. E o diferență, învățați-o.'),
    T('Afonu\', pirotehnistu\', solistu\' — ăștia îs prada mea, nu bisnițarii.'),
    T('Dacă mă ascultați, nu votați aiurea. Dacă nu, vă meritați focul.'),
    T('Aparatul ăsta hârâie când e debusolat lângă mine. Acum hârâie? Ascultați.'),
    T('Melody e aproape. Simt neon și rom prost.'),
  ],
  [
    T('{acuzator} n-are detector, are invidie. Io am bip.', ['acuzator']),
    T('Mă dați afară, pierdeți singuru\' om care distinge nebunu\' de mafiot.', ['acuzator']),
    T('Detectoru\' e cinstit. {acuzator} e zgomot.', ['acuzator']),
  ],
);

roles.chitarist = roleFile(
  [
    T('Io n-am putere noaptea. Am gura ziua. Și gura zice {n1}.', ['n1']),
  ],
  [
    T('Am visat că {n1} e vinovat. Visul meu e politică publică acum.', ['n1']),
  ],
  [
    T('Io zic {n1}. De ce? {inj}, așa simt io, mă mănâncă-n ceafă.', ['n1']),
    T('Băi da\' {n1} și {n2} se apără unul pe altul. Ori îs frați, ori îs Cartel.', ['n1', 'n2']),
    T('Chitarist de acompaniament, adică prost de serviciu. Da\' și prostu\' vede că {n1} e strâmb.', ['n1']),
    T('Nu știu note, știu fețe. Fața lu\' {n1} e o notă falsă.', ['n1']),
    T('Mie îmi place să dau vina. Azi dau pe {n1}. Mâine vedem.', ['n1']),
    T('Dacă toți tăcem, câștigă ăia. Deci io țip: {n1}!', ['n1']),
    T('Am trei corzi și zero informații. Corzile zic {n1}.', ['n1']),
    T('{n1} m-a privit urât la bufet. Asta e probe, în sat la noi.', ['n1']),
    T('Votez cu stomacu\'. Stomacu\' zice {n1} e greu de digerat.', ['n1']),
    T('Nu sunt mixer, sunt chitară. Chitara arată spre {n1}.', ['n1']),
    T('Păi {n1} a râs când a căzut omul. Cine râde la înmormântare e de-al lor.', ['n1']),
    T('{n2} e prea palid, {n1} e prea vesel. Veselul pică azi.', ['n1', 'n2']),
    T('Io unul mă satur de diplomație. {n1} afară, cântăm mai departe.', ['n1']),
    T('Acompaniez orice, mai puțin minciuna lu\' {n1}.', ['n1']),
  ],
  [
    T('{acuzator} dă în chitarist. Classic. Ăla care n-are putere e țapul.', ['acuzator']),
    T('Io n-am omorât pe nimeni, n-am cum, dorm ca un bou. {acuzator} minte.', ['acuzator']),
    T('Dacă mă scoateți, pierdeți un vot cinstit. Felicitări, {acuzator}.', ['acuzator']),
  ],
);

const mafiaFiller = (who) => [
  T(`Io, ${who}, zic că ${'{n1}'} e de vină. Simt lanțul, da' nu al meu. Al lui.`, ['n1']),
  T('Cartelu\'? Ce Cartel, băi? Io cânt. {n1} nu cântă, {n1} calculează.', ['n1']),
  T('{inj}, hai s-o lăsăm pe {n1}, că ăla tace de se aude banda lui.', ['n1']),
  T('Nu fiți proști, {n1} e prea curat ca să fie curat.', ['n1']),
  T('Io am dormit. {n1} n-a dormit. Oamenii care n-au dormit au treabă.', ['n1']),
];

const mafiaClaim = [
  T('Zic drept: io sunt {rol}. Cine nu crede, să vină să-mi vadă mâinile.', ['rol']),
  T('Claim: {rol}. Gata, am zis-o, n-am de ce să mint, {inj}.', ['rol']),
  T('Fraților, io fac treaba de {rol}. {n1} e problema, nu io.', ['rol', 'n1']),
  T('Da, sunt {rol}. Vreți raport, vi-l dau. Vreți sânge, luați-l pe {n1}.', ['rol', 'n1']),
];

const mafiaApara = [
  T('{acuzator} dă în mine ca să nu dăm în el. Manual de Cartel, pagina unu. Stai, nu sunt Cartel.', ['acuzator']),
  T('Dacă eram ăla rău, tăceam. Io vorbesc. {acuzator} n-a înțeles psihologia.', ['acuzator']),
  T('Mă, {acuzator}, ți-e frică de votu\' meu, nu de vina mea.', ['acuzator']),
];

roles.bisnitar = roleFile(
  [
    T('Am auzit io pe holuri: {n1} e uns. Nu zic de unde am auzit.', ['n1']),
  ],
  mafiaClaim,
  mafiaFiller('bișnițaru\'').concat([
    T('Lanțu\' meu e de la un unchi, nu de la geantă. {n1} are geantă, luați-l.', ['n1']),
    T('Eu par cinstit la mixer. Asta e, am voce curată. {n1} n-are.', ['n1']),
    T('Conduc formația, nu crimele. Crimele le conduce {n1}, se vede.', ['n1']),
    T('Dacă tot căutați șefu\', uitați-vă la {n1}, nu la mine. Io sunt artist.', ['n1']),
  ]),
  mafiaApara.concat([T('Șefu\' de scenă nu se dă afară prima zi. {acuzator} e grăbit, grăbitu\' e vinovat.', ['acuzator'])]),
);

roles.impostor = roleFile(
  [
    T('Am văzut io o casetă dublă la {n1}. Două fețe, un om.', ['n1']),
  ],
  mafiaClaim,
  mafiaFiller('impostoru\'').concat([
    T('Nu eu încurc benzile. {n1} încurcă oamenii.', ['n1']),
    T('Casetofonu\' meu e unul. Al lu\' {n1} are două capete, jur.', ['n1']),
    T('Dacă mixerul zice că cineva e suspect, poate e {n1}. Poate e coincidență. Poate nu.', ['n1']),
    T('Io arăt a artist. {n1} arată a copie. Copiile se ard.', ['n1']),
  ]),
  mafiaApara.concat([T('{acuzator} mă face impostor. Ironia e că ăla e cuvântul lui, nu fapta mea.', ['acuzator'])]),
);

roles.bataus = roleFile(
  [
    T('Dacă e nevoie de mână, io am mână. Da\' azi e nevoie de {n1} afară, nu de mine.', ['n1']),
  ],
  mafiaClaim,
  mafiaFiller('bătăușu\'').concat([
    T('Turneele m-au învățat cine fuge. {n1} fuge cu ochii.', ['n1']),
    T('Nu-s eu ăla care lovește noaptea. {n1} are oase de om care lovește.', ['n1']),
    T('Am pumni, n-am vină. {n1} n-are pumni, are vină.', ['n1']),
    T('Cine tace după moarte e {n1}. Cine vorbește sunt io. Alegeți zgomotu\' cinstit.', ['n1']),
  ]),
  mafiaApara.concat([T('{acuzator} vrea să scoată bătăușu\' ca să rămână el cu pumnu\'. Nu merge.', ['acuzator'])]),
);

roles.samsar = roleFile(
  [
    T('Biletele astea nu mint. {n1} mint. Așa, am zis-o.', ['n1']),
  ],
  mafiaClaim,
  mafiaFiller('samsaru\'').concat([
    T('Am anulat io un loc la spectacol, nu un om. {n1} anulează oameni.', ['n1']),
    T('Votu\' e sfânt. Al lu\' {n1} e fals, simt cernelu\'.', ['n1']),
    T('Cine se joacă cu urnele e {n1}, nu samsaru\' de bilete.', ['n1']),
    T('Eu vând locuri. {n1} vinde suflete. Diferență de preț.', ['n1']),
  ]),
  mafiaApara.concat([T('{acuzator} zice că-i anulez votu\'. Păi dacă ți-e frică de vot, ești vinovat.', ['acuzator'])]),
);

roles.trombonist = roleFile(
  [
    T('Trombonu\' meu e fals, omul nu e. {n1} e omul fals.', ['n1']),
  ],
  mafiaClaim.concat([T('Sunt {rol}, gata. Trombonu\' e hobby, {rol} e treaba.', ['rol'])]),
  mafiaFiller('trombonistu\'').concat([
    T('N-am putere noaptea, am aer în plămâni. Și aeru\' zice {n1}.', ['n1']),
    T('Eu suflu în alamă, {n1} suflă în minciuni.', ['n1']),
    T('Dacă tot sunt fără treabă noaptea, ziua muncesc: {n1} jos.', ['n1']),
    T('Falsu\' de pe scenă sunt io la instrument. Falsu\' de om e {n1}.', ['n1']),
  ]),
  mafiaApara.concat([T('{acuzator} alege trombonistu\' că e ușor. Ușor e prost, nu vinovat.', ['acuzator'])]),
);

roles.afon = roleFile(
  [
    T('Da, io sunt vinovat. Dați-mă afară. Serios. De ce râdeți?'),
    T('Votează-mă. Am pile, am voce de lemn, merită huiduiala.'),
  ],
  [
    T('Sunt {rol}! Uitați, am zis-o. Acum dați-mă afară că mint prea frumos.', ['rol']),
    T('Claim de {rol} și dacă nu mă credeți, și mai bine. Votați.'),
  ],
  [
    T('Io cânt urât și dorm bine. {n1} cântă frumos și omoară. Alegeți urâtul.', ['n1']),
    T('Dacă mă lăsați în viață, vă stric festivalu\' cu vocea. E o amenințare artistică.'),
    T('Afonu\' vrea scenă. Scena de huiduială. Hai, nu fiți zgârciți.'),
    T('M-a pus mama să cânt. M-ați pus voi să mor. E corect, dați-i.'),
    T('{n1} e vinovat. Și io. Da\' io sunt mai ușor de scos, recunoașteți.', ['n1']),
    T('Am pile la județeană. De aia trebuie dat afară, că pilele strică muzica.'),
    T('Dacă tot cade lumea noaptea, dați-mă pe mine ziua, să se termine cu mine.'),
    T('Nu sunt Cartel. Sunt mai rău: sunt fals. Falsu\' se huiduie, nu se omoară.'),
    T('Haideți, o huiduială pentru Afon. Bis. Io aplaud cu voi.'),
    T('{inj}, dacă nu mă votați, cânt bisul. Nu vreți bisul.'),
  ],
  [
    T('{acuzator} are dreptate. Sunt suspect. Votați. Ce stați?', ['acuzator']),
    T('Nu mă apărați, {inj}. Apărarea mă omoară mai rău decât Cartelu\''),
    T('Da, {acuzator}, dă-i în mine. Asta e prima idee bună de azi.', ['acuzator']),
  ],
);

roles.pirotehnist = roleFile(
  [
    T('Miroase a carbid la {n1}. Io mă pricep la miros, nu la fapte. Evident.', ['n1']),
  ],
  [
    T('Sunt {rol}, gata. Și {n1} e ud. Stai, de ce e ud? Nu știu.', ['rol', 'n1']),
    T('Claim {rol}. Nu aprind pe nimeni. Aprind țigări. Altceva.', ['rol']),
  ],
  [
    T('Sunt beat criță, nu criminal. Criminalu\' e treaz: {n1}.', ['n1']),
    T('Scânteia e meserie. {n1} e accidentul. Afară cu accidentul.', ['n1']),
    T('Nu stropesc oameni, stropesc scenă. {n1} se stropește singur cu minciuni.', ['n1']),
    T('Dacă arde sala, nu sunt io. Sunt siguranțele. Și {n1}.', ['n1']),
    T('Am benzină de brichetă, nu de crimă. {n1} are canistră-n ochi.', ['n1']),
    T('Pirotehnia e legală la festival. Omoru\' lu\' {n1} nu e.', ['n1']),
    T('Eu vreau foc de artificii. {n1} vrea foc de oameni. Se vede fumu\'.', ['n1']),
    T('Lăsați-mă să-mi fac treaba de scenă. Luați-l pe {n1} să-și facă treaba de vinovat.', ['n1']),
    T('Carbid, gazoasă, {n1}. Numai unul dintre ăștia e de aruncat. Ghiciți.', ['n1']),
    T('Dacă rămân ultimul, e că cânt. Nu că ard. {n1} arde, credeți-mă.', ['n1']),
  ],
  [
    T('{acuzator} strigă foc. Io strig {acuzator}. Cine e mai cald?', ['acuzator']),
    T('Nu sunt arsonist, sunt artist. {acuzator} nu știe cuvintele.', ['acuzator']),
    T('Dacă mă votați, rămâneți cu {acuzator} și cu un băț de chibrit. Prostă afacere.', ['acuzator']),
  ],
);

roles.solist = roleFile(
  [
    T('Solistu\' rebutat zice: {n1} e fals. Io sunt rebutat, nu fals. E diferență.', ['n1']),
  ],
  [
    T('Sunt {rol}. Am zis-o. Acum uitați-vă la {n1}, că ăla chiar e.', ['rol', 'n1']),
    T('Claim: {rol}. Preselecția m-a dat afară, voi nu. Încă.', ['rol']),
  ],
  [
    T('Am fost dat afară la preselecție, nu din viață. {n1} merită inversu\'.', ['n1']),
    T('Cânt singur, omor... metafore. {n1} omoară oameni. Se aude diferența.', ['n1']),
    T('Imun la Cartel, nu imun la prostie. Prostia e {n1}.', ['n1']),
    T('Dacă mafia nu mă poate lua, voi puteți lua pe {n1}. E un târg.', ['n1']),
    T('Soloul meu e noaptea. Al lu\' {n1} e minciuna de zi. Tăiați minciuna.', ['n1']),
    T('Rebutatu\' trăiește. {n1} n-ar trebui. Asta e critică muzicală.', ['n1']),
    T('Nu lucrez cu Cartelu\'. Lucrez împotriva tuturor. Da\' azi împotriva lu\' {n1}.', ['n1']),
    T('Vocea mea e tăiată, a lu\' {n1} e furată. Furatu\' se huiduie.', ['n1']),
    T('Lăsați-mă să cânt. Luați-l pe {n1} să tacă definitiv, din vot, nu din cuțit.', ['n1']),
    T('Un solist rebutat tot e solist. {n1} e rebut fără voce.', ['n1']),
  ],
  [
    T('{acuzator} n-are imunitate la prostie. Io am la atac. Ghici cine e mai periculos ziua.', ['acuzator']),
    T('Mă votați, rămâne Cartelu\'. Mă țineți, aveți un aliat ciudat. {acuzator} n-are ofertă.', ['acuzator']),
    T('Nu sunt mafia, {acuzator}. Mafia mă urăște. Asta ar trebui să vă încălzească.', ['acuzator']),
  ],
);

function countTemplates(obj) {
  if (Array.isArray(obj)) return obj.length;
  return Object.values(obj).reduce((n, v) => n + countTemplates(v), 0);
}

const extrasByRole = {
  sunetist: [
    'Mixerul hârâie, oamenii mint, io stau la mijloc.',
    'Dacă nu mă credeți azi, nu mă mai întrebați mâine.',
    'Cablu\' nu minte. {n1} da.',
    'Am urechi, n-am răbdare. {n1} e zgomot.',
    'Raport scurt: sala e plină, adevăru\' e rar.',
    'Nu strigați, că-mi cad jack-urile și răbdarea.',
    'Io am auzit noaptea. Voi ați visat.',
    'Dacă pic eu, rămâneți surzi. Gândiți.',
  ],
  rocker: [
    'Pletele astea țin și de vânt, și de cuțit, când trebuie.',
    'Nu mă spăl, nu mint. E un pachet.',
    'Scutul e o ușă. Ușa a ținut. Restu\' e discuție.',
    'Cineva vrea sânge. Io vreau un om viu.',
    '{n1} e ușor de acuzat. Greu e să-l ții în viață.',
    'Nu mă pot spăla două zile, nu mă pot proteja două nopți pe mine.',
    'Dacă mă blochează Grupista, muriți ca proștii.',
    'Plete, scut, țuică. Alegeți ce credeți.',
  ],
  grupista: [
    'Vorbesc noaptea ca să tacă alții. E un serviciu public.',
    'Dacă vă e frică de gura mea, gândiți-vă la gura Cartelului.',
    'Am blocat, am vorbit, am venit cu raport. Voi ce-ați făcut?',
    'Nu omor, enervez. E o meserie.',
    '{n1} a tăcut când am tăcut io. Semn.',
    'Dacă plec, nimeni nu mai ține ușa pe Cartel.',
    'Am voce, am picioare, am o listă.',
    'În cabină se află adevăru\'. Ori plictiseala. Ori amândouă.',
  ],
  cenzor: [
    'Ștampila mea e grea. Folosiți-o pe cine trebuie.',
    'Două voturi, un nerv, zero răbdare.',
    'Cenzura nu doarme. Cartelu\' speră că da.',
    'Se aprobă huiduiala pe {n1}.',
    'Egalul e lașitate. Alegeți.',
    'Biroul zice {n1}. Semnez.',
    'Nu cânt noaptea. Cânt la urne.',
    'Linia partidului: un vinovat pe zi.',
  ],
  paznic: [
    'Insomnia mea e slujbă. A voastră e frică.',
    'Am văzut uși. Am văzut oameni. Am văzut mincinoși.',
    'Bâta stă, ochii nu.',
    'Noaptea e a mea. Ziua v-o dau vouă, nu o stricați.',
    'Proces-verbal, nu poezie. {n1} e în el ori nu e.',
    'Ușa care nu scârțâie e ușa pe care n-am fost.',
    'Dacă pic, rămâneți fără ochi.',
    'Am pândit. Voi ați dormit. Diferență.',
  ],
  detector: [
    'Bip pentru nebuni, nu pentru bisnițari. Învățați aparatul.',
    'Melody e aproape, salonu\' e plin, io arăt cu degetul.',
    'Dacă zic cuminte, e cuminte. Dacă zic debusolat, fugiți.',
    'Nu găsesc mafia. Găsesc nebuni.',
    '{n1} e zgomot. Aparatul tace ori țipă, nu e poezie.',
    'Afon, pirotehnist, solist — prada mea.',
    'Dacă mă scoateți, confundați nebunu\' cu mafiotu\'.',
    'Bip. Ați auzit? Atunci ascultați.',
  ],
  chitarist: [
    'Trei corzi, zero puteri, o gură. Ajunge pentru {n1}.',
    'Io zic {n1} că așa simt, {inj}.',
    'Nu știu note, știu fețe. {n1} e fals.',
    'Acompaniez, nu omor. {n1} invers.',
    'Stomacu\' zice {n1}.',
    'Dacă tăcem, câștigă ăia. Deci {n1}.',
    'Chitară, nu mixer. Degetu\' tot arată.',
    'Visul meu e politică: {n1} e vinovat.',
  ],
  bisnitar: [
    'Lanțu\' e bijuterie, nu dosar. Dosaru\' e la {n1}.',
    'Par cinstit la ureche. Asta e dar, nu vină.',
    'Conduc formația, nu crimele. {n1} conduce tăcerea.',
    'Dacă tot căutați șefu\', uitați-vă la {n1}.',
    'Lanț, voce, scenă. Cuțit n-am. {n1} are privire.',
    'Eu sunt artist. {n1} e contabil de morți.',
    'Nu-mi atingeți lanțu\'. Atingeți-l pe {n1}.',
    'Cinstit la mixer, vinovat în gura voastră. Classic.',
  ],
  impostor: [
    'O casetă, un cap. {n1} are două fețe.',
    'Nu-mi încurc benzile. Îmi încurc răbdarea cu {n1}.',
    'Casetofonu\' meu e unul. Al lu\' {n1} are două capete.',
    'Arăt a artist. {n1} arată a copie.',
    'Dacă mixerul zice suspect, poate e {n1}.',
    'Nu eu încurc oamenii. {n1} da.',
    'O bandă, un adevăr. {n1} are două.',
    'Impostor e cuvântul lu\' {vorbitor}, nu fapta mea.',
  ],
  bataus: [
    'Pumnu\' stă azi. Gura nu. Gura zice {n1}.',
    'Turneu, sudoare, {n1}. Numai unul e de dat afară.',
    'Nu-s eu ăla care lovește noaptea. {n1} are oase de om care lovește.',
    'Am pumni, n-am vină.',
    'Cine tace după moarte e {n1}.',
    'Turneele m-au învățat cine fuge. {n1} fuge cu ochii.',
    'Mâna stă. Votu\' nu.',
    'Dacă e nevoie de mână, am. Azi e nevoie de {n1} afară.',
  ],
  samsar: [
    'Biletul e număr. {n1} e problemă. Problemele se anulează la zi, nu noaptea.',
    'Urna e a noastră. {n1} o vrea a lui.',
    'Am anulat un loc, nu un om. {n1} anulează oameni.',
    'Votu\' e sfânt. Al lu\' {n1} e fals.',
    'Cine se joacă cu urnele e {n1}.',
    'Eu vând locuri. {n1} vinde suflete.',
    'Cerneala mint. {n1} mint mai tare.',
    'Bilet, ștampilă, {n1}. Ghiciți cine pică.',
  ],
  trombonist: [
    'Alamă falsă, om adevărat. {n1} invers.',
    'N-am putere noaptea, am aer. Aeru\' zice {n1}.',
    'Eu suflu în alamă, {n1} în minciuni.',
    'Falsu\' de pe scenă sunt io la instrument. Falsu\' de om e {n1}.',
    'Ziua muncesc: {n1} jos.',
    'Trombonu\' e hobby. {n1} e treabă.',
    'Fără treabă noaptea, cu gură ziua.',
    'Ușor de votat, greu de acuzat pe drept. Nu fiți proști.',
  ],
  afon: [
    'O huiduială, vă rog. E tot ce cer. Și un microfon, să-l stric.',
    'Pilele mele sunt reale. Vocea nu. Votați vocea.',
    'Dacă rămân, cânt. Asta e amenințarea maximă.',
    'Da, sunt suspect. Votați. Ce stați?',
    'Nu mă apărați. Apărarea mă omoară.',
    '{n1} e vinovat. Și io. Da\' io sunt mai ușor.',
    'Bis nedorit. Asta e oferta mea.',
    'Sunt fals. Falsu\' se huiduie, nu se omoară.',
  ],
  pirotehnist: [
    'Carbid de scenă, nu de cabină. {n1} n-a înțeles.',
    'Beau, da\' n-aprind oameni. {n1} e treaz și periculos.',
    'Artificiile sunt meserie. {n1} e incendiu.',
    'Fumu\' de scenă e al meu. Fumu\' de cadavru e al lu\' {n1}.',
    'Scânteia e meserie. {n1} e accidentul.',
    'Nu stropesc oameni. {n1} se stropește cu minciuni.',
    'Benzină de brichetă, nu de crimă.',
    'Dacă arde sala, sunt siguranțele. Și {n1}.',
  ],
  solist: [
    'Preselecția m-a tăiat. Voi tăiați pe {n1}. Echitate.',
    'Imun noaptea la Cartel, nu ziua la {n1}. Luați-l.',
    'Soloul meu nu e al vostru. Vinovatul vostru e {n1}.',
    'Rebutatu\' rămâne. {n1} nu merită refren.',
    'Cânt singur, omor metafore. {n1} omoară oameni.',
    'Mafia nu mă poate lua. Voi puteți lua pe {n1}.',
    'Vocea mea e tăiată, a lu\' {n1} e furată.',
    'Un solist rebutat tot e solist. {n1} e rebut.',
  ],
};

function mergeUnique(base, extra) {
  const have = new Set(base.map((item) => (typeof item === 'string' ? item : item.t)));
  for (const item of extra || []) {
    const key = typeof item === 'string' ? item : item.t;
    if (!key || have.has(key)) continue;
    have.add(key);
    base.push(item);
  }
}

function padRole(id, data) {
  const extras = []
    .concat(extrasByRole[id] || [])
    .concat(pack2.extrasByRole[id] || [])
    .concat(pack3.extrasByRole[id] || ['Mă, vorbiți odată.']);
  const have = new Set(
    [...data.info, ...data.lie, ...data.filler, ...data.apara].map((item) => item.t),
  );
  let i = 0;
  while (countTemplates(data) < 160 && i < extras.length) {
    const line = extras[i];
    i += 1;
    if (!line || have.has(line)) continue;
    have.add(line);
    const need = [];
    if (line.includes('{n1}')) need.push('n1');
    if (line.includes('{n2}')) need.push('n2');
    if (line.includes('{vorbitor}')) need.push('vorbitor');
    if (line.includes('{aliat}')) need.push('aliat');
    if (line.includes('{acuzator}')) need.push('acuzator');
    if (line.includes('{tinta}')) need.push('tinta');
    if (line.includes('{rezultat}')) need.push('rezultat');
    data.filler.push(T(line, need.length ? need : undefined));
  }
  return data;
}

const idMap = {
  sunetist: 'sunetist',
  cenzor: 'cenzor',
  paznic: 'paznic',
  chitarist: 'chitarist',
};

for (const [cat, list] of Object.entries(pack2.swears)) {
  mergeUnique(swears[cat], list);
}
for (const [cat, list] of Object.entries(pack3.swears)) {
  mergeUnique(swears[cat], list);
}
for (const [cat, list] of Object.entries(pack2.general)) {
  if (!general[cat]) general[cat] = [];
  mergeUnique(general[cat], list);
}
for (const [cat, list] of Object.entries(pack3.general)) {
  if (!general[cat]) general[cat] = [];
  mergeUnique(general[cat], list);
}

function mergeDefense(base, extra) {
  if (!extra) return base;
  mergeUnique(base.generic, extra.generic);
  mergeUnique(base.self, extra.self);
  mergeUnique(base.attack, extra.attack);
  if (!base.roles) base.roles = {};
  for (const [id, list] of Object.entries(extra.roles || {})) {
    if (!base.roles[id]) base.roles[id] = [];
    mergeUnique(base.roles[id], list);
  }
  return base;
}

const defense = mergeDefense(
  {
    generic: [...(pack2.defense.generic || [])],
    self: [...(pack2.defense.self || [])],
    attack: [...(pack2.defense.attack || [])],
    roles: Object.fromEntries(
      Object.entries(pack2.defense.roles || {}).map(([id, list]) => [id, list.slice()]),
    ),
  },
  pack3.defense,
);

for (const [id, groups] of Object.entries(pack3.roles || {})) {
  if (!roles[id]) continue;
  for (const [group, list] of Object.entries(groups)) {
    if (!roles[id][group]) roles[id][group] = [];
    mergeUnique(roles[id][group], list);
  }
}

writeJson('swears.json', swears);
writeJson('general.json', general);
writeJson('defense.json', defense);
for (const [id, data] of Object.entries(roles)) {
  const outId = idMap[id] || id;
  padRole(outId, data);
  writeJson(path.join('roles', `${outId}.json`), data);
}

const swearCount = countTemplates(swears);
const generalCount = countTemplates(general);
const defenseCount = countTemplates(defense);
console.log(`swears: ${swearCount}`);
console.log(`general: ${generalCount}`);
console.log(`defense: ${defenseCount}`);
for (const [id, data] of Object.entries(roles)) {
  console.log(`role ${id}: ${countTemplates(data)}`);
}
