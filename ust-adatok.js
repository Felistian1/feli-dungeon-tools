'use strict';
// 🍲 Feli üstje – tartalom: hozzávalók, italok, vendégek. Itt bővíthető a játék (a működés: ust.html).
window.UST = (() => {
  // ───── alapok (pontosan egy kell) ─────
  const BASE = {
    tej: ['🥛', 'Tej', '#f2ead8', 0, 'tej'], tea: ['🍵', 'Fekete tea', '#a8642c', 0, 'tea'], viz: ['💧', 'Forrásvíz', '#9fd0dc', 0, 'ital'], alma: ['🍎', 'Almalé', '#d9a441', 0, 'almalé'],
    kave: ['☕', 'Kávé', '#4a2c1a', 18, 'kávé'], bor: ['🍷', 'Vörösbor', '#7a1832', 30, 'bor'], sor: ['🍺', 'Barna sör', '#8a5418', 24, 'sör']
  };
  // ───── ízek (legfeljebb négy) ─────  [jel, név, szín, ár (0 = kezdettől megvan), melléknév]
  const FLAV = {
    mez: ['🍯', 'Méz', '#e8a92b', 0, 'mézes'], citrom: ['🍋', 'Citrom', '#f0dc50', 0, 'citromos'], csoki: ['🍫', 'Csoki', '#5c3018', 0, 'csokis'], fahej: ['🪵', 'Fahéj', '#a35a24', 0, 'fahéjas'],
    menta: ['🌿', 'Menta', '#6dbb7a', 0, 'mentás'], malna: ['🍓', 'Málna', '#d23c60', 0, 'málnás'], gyomber: ['🫚', 'Gyömbér', '#d8b25c', 12, 'gyömbéres'], hab: ['🍦', 'Tejszínhab', '#fff6e6', 14, 'habos'],
    bodza: ['🌼', 'Bodza', '#eee9b0', 14, 'bodzás'], karamell: ['🍮', 'Karamell', '#c77a2a', 18, 'karamellás'], levendula: ['💐', 'Levendula', '#9d86cf', 18, 'levendulás'], szegfu: ['🌰', 'Szegfűszeg', '#6b3a1e', 16, 'szegfűszeges']
  };
  // ───── csavarok (legfeljebb egy) ─────  [jel, név, szín, ár, hatás (a könyvbe, ha már kipróbáltad), amit a vendég mond]
  const FX = {
    alom: ['🌙', 'Holdpor', '#b9c6ff', 0, 'megnyugtat, álmosít', ['„Ááá… mintha egy takaró ölelne át belülről.”', '„Csak egy percre… hunyom… le…”']],
    bator: ['🌶', 'Sárkánypaprika', '#ff5a2a', 0, 'bátorságot ad (és egy kis lángot)', ['„HŰHA! Most akár egy sárkánnyal is kezet ráznék!”', '„*hukk* Bocsánat, ez a szemöldököm volt?”']],
    vidam: ['🍄', 'Kuncogómoha', '#8fe36b', 0, 'megnevettet', ['„Hihi… hahaha… nem tudom, min… HAHAHA!”', '„A pult! Nézd a pultot! Olyan… lapos! Hihihi!”']],
    lebeg: ['☁️', 'Felhőpehely', '#e6f3ff', 0, 'könnyűvé tesz, lebegtet', ['„Öhm. Elnézést. Lent hagytam a cipőmet.”', '„Innen fentről sokkal kisebb a gondom!”']],
    beka: ['🐸', 'Békapuszi', '#59b34a', 0, 'rövid időre békává tesz', ['„Brekk. Brekk? BREKK!”', '„…brekeke. Mondtam, hogy csak egy kortyot.”']],
    szerencse: ['🍀', 'Szerencsekavics', '#4fd07d', 15, 'szerencsét hoz', ['„Most találtam egy garast a fülemben!”', '„Feldobtam egy érmét, és megállt az élén!”']],
    fenylik: ['✨', 'Csillagcukor', '#ffe38a', 18, 'ragyogást ad', ['„Fénylek! Végre nem kell gyertya az olvasáshoz.”', '„Ha kacsintok, csilingel. Hallod?”']],
    oszinte: ['🪞', 'Igazmondó zsálya', '#b8d8c8', 20, 'kimondatja az igazat', ['„Valójában én ettem meg a múltkori sütit. Mind a tizenkettőt.”', '„Nem is a harcban vesztettem el a fogam. Dióval.”']],
    emlek: ['🔮', 'Emlékgyöngy', '#c79bff', 22, 'szép emléket idéz', ['„A nagymamám konyhája… még az illatát is érzem.”', '„Azt a nyarat hittem, örökre elfelejtettem.”']],
    arny: ['🫥', 'Árnycsepp', '#6a5c8f', 24, 'átlátszóvá tesz', ['„Hol a kezem? Ja, itt. Vagyis… nincs itt.”', '„Na, most kérdezze valaki, mikor fizetem ki a lakbért!”']]
  };
  const TEMP = [['🧊', 'jeges'], ['🌤', 'langyos'], ['🔥', 'forró']];
  // ───── italok ─────  [név, alap, ízek, hőfok, egy mondat] – az első nyolcat már tudod, a többit fel kell fedezni
  const DRINKS = [
    ['Csokitej', 'tej', ['csoki'], 0, 'Elenora szerint ez az egyetlen igazi ital.'], ['Forró csoki', 'tej', ['csoki'], 2, 'Esős estékre és rossz hírekre.'],
    ['Mézes tej', 'tej', ['mez'], 2, 'Torokra, lélekre.'], ['Citromos tea', 'tea', ['citrom'], 2, 'A klasszikus. Nem kell túlgondolni.'],
    ['Mentatea', 'tea', ['menta'], 2, 'Tiszta fej, friss lehelet.'], ['Limonádé', 'viz', ['citrom', 'mez'], 0, 'Nyár egy pohárban.'],
    ['Málnaszörp', 'viz', ['malna', 'mez'], 0, 'Piros bajusz garantált.'], ['Forró almalé', 'alma', ['fahej'], 2, 'Olyan illata van, mint egy ölelésnek.'],
    ['Fahéjas mézes tej', 'tej', ['fahej', 'mez'], 2, 'A nagymamák titkos fegyvere.'], ['Mézes-citromos tea', 'tea', ['citrom', 'mez'], 2, 'Megfázás ellen, és csak úgy.'],
    ['Jeges málnatea', 'tea', ['malna'], 0, 'Kerti székhez ajánlott.'], ['Mentás limonádé', 'viz', ['citrom', 'menta'], 0, 'Olyan friss, hogy fázik tőle a fogad.'],
    ['Málnás almalé', 'alma', ['malna'], 0, 'Két gyümölcs, egy barátság.'], ['Málnás forró csoki', 'tej', ['csoki', 'malna'], 2, 'Ünnepnapokra.'],
    ['Mentás forró csoki', 'tej', ['csoki', 'menta'], 2, 'Vagy imádod, vagy fogmosás után vagy.'], ['Gyömbértea', 'tea', ['gyomber', 'mez'], 2, 'Csíp, de szeret.'],
    ['Habos forró csoki', 'tej', ['csoki', 'hab'], 2, 'A fehér bajusz is jár hozzá.'], ['Bodzaszörp', 'viz', ['bodza', 'citrom'], 0, 'Tavasz, méhek nélkül.'],
    ['Karamellás tej', 'tej', ['karamell'], 2, 'Lassan igyad. Vagy ne.'], ['Levendulatej', 'tej', ['levendula', 'mez'], 2, 'Párna folyékony formában.'],
    ['Almapuncs', 'alma', ['fahej', 'mez', 'szegfu'], 2, 'Alkoholmentes, jókedv-tartalmú.'], ['Habos kávé', 'kave', ['hab'], 2, 'Reggel este is lehet.'],
    ['Mokka', 'kave', ['csoki'], 2, 'Kávé, amelyik kakaónak öltözött.'], ['Karamellás jegeskávé', 'kave', ['hab', 'karamell'], 0, 'Desszertnek is elmegy.'],
    ['Forralt bor', 'bor', ['citrom', 'fahej', 'szegfu'], 2, 'Havas cipőhöz kötelező.'], ['Málnás fröccs', 'bor', ['malna'], 0, 'Könnyű, mint egy jó pletyka.'],
    ['Mézes sör', 'sor', ['mez'], 1, 'A törpék szerint reggeli.'], ['Gyömbéres barna', 'sor', ['gyomber'], 0, 'Visszaszól, ha túl gyorsan iszod.']
  ];
  const START = 8;
  // ───── törzsvendégek ─────
  // look: a rajz; visits: sorban jönnek. d = ital neve, fx = kért csavar ('' = mindegy), ask = mit mond, ok = ha jól sikerült, no = ha nem
  const REG = [
    { id: 'elenora', dir: 'Elenora', name: 'Elenora', who: 'a Könyvtáros', look: { skin: '#f6e2d9', hair: '#17131a', style: 'elen', cloth: '#9a6588', extra: 'bow' }, visits: [
      { d: 'Csokitej', fx: '', ask: '„Egy csokitejet kérek. Hideget. A meleg csokitej az kakaó, és az egy teljesen más könyv.”', ok: '„Tíz pontból tizenegy. Beírom a katalógusba.”', no: '„Ez… érdekes. Nem csokitej, de érdekes.”' },
      { d: 'Csokitej', fx: 'lebeg', ask: '„Csokitejet! De a felső polcot nem érem el. Nem tudnál bele valami… magasságot?”', ok: '„Hihi, elértem! Ott volt a 400 éve keresett könyv. Egy süti volt benne könyvjelzőnek.”', no: '„Finom… de még mindig alacsony vagyok.”' },
      { d: 'Forró csoki', fx: 'alom', ask: '„Ma a mesék nem hagynak aludni. Valami forró csokisat kérek, amitől csend lesz a fejemben.”', ok: '„A könyvek is ásítanak. Köszönöm… jó… éjt…”', no: '„Kortyolgatom. A mesék még mindig fecsegnek.”' },
      { d: 'Csokitej', fx: 'fenylik', ask: '„Van egy sötét folyosó, ahová sose merek bemenni. Csokitejjel talán. És egy kis fénnyel!”', ok: '„Ragyogok! Tudod, mi volt a folyosó végén? Egy ajtó. Rajta: »Feli üstje«. Egész idő alatt ide vezetett.”', no: '„Majd holnap bemegyek. Vagy holnapután.”' }] },
    { id: 'reszket', dir: 'Sir Reszket', name: 'Sir Reszket', who: 'lovag, elvileg', look: { skin: '#e8c3a0', hair: '#8a8f99', style: 'helm', cloth: '#7d8796', extra: 'must' }, visits: [
      { d: 'Mézes tej', fx: 'bator', ask: '„Jó estét. Sárkányt kellene ölnöm. Holnap. Egy mézes tejet… és ha van, egy kis bátorságot is bele.”', ok: '„Megyek! Most! …Holnap reggel. De NAGYON elszántan!”', no: '„Finom. De a térdem még mindig csörög.”' },
      { d: 'Citromos tea', fx: 'vidam', ask: '„Találkoztam a sárkánnyal. Ő is félt. Ültünk egymással szemben, kínos volt. Egy citromos teát, ami feloldja a hangulatot?”', ok: '„Ezt elviszem neki is! Hihihi… most jut eszembe a legjobb sárkányos vicc!”', no: '„Hát, csendben is lehet ülni.”' },
      { d: 'Forró almalé', fx: 'emlek', ask: '„A sárkány neve Zsuzsi. Azt mesélte, rég elfelejtette az anyja dalát. Vinnék neki egy forró almalét, ami segít emlékezni.”', ok: '„Egész éjjel énekelt. A falu szerint szörnyű volt. Szerintem gyönyörű.”', no: '„Elviszem neki. Hátha a gesztus is számít.”' }] },
    { id: 'zumi', dir: 'Zumi', name: 'Zümi', who: 'goblin postás', look: { skin: '#8fb85a', hair: '#3b2a18', style: 'cap', cloth: '#b5482f', extra: 'ears' }, visits: [
      { d: 'Limonádé', fx: 'lebeg', ask: '„Hatvan levél, kétszáz lépcső, két rövid láb. Limonádét! És ha lehet, tőle könnyebb legyen a táska. Vagy én.”', ok: '„Juhúú! Ma légiposta van!”', no: '„Finom! De a lépcső még ott van. Megnéztem.”' },
      { d: 'Mentás limonádé', fx: 'szerencse', ask: '„Elvesztettem egy levelet. Egyetlen egyet, három éve! Valami citromosat, mentásat, jegeset kérek. Meg egy kis szerencsét.”', ok: '„MEGVAN! A kalapomban volt. A levél nekem szólt. »Kedves Zümi, ne veszítsd el ezt a levelet.«”', no: '„Nem baj. Három évet már kibírt.”' },
      { d: 'Málnaszörp', fx: 'oszinte', ask: '„Írtam egy levelet Borkának. Szerelmeset. Hatszor kézbesítettem, hatszor visszavettem. Málnaszörp, és valami, amitől kimondom!”', ok: '„Kimondtam neki! Azt mondta, hat napja várja a postát.”', no: '„Talán hetedszerre.”' }] },
    { id: 'borka', dir: 'Borka', name: 'Borka', who: 'törpe kovács', look: { skin: '#e0a884', hair: '#c0521f', style: 'braids', cloth: '#5a4632', extra: 'smudge' }, visits: [
      { d: 'Forró almalé', fx: '', ask: '„Egész nap kalapáltam. Egy forró almalét kérek, fahéjjal. Csavart bele te válassz, én már csak szöget tudok.”', ok: '„Ez kell a vállamnak. Meg a lelkemnek. Főleg a vállamnak.”', no: '„Folyékony és van benne valami. Megteszi.”' },
      { d: 'Mézes sör', fx: 'bator', ask: '„Kovácsversenyre megyek. Tizenkét óriás ellen. Egy mézes sört, langyosan, ahogy anyám adta, és tüzet bele!”', ok: '„Megnyertem! Az egyik óriás sírt. Kapott vigasztalásul egy kanalat.”', no: '„Majd a kalapács megoldja.”' },
      { d: 'Mézes-citromos tea', fx: 'vidam', ask: '„Zümi megint elhozta, aztán elvitte ugyanazt a levelet. Mézes-citromos teát kérek, mert vagy nevetek rajta, vagy ráverek.”', ok: '„Hahaha! Jó. Holnap én írok neki. Vasra. Azt nem viszi vissza.”', no: '„Akkor marad a kalapács.”' }] },
    { id: 'odon', dir: 'Odon', name: 'Ödön', who: 'kísértet', look: { skin: '#cfe3ee', hair: '#e8f3f8', style: 'ghost', cloth: '#b7cfdd', extra: '' }, visits: [
      { d: 'Mentatea', fx: '', ask: '„Huuu… elnézést, szokás. 200 éve nem éreztem semmilyen ízt. Egy mentateát, jó erőset? Illatra még emlékszem.”', ok: '„Vártam… vártam… és a végén, egészen halkan… MENTA!”', no: '„Átfolyt rajtam. De melegen folyt át.”' },
      { d: 'Fahéjas mézes tej', fx: 'emlek', ask: '„Volt egy ital, amit a feleségem főzött. Tejes, mézes… és még valami fűszer, barna, tekercsben. Segítesz emlékezni?”', ok: '„Fahéj. Fahéj volt! És Margitnak hívták. Margit… hogy is felejthettem el.”', no: '„Majdnem. De nem ez volt. Azért köszönöm.”' },
      { d: 'Levendulatej', fx: 'alom', ask: '„Margit kertje levendulás volt. Egy levendulás, mézes tejet, forrón. És ha lehet… most már szívesen pihennék egyet.”', ok: '„Megyek, de holnap visszajövök. Csak most először nem kísérteni, hanem vendégnek.”', no: '„Maradok még. Úgyis van időm.”' }] },
    { id: 'korgo', dir: 'Korgo', name: 'Korgó', who: 'ogre költő', look: { skin: '#9aa874', hair: '#2f2a22', style: 'bun', cloth: '#6b4a72', extra: 'tusk' }, visits: [
      { d: 'Málnaszörp', fx: '', ask: '„Nagy kéz, kis pohár. / A szívemben málna jár. / …Ez egy rendelés volt.”', ok: '„Édes, mint egy rím, / mi végre a helyén ül. / Köszönöm. Hukk. Szép.”', no: '„Nem málna. De hát / a költő élete ilyen. / Megiszom azért.”' },
      { d: 'Málnás forró csoki', fx: 'oszinte', ask: '„A kritikusom azt mondta, nem vagyok őszinte. Adj valami forró csokisat, málnásat, és olyat, amitől az igazat írom!”', ok: '„»Szeretem a kiskacsákat.« Ennyi. Ez az egész kötet. A kritikus sírt.”', no: '„Akkor marad a holdról szóló vers. Megint.”' },
      { d: 'Citromos tea', fx: 'fenylik', ask: '„Ma este felolvasok. Tömeg lesz, sötétben. Egy citromos teát, ami a torkomra jó, és ragyogjak is egy kicsit.”', ok: '„Taps volt. És moly. Rengeteg moly. De a végén ők is tapsoltak.”', no: '„Majd hangosabban olvasok.”' }] },
    { id: 'lidi', dir: 'Lidi neni', name: 'Lidi néni', who: 'nyugdíjas lich', look: { skin: '#d8dcc4', hair: '#b7b3c9', style: 'bunold', cloth: '#3f5c58', extra: 'skull' }, visits: [
      { d: 'Citromos tea', fx: '', ask: '„Kedveském, egy citromos teát. 900 éve abbahagytam a világuralmat, azóta kötögetek. Tudod, mennyivel jobb a vérnyomásomnak? Nincs is.”', ok: '„Pont, mint a régi tornyomban, csak itt nem sikoltozik senki. Kapsz egy sálat.”', no: '„Nem baj, drágám. Én is elrontottam pár apokalipszist.”' },
      { d: 'Fahéjas mézes tej', fx: 'vidam', ask: '„Jönnek az unokák! Mind a negyven csontváz. Fahéjas mézes tejet kérek, és valamit, amitől zörögve kacagnak.”', ok: '„Úgy nevettek, hogy két karunk felcserélődött. Azóta jobban kötök!”', no: '„Majd mesélek nekik a régi szép pestisről.”' },
      { d: 'Gyömbértea', fx: 'arny', ask: '„Itt jár egy ifjú hős, le akar győzni. Olyan lelkes, nincs szívem. Egy gyömbéres-mézes teát, és tűnjek el egy fél órára!”', ok: '„Körbejárta a tornyot, megivott egy kakaót, és nyertnek nyilvánította. Ugye, milyen aranyos?”', no: '„Akkor adok neki sütit. Az is működni szokott.”' }] },
    { id: 'mirtill', dir: 'Mirtill', name: 'Mirtill', who: 'boszorkánytanonc', look: { skin: '#f0cdb0', hair: '#2f6fb0', style: 'witch', cloth: '#2c2a55', extra: 'freck' }, visits: [
      { d: 'Forró csoki', fx: 'bator', ask: '„Holnap seprűvizsga! Tériszonyom van! Forró csokit, gyorsan… vagyis lassan, nyugodtan, de legyen benne BÁTORSÁG!”', ok: '„Átmentem! A vizsgáztatót is átrepültem. Véletlenül. Kétszer.”', no: '„Jó, akkor földön seprek. Az is tudomány.”' },
      { d: 'Jeges málnatea', fx: 'beka', ask: '„Békává változtattam a tanárt, és most ő tartja az órát brekegve. Egy jeges málnás teát, amitől legalább értem, mit mond?”', ok: '„Brekk! Kiderült, hogy ma szünet van! Brekeke!”', no: '„Akkor tippelek. »Brekk« az biztos házi feladat.”' },
      { d: 'Habos forró csoki', fx: 'szerencse', ask: '„Jelentkeztem a Nagy Akadémiára. Ma jön a válasz. Habos forró csokit kérek, és minden szerencsét, ami a házban van!”', ok: '„FELVETTEK! Az első tantárgyam: »Üstkezelés haladóknak«. Mondtam, hogy ismerek valakit.”', no: '„Nem jött posta. Zümi, NÉZD MEG A KALAPODAT!”' }] }
  ];
  // ───── betérő vendégek ─────
  const PASS = {
    // a képük: Vendegek\Betero - <dir>\alap.png (ha nincs, a look szerint rajzolja ki a játék)
    people: [
      ['Gombóc', 'Gomboc', { skin: '#f0cdb0', hair: '#8a5a2a', style: 'bun', cloth: '#7d3f46', extra: 'freck' }], ['Tádé', 'Tade', { skin: '#d8a27c', hair: '#2f2a22', style: 'short', cloth: '#3f5c58', extra: 'must' }],
      ['Vilma', 'Vilma', { skin: '#e8b9a0', hair: '#b7b3c9', style: 'bun', cloth: '#4d4a7a', extra: 'glass' }], ['Morc', 'Morc', { skin: '#8fb85a', hair: '#2f2a22', style: 'hood', cloth: '#5a4632', extra: '' }],
      ['Pipacs', 'Pipacs', { skin: '#f0cdb0', hair: '#a33d2a', style: 'long', cloth: '#8a6a2f', extra: 'freck' }], ['Rezső', 'Rezso', { skin: '#9c6a48', hair: '#2f2a22', style: 'cap', cloth: '#3f5c58', extra: 'must' }],
      ['Suhanc', 'Suhanc', { skin: '#e8b9a0', hair: '#c9a24a', style: 'cap', cloth: '#5a4632', extra: 'freck' }], ['Bíbor', 'Bibor', { skin: '#a7b8d8', hair: '#5a2a5f', style: 'long', cloth: '#7d3f46', extra: 'ears' }],
      ['Tüske', 'Tuske', { skin: '#8fb85a', hair: '#3d6b58', style: 'short', cloth: '#4d4a7a', extra: 'ears' }], ['Kázmér', 'Kazmer', { skin: '#f0cdb0', hair: '#b7b3c9', style: 'short', cloth: '#5a4632', extra: 'glass' }],
      ['Lenke', 'Lenke', { skin: '#9c6a48', hair: '#2f2a22', style: 'long', cloth: '#8a6a2f', extra: '' }], ['Dömper', 'Domper', { skin: '#a7b8d8', hair: '#2f2a22', style: 'bun', cloth: '#5a4632', extra: 'tusk' }],
      ['Füge', 'Fuge', { skin: '#d8a27c', hair: '#8a5a2a', style: 'hood', cloth: '#3d6b58', extra: 'freck' }], ['Szilvi', 'Szilvi', { skin: '#f0cdb0', hair: '#5a2a5f', style: 'bun', cloth: '#4d4a7a', extra: '' }],
      ['Barnabás', 'Barnabas', { skin: '#d8a27c', hair: '#8a5a2a', style: 'helm', cloth: '#7d8796', extra: 'must' }], ['Csempe', 'Csempe', { skin: '#e8b9a0', hair: '#c9a24a', style: 'braids', cloth: '#3f5c58', extra: 'smudge' }]
    ],
    who: ['kóbor zsoldos', 'gombagyűjtő', 'sajtkereskedő', 'elveszett turista', 'bárd, szünetben', 'nyugdíjas kalandor', 'szörnyidomár', 'térképész', 'csizmadia', 'a kilences asztaltól', 'hajós, tenger nélkül', 'félállású jós'],
    ask: ['„Egy {d} jólesne. {f}”', '„Azt mondják, itt a legjobb a {d}. {f}”', '„Hosszú volt az út. {D}, ha lehet. {f}”', '„A barátom esküszik a ti italotokra. {D}! {f}”', '„Ugyanazt, mint tegnap. Ja, tegnap nem voltam itt. Akkor {d}. {f}”'],
    blind: ['„Nem tudom a nevét, de {b} az alapja, {i}, és {t}. {f}”', '„Álmomban ittam valamit: {b}, {i}, és {t} volt. {f}”'],
    fx: {
      '': ['Csavar? Lepj meg!', 'A varázslatot rád bízom.', 'Bele, ami jólesik.'], alom: ['Három napja nem aludtam.', 'És valami, amitől kisimulok.'], bator: ['Ma kell megkérnem a főnököt, hogy emeljen bért.', 'Bátorság is kellene hozzá.'],
      vidam: ['Rossz napom volt, nevetni szeretnék.', 'Valami, amitől jobb kedvem lesz!'], lebeg: ['Fáj a talpam, inkább lebegnék.', 'Legyen tőle könnyebb minden.'], beka: ['Fogadtam, hogy ma brekegni fogok.', 'Egy kicsit kiszakadnék a testemből. Zöld irányba.'],
      szerencse: ['Kártyázni megyek, kell a szerencse.', 'Ma minden balul sül el, fordíts rajta!'], fenylik: ['Randim lesz, szeretnék ragyogni.', 'Elfogyott a lámpaolajom, oldd meg!'], oszinte: ['Be kell vallanom valamit, segíts kimondani.', 'Elegem van a füllentéseimből.'],
      emlek: ['Valami szépet szeretnék felidézni.', 'Elfelejtettem, miért indultam el.'], arny: ['Ha keresnek, nem vagyok itt. Tényleg ne legyek.', 'Szeretnék egy kicsit eltűnni.']
    },
    ok: ['„Na, EZÉRT érdemes eltévedni.”', '„Még egy ilyet, és ideköltözöm.”', '„Elmesélem mindenkinek. Vagy senkinek, hogy maradjon hely.”', '„Az üst mosolygott. Láttam!”'],
    mid: ['„Egész jó! Valami apróság hiányzik.”', '„Nem pont ez volt a fejemben, de a pocakom elégedett.”', '„Közel jársz! Nagyon közel.”'],
    no: ['„Ez… bátor döntés volt.”', '„Megiszom, mert udvarias vagyok.”', '„Érdekes. Anyósomnak vinnék belőle.”']
  };
  // ───── berendezés ─────  [jel, név, ár, mit ad]
  const DECO = {
    fuzer: ['🏮', 'Lampionfüzér', 25, 'Melegebb fény. A vendégek kicsit bőkezűbbek.'], cica: ['🐈‍⬛', 'Cicapárna', 35, 'Beköltözik a könyvtári cica. Simogatható.'], noveny: ['🪴', 'Ásító páfrány', 30, 'Néha ásít. Ennyi. Ennyi az egész.'],
    kep: ['🖼', 'Elenora rajza', 40, 'Te vagy rajta, meg az üst. És egy csáp. Nem kérdezünk.'], kandallo: ['🔥', 'Kandalló', 60, 'Ropogó tűz. A vendégek tovább maradnak, több a borravaló.'], lanc: ['🎶', 'Zenélő doboz', 50, 'Halk, kedves dallam (kikapcsolható).']
  };
  return { BASE, FLAV, FX, TEMP, DRINKS, START, REG, PASS, DECO };
})();
