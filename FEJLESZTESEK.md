# Feli's Cauldron VTT: eddigi fejlesztések

**Jelenlegi verzió: v2.5 béta (2026-12-03).** A nagy cél: stabil, offline 1.0 (az online rész később). Funkcióban kész, valódi sessionökön tesztelés alatt. A verziószám a főmenü jobb alsó sarkában látszik; új verziónál a `hub.js` `VERSION` sorát és ezt a sort kell átírni.
- **0.9.x:** javítások a valódi használat alapján.
- **1.0:** ha néhány sessionön át stabil (az online többjátékos rész vagy az 1.0-ba kerül, vagy a 2.0-ba).

Ingyenes, helyi (böngészőben futó), Discord mellé szánt VTT. Ez a lista az eddig elkészült összes változtatást sorolja fel témák szerint.

---

## 1. Alapok, mentés és stabilitás
- **Képek külön tárolóban (IndexedDB):** a nagy képek, térképek és videók blobként kerülnek a böngésző tárolójába, a mentett JSON-ban csak hivatkozás marad. A régi, beágyazott képes mentések tovább működnek. *(media.js)*
- **Felesleges képek takarítása:** indulás után a már sehol nem használt képeket törli (24 óránál frissebbet sosem). *(media.js)*
- **Undo kisebb memóriával:** az undo-előzmény is hivatkozásokat használ, nem másolja le minden lépéshez a térképet.
- **Hibaszigetelés:** a rajzolás 13 szakasza és a felület frissítésének lépései külön hibafigyelést kapnak, egy hiba nem viszi el az egész felületet.
- **Játékos nézet villogásának javítása:** az ismert képek szinkron töltődnek vissza.
- **Kampány-export, backup, import:** az export a képekkel együtt teljes.
- **Fájlfelosztás:** az `app.js` mellé külön modulok kerültek (`media.js`, `soundboard.js`, `extras.js`, `ui-tabs.js`, `touch.js`, `topbar.js` és a lent említettek).
- **Bővítmény-horgok az `app.js`-ben:** külső modulok eszközöket, rajzolási szakaszokat, körmenü-gombokat és token-mozgás eseményeket regisztrálhatnak.
- **Helyi tesztszerver** (`.claude/serve.ps1`): node és python nélkül is elindítja az oldalt.

## 2. Felület és megjelenés
- **Teljes UI 75%-os méretben** alapból, **felület- és betűméret csúszka** (60–130%) a 🎨 ablakban.
- **Fülek az oldalsávokon:** bal (Jelenet, Eszközök, Könyvtár) és jobb (Token, Karakter, Harc, Jegyzet, Média). A panelek egyedi azonosítóval kapcsolódnak, a címeik is ez alapján cserélődnek (CAIN/D&D).
- **Rendezett fejléc:** egy sor, egységes magasság, a ritka gombok a **☰ Menü** ablakban.
- **Témák:** Automatikus, Akadémia, Éjfél, Erdő, Rubin, Borostyán, Grafit, Pergamen (világos), **Egyedi szín** (egy színből számolt teljes téma). Belépő, kampány- és rendszerválasztó és a felugrók világos témánál is sötét, olvasható kinézetet kapnak.
- **Béta karakterlap új megjelenése:** téma-érzékeny, HP-csík, képesség-kártyák, jól látható gombok.
- **Eszközök csoportosítva:** Alap, Köd, Rajz és alakzatok, Varázslat-sablonok, Pálya-elemek (összecsukható csoportok).
- **Billentyűparancsok súgó** (`?`), parancsok listája.
- **Lenyíló ablakok:** sosem lógnak ki a képernyőről, a CAIN rendszerben sem takarja el őket az oldalsáv.
- **Teljesítmény mód:** egy kapcsolóval kikapcsolja a díszítő animációkat, részecskéket, villámot, ködmozgást és áttűnéseket (a mozgó térkép marad).
- **Érintés támogatás:** húzás, hosszú nyomás = jobb klikk, két ujjas nagyítás és mozgatás. *(touch.js)*
- **Kör alakú körmenü-gombok.** A körmenü kiegészíthető külső gombokkal.

## 3. Animációk és effektek
- **Kocka-animáció** a chat dobásokhoz (alak szerinti kockák, kritikus és mellédobás külön effekttel, képernyő-villanás és rázkódás). *(dice-fx.js)*
- **Token-effektek:** sebzéskor rázkódás és vörös villanás, gyógyításkor zöld „+", halál-effekt, a soron lévő token arany gyűrűje és hullámai, sima csúszás mozgatáskor.
- **Státusz-részecskék:** tűz, méreg, fagy, alvás, kábulat, düh.
- **Felület-animációk:** panelek beúszása, felugrók, körmenü-gombok sorban, mentésjelző, kezdeményezési sor fényfutása. *(animations.css)*
- **Jelenet-áttűnés a témához igazítva.**
- **Lebegő részecskék a jeleneten:** por, szentjánosbogarak, hamu, parázs, falevelek, varázs-spórák.
- **Villámlás** (villám-vonal, rázkódás, mennydörgés), a játékos ablakkal szinkronban. *(weather-fx.js)*

## 4. Köd (újraépítve)
- **Puha szélű, maszk-alapú köd**, színválasztóval (éjkék, szürke, lila, mélyzöld, pergamen, fekete, egyedi), ködfoszlány-textúrával, kérésre mozgó változattal.
- **Külön átlátszóság** a GM-nek és a játékosoknak.
- **Eszközök:** ecset, radír, téglalap és sokszög köd / felfedés, mindent befed, mindent felfed. *(fog-tools.js)*

## 5. Rács, mérés, térkép
- **Rács-típusok:** négyzet, hexagon (hegyes és lapos tetejű), rács nélkül. A tokenek hexagon-közepekre igazodnak.
- **Átlós szabály:** pontos, 5-5-5, 5-10-5. **Mértékegység:** láb, méter, km, mérföld, egy mező távolsága szabadon.
- **Vonalzó és sablonok** a rács szerint mérnek.
- **Varázslat-sablonok:** kör, kúp, kocka, vonal, méretkiírással és az **érintett tokenek** listájával.
- **Alakzatok és feliratok:** téglalap, kör, vonal, nyíl, szöveg, alakzat-radír. *(shapes.js)*
- **Térkép színkorrekció:** fényerő, kontraszt, telítettség, színárnyalat.
- **Mozgó (videó) háttér:** MP4 és WebM, simább lejátszás (30 kép/mp).
- **Drag & drop:** egy képet a vászonra húzva az a térkép lesz, Shift nyomva token. Weboldalról húzott képet is elfogad.
- **Beérkezett képek (előkönyvtár):** több fájl egyszerre érkezik ide, típus-tippel (térkép, token, tárgy). Innen átrakhatod az asset könyvtárba, a token könyvtárba vagy a jelenetre, tömegesen és egyenként. *(inbox.js)*
- **Ping** (Alt + kattintás vagy dupla kattintás) és **megosztott mutató** (spotlight) a játékos nézetben.
- **Jelenet-lista:** bélyegképek és mappák.

## 6. Falak, ajtók, zónák
- **Falak és ajtók** adatként, a tokenmozgás blokkolásával (Alt: GM átmehet).
- **Típusok:** fal, ablak, egyirányú fal, ajtó, zárt ajtó, titkos ajtó (kattintással nyit, felold, felfed, Ctrl+kattintás zárol).
- **Dungeon Szerkesztő összekötve:** PNG és falak átküldése a VTT-be, rács-illesztéssel.
- **Zónák:** belépéskor üzenet, ping vagy áthelyezés másik jelenetre (portál, lépcső). *(zones.js)*
- **Token küldése másik jelenetre.**

## 7. Tokenek
- **Aura, rétegek** (előre és hátra), **csoportos kijelölés**.
- **Token árnyék, névcímke stílus** (egyszerű vagy lekerekített), **csapatszín** (játékos, szövetséges, ellenség, semleges), címke-méret.
- **Gyors akciók** a körmenüből (nevesített dobások, pl. `1d20+4; 1d6+2`).
- **További csíkok** a HP mellett, **halálmentők, koncentráció-jelző**, **CR**.
- **Csatolás** (a tokenek együtt mozognak), **célzás** (T), HP-változtatás a célzottakra is.
- **Tömeges szerkesztés** a kijelölt tokenekre, **automatikus számozás** (Goblin 2, Goblin 3).
- **Token-könyvtár:** mappák, címkék, keresés, CR. *(token-tools.js, library-tools.js)*

## 8. Kezdeményezés, harc, chat
- **Kezdeményezés:** kör-váltás jelzés, sorrend a játékos nézeten.
- **Harc-napló:** ki mennyit sebzett vagy gyógyított (opcionális „Ki okozta?" mezővel), **harc összesítő** gombbal és automatikusan a harc végén. Csak a GM chatjében látszik.
- **Kocka gombok** (d4–d100, darabszám, módosító, **rejtett** jelölőnégyzet).
- **Rejtett GM-dobás** (`/gmroll`) és **Felfed** gomb.
- **Beszélő-választó:** a GM token nevében írhat, `/me` és `/ooc`.
- **Dobás másolása** Discord-formátumban (kattintás a dobásra).
- **Chat napló mentése** .txt fájlba.
- **Dobás-statisztika és szerencsemérő:** átlagok, kritikusok, mellédobások, vicces címek (Szerencsés csillag, Sötét felhő, Kritikus király, Mellédobás-mester), megosztás a chatben és a Discordon. *(dice-stats.js)*

## 9. Discord és streamelés
- **Discord webhook:** dobások, kör-váltás, harc összesítő, jelenetváltás, handoutok, statisztika. Az URL csak a böngészőben tárolódik. *(discord.js)*
- **Stream-barát játékos nézet:** kezdeményezési sáv (a rejtett szörnyek neve „???"), helyszín-felirat jelenetváltáskor. *(stream-view.js)*
- **📋 Nézet** gomb: a játékosok nézetének képe a vágólapra vagy a Discordra.
- **Játékos-összefoglaló kép:** HP-csíkok, állapotok, AC, sorrend.
- **Külön játékos nézet** a megosztáshoz, a handoutok oda is megjelennek.

## 10. Jegyzetek és szervezés
- **Játékidő** (nap és napszak), **handoutok** (kép, szöveg, megosztás), **jegyzetkereső**.
- **Session jegyzetek,** karakter notes, **csapat-készlet** (pénz, közös tárgyak, napló, osztás).

## 11. D&D 5e segédletek
- **Passzív értékek** áttekintése (Észlelés, Nyomozás, Beleérzés).
- **Találkozás-nehézség becslő** (XP-küszöbök, szörny-szorzó).
- **Karakterlapok** és béta karakterlap. *(dnd5e-tools.js)*

## 12. Hangok
- **Soundboard** külön modulban, új effektekkel: mennydörgés és ping-hang.

## 13. Dungeon Szerkesztő javításai
- Visszalink, valósághű PNG-export, path-kirajzolás, radír, gyorsbillentyűk, kurzor, zoom.
- **Ajtó eszköz**, undo a színekre és beállításokra is, rács-illesztett export.
- A szerkesztő saját betöltési hibája (`bindCanvas`) kijavítva.

## 14. CAIN rendszer (a CAIN 1.4 szabálykönyv alapján)
Csak CAIN rendszerben látszik: a jobb oldalon új **☠ CAIN** fül. *(cain.js)*
- **CAIN-kockadobás:** d6-kockakészlet (készség 0–3D + előny max +3D, 4+ sikeres, nehéz esetén csak a 6). Nulla kockánál 2d6, a kisebb számít. Kockázatos dobásnál kockázati kocka a következménnyel. Burst +1D (fizetés Bursttel vagy 1d3 Bűnnel), **Isteni Gyötrelem** (pátosz → +1D, plafon fölött is, ülésenként és jelenetenként egyszer). Sikertelen dobás +1 pátosz.
- **Chat-parancsok:** `/cain force +1 hard risky burst da`, `/cain 2 +1`, `/fate`, `/d3`, `/risk`. A dobás animált (sikeres kockák kiemelve, SIKER/KUDARC felirat), és a Discordra is megy.
- **Talizmánok:** nevesített, szegmentált számlálók vágásokkal, láthatóság-kapcsolóval. A dobás sikerei egy gombbal rávágódnak. A **nyilvános talizmánok** a játékos nézet alján látszanak.
- **A lap szabályai automatizálva:** PSYCHE a Kategória fele, **stressz-talizmán** (6 − sérülések), túlcsordulás sérülést ad (+1 pátosz), 3 sérülésnél a halál szélén, azonnali halál (7+ stressz is), **dacolás a sorssal**, nem halálos stressz. **Horgok** 3 vágásos talizmánként (beváltással). **Bűn:** 1d3 Bűn burst helyett, kapacitás, túlcsordulás-ellenőrzés ellenállás-dobással (d6 + Sin-jelek, az 1-es mindig átmegy), Sin-jel. **Küldetés vége** (Bűn felezés, túlélt küldetések → Kategória), **Ülés vége** (4 szegmenses XP → fejlődés, pátosz törlése), friss kezdés.
- **Vadászat-követő:** fázisok, **Feszültség** (3) és **Nyomás** (6) talizmán. Jelenet vége +Feszültség (konfliktusban és eligazításon nem), betelve Nyomás +1 és Feszültség-lépés javaslat. **Csoportos pihenés** (2d3 kiosztás Burst, stressz vagy horog közt, Nyomás +1), 1-es kockázati kocka → Feszültség, vadászat vége.
- **Bűn-lap (Admin):** típus, forma, Kategória, domének, **végrehajtási talizmán** (8 + Nyomás + Kategória), visszavonulás a palotába 4 vágásnál, **trauma-ellenszerek** (d3), kimenetek: Végrehajt / Kudarc / Megkímél scrip-kifizetéssel. A játékosok nem látják.
- **Referencia:** Kategória-összehasonlító (könnyebb, nehezebb, nem kell dobni, lehetetlen), Kategória-táblázat, szabály-emlékeztető.
## 15. Rendszerválasztó és ROOT rendszer
- **Új rendszerválasztó** *(picker.css)*: nagyobb, üvegszerű ablak, színátmenetes háttér és pontrács, rendszerenként saját kiemelő szín, emelkedő kártyák és rövid leírás átvitelkor, mobilon egy oszlop.
- **ROOT** a "Hamarosan" kártya helyén: választható, de csak egy "fejlesztés alatt" oldalt mutat, a gombbal vissza lehet lépni a rendszerválasztóra.

## 16. Nyelvválasztás (magyar / angol)
- **🌐 HU / EN gomb** a felső sávban és a rendszerválasztó sarkában. A választás megmarad (localStorage), alapértelmezett a magyar. *(i18n.js)*
- A program szövegei magyarok; angol módban egy fordító réteg cseréli a megjelenő szövegeket (szövegek, `title`, `placeholder`, `aria-label`, `alert` / `confirm` / `prompt`, a vászonra írt szövegek), és visszaváltáskor pontosan visszaállítja az eredetit. Az újonnan megjelenő szövegeket (chat, állapotsor, felugró ablakok) is fordítja.
- **Szótárak:** `i18n-en-ui.js` (felület), `i18n-en-app.js` (üzenetek, eszközök), `i18n-en-cain.js` (CAIN és D&D eszközök), `i18n-en-extra.js` (kiegészítések). Pontos egyezés mellett `{}` / `{#}` helyettesítős minták is vannak (pl. `"{} másolat": "{1} copy"`).
- Új szöveg hozzáadása: böngésző-konzolban `FeliI18n.missing()` kilistázza a még fordítatlan szövegeket, ezeket kell az `i18n-en-extra.js`-be felvenni.
- Nem fordítva: a Dungeon Szerkesztő külön oldala, a Discordra küldött üzenetek, a felhasználó saját szövegei (nevek, jegyzetek).

## 17. Feli's OCRC (kapcsolati térkép)
- **🕸 OCRC** gomb a felső sávban: a térkép a VTT-n belül, teljes képernyős rétegben nyílik (Esc vagy ✕ Vissza). Önállóan is megnyitható: `kapcsolati-terkep.html`. *(tools.js, kapcsolati-terkep.html)*
- Karakterek profilképpel, leírással, saját mezőkkel és galériával; elnevezett, irányított kapcsolatok; több térkép.
- **Mentés:** térképenként külön kulcs a böngésző tárolójában, a képek a VTT közös képtárolójában (egy kép csak egyszer tárolódik, a VTT takarítása nem törli). Kampányoktól független: minden kampányból ugyanaz látszik.
- Két nyitott lap nem írja felül egymás térképeit; az egyikben tett változás a másikban is megjelenik.
- **Visszavonás** karakter, kapcsolat, kép és térkép törlése után (a felugró sávban, néhány másodpercig).
- **Export:** egy térkép vagy az összes térkép egy fájlban (biztonsági mentés), képekkel együtt. Az import mindkettőt elfogadja.
- A GIF-ek megtartják az animációjukat (4 MB-ig).
- **Sötét mód** (szemkímélő): 🌙 / ☀️ gomb a fejlécben. Alapból a Windows sötét/világos beállítását követi, a kézi választás megmarad.
- Nem fordítva angolra.
## 18. Főmenü
- Oldalbetöltéskor minden előtt egy nagy főmenü (**Feli's Dungeon Tools**) jelenik meg hat kártyával: felül **Feli's OCRC**, **Feli's VTT** (benne a Dungeon Szerkesztővel) és **NPC-generátor**, alul **Világ-wiki**, **Arcképcsarnok** és **Token-készítő**. *(hub.js, hub.css)*
- **Kinézet:** sötét fantasy hangulat, mint az Arcképcsarnoké: meleg fekete háttér, felszálló parázs, sárgaréz keretes kártyák saját színnel, dőlő kártyák egérrel, kiosztás-animáció. A VTT témái nem színezik át.
- **Ablakhoz igazodik:** széles nézetben a főmenü arányosan akkorára méreteződik, hogy görgetés nélkül kiférjen (nagyon kicsi ablaknál inkább görgethető, hogy olvasható maradjon); keskeny nézetben egy oszlop. A VTT felületméret-beállítása nem hat rá.
- A VTT-be ágyazott eszközök (OCRC, NPC, wiki, Arcképcsarnok) a böngésző saját 100%-os méretében jelennek meg, a VTT felület-kicsinyítése nélkül. *(topbar.css)*
- A külön eszközök neve „Feli's Dungeon Tools”; csak maga a virtuális asztal „Feli's Cauldron VTT”.
- **Feli's OCRC:** megnyitja a kapcsolati térképet; a ✕ Vissza gomb vagy az Esc visszavisz a főmenübe.
- **Feli's VTT:** a kampányválasztó jön. Ha még nincs belépés, előbb a belépő ablak, utána a kampányválasztó (belépés után mindig a kampányválasztó jelenik meg).
- Visszaút a VTT-ből: ☰ Menü → 🏠 Főmenü. Billentyűzet: 1 = OCRC, 2 = VTT, 3 = NPC-generátor, 4 = Világ-wiki, 5 = Arcképcsarnok, 6 = Token-készítő, nyilak a kártyák között. A külön játékos ablakban nincs főmenü.
## 19. NPC- és névgenerátor
- Új eszköz: a főmenü harmadik kártyája, vagy a VTT-ben ☰ Menü → 🎭 NPC-generátor (a VTT-n belül nyílik, Esc: vissza). Önállóan is megnyitható: `npc-generator.html`.
- **NPC:** név, nép, nem, kor, foglalkozás (a választott közeg szerint: város, falu, út, nemesség, alvilág, templom), külső, jellem, beszédmód, motiváció, titok, kalandhorog, hozzáállás. Minden mező átírható, egyenként újragenerálható (🎲) és rögzíthető (🔒). ↶ Előző, ⭐ Mentés (megmarad), 📋 Másolás. Szóköz: új NPC.
- **Nevek:** saját szótagkészletekből népenként (ember, magyaros ember, elf, törpe, félszerzet, gnóm, ork, tiefling, sárkányszülött), plusz település-, fogadó- és boltnevek. Kattintásra másol.
- **🕸 OCRC-be:** karakterként a választott OCRC-térképre (leírással és adatokkal); ha az OCRC nyitva van, azonnal megjelenik. **📚 Token könyvtárba:** a VTT megnyitott kampányának token könyvtárába, az „NPC-k” mappába (csak a VTT-ből megnyitva).
- Ugyanaz a világos / sötét téma, mint az OCRC-nek (közös beállítás).

## 20. Naptár és időjárás
- Új panel a 📝 Jegyzet fülön, a Játékidő alatt (csak a GM látja). *(calendar.js, calendar.css)*
- A Játékidő „N. nap” értékéből saját naptár szerinti dátum: hónap, nap, év, a hét napja, évszak, ünnep, holdfázisok. Sablonok: Gregorián (magyar hónapnevekkel) és Fantasy (12 × 30 nap), vagy teljesen saját (hónapok, napnevek, ünnepek, holdak, kezdő dátum). Kampányonként mentődik.
- **Időjárás** az éghajlat (mérsékelt, hideg, sivatagi, trópusi, tengerparti, hegyvidéki) és az évszak alapján, napról napra folytonosan (hőmérséklet, szél, rövid játékbeli hatás). Új napon automatikusan generálódhat és a chatben bejelenthető.
- **🎬 Jelenetre:** eső / hó hangulat a nyitott jelenetre, zivatarnál villámlással. **💬 Chatbe:** dátum és időjárás a chatbe.---

## 21. Világ-wiki
- Új eszköz: a főmenü negyedik kártyája, vagy a VTT-ben ☰ Menü → 📖 Világ-wiki (a VTT-n belül nyílik, Esc: vissza). Önállóan is megnyitható: `lore-codex.html`.
- **Oldalak** kategóriákkal (helyszín, frakció, személy, isten / vallás, lény, tárgy, esemény, egyéb), címkékkel, borítóképpel és „🔒 Csak GM” jelöléssel. Több világ, mindegyik külön mentéssel; export (egy világ vagy mind) és import.
- **Írás:** `[[Oldal]]` vagy `[[Oldal|felirat]]` link (ha még nincs ilyen oldal, egy kattintással létrejön), `**félkövér**`, `*dőlt*`, `# címsor`, `- lista`, `> idézet`. Szerkesztés közben élő előnézet; átnevezéskor a rá mutató linkek is átíródnak. Minden oldal alján: mely oldalak hivatkoznak rá.
- **GM-titok:** `[titok]` … `[/titok]` blokk. A 📋 Játékos-szöveg (pl. Discordra) és a 📜 Handoutként a VTT-be gomb ezt kihagyja. A handout a megnyitott kampányba kerül, még megosztás nélkül.
- **Kapcsolatok:** az OCRC karakter-ablakában 📖 Wiki gomb (megnyitja vagy a karakter adataival létrehozza az oldalát); az NPC-generátorban 📖 Wikibe gomb (Személy-oldal, a titok GM-titokként).
- Gyorsbillentyűk: `N` új oldal, `E` szerkesztés, `/` keresés, Esc kész / vissza. Közös világos / sötét téma az OCRC-vel és az NPC-generátorral.

## 22. Arcképcsarnok
- Új eszköz: a főmenü ötödik (széles) kártyája, vagy a VTT-ben ☰ Menü → 🎴 Arcképcsarnok (a VTT-n belül nyílik, ✕ Vissza vagy Esc: vissza). Önállóan is megnyitható: `karakterek.html`.
- Kis kártyák rácsban (kép, név, alcím); kattintásra animáltan kinyíló nagy lap: kép, titulus, faj / nép, kaszt / szerep, kor, származás, címkék, leírás, megjegyzés. Lapozás nyilakkal, címkére kattintva keresés.
- Felvétel, szerkesztés, törlés (megerősítéssel); kép tallózással, ráhúzással vagy Ctrl+V-vel, feltöltéskor átméretezve. Kártyaszín hét árnyalatból.
- Saját IndexedDB tároló (`karakterkartyak`), export / import JSON-be képekkel együtt (hozzáadás vagy teljes csere). Keresés név és címke szerint, ékezet nélkül is. Mindig sötét, fantasy hangulatú kinézet; nincs angolra fordítva.

## 23. Idővonal az OCRC-ben
- Az OCRC fejlécében új váltó: **🕸 Kapcsolatok | ⏳ Idővonal**. Az idővonal térképenként külön van, és ugyanazokat a karaktereket használja. *(kapcsolati-terkep.html)*
- Ugyanaz a pöttyös vászon: húzással mozgatható, görgővel (vagy a jobb alsó + / − gombbal) az időlépték nagyítható évtől évezredekig; ⛶ = mindent mutass. A tengelyen kerek évszámok.
- **Események:** cím, év, opcionális záró év (időtartam, pl. háború — sávként fut a tengely fölött), szöveges dátum (pl. „Fagyhó 3.”), szín, leírás és szereplők a térkép karakterei közül. A kártyák a tengely fölött és alatt maguktól sávokba rendeződnek, nem takarják egymást. Kártyát vízszintesen húzva áthelyezhető az időben; kattintásra szerkesztő; dupla kattintás az üres idővonalon = új esemény ott. Törlés visszavonható. Negatív év is lehet.
- **Korszakok:** színes sávok a háttérben (🏛 Korszak, a nevükre kattintva szerkeszthetők). ⚙: évszám utótag (pl. „DR”), ez látszik a tengelyen és a dátumokban.
- **Szereplők:** a bal alsó sávban egy karakterre kattintva csak az ő eseményei világítanak (Esc: vissza). A Kapcsolatok nézetben a karakter menüjében új **Idővonal** fül: az eseményei időrendben, kattintásra odaugrik; „+ Új esemény vele”.
- Keresés: az eseményekre szűr (cím, leírás, dátum, szereplőnév), Enter odaugrik. 📖 Wiki gomb: az esemény oldala a Világ-wikiben („Esemény” kategória, a szereplők linkként).
- Az idővonal a térkép mentésében és exportjában van, az import megtartja. Közös világos / sötét téma.

## 24. Családfa az OCRC-ben
- Harmadik nézet a váltón: **🌳 Családfa**. Nincs külön adata: a térkép kapcsolataiból rajzolódik ki, a kapcsolat neve alapján (ékezet nélkül is): `A → B: szülője / apja / anyja / nevelőapja …` = A a B szülője; `gyermeke / fia / lánya` = A a B gyermeke; `házastársa / férje / felesége / hitvese` és `testvére / bátyja / öccse / nővére / húga / ikertestvére` iránytól függetlenül. *(kapcsolati-terkep.html)*
- **Elrendezés:** generációnként sorok, a házastársak egymás mellett (két összefonódó gyűrű köztük), a gyerekek a szüleik alatt, gyűjtővonallal; többször házasodott karakter a társai között. Testvér közös szülő nélkül: szaggatott híd, és a testvére mellé kerül. Külön családok egymás mellett.
- **Kattintás egy karakterre:** a családja (szülei, házastársa, testvérei, gyermekei; a közös szülős testvérek is), rokon hozzáadása meglévő vagy ＋ új karakterként (az új karakter a térképre is felkerül), rokonság törlése visszavonással. Ismétlődő rokonságot és kört (valaki a saját őse) nem enged. 🧬 Ősök és utódok: csak az ő ága világít (Esc vagy kattintás az üres részre: vissza).
- Születés / halál éve a név alatt: az Adatok fül „Születés” / „Halál” mezőjéből, vagy az idővonal „… születése” / „… halála” eseményéből.
- A felvett rokonság rendes kapcsolatként a kapcsolati térképen is látszik. A karakter menüjében (⋯): „Családja” és „Megnézem a családfán”. Keresés, nagyítás, ⛶, húzás ugyanúgy, mint a térképen.

## 79. 🗺 Térképek 2.: folyók, éghajlat, országok, régió, kikötők, helyek, wiki (2026-12-04)
- **Világtérkép – folyók és tavak:** a domborzatból számolt vízgyűjtő (elárasztás a tengertől befelé, a mélyedésekből tó), a folyók a nagyságuk szerint szélesebbek. *Folyók* gomb.
- **Éghajlati övek:** hőmérséklet (szélesség, magasság) és nedvesség (a tengertől való távolság, szélességi övek) szerint: tundra, tajga, erdő, puszta, sztyepp, sivatag, szavanna, bozót, esőerdő, hegyvidék, örök hó. Új színvilág: *🌿 Éghajlati övek*; a súgócímke mindenhol mondja, mi van az egér alatt.
- **Városok és országok:** a part és a folyók mentén, a mérsékelt övben szívesebben; 2–7 ország fővárossal, határral és névvel (*Városok*, *Országok* gomb). Kattintás egy városra: kártya (átnevezés, országnév, wikioldal) és **🏰 Megnyitás a Városgenerátorban**: a város mérete, fala, vára és vize (kikötő, folyó) a világ adataiból jön, mindig ugyanaz a város.
- **🔍 Régió:** egy kijelölt téglalapból részletes tájtérkép (nagyobb felbontásban, részletzajjal, saját patakokkal és tavakkal, a világ folyói kanyargós vonalként, falvak és várak). ← Vissza a világhoz.
- **Díszítés:** keret, iránytű, mérföldskála (km), tengeri kígyó, bálna, vitorlás a nagy, üres vizeken.
- **Városgenerátor – víz:** folyó (hidakkal), tengerpart mólókkal, vagy mindkettő; a víz alá eső házak, utak és falszakaszok elmaradnak. *Víz* választó (véletlen is).
- **Városgenerátor – 📍 helyek:** fogadók, kocsma, templom, piac, vár, városháza, könyvtár, őrség, kúria, boltok, műhelyek, tolvajcéh, kikötő, a negyedek fajtája szerint, névvel, tulajdonossal és leírással. Kártya: 🎲 másik, átnevezés, leírás, elrejtés, wikioldal. A képre is rákerülnek.
- **Wiki-kapcsolat:** *📖 Minden hely a wikibe* (Világtérkép: világ, országok, városok, feliratok; Városgenerátor: a város és a helyei), egymásra hivatkozó oldalakkal; ami már megvan, megmarad. Az így készült oldalakon **🗺 Megnyitás a térképen**: visszaugrik pontosan oda (a várost, a helyet is megnyitja).
- Új üzenetek az eszközök között: `feli-wiki-ensure` (több oldal egyszerre), `feli-map-open` (térkép megnyitása állapottal); a wikioldal új mezője: `map`.
- *(vilag-mag.js, vilagterkep.html, varosgenerator.html, lore-codex.html, tools.js, sugo.html, hub.js)*

## 78. 🌍 Világtérkép-generátor (2026-12-04)
- John Olsson nyílt forrású Fractal Worldmap Generatora (1999, C) JavaScriptre átültetve; net és külön program nélkül fut. Gomb a főmenü „További eszközök” sorában és a VTT ☰ menüjében.
- Csúszkák: víz aránya, jégsapkák, tagoltság (kevés törésvonal: nagy kontinensek, sok: szigetvilág). Öt színvilág (atlasz, pergamen, eredeti 1999, tervrajz, vulkáni), domborzat-árnyék, fokhálózat, világnév, saját feliratok kattintással, mentett világok (`feli.vilagok`).
- **🌍 Glóbusz nézet:** húzással forgatható, görgővel nagyítható gömb légkörrel; a feliratok követik. A sík térkép is körbeforgatható.
- Kivitel: VTT-jelenet háttere, handout, wiki-borító, PNG (térkép 2048 × 1024, glóbusz 1600 × 1600; nagyobb felbontásban újraszámolva, ugyanazzal a maggal).
- Az eredetihez képest: ismételhető mag, terület szerinti víz- és jégarány, a sarkok felé szélesedő simítás (nincsenek vízszintes sávhibák), a jégsapka a szélesség és a domborzat szerint (az eredeti kitöltése a partok mentén kúszott). Részletek: `Map Gen\Fractal Worldmap\OLVASSEL.md`.
- **Licenc:** GPL v2 vagy újabb. Saját használatra nincs vele teendő.
- *(vilagterkep.html, vilag-mag.js, Map Gen\Fractal Worldmap\, tools.js, topbar.js, hub.js, index.html, sugo.html)*

## 77. 🃏 Tintakártya: titkos blöffölős kártyajáték (2026-12-03)
- **Easter egg:** a főmenüben begépelve **`tinta`**. Tinta önti el a képernyőt, és megnyílik az asztal. Látható gombja nincs, a súgóban sem szerepel; a debug ablakból is indítható.
- **Szabály:** 20 lap (3 × 6 színes, Elenora firkája, Radír), négy játékos. Lefordítva teszel egy lapot, és azt állítod, hogy a kért színű. Bárki rákiálthat: PACA! Három paca: kiestél; ha valakinek elfogy a lapja, vége, a legtöbb pont nyer.
- **Pontok** (a `tinta.html` `P` sorában állítható): elhitt hazugság +2, igaz +1, lebukás −1 és paca, jó PACA! +1, téves PACA! −1 és paca, elsőnek elfogyó lap +2.
- Az ellenfelek a `Vendegek` mappa lakói (hárman választhatók). Hazugságnál néha izzadnak, rángatóznak; a paca az arcukra kerül. A `vendeg.txt`-ben két új, elhagyható sor: `Blöff:` és `Kártyánál:`. Partinként egy belesés.
- A rajzolt arcok (`face`) átkerültek az `ust.html`-ből az `ust-rajz.js`-be. Statisztika: `feli.tinta`. Az exét nem kell újrafordítani.
- *(tinta.html, ust-vendeg.js, ust-rajz.js, hub-fun.js, hub.css, tools.js)*

## 76. 🍲 Feli üstje: titkos italkeverős játék (2026-12-03)
- **Easter egg, mint az SCPNET:** a főmenüben begépelve **`kotyvasz`**. A logó üstje kifut, elönti a képernyőt, és megnyílik az ivó. Látható gombja nincs, a súgóban sem szerepel; a debug ablakból is indítható (🍲 Feli üstje).
- Nyugodt játék, óra nélkül: esténként öt vendég. Alap + ízek + hőfok + **egy csipet varázslat** (10 csavar, pl. Felhőpehely: lebeg tőle), keverés egérrel körözve vagy gombbal. Rontani nem lehet, a vendég legfeljebb meglepődik.
- 28 ital (8 ismert, 20 felfedezhető), 8 törzsvendég 25 jelenetnyi történettel, betérő vendégek, bolt (11 új hozzávaló, 6 berendezés), Receptkönyv. Egy ismert ital handoutként átküldhető a VTT-kampányba.
- **2. kör (2026-12-03):** közeli, nagy üst; a hozzávalókat az egérrel kell belehúzni (öntés, belehullás, csobbanás; billentyűzettel Enter); rajzolt ivó, üvegek, berendezés, árnyalt, pislogó vendégek és bögre *(ust-rajz.js)*.
- **Vendégek a `Vendegek` mappából:** minden almappa (vagy odadobott kép) egy vendég, bárki törölhető és betehető, bármilyen névvel. A szövege és a kérése a `vendeg.txt`-ben; kitalált hozzávalóból és csavarból saját üveg lesz. Sablon és útmutató: `Vendegek\_SABLON` (`HOGYAN.txt`). A játékban 👥 Vendégek: mit értett meg, újraolvasás, „Jöjjön!”. Az új vendég még aznap este beül, a saját vendég rendelései sorban jönnek és csak a saját szövegét mondja, az átírt szöveget a játék visszakattintáskor magától beolvassa; a lemásolt sablonban maradt „Sablon Sanyi” név helyett a mappa neve számít. A listát az exe adja (`__vendegek.json`), **újra kell indítani** *(ust-vendeg.js, FelisDungeonTools.cs)*.
- Bezáráskor leáll, a haladás megmarad (`feli.ustje`, az automatikus mentésben is benne van). Új ital, vendég, hozzávaló: `ust-adatok.js`.
- *(ust.html, ust-adatok.js, hub-fun.js, hub.css, tools.js)*

## 75. 🔍 v2.5 és teljes ellenőrzés (2026-12-03)
- Verzió: **2.5 béta**, új „Mi változott?” lista.
- Átnézve: mind a 18 eszközoldal, a főmenü, a debug ablak 43 gombja, a VTT 115 gombja (törlés, import, Discord nélkül), a játékos nézet, zene, hangulatok, angol mód, visszavonás, automatikus mentés és visszaállítás képekkel, ablakméretek.
- Javítva: a játékos nézetben harc közben a „JÁTÉKOS NÉZET” felirat eltakarta, ki következik (most alul van); a Súgó telefonon oldalra kilógott; egy repülő könyv csak egyszer számít.
- *(hub.js, hub-fun.js, animations.css, sugo.html)*

## 74. 🐛 Könyvmoly és 🖍 Elenora firkái (2026-12-03)
- A Könyvespolc olvasójában ritkán (4–9 percenként, nyugodt olvasásnál) átmászik egy **könyvmoly**: kattintásra lecsapható (számláló: `feli.konyvmoly`), különben megrágja az oldal sarkát. Lapozásra begyógyul.
- **Elenora** néha zsírkrétával rárajzol az oldal képére (bajusz, szemüveg, korona, nyuszifül, szív, nyíl, cica). Húzható, dupla kattintásra törlődik, a könyv bezárásakor eltűnik. A PDF-hez és a könyvből vett tokenekhez nem nyúl.
- Kérésre: az olvasó 🖍 gombja (firka), jobb klikk rajta (moly). Kikapcsolás a polcon: **🖍 Mókák**. Csökkentett mozgásnál magától nem jelennek meg.
- *(konyv-moka.js, konyvek.html)*

## 73. 👹 Szörny a könyvből a térképre (2026-12-03)
- A Könyvespolc olvasójában a **👹 Szörny** gomb (`M`) felismeri az oldal statblokkjait (2014-es és 2024-es forma, két hasáb, több szörny egy oldalon), és szerkeszthető űrlapba tölti. Lerakás 1–20 példányban, rejtve is, kidobott HP-val, kezdeményezéssel; vagy a token könyvtár „Szörnyek” mappájába.
- A token gyors akciói a könyv támadásai (találat és sebzés, mentődobásnál a DC a névben); a lapja a statblokk képe; a jegyzete a teljes szöveg. ✂ a könyv rajzából kerek token.
- Kézi bekeretezés és folytatás (másik hasáb, következő oldal).
- A token könyvtár elemei mostantól akciókat és lapképet is vihetnek (bedobás, encounter).
- Próba: Monster Manual és Volo's, 586 felismert statblokk; HP szinte mindenhol, az AC kb. 6%-nál kézzel írandó. Az oldalak szavait az exe adja (`__konyv/sorok`), ezért **az exét újra kell indítani**.
- *(szorny.js, konyvek.html, launcher\KonyvSorok.cs, Konyvek.cs, build.ps1, tools.js, src\app 01, 22, 26)*

## 72. 🏰 Városgenerátor (2026-12-03)
- A `Map Gen` mappában lévő nyílt forrású középkori városgenerátor (Oleg Dolya / Watabou, TownGeneratorOS) JavaScriptre átültetve; net és külön program nélkül fut. Gomb a főmenü „További eszközök” sorában és a VTT ☰ menüjében.
- Négy méret, rögzíthető városfal / vár / főtér, hét színvilág, városnév, negyednevek, saját feliratok, mentett városok (`feli.varosok`). Kivitel: VTT-jelenet háttere, handout, wiki-borító, PNG (2400 × 2400).
- **Licenc:** az eredeti és a `varos-mag.js` GPL v3. Saját használatra nincs vele teendő; ha a programot egyszer nyilvánosan terjeszted, a GPL feltételeit be kell tartani (a `Map Gen\LICENSE` maradjon mellette).
- *(varosgenerator.html, varos-mag.js, tools.js, topbar.js, hub.js, index.html)*

## 71. 🏠 A főmenü mindig kifér (2026-12-03)
- A menü újraméreti magát, ha betöltés után nő meg valami (üdvözlő sáv, évszakos dísz); eddig ilyenkor felül és alul kilógott.
- Atlasszal (6 + 5 kártya) szélesebb az elrendezés; a kártyák egyforma magasak, a címek egy vonalban vannak. Laptopméretben tömörebb, 800 képpontnál alacsonyabb ablakban a kártyák hosszú leírása elmarad.
- *(hub.js, hub.css)*

## 70. 🎵 Zene közvetlenül a VTT-ből (2026-12-03)
- A fejléc **🎵** gombjából rögtön indul a zene, nem kell előtte megnyitni a lejátszó ablakát. A hangulat-jelenetek zenéje is így indul.
- A lejátszó láthatatlanul a VTT-ben fut. A külön ablak megnyitva átveszi a zenét ugyanonnan, így sosem szól kettő. Ha az ablak már nyitva van, a 🎵 továbbra is azt vezérli.
- *(music-remote.js, zenelejatszo.html, kampany.js)*

## 69. 📕 Könyvespolc: PDF-szabálykönyvek (2026-12-03)
- Új kártya a főmenüben (és a VTT ☰ menüjében): a **`PDF BOOKS`** mappa könyvei borítóval. Új könyvhöz elég bemásolni a PDF-et.
- Az oldalakat az exe rajzolja ki a Windows beépített PDF-motorjával, kész képként (1600 képpont, nagyításkor 2600), a szomszédos oldalak előre betöltődnek. Gyorsítótár: `%LOCALAPPDATA%\FelisDungeonTools\Konyvek` (legfeljebb kb. 3 GB; nyugodtan törölhető).
- Görgetés, 1 vagy 2 oldal, nagyítás, nappali / esti / sötét papír, bélyegképek, könyvjelzők, az oldal szövegének másolása, az eredeti PDF megnyitása. Megjegyzi, hol tartottál (`feli.konyvek`).
- **Keresés** egy könyvben vagy mindben: a `PDF BOOKS\.kereses` szövegfájljaiból. A Monster Manual, a DMG, a Xanathar és a Tasha szövegét a Windows szövegfelismerője készítette. Új könyvhöz: `launcher\konyv-szoveg.ps1` (enélkül a PDF saját szövege, ha van a gépen Git).
- A főmenü kártyái: 5 + 5, bekapcsolt Atlasszal 6 + 5. Az exét újra kell indítani.
- *(konyvek.html, launcher\Konyvek.cs, KonyvOcr.cs, konyv-szoveg.ps1, build.ps1, FelisDungeonTools.cs, tools.js, topbar.js, hub.js, hub.css, index.html)*

## 68. 🖥 SCPNET: a saját játék mint easter egg (2026-12-02)
- A főmenüben begépelve **`scp`**: a főmenü kb. 5 másodperc alatt darabokra esik (tépés, szétcsúszó kártyák, elromló szövegek, hibaablakok, a VISSZHANG szavai, kék halál, összeomló képcső, saját hanggal; teljesítmény módban és csökkentett mozgásnál rövid, nyugodt változat), aztán bekapcsol a Windows 95-ös SCP-rejtvényjáték (`scpnet.html`, a `Desktop\dnd\fake-pc.html` másolata; az eredeti érintetlen). A debug ablakban is indítható (🖥 SCPNET).
- **Kilépés:** Start → Leállítás → Kikapcsolás, majd kattintás; vagy bármikor a képernyő tetején, középen a halvány „⏏ Kilépés a Könyvtárba” fül. Utána Elenora is mond valamit.
- Kilépéskor a játék teljesen leáll (a hang és a fertőzés-óra is), a haladás megmarad (`scp_win95_v1`, az automatikus mentésben is benne van). Az önállóan megnyitott régi fájl mentése külön van, nem jön át.
- A játék megtartja a saját egérmutatóját. Önállóan megnyitva a `scpnet.html` is az eredeti módon fut.
- **Javítások (2026-12-03):** a fertőzés állása is megmarad kilépéskor és újraindításkor (vesztéskor, nyeréskor és újrakezdéskor törlődik); a VISSZHANG felugró ablakai gépelés közben nem veszik el a fókuszt; a záró játékidő csak a tényleges játékot számolja; Halász belépésekor „négy kód” szerepel.
- *(scpnet.html, tools.js: `unload` jelölés, hub-fun.js, hub.js, hub.css, kurzor.js)*

## 67. Még több móka és saját egérmutató (2026-12-01)
- **🪶 Saját egérmutató** az egész programban, a beágyazott eszközökben is (`kurzor.js`): **🪶 Toll** (lúdtoll, rámutatáskor aranyosan izzik) · **🐾 Mancs** (sötét nyíl bronz szegéllyel, gombok fölött cicamancs) · **🖱 Normál**. Váltás: a főmenü alján „🪶 Egérmutató” (kattintásra lép tovább), vagy a debug ablakban; `feli.kurzor`. Szövegmezőkben a szövegkurzor marad, és ahol egy eszköz saját mutatót kér (célkereszt, mozgatás), az nyer.
- **🐈‍⬛ Könyvtári cica:** 1,5–4 percenként végigsétál a főmenü alján (lépeget, csóválja a farkát, pislog). Megsimogatva dorombol, szívecskéket ad; a Vitrinben új „Macskasimogató” címek (1, 5, 15, 30; `feli.macska`).
- **🌠 Hullócsillag:** éjjel (a főmenü éjszakai hátterénél) ritkán átsuhan az égen. Elkapva kívánhatsz; a következő d20-as dobásnál Elenora a csetben „rád gondol” (csak szöveg, a dobáshoz nem nyúl).
- **🐙 „necronomicon”** begépelve: Elenora zsírkréta-csápokkal (tapadókorongokkal, kunkorral) „kiszínezi” a főmenüt, aláírja („— E. ♡”), aztán elhalványul.
- **🍃 Szél:** az egérrel arrébb fújhatók a hópelyhek, szirmok, levelek, tojások; utána lassan visszaúsznak.
- **⏰ Elenora napszakos mondatai:** reggel ásítozik, nappal a Papírkertben olvas, este mesét kér, éjjel a csillagokat lesi; hétvégén külön mondatok (az idő kb. 40%-ában ezekből választ).
- **🎉 Session-évforduló:** egy kampány első sessionjének évfordulóján Elenora szól, hány éve kezdődött, hány session volt azóta, és mi történt az elsőn (napi egyszer).
- **🕯 Kocka-átok a VTT-ben:** aki háromszor egymás után természetes 1-est dob, annak a kockája 3 dobásig „átkozott”: lila füst, sor a csetben, aztán Elenora kiradírozza. Csak látvány, a dobásokhoz nem nyúl; rejtett dobásnál nincs.
- A debug ablakban mind kipróbálható (Cica, Hullócsillag, Necronomicon, Kocka-átok, Évforduló), új számláló (🐾 Cica) és egérmutató-választó.

## 66. Mókák, easter eggek, új ünnepek és debug képernyő – v2.3 (2026-12-01)
Új fájl: `hub-fun.js` (a `hub.js` után töltődik, a `window.FeliHubInt` belső elemeire épül); új hangok a `soundboard.js`-ben: meow, sad, chime, gulp, pop.
- **Új ünnepi témák:** 🎂 **április 16. – Elenora (és a Mester) születésnapja:** felfelé szálló lufik, színes füzér, torta a logó mellett, konfetti és Elenora köszöntője · 🎖 **március 14–15.:** kokárda a logón (kívül piros, középen fehér, belül zöld, fodros széllel, két piros-fehér-zöld csíkos szalagvéggel – mint a valódi), piros-fehér-zöld zászlófüzér és szalagdarabok · 🐣 **húsvét** (nagypéntektől húsvéthétfőig, minden évben kiszámolva): tojások, tulipánok, pasztell füzér, kukucskáló nyuszi (kattintásra tojáseső). A karácsony, újév, Valentin, Halloween stb. marad.
- **🛠 Debug ablak:** a főmenüben begépelve **`debug`**. Kis lebegő ablak (nem takar le semmit, a fejlécénél fogva bárhová húzható, a helyét megjegyzi, a VTT fölött is megmarad); csak a × zárja be, utána csak a „debug” újbóli begépelésével jön vissza. Bármelyik téma és napszak kipróbálható (újratöltésig marad), minden móka elindítható egy gombbal, a számlálók (kitörés, könyv) állíthatók.
- **📖 Repülő könyv:** 45–120 másodpercenként átrepül egy szökevény könyv a főmenün; elkapva idézetet mond, és a **🏆 Vitrin** új „Könyvfogó” címeket gyűjt (1, 5, 10, 25, 50; `feli.konyvfogo`).
- **😴 Elenora elalszik:** 7 gyors kattintás az arcára → ásít, elbóbiskol (Zzz); felébresztve durcás. Egy perc után magától felébred.
- **🥛 „csokitej”** a keresőbe → csokitej-, süti- és szíveső, Elenora boldog.
- **🕳 „lyuk”** begépelve → Elenora fekete lyuka beszippantja a kártyákat, aztán „hupsz”, visszaköpi őket.
- **🐱 „feli”** begépelve → a cicás logó pislog, és nyávog.
- **🎆 Tűzijáték:** újévkor (jan. 1–6.) és szilveszter este (dec. 31. 18 órától) a főmenü égboltján, a kártyák mögött: felszálló rakéták, színes, néha kétszínű vagy gyűrű alakú robbanások, csillámló, halványuló szikrák. Csak akkor fut, ha látszik a főmenü; teljesítmény módban nincs. A debug ablakban: „🎆 Tűzijáték” (10 másodperc, bármikor).
- **🖋 Éjféli tinta:** 0:00–0:13 között tinta csöpög a kártyák tetejéről, Elenora suttogva beszél.
- **✨ Élő kártyaikonok:** rámutatáskor megmozdulnak (háló, kocka, maszkok, lapozó könyv, legyező kártyák, forgó token, zenei hangjegyek, kipipálás, nyíl).
- **🎲 Természetes 20 / 1 a VTT-ben:** a meglévő kocka-effekt után arany csillageső + „TERMÉSZETES 20!” felirat és csilingelés; 1-esnél esőfelhő, kis rázkódás és szomorú „buhh”. Rejtett (GM) dobásnál nincs.
- Teljesítmény módban a mozgó díszek kimaradnak.

## 65. Gyorsabb VTT-rajzolás (2026-12-01)
- A vászon képkockánként legfeljebb egyszer rajzol: a `render()` kéréseket egy `requestAnimationFrame` gyűjti össze (egér- és húzás-események akár több százszor jönnek másodpercenként; 200 kérés = 1 rajzolás). Ahol azonnal kell a kép (pillanatkép), ott `renderNow()`; az animációk (aurák, token-effektek, HP-számok) a saját képkockájukon belül rögtön rajzolnak, így nem lassulnak. *(src/app/03, 05, 06, 07, 08)*
- Amíg a főmenü vagy egy teljes képernyős eszköz (OCRC, wiki…) takarja a VTT-t, a vászon nem rajzol és az animációs körök leállnak; bezáráskor egyszer frissül, és minden megy tovább.

## 64. Atlasz: kattintható helyszínek, tűk és jegyzetek (2026-12-01)
- Mind az 5 lapon a térképre nyomtatott nevek helyén jelölő: rámutatva a név, kattintva kártya (kik kötődnek hozzá, 📖 / ＋ wikioldal, 📌 tű ide). A jobb oldali listában a névre kattintva odaugrik és ránagyít; rámutatva a jelölő felvillan. A zöldes jelölőknek már van wikioldaluk.
- **✥ Igazítás:** a jelölők áthúzhatók (↺ Eredeti: vissza); a saját helyek a `feli.atlasz.helyek` kulcsban.
- **📌 Tű:** kattints a térképre, és írj hozzá jegyzetet; 6 szín, húzással arrébb tehető, törölhető (`feli.atlasz.tuk`). **👁 Jelölők:** mind ki / be. A „Háttérnek a VTT jelenetbe” és a „Borítónak a wikibe” a **„a tűkkel együtt”** jelöléssel a tűket (és a jegyzetük első sorát) is ráteszi a képre. *(atlasz.html)*

## 63. Egységes sötét „bronz” kinézet (2026-12-01)
- Az OCRC, a Világ-wiki és az NPC-generátor sötét témája a főmenü színeit kapta: sötétbarna alap, bronz kiemelés, aranyló fejléc-szegély, bronz elsődleges gombok. Közös fájl: `feli-sotet.css` (mindhárom eszköz a saját stílusa után tölti be; a világos téma változatlan).

## 62. OCRC: kapcsolattípusok és szűrő (2026-12-01)
- A kapcsolat szerkesztőjében **Típus**: 💚 Barát, ⚔ Ellenség, 🏠 Család, ❓ Rejtély (a gomb a vonal színét is beállítja, a rejtély szaggatott). Új kapcsolatnál a címkéből javasol (pl. „Ősellensége” → Ellenség, „Házastárs” → Család).
- Bal alul **szűrősáv** a darabszámokkal: csak a kiválasztott típus(ok) vonalai látszanak (Mind = vissza). A típus nélküli régi kapcsolatoknál a címkéből találja ki (a családfa szavaival együtt), a színük nem változik. *(kapcsolati-terkep.html)*

## 61. VTT: frakciók és hírnév (2026-12-01)
- A Jegyzet fülön **⚜ Frakciók és hírnév**: frakciónként ikon, név, 7 fokú sáv (Gyűlöl … Semleges … Rajong értetek), −/+, jegyzet és a változások listája (📝), 👁 a játékos nézeten is (bal alsó sarok, „Hírnév”). Minden változás a csetbe kerül (rejtettnél csak a GM látja), és az ülésnapló „# Hírnév” részébe. *(kampany.js, src/app/17)*

## 60. VTT: „Az előző részben…” és session-idővonal (2026-12-01)
- A „Session indul” gomb mostantól lezárja az előző sessiont: az ülésnaplója az **🗓 Idővonalra** kerül, és feljön az **📖 Az előző részben…** ablak – az előző session jegyzetéből / eseményeiből előre kitöltve, szerkeszthető; a **📣 Felolvasom** a csetbe teszi (Discordra is, ha be van állítva).
- Az Ülésnapló ablakban **💾 Az idővonalra**: a szerkesztett szöveg mentése. Az **🗓 Idővonal**: minden session időrendben (sorszám, dátum, időtartam, cím, összefoglaló), kinyitva szerkeszthető, wikibe küldhető, törölhető. *(kampany.js)*

## 59. Főmenü: visszaállítás, kitörés-vitrin, Elenora (2026-12-01)
- **🔄 Visszaállítás** a főmenü alján: az automatikus mentések listája (dátum, méret); a kiválasztott a „Mentés és költözés” oldalon áll vissza (ott a VTT nem tartja nyitva az adatbázisait), előtte a mostani állapotról is készül egy mentés, így visszavonható. Az exe új végpontjai: `__automentes.json` (lista) és `__automentes/<fájl>` – **ehhez az exét újra kell indítani.** A „Mentés és költözés” betöltése mostantól az automatikus mentésfájlokat is elfogadja. *(hub.js, automentes.js, atkoltozes.html, FelisDungeonTools.cs)*
- **🏆 Vitrin** (az első kitörés után jelenik meg): a megszerzett kitörés-címek, a többi lakattal és a szükséges számmal.
- **Elenora** a bal alsó sarokban: minden megnyitáskor mond valamit (tipp vagy csak úgy; session napján „Ma mesélsz!”). Az arcára kattintva újat mond, a × elhallgattatja. Saját kép: `Arcképek\Elenora\elenora-buborek.png` (vagy .jpg / .webp); amíg nincs, a karakterlap képéből vágott arc látszik.

## 58. Az atlasz minden helyszínének alap wikioldala (2026-12-01)
- Elkészült a `Vegtelen-Konyvtar-atlasz-helyszinek.json` (a `laptop port` mappában): az atlasz mind a 76 helyszíne Helyszín-oldalként, csak az alappal – „[[A Végtelen Könyvtár]] helyszíne, az atlasz N. lapján (…)”, alatta üres `# Leírás` résszel –, „Végtelen Könyvtár” és „atlasz” címkével. Betöltés: Világ-wiki → ▾ → Importálás → a saját világba (a már meglévő „A Papírkert” és „Elenora szobája” kimarad, így 74 új oldal jön).
- Az „Idő Nélküli Folyók” két lapon is szerepel: egy oldal, mindkét lapra hivatkozva. A Fekete Toll Erőd termei utótagot kaptak (pl. „Főkapu (Fekete Toll Erőd)”), hogy ne keveredjenek más helyekkel; az atlasz 📖 / ＋ gombjai ugyanezt a címet használják. *(atlasz.html)*

## 57. Az Atlasz a program stílusában, wikivel és szereplőkkel (2026-12-01)
- Az `atlasz.html` újraírva a program sötét, sárgaréz kinézetében: bal oldalt a lapok listája (I–V), középen a térkép görgős nagyítással, húzással, ＋ / − / ⛶ sávval (dupla kattintás vagy `0`: egész lap; `←` `→`: lapozás; Esc), jobb oldalt a lap helyszínei, Elenora megjegyzése és a továbbküldő gombok. A legutóbb nézett lapra nyílik. *(atlasz.html)*
- **Helyszínek → Világ-wiki:** mind az öt lap helyszínei listában (a térképek jelmagyarázatából). A 📖 gomb megnyitja a hozzá tartozó wikioldalt (névelő nélkül is párosít, pl. „Papírkert” → „A Papírkert”); ha még nincs, a ＋ létrehozza Helyszín-oldalként, az atlaszlapra hivatkozva.
- **Szereplők a helyszíneknél:** ha az Arcképcsarnokban vagy az OCRC-ben valakinél szerepel a hely neve (lakhely, leírás, képesség, megjegyzés, adatok), a helyszín alatt chipként megjelenik (pl. Papírkert → 🎴 Minty); kattintásra megnyílik a csarnok kártyája vagy az OCRC-ben a karakter.
- **Ezzel a lappal:** 🖼 borítónak a wikibe (a lap nevű oldalra), 🗺 háttérnek a megnyitott VTT-kampány aktív jelenetébe. *(tools.js: `feli-open-tool` továbbítással, új `feli-scene-map` üzenet)*

## 56. 📖 A Végtelen Könyvtár Atlasza a programban (2026-12-01)
- A felhasználó saját atlasza (lapozható könyv, öt térképlap: Felső Rétegek, Középső Mélységek, Alsó és Tiltott Rétegek, Határhelyek és Álomterek, A Fekete Toll Erőd) bekerült a programba: `atlasz.html`, a képek az `Atlasz\1.png … 5.png` mappában. A dizájn változatlan; hozzáadva: ✕ Vissza gomb, Esc (nagyítva előbb a nagyítás áll vissza), internet nélküli betű-tartalék. *(atlasz.html, tools.js)*
- **📚 Végtelen Könyvtár kapcsoló** a főmenü „További eszközök” sorában, **alapból kikapcsolva**. Bekapcsolva megjelenik az **Atlasz kártya** (billentyű: `0`) és a VTT ☰ Menü → Eszközök csoportban az **📖 Atlasz** gomb; kikapcsolva mindkettő eltűnik. A beállítás megmarad (`feli.hub.vegtelenKonyvtar`). Bekapcsolva a kártyák 5 + 5 elrendezésben állnak. *(hub.js, hub.css, index.html, topbar.js)*
- A `laptop port` gyökerében lévő eredeti `index.html` és `1.png`–`5.png` érintetlen maradt (másolat került a programba).

## 55. Kocka-skinek és nyomtatható karakterkártyák (2026-12-01)
- **🎨 Kocka-skinek** a 3D kockákhoz: Klasszikus (színes), Arany, Csont, Kristály (áttetsző), A Könyvtár tintája (mélylila, arany számok), Vér, Smaragd. A választó a chat alatt, a „🎲 Dobás-animáció” mellett jelenik meg (csak 3D módban); választáskor próbadobás. A kritikus 20 és a természetes 1 kiemelése, valamint a CAIN-sikerek színe megmarad; a játékos ablak ugyanazt a skint mutatja. *(dice3d.js)*
- **🖨 Nyomtatás az Arcképcsarnokban:** a most látható kártyák, csak a fontosak 🔖, vagy mindenki; kártya méretben (63×88 mm, 9 egy A4-en), nagy kártyaként (4 / A4) vagy teljes oldalon (1 / A4), adatokkal, leírással és képességgel vagy csak képpel és névvel. A kártya keretszíne a csarnokbeli szín. A böngésző nyomtatási ablaka nyílik (PDF-be is menthető; a „Háttérgrafika” legyen bekapcsolva). *(karakterek.html)*

## 54. Az app.js szétszedése forrásrészekre (2026-12-01)
- A VTT fő kódja (az eddig egyben lévő, kb. 8000 soros `app.js`) **26 témánkénti forrásfájlra** bontva a `src\app\` mappában: `01-allapot-es-mentes.js`, `02-racs.js`, `03-bovitmeny-horgok-es-rajzolas.js`, `04-kod.js` … `25-kampanyvalaszto.js`, `26-belepes-api-es-inditas.js` (egyenként kb. 100–930 sor).
- A részek egy közös függvény belsejét alkotják, ezért nem önálló scriptek: az **`src\build-app.ps1`** fűzi őket sorrendben, bájtra pontosan a program által betöltött `app.js`-sé. **Mostantól a `src\app` részeit kell szerkeszteni, utána újraépíteni:** `powershell -ExecutionPolicy Bypass -File src\build-app.ps1` (a `-Check` kapcsoló csak ellenőrzi, hogy az `app.js` naprakész-e).
- Ellenőrizve: a 26 részből összefűzött `app.js` SHA-256 lenyomata megegyezik az eredetiével, tehát a program működése nem változott. Előtte teljes mentés: `mentesek\2026-12-01-program-szetszedes-elott`.
- Verziószám: **v2.0**. *(hub.js)*

## 53. v0.9.1 – nagy csomag (2026-12-01)
- **Belépés kikapcsolva** (nem törölve, `//`-rel kikommentezve): a program magától Feliként (GM) lép be, a főmenü rögtön jön. Visszakapcsolás leírása az `app.js` (initMockAuth) és a `hub.js` vége mellett. *(app.js, hub.js)*
- **Automatikus mentés:** naponta egyszer, induláskor a teljes mentés (minden localStorage és IndexedDB) a `mentesek\auto` mappába, az utolsó 10 marad; a főmenü alján látszik az utolsó ideje. Új exe-végpont: `/__automentes` – **az exét újra kellett fordítani, a programot egyszer újra kell indítani.** *(automentes.js, launcher\FelisDungeonTools.cs, .claude\serve.ps1, hub.js)*
- **Főmenü:** billentyű-jelvény (1–9) a kártyák sarkában, „legutóbb” címke a legutóbb megnyitott eszközön, **„Mi változott?”** ablak (új kiadás után egyszer magától, és a főmenü alján linkként), **ünnepi / évszakos témák egész évben** (újév, Valentin, tavasz, nyár, ősz, Halloween, karácsony), **„További eszközök”** sor. *(hub.js, hub.css, index.html)*
- **Közös kereső** a főmenüben (`/`): wiki, OCRC (karakterek és idővonal), Arcképcsarnok, Karakterlapok; nyilakkal és Enterrel is, a találatra az eszköz az adott elemre nyílik. *(hub.js, tools.js `send`, kapcsolati-terkep.html, karakterek.html, karakterlapok.html)*
- **Arcképcsarnok → 🪙 Token a VTT-be:** kerek, keretezett token a karakter képéből egy kattintással a kampány token könyvtárába. *(karakterek.html)*
- **Wiki:** a személy-oldalakon az OCRC **kapcsolatai és idővonal-eseményei** (csak olvasás); borítókép fogadása más eszközből (`feli-wiki-set-cover`). *(lore-codex.html)*
- **VTT (kampany.js):** ⏳ visszaszámláló órák (a láthatók a játékos nézeten), 💰 partikincstár a játékos nézeten, 🛡 mesélői paraván (G), 📜 ülésnapló (wiki / Discord), ⚔ kijelöltekből Encounter, 🎭 hangulat-jelenetek (szűrő + részecskék + villám + zene). *(kampany.js, kampany.css, app.js játékos-csomag, index.html)*
- **Új eszközök:** 📜 Tekercskészítő (handout a VTT-be), 🎲 Véletlen táblák (súlyozás, kockák, egymásba ágyazás, chatbe küldés), 📐 Alaprajz-rajzoló (borítókép a wikibe, handout, PNG). *(tekercs.html, tablak.html, alaprajz.html, tools.js `feli-chat` / `feli-wiki-cover`)*
- Súgó frissítve az új funkciókkal. *(sugo.html)*

## 52. hóesés, kitörés-jutalom, jelszó-szem, „mock” szövegek (2026-11-30)
- **Karácsonyi időszak a főmenüben (november 30. – december 31.):** hóesés a parázs mellett (nappal melegebb fényű pelyhek) és **fényfüzér** a cím alatt, villódzó színes izzókkal. Januárban magától eltűnik; teljesítmény módban nincs hó. *(hub.js, hub.css)*
- **Titkos kitörés-jutalom:** a program számolja a logó kitöréseit (`feli.kitoresek`), és az 1., 3., 5., 10., 25., 50. és 100. kitörésnél külön címet ad (pl. „🔥 Felforraltad az üstöt!”, „🧙 Üstmester”, „👑 Legenda”); a többinél „🔥 Kitörés #N”. A felirat a képernyő alján jelenik meg, a logót nem takarja.
- **👁 Jelszó megjelenítése** a belépés és a regisztráció jelszómezőjében. *(app.js, entry.css)*
- A maradék fejlesztői „mock” szövegek rendes magyarra cserélve („A jelszó legyen legalább 3 karakter.”, „Ezzel a névvel már van fiók. Próbálj belépni.”, „Fiók létrehozva: …”). Az angol fordításba a belépő új szövegei is bekerültek. *(app.js, index.html, i18n-en-app.js, i18n-en-extra.js)*

## 51. Apróságok: „hamarosan” kártyák, kitörés-hang, ablakcím (2026-11-30)
- A belépő „online mód” kártyái (Felhőmentés, GM / játékos szerep, Meghívó link, Közös játékterem) magyarul, halványítva, szaggatott kerettel és **„hamarosan”** jelöléssel, „Hamarosan: online mód” címmel, hogy látszódjon: ezek még nem működnek. *(index.html, entry.css)*
- A logó kitörésének saját, halk hangja van (mély puffanás, lángsuhogás, pattogó szikrák); a soundboard hangerő-csúszkáját követi. *(soundboard.js: `eruption`, hub.js)*
- Az ablak címe a belépőnél is „Feli's Dungeon Tools”; a VTT-be lépve visszaáll a VTT saját címére. *(app.js, hub.js)*

## 50. Belépés a főmenü előtt (2026-11-30)
- A belépés / regisztráció mostantól az egész eszköztáré: indításkor, ha még senki nincs belépve, **először a belépő jön**, és csak utána a főmenü. Belépve indítva egyből a főmenü jön. *(hub.js, app.js)*
- Belépés vagy regisztráció után a **főmenü** nyílik (eddig a kampányválasztó); a „Feli's VTT” kártya továbbra is a kampányválasztóra visz.
- A VTT fejlécéből kikerült a régi felhasználósáv (név · szerep · Kilépés): kilépni és regisztrálni csak a főmenüből lehet (a VTT-ből: ☰ Menü → 🏠 Főmenü). Az elem rejtve megmarad, mert a főmenü Kilépés gombja azt használja. *(topbar.css)*
- A főmenü alján: **👤 név · Kilépés**. Kilépéskor (a főmenüből vagy a VTT-ből) bezárul a főmenü és a nyitott eszköz is, és a belépő jön.
- A belépő szövege az egész eszköztárról szól („Feli's Dungeon Tools”, „Egy belépés az egész eszköztárhoz…”); a figyelmeztetés: a fiókok csak ezen a gépen vannak, nem valódi szerveres belépés. *(index.html)*
- Kijelentkezve a rendszer- és a kampányválasztó nem villan át a belépő alatt, és a belépő háttere beúszás nélkül, azonnal takar. *(entry.css)*
- **Nagyobb belépő:** a belépőkártya méretét már nem kicsinyíti a VTT felületméret-beállítása; 1400×820-tól 112%-os, 1800×980-tól 125%-os méretben jelenik meg (rögzített szélességgel és címmérettel, hogy a nagyítás ne szorozza fel kétszer). Laptopon (pl. 1366×768) eredeti méretben, kényelmesen elfér. *(entry.css)*
- Egyszeri kiléptetés: az új rend első indításakor a program egyszer kiléptet (`feli.loginIntro` jelző), hogy a belépő látszódjon; a fiókok és az adatok megmaradnak, utána a belépés a szokott módon megmarad. *(app.js)*

## 49. Főmenü: visszaszámláló, napszakos háttér, élő logó (2026-11-30)
- **Visszaszámláló:** az üdvözlő sáv a kitűzött session napján „🎲 Ma este session: 19:00 · még 3 óra 20 perc”-et mutat (izzó kerettel), előző nap „holnap · még 26 óra”-t; kezdés után 4 óráig „🔥 Most megy a session!”. Idő nélküli sessionnél 18:00-val számol. Amíg a főmenü látszik, félpercenként frissül. *(hub.js, hub.css)*
- **Napszakos háttér:** reggel (5–10) rózsás hajnalpír, nappal (10–17) meleg aranyfény halvány porszemekkel, este (17–22) a megszokott parázs, éjjel (22–5) hűvös holdfény csillagokkal és holddal, tompább parázzsal. A köszönés ugyanezekhez a határokhoz igazodik.
- **Élő logó:** egérrel fölé állva az üst forr (zöldes buborékok, gőz, erősebb fény), kattintásra szikraeső és kis „ugrás”. Teljesítmény módban és csökkentett mozgásnál nincs animáció.
- **Kitörés (titkos):** gyors egymás utáni kattintásoknál a 3.-tól egyre jobban izzik és remeg az üst; a **10.-re kitör**: villanás, 140 szikra és lángnyelv repül szét az egész képernyőn ívben, a menü megrázkódik. Ha 1,6 másodpercig nem kattintasz, lehűl. Kitörés közben a kattintás nem számít; utána újrakezdhető.
- Javítva: a főmenü, az Arcképcsarnok és a Karakterlapok aranyszínű címében a lelógó betűk („g”, „p”) alja nem vágódik le. *(hub.css, karakterek.html, karakterlapok.html)*

## 48. 🔄 Frissítés a csarnokból, üdvözlő sáv, névjavítások (2026-11-30)
- **OCRC → 🎴 Arcképcsarnokból → 🔄 Frissítés:** a térképen lévő csarnokbeli karakterek nevét, alcímét, színét, leírását, adatait (Faj, Szerep / kaszt, Kor, Lakhely) és képét frissíti; új kép esetén a kerek profilkép az eddigi 🎯 kivágással készül újra. Felvételkor a karakter megjegyzi, mi jött a csarnokból (`gsnap`, `gimg`), és **amit azóta átírtál, azt nem bántja**, csak kiírja. A saját mezőidhez és kapcsolataidhoz nem nyúl. A korábban (lenyomat nélkül) felvett karaktereknél mindent frissít. *(kapcsolati-terkep.html)*
- **Világ-wiki → 🎴 Arcképcsarnokból → 🔄 Frissítés:** a csarnokból készült oldalak szövegét és borítóképét frissíti, ha azóta nem írtad át (`ghash` / `ghc` lenyomat), az új címkéket felveszi. A cím nem változik (a rá mutató linkek miatt). *(lore-codex.html)*
- **Üdvözlő sáv a főmenüben:** napszak szerinti köszönés, a következő kitűzött session a Session-naptárból (dátum, idő, cím, hány nap múlva; kattintásra a naptár nyílik), a legutóbbi kampány (kattintásra a VTT), és egy véletlen tipp. *(hub.js, hub.css, index.html)*
- **Névjavítások:** `Arcképek\Marinette` → `Arcképek\Mariette` (a kép `Mariette.png`); Nyx kártyájának neve: **Liana „Nyx”**. A csarnok a Mappa gombbal tölti be (a kártya azonosítója nem változott, nincs duplikátum).

## 47. Világ-wiki: import a meglévő világba (2026-11-30)
- Importáláskor a wiki megkérdezi, hová kerüljenek az oldalak: **a jelenlegi világba** vagy **új világként** (eddig mindig új „(import)” világ lett). A jelenlegi világba téve az azonos című, már meglévő oldalak kimaradnak, semmi nem íródik felül; a végén kiírja, hány új oldal jött és hány maradt ki. *(lore-codex.html)*
- Elkészült a `Vegtelen-Konyvtar-wiki.json` (a program mappája mellett): a Végtelen Könyvtár helyszínei 15 összelinkelt oldalon (Helyszín kategória, „Végtelen Könyvtár” címke; a térképlapról származó, még nem végleges részletek GM-titokban, „térképlap” címkével).

## 46. 🎴 Világ-wiki: oldalak az Arcképcsarnokból (2026-11-30)
- A wiki fejlécében (és a világ kezdőlapján) új **🎴 Arcképcsarnokból** gomb: rácsban a csarnok karakterei (a fontosak elöl, kereshető). Kattintásra a karakterből **azonnal kész Személy-oldal** lesz: borítókép (a teljes kép), címkék, `# Adatok` (titulus, faj / nép, kaszt / szerep, kor, származás / lakhely), `# Leírás`, `# Könyvtári képesség`, a megjegyzés pedig `[titok]`-blokkban (GM-titok). **+ Mindenki**: mindenkiről oldal, akinek még nincs.
- Akinek már van oldala (a csarnok-azonosítója `gid` vagy azonos cím alapján), annál ✓ látszik, és kattintásra az oldala nyílik meg: semmit nem ír felül és nem töröl. Egy új oldalnál a Kész után rögtön az nyílik meg.
- A borítókép most a kép felső részét mutatja, és kattintásra kinyílik teljes méretben (minden oldalon). *(lore-codex.html)*

## 45. ❓ Súgó (2026-11-30)
- Új oldal: `sugo.html`. A főmenü alján **❓ Súgó** link (billentyű: `?` vagy `F1`), a VTT-ben ☰ Menü → Eszközök → ❓ Súgó. A többi eszközhöz hasonlóan a programon belül nyílik (✕ Vissza / Esc). *(sugo.html, tools.js, hub.js, hub.css, index.html, topbar.js, i18n-en-extra.js)*
- Tartalom: Első lépések (exe, főmenü, port, gyors kezdés), Feli's VTT, OCRC, Arcképcsarnok, NPC-generátor, Világ-wiki, Token-készítő, Karakterlapok, Zenelejátszó, Session-naptár, Mentés és biztonság, VTT billentyűparancsok, Gyakori kérdések.
- Bal oldalt tartalomjegyzék (kiemeli, hol tartasz), felül kereső: ékezet nélkül is talál, kiemeli a találatokat, és csak a találatos fejezeteket mutatja (`/` vagy Ctrl+F a keresőbe, Esc törli). Fejezetre linkelhető: `sugo.html#ocrc`. A súgó szövege csak magyarul van.

## 44. OCRC: sok karakter, átlátható térkép (2026-11-30)
- **Közös címke-jelvény:** ha egy karakternek legalább 3 azonos nevű kapcsolata van (pl. Elenora 15× „EÁV”), a címke nem minden vonalon látszik, hanem egyszer, a karakter neve alatti jelvényen: „EÁV · 15”. Ezek a vonalak vékonyabbak, halványabbak. Egy karaktert kiválasztva az ő vonalán újra előjön a címke, a vonal fölé állva pedig felirat mutatja. A jelvényre kattintva a karakter Kapcsolatok füle nyílik meg.
- **✨ Rendezés** (jobb alsó sáv): a legtöbb kapcsolattal rendelkező karakter középre kerül (ha legalább 3 kapcsolata van), a többiek egy körre. Az egymással kapcsolatban állók (pl. Isaac–Miller–Sarah, Brian–Chelsea) egymás mellé kerülnek, a 3+ fős csoportokban minden második tag kicsit beljebb, így a vonalak rövidek és nem futnak át egymáson. A sorrend a mostani irányokat követi. Animálva rendez, utána a térkép rájuk igazodik; a ↶ Visszavonás mindent visszarak. *(kapcsolati-terkep.html)*

## 43. 🎴 OCRC: karakterek az Arcképcsarnokból (2026-11-30)
- Az OCRC fejlécében (és az üres térképen) új **🎴 Arcképcsarnokból** gomb: rácsban mutatja a csarnok karaktereit (a fontosak elöl, kereshető). Kattintásra a karakter **azonnal a térképre kerül**: kerek profilkép, név, alcím, szín (a kártya színe), leírás + Könyvtári képesség, Adatok (Faj, Szerep / kaszt, Kor, Lakhely), a teljes kép a Képek fülön. Még egy kattintás leveszi (visszavonható; ha már van kapcsolata, előbb rákérdez). **+ Mindenki** gomb: mindenkit felvesz, aki még nincs fent. A Kész után a térkép rájuk igazodik, és rögtön összekötheted őket (🔗 Kapcsolat).
- A felvett karakter megjegyzi a csarnokbeli azonosítóját (`gid`), így látszik, ki van már a térképen. A csarnok adatait csak olvassa, a képek a VTT közös képtárolójába kerülnek.
- **🎯 Profilkép igazítása** (karakter → ⋯ fül): a Képek első képén húzható kör és méretcsúszka, ebből lesz a kerek profilkép. Alapból a kép bal felső részét vágja ki, mert a karakterlapokon ott áll a fő alak; ha nem az arcot találja el, itt állítható. *(kapcsolati-terkep.html)*

## 42. Könyvtári képesség (2026-11-29)
- Az Arcképcsarnok karakterlapján külön **Könyvtári képesség** rész a leírás és a megjegyzés között, a szerkesztőben saját mezővel. A `karakter.json`-ban `ability` néven mentődik. *(karakterek.html)*

## 41. 🔖 Fontos karakter jelölése (2026-11-29)
- A karakter szerkesztőjében a **Fontos karakter** jelölő: apró piros könyvjelző a kártya tetején és a nagy kártyán a név előtt. A `karakter.json`-ban `marked` néven mentődik. *(karakterek.html)*

## 40. Karaktermappák, képnéző, gyorsabb kártyanyitás (2026-11-29)
- **Gyorsabb:** a kártya megnyitása nem akad (nincs élő elmosás a háttérben, a nagy kép a nyitó animáció után, előre kicsomagolva kerül be). *(karakterek.html)*
- **Képnéző:** a nagy kártyán a képre kattintva teljes képernyőn nyílik, az eredeti felbontásban. Görgő / csípés / ＋ −: nagyítás a mutató felé; húzás vagy nyilak: mozgatás; dupla kattintás: ráközelítés és vissza; 0 = egész kép, 1 = 100%, Esc: bezárás.
- **Karaktermappák:** amit egy kártyára írsz, a karakter saját mappájába is mentődik (`Arcképek\Név\karakter.json` a kép mellé). A gyökérbe tett kép az első mentéskor a saját mappájába költözik. A **Mappa** beolvasás a mappákból tölti vissza a kitöltött adatokat (másik gépen vagy elveszett böngészőadat után is); ha a mappában frissebb az adat, az érvényesül. Törléskor a fájlok megmaradnak, a `karakter.json` jegyzi meg a törlést. A korábban kitöltött kártyák a következő megnyitáskor kerülnek ki.
- Az exe csak a program saját oldaláról fogad írást, és csak az `Arcképek` almappáiba. *(launcher\FelisDungeonTools.cs, .claude\serve.ps1 — a programot újra kell indítani)*

## 39. 🖼 Arcképek mappa az Arcképcsarnokban (2026-11-29)
- A program mappájában lévő **`Arcképek`** mappába tett képekből (png, jpg, webp, gif; almappákból is) magától kártya lesz: a **név a fájlnév** (az aláhúzásból szóköz), a többi mezőt kézzel lehet kitölteni. *(karakterek.html)*
- A csarnok megnyitáskor és a programra visszaváltáskor körülnéz; a **Mappa** gombbal kézzel is. Minden fájlt egyszer olvas be: a törölt kártya nem jön vissza, a kicserélt kép ugyanazon a néven nem frissít. Hibás képet legközelebb újra megpróbál.
- A mappát az exe listázza (`/__arckepek.json`), ezért csak a programból indítva működik. Javítva az is, hogy a „#” jelet tartalmazó fájlnevek (pl. zenék) nem töltődtek be. *(launcher\FelisDungeonTools.cs, .claude\serve.ps1 — a programot újra kell indítani)*

## 38. Átnézés utáni javítások (2026-11-28)
- Rejtett vagy GM-rétegű token gyors akciója mostantól titkos dobás (🙈, csak a GM látja, a Discordra nem megy ki). *(app.js)*
- A Discord kör-értesítés rejtett token neve helyett „???”-t küld. *(app.js)*
- `/adv` és `/dis` képlet nélkül is működik (d20), illetve csak módosítóval is (`/adv +5`). *(app.js)*

## 37. 🗓 Session-naptár (ki mikor ér rá) (2026-11-28)
- Új eszköz: a főmenü kilencedik kártyája (billentyű: 9), vagy a VTT-ben ☰ Menü → 🗓 Session-naptár. A főmenü mostantól 5 + 4 kártyás. Ez a valós naptár; a kampány játékbeli naptára (📝 Jegyzet fül) ettől független. *(naptar.html, tools.js, hub.js, hub.css, index.html, topbar.js, i18n-en-extra.js)*
- Magyar naptár: hétfővel kezdődő hét, hétsorszám, magyar ünnepnapok (a mozgó ünnepekkel: nagypéntek, húsvét, pünkösd). Az áthelyezett munkanapokat nem ismeri.
- Játékosok névvel és színnel; naponta ✔ ráér / ? talán / ✖ nem ér rá, megjegyzéssel. Kattintásra vagy húzásra jelölhető, a hét napjának nevére kattintva a hónap összes ilyen napja (mai naptól).
- Összesítés: naponként hányan érnek rá, zöld nap = mindenki; a következő 60 nap legjobb időpontjai; session kitűzése idővel és címmel; másolható üzenet a csapatnak (kérdés / összefoglaló).
- Az adatok a `feli.naptar` kulcs alatt mentődnek ezen a gépen (a 💾 Mentés és költözés viszi). A játékosok nem látják és nem tudják saját gépükről kitölteni.

## 36. 🔥 Varázslat-effektek és lövedékek (2026-11-26)
- **Varázslat-sablonok effekttel:** az Eszközök → 🎯 Varázslat-sablonok alatt új **Effekt** választó: 🔥 Tűz, ❄️ Jég, ⚡ Villám, ☠️ Méreg, ☀️ Szent fény, 🔮 Arkán, 💥 Lökéshullám (vagy Nincs). A sablon letételekor az animáció végigfut a területen (kúpnál és vonalnál a kiindulóponttól söpörve), az érintett tokenek felvillannak. ▶: az utolsó sablon effektjének újrajátszása. *(spellfx.js)*
- **Lövedékek két token között:** jobb klikk a támadó tokenen → **💫 Támadás / varázslat erre…** → 🏹 Nyíl, 🔥 Tűzlabda, 💫 Mágikus lövedék (három, kanyargó), ❄️ Jégszilánk, ⚡ Villám, ☠️ Mérges köpet (íves), ☀️ Szent fény, ⚔️ Közelharci csapás. Ha vannak célzott (🏹 T) tokenek, mindegyikre repül egy; ha nincsenek, a célpontra kell kattintani (Esc: mégse). Becsapódáskor szikrák / robbanás, a célpont felvillan.
- **Gyors akciókból is:** ha vannak célzott tokenek, a körmenü ⚔ Akciók dobása után lövedék repül rájuk. A fajtáját az akció nevéből tippeli (pl. „Tűzlabda”, „Hosszúíj”, „Kard”); ha a név nem árulkodó, közelben csapás, messzebbről nyíl.
- Hangok a soundboardról (robbanás, mennydörgés, kard, harang). Az effektek a külön játékos ablakban (Discord) is lejátszódnak; a játékosok elől rejtett tokenek helye ott nem látszik. Teljesítmény módban nincsenek effektek.

## 35. 🎲 3D kocka (2026-11-26)
- A chat alatti **🎲 Dobás-animáció** választóban: Nincs / 2D kártya / **3D kocka (fizikával)**. A 3D az alapértelmezett, a Windows „animációk kikapcsolva” beállítása mellett is. Választáskor azonnali próbadobás. *(dice3d.js)*
- Saját fizika és rajzolás, külső könyvtár nélkül (internet nélkül is megy): a kockák gurulnak, pattannak, egymásnak és a képernyő szélének ütköznek, majd lapra dőlnek. d4, d6, d8, d10, d12, d20 és d100 (tízes + egyes d10); más kockánál marad a 2D kártya.
- A látvány mindig egyezik a chat-dobással: a fizika előre lefut, és a felül maradó lapra kerül a dobott szám.
- Kritikus 20: arany kocka + képernyő-villanás; természetes 1: piros. Előny / hátránynál az eldobott kocka elhalványul, CAIN-nél a sikeres kockák aranyak. Legfeljebb 10 kocka látszik, a többit az eredmény-címke jelzi. Esc: bezárás.

## 34. 🗂 Rétegek, Roll20-szerű (2026-11-26)
- Három réteg: **🗺 Térkép** (díszletek, bútorok: legalul), **⬢ Token** (a szokásos tokenek) és **👁 GM** (csak a GM látja: előkészített szörnyek, csapdák, jegyzetek). *(layers.js)*
- Rétegváltó a vászon eszköztárán (csak GM-nek). A GM mindig csak az aktív réteg tokenjeit jelöli ki és mozgatja (kattintás és Shift-húzás is), így a díszletek nem akadnak bele a harcba. Térkép- vagy GM-rétegen a vászon széle zöld / piros keretet kap.
- Token rétegre tétele: a kijelölt token szerkesztőjében (Réteg), tömegesen a tömeges szerkesztésben, vagy jobb klikk → 🗂 Réteg.
- A **GM-rétegen** rajzolt szabadkézi rajz, alakzat és felirat is GM-titok: a GM szaggatottan, áttetszően látja, a játékos nézetbe és a Player exportba nem kerül át. A varázslat-sablon „érintett tokenek” listája a térkép-réteget kihagyja.

## 33. 🛒 Boltok / kereskedők és javítások (2026-11-23)
- **Boltok panel** (jobb oldal, 📝 Jegyzet fül): kereskedők árulistával. Egy bolt: név, pénznem, árszorzó % (pl. 120 = drágább, 80 = alkudott ár), leírás a játékosoknak, GM jegyzet, tárgyak (név, alapár → végár, készlet: üresen korlátlan, rövid leírás). Gyors tárgyak listája (5e alapfelszerelés). *(shop.js, shop.css, index.html, ui-tabs.js)*
- **Tokenhez rendelés:** Token fül → 🛒 Bolt (kereskedő). Egy bolt több tokenhez is tartozhat; „+ Új bolt ehhez a tokenhez” egy lépésben létrehozza és hozzárendeli. Bolt törlésekor a tokenekről is lekerül.
- **Megmutatás a játékosoknak** (👁): felugrik a játékos nézeten, élőben frissül (ár, készlet). A 🙈 jelölésű tárgyak és a GM jegyzet nem mennek át. 💰 Eladva: −1 készlet, és bekerül a chatbe. *(app.js: a játékos nézetbe csak a megosztott boltok kerülnek)*
- **Javítás:** a szóköz most már gépelhető a szövegmezőkben (pl. token neve: „Brian Kimbler”); a Space + húzás térképmozgatás csak a pályán működik. *(app.js)*

## 32. 🎵 Zene lenyíló a VTT fejlécében
- A VTT felső sávjában (a 🌙 mellett) új 🎵 gomb: lenyitva távirányító a zenelejátszóhoz, nem kell átváltani a lejátszó ablakára. Mutatja, mi szól (cím, lista, forgó lemez, eltelt idő), és innen megy: lejátszás / szünet, előző / következő, tekerés, hangerő és némítás, 🔀 keverés, 🔁 ismétlés, a lejátszási listák (szűrés + ▶ Lista: az egész lista indítása) és a számok (kattintásra szól, a sor a kiválasztott listán belül folytatódik); 8 számtól keresés is. Amíg szól, a gombon kis hangszínszint-animáció jelzi. *(music-remote.js, music-remote.css, index.html)*
- Ha a lejátszó nincs nyitva, a lenyílóból megnyitható; ha közben egy listára / számra kattintasz, a lejátszó megnyílik és a betöltése után azt indítja.
- A két ablak egy közös csatornán beszél (BroadcastChannel): a lejátszó küldi az állapotát, a VTT parancsokat küld. *(zenelejatszo.html)*
- Az exe Edge-ablaka engedi az automatikus lejátszást, így a VTT-ből indított zene a lejátszó ablakban kattintás nélkül is szól. Sima böngészőben a lejátszó első indításához egyszer kattintani kell a lejátszó ablakában (a lenyíló szól, ha ez kell). *(launcher\FelisDungeonTools.cs — a programot újra kell indítani)*

## 31. Zenelejátszó (külön ablakban, a háttérben szól)
- Új: a főmenü nyolcadik kártyája (billentyű: 8), vagy a VTT-ben ☰ Menü → 🎵 Zenelejátszó. **Külön ablakban** nyílik (`zenelejatszo.html`), így a zene akkor is szól, ha a főablakban jelenetet váltasz, eszközt nyitsz vagy a főmenübe mész; ha már nyitva van, csak előrejön (a zene nem szakad meg). A főmenü mostantól 4 + 4 kártyás. *(zenelejatszo.html, tools.js → FeliMusic, hub.js, hub.css, index.html, topbar.js)*
- **Forrás: a program mappájában lévő `Zenék` mappa.** Az exe automatikusan beolvassa (ha nincs ilyen mappa, létrehozza); az **almappák lejátszási listák** (pl. `Zenék\Csata`, `Zenék\Kocsma`), 3 szint mélyen. Formátumok: mp3, ogg, opus, wav, m4a, aac, flac, webm. Új zene bemásolása után: 🔄. A fájlnév elejéről a sorszám („01 - ”) és az aláhúzások eltűnnek.
- Exe nélkül (pl. böngészőből `file://`-ként) a böngésző nem lát bele a mappákba: ilyenkor egyszer ki kell választani a `Zenék` mappát (📁); Edge/Chrome megjegyzi, legközelebb csak egy kattintás az engedély.
- Lejátszó: forgó bakelit lemez a lista színével, hangra mozgó vizualizáció körülötte, lejátszás/szünet halk be- és kiúsztatással, előző/következő, tekerés, hangerő és némítás, 🔀 keverés, 🔁 ismétlés (lista / egy zene / ki), listák szerinti szűrés, keresés, a számok hossza. A billentyűzet médiagombjai és a Windows médiapanel is vezérli. Gyorsbillentyűk: Szóköz, ←/→ (5 mp), ↑/↓ hangerő, N / P, S, R, M, /. Megjegyzi a hangerőt, a módokat, a listát és az utolsó zenét (helyét is). Hangfájlok ráhúzhatók az ablakra (ideiglenes „Behúzott” lista). Széles ablakban két oszlop.
- **Exe:** új `/__zenek.json` végpont (a `Zenék` mappa listája), több hang-formátum; újrafordításkor a futó exe-t a build.ps1 félreteszi (`Feli's Dungeon Tools.old.exe`), a következő induláskor az új exe törli. **Az új funkcióhoz a programot egyszer újra kell indítani** (tálcaikon → Kilépés, majd indítás). *(launcher\FelisDungeonTools.cs, launcher\build.ps1)*

## 30. Karakterlapok (külön eszköz a főmenüben)
- Új eszköz: a főmenü hetedik kártyája (billentyű: 7), vagy a VTT-ben ☰ Menü → 📜 Karakterlapok (a VTT-n belül nyílik, ✕ Vissza / Esc: vissza). Önállóan is megnyitható: `karakterlapok.html`. A főmenü mostantól 4 + 3 kártyás. *(karakterlapok.html, hub.js, hub.css, index.html, tools.js, topbar.js)*
- Az 5E lapok saját könyvtára (a böngésző tárolójában, a kampányoktól függetlenül): kártyarács portréval, néppel és kaszttal (a kaszthoz illő színnel), AC-vel, HP-csíkkal, szinttel és a hat képességgel; keresés, rendezés (legutóbbi, név, szint), ＋ új lap, 📄 PDF-ből (ráhúzással is), ⋯ összes lap mentése / betöltése JSON-ba.
- Kattintásra ugyanaz a teljes lap nyílik, mint a VTT-ben (charsheet5e.js, nagy középre igazított ablakként), dobásokkal; a dobás eredménye kocka-értesítésként jelenik meg (kritikus / balszerencse színnel).
- A lap fejlécében: **🎲 VTT-be** – a megnyitott kampány karakterei közé kerül (ha ugyanez a lap már bent van, frissül, a hozzá kötött tokenek HP-jával együtt); **📖 Wikibe** – személy-oldal a Világ-wikiben a lap adataival (fejléc, képességek, jellem, előtörténet, támadások, varázslatok, felszerelés), ha még nincs ilyen oldal; **⧉** másolat; **🗑** törlés (visszavonható).
- Új VTT-funkció: `api.importSheetCharacter` a tools.js `feli-sheet-to-vtt` üzenetén át; a Világ-wiki önálló megnyitáskor a `body` URL-paramétert is elfogadja. *(app.js, tools.js, lore-codex.html)*

## 29. 5E karakterlap a VTT-ben
- **Lebegő ablak a VTT-ben** (nem kell másik eszközre váltani): fejlécnél húzható, sarkánál átméretezhető, ▁ gombbal összecsukható, Esc / ✕ bezárja; több lap is lehet nyitva egyszerre. Telefonon teljes képernyő. *(charsheet5e.js, charsheet5e.css)*
- **Megnyitás:** a token 📜 körmenü-gombja (eddig „Béta karakterlap”) — karakterhez kötött tokennél egyből a lap nyílik; nem kötött tokennél választó: meglévő karakter hozzákötése, ＋ új 5E lap, 📄 új karakter PDF-ből, vagy 🐉 a régi szörny-statblokk. Ha a tokennek már van szörny-statblokkja, az nyílik, mint eddig. A jobb oldali Karakterlapok panelen: „📜 5E karakterlap megnyitása” gomb, dupla kattintás a listában, és „📄 PDF-ből” (új karakter).
- **A lap:** a kampány karakteréhez tartozik (a Karakterlapok panel név, játékos, faj, kaszt, szint, AC, HP és képességpont mezőivel közös). Fülek: ⚔️ Harc (képességek, mentők, 18 készség, jártasság/szakértelem jelölő, passzív észlelés, AC, kezdeményezés, sebesség, HP sebzés/gyógyítás gombbal és ideiglenes HP-val, életkocka, haláldobások, támadások), ✨ Varázslatok (varázsképesség, mentő NF és varázstámadás automatikusan, slotok pöttyökkel, varázslatok szintenként „felkészítve” jelölővel), 🎒 Felszerelés (érmék, felszerelés, kincsek), 📖 Jellem & háttér. A módosítók, mentők, készségek, jártassági bónusz (szintből), kezdeményezés automatikusan számolódnak; kézi érték megadható.
- **Dobás egy kattintással** a chatbe kockaanimációval: képesség, mentő, készség, kezdeményezés, támadás + sebzés, varázstámadás. Shift = előny, Alt / Ctrl = hátrány. 🌙 Hosszú pihenő: HP maximum, slotok és haláldobások nullázása.
- **Tokenhez kötve:** a HP és a haláldobások a karakter összes tokenjével együtt mozognak (a térképen kapott sebzés is látszik a lapon). Kötés a token-szerkesztő „Hozzárendelt karakterlap” választójával vagy a 📜 gombbal. 👁 / 🚫 gomb: látható-e a játékos nézetben.
- **PDF import:** a hivatalos kitölthető 5E karakterlap (`5E_CharacterSheet_Fillable.pdf`) minden mezője (a 3 oldal: adatok, mentők/készségek jelölői, támadások, felszerelés, jellem, megjelenés, előtörténet, varázslatok szintenként, slotok, haláldobások). A szakértelmet a készség értékéből ismeri fel. Az ablakra ráhúzva is működik. Titkosított PDF-et nem tud olvasni (szól).
- Új API-k a moduloknak: `normalizeCharacter`, `characterById`, `openBetaSheet`, `renderTokenEditor`. Angol fordítás az i18n-en-extra.js-ben. *(app.js, index.html, i18n-en-extra.js)*

## 28. Token-készítő
- Új eszköz: a főmenü hatodik kártyája (billentyű: 6), vagy a VTT-ben ☰ Menü → 🪙 Token-készítő (a VTT-n belül nyílik, ✕ Vissza / Esc: vissza). Önállóan is megnyitható: `token-keszito.html`. *(token-keszito.html)*
- **Kép:** tallózás, ráhúzás, Ctrl+V, vagy 🎴 Arcképcsarnokból (a karakter képe, neve, és a kártyaszínéhez illő keret). Az előnézetben húzással igazítható, görgővel / csúszkával nagyítható, forgatható, tükrözhető.
- **Forma:** kör, négyzet, hatszög. **Keret:** sárgaréz, ezüst, bronz, vér, arkán, smaragd, fekete vas (fémes színátmenet), saját szín vagy nincs keret; vastagság állítható. **Háttér:** szín vagy átlátszó; sötétítés a széleken; névszalag a token alján (inkább letöltéshez, a VTT magától kiírja a nevet).
- **Mentés:** ⬇ PNG letöltése (512 × 512), 📋 másolás vágólapra, és 📚 egyenesen a megnyitott kampány token könyvtárába („Tokenek” mappa) a választott mérettel (1×1 … 4×4 mező). A beállítások (forma, keret, méret…) megmaradnak.
- Új VTT-funkció: `api.addLibraryToken` (képes könyvtár-bejegyzés), a tools.js `feli-token-to-library` üzenetén át. *(app.js, tools.js)*

## 27. Új alaptéma és szemkímélő mód a VTT-ben
- **Feli's Dungeon** az új alapértelmezett téma (ha még nincs választás): a főmenü sötét fantasy stílusa — meleg fekete, sárgaréz gombok sötét felirattal, arany kiemelés, parázsfényes háttér, talpas betűs címek. A témaválasztó (🎨) első helyén; a többi téma, az „Automatikus” (a rendszer saját színei) és az egyedi szín továbbra is választható. *(themes.css, theme.js)*
- **Szemkímélő mód:** 🌙 gomb a felső sávban (a 🎨 mellett), vagy a témaválasztóban. Még sötétebb, tompább, kisebb kontrasztú, meleg tónusú, ragyogás és erős árnyék nélkül; a GM térképe kicsit halványabb (a játékos nézet nem változik). A ☀️ gombbal oda tér vissza, amelyik témából bekapcsoltad.
- A térkép-vászon háttere és az üres tábla színe a választott témát követi (eddig mindig sötétkék volt; „Automatikus” témánál marad a régi). A „Játékos nézet” gomb is a téma színét kapja (eddig minden témánál kék maradt). *(app.js, themes.css)*

## 26. Átnézés utáni javítások (2026-11-20)
- **Belépő képernyők** (belépés, kampányválasztó, rendszerválasztó) a főmenü sötét fantasy stílusában: meleg fekete háttér, sárgaréz keretek, arany címek és gombok, pergamen-érmés logó. A kampánykártyán a gombok a név alá kerültek (eddig keskeny panelben összenyomták a nevet). *(entry.css)*
- **Telefon / tablet (≤ 980 px):** a térkép felül teljes szélességben, alatta a két oldalsáv, az oldal görgethető (eddig a térkép szinte eltűnt). *(styles.css vége)*
- **Felület-alapméret az ablakhoz igazodik**, ha nincs saját beállítás: 1700 px-től 85%, 1400 px-től 80%, alatta 75%; átméretezéskor is. A 🎨 → méret „Alap” gombja visszaállít erre. *(theme.js)*
- **Felső sáv:** laptopméretben (≤ 1500 px) a Visszavonás / Újra, Játékos nézet, OCRC és Dungeon Szerkesztő csak ikonként, így egy sorban elfér; az 🎴 Arcképcsarnok a ☰ Menü „Eszközök” csoportjába került. *(topbar.css, topbar.js)*
- Az üres tábla szövege a vásznon két sorban (nem fut ki keskenyebb nézetben). *(app.js)*
- Angol mód: a naptár / időjárás panel teljes fordítása (hónapok, napok, ünnepek, holdfázisok, időjárás, beállítások, összetett dátumok). *(i18n-en-extra.js)*
- Világ-wiki fejléce telefonon elfér; NPC-generátor: az értékmezők több sorba tördelnek (nem vágódnak le); OCRC üres-állapot szövege telefonon nem szorul keskeny oszlopba.
- OCRC / NPC / wiki: internet nélkül (Google-betűk nélkül) a Windows Palatino / Georgia és Segoe UI betűi lépnek a helyükre.
- Családfa: a szülő–gyermek rokonságnál ⇅ gomb a fordítva felvett kapcsolat megfordításához; a „fiú” / „lány” szó már nem számít gyermek-kapcsolatnak (barát értelemben is használják).
- Új érmés ablak- és fülikon (`feli-icon.png`, a `launcher\build.ps1` készíti), sötét tálcán is jól látszik.

## 25. Elindítható program (exe) és teljes mentés
- **`Feli's Dungeon Tools.exe`** a fő mappában (az index.html mellett kell lennie). Elindít egy helyi szervert (csak ezen a gépen érhető el, mindig `http://localhost:47321`), és külön Edge-ablakban nyitja meg a programot címsor és böngészőgombok nélkül. Saját adattárolója van: `%LOCALAPPDATA%\FelisDungeonTools\EdgeProfile`. A tálcán ikon jelzi, hogy fut (jobb klikk: új ablak, mappa megnyitása, kilépés); az utolsó ablak bezárásakor magától leáll. Ha már fut, újraindítva csak egy új ablakot nyit. Edge nélkül az alapértelmezett böngészőben nyílik.
- A fájlokat (html, js…) közvetlenül a mappából szolgálja ki, így módosítás után nem kell újrafordítani. Újrafordítás csak az indító kódjának változásakor kell: `powershell -ExecutionPolicy Bypass -File launcher\build.ps1` (a Windows beépített C# fordítójával, telepítés nélkül; a logóból ikont is készít). *(launcher\FelisDungeonTools.cs, launcher\build.ps1)*
- **💾 Mentés és költözés** (főmenü alja, vagy dupla kattintás az `atkoltozes.html`-re): az összes adat (minden localStorage-mentés és IndexedDB-adatbázis, képekkel) egyetlen `.json` fájlba, és vissza. Költözés a böngészőből a programba: a régi böngészőben `atkoltozes.html` → Teljes mentés letöltése; a programban 💾 Mentés és költözés → Mentésfájl kiválasztása. Másik gépre költözéshez és teljes biztonsági mentésnek is jó. *(atkoltozes.html)*

---

## Fájlok
| Fájl | Szerep |
|---|---|
| `index.html`, `app.js`, `styles.css` | alap alkalmazás (az `app.js` a `src\app` részeiből épül: `src\build-app.ps1`) |
| `dungeon-editor.html` | pályaszerkesztő |
| `media.js`, `soundboard.js` | képtároló, hangok |
| `extras.js` | játékidő, handout, kereső, súgó, falak panel, rács-beállítás, beszélő |
| `ui-tabs.js`, `topbar.js`, `theme.js`, `themes.css`, `topbar.css`, `charsheet.css` | felület |
| `animations.css`, `dice-fx.js`, `dice-fx.css`, `weather-fx.js` | animációk és effektek |
| `fog-tools.js`, `shapes.js`, `zones.js` | köd, alakzatok, zónák |
| `token-tools.js`, `library-tools.js`, `inbox.js` | tokenek, könyvtár, Beérkezett képek |
| `dnd5e-tools.js`, `dice-stats.js` | 5e segédletek, dobás-statisztika |
| `discord.js`, `stream-view.js`, `touch.js` | Discord, stream-nézet, érintés |
| `hub.js`, `hub.css` | főmenü (OCRC / VTT / NPC / wiki / Arcképcsarnok / Token-készítő / Karakterlapok / Zenelejátszó választó) |
| `lore-codex.html` | Világ-wiki |
| `npc-generator.html` | NPC- és névgenerátor |
| `karakterek.html` | Arcképcsarnok (karakterkártyák) |
| `token-keszito.html` | Token-készítő |
| `charsheet5e.js`, `charsheet5e.css` | 5E karakterlap (lebegő ablak, PDF import, tokenhez kötés) |
| `karakterlapok.html` | Karakterlapok (5E lapok könyvtára; VTT-be és wikibe küldés) |
| `zenelejatszo.html`, `Zenék\` | Zenelejátszó (külön ablak) és a zenék mappája (almappák = listák) |
| `music-remote.js`, `music-remote.css` | 🎵 zene lenyíló a VTT fejlécében (távirányító a lejátszóhoz) |
| `Feli's Dungeon Tools.exe`, `launcher\` | elindítható program (helyi szerver + Edge-ablak) és a fordítása |
| `atkoltozes.html` | teljes mentés / visszatöltés (költözés) |
| `entry.css` | belépő képernyők (belépés, kampány-, rendszerválasztó) stílusa |
| `feli-icon.png` | érmés ablak- és fülikon |
| `calendar.js`, `calendar.css` | naptár és időjárás panel |
| `shop.js`, `shop.css` | boltok / kereskedők (tokenhez rendelés, megmutatás a játékos nézeten) |
| `kapcsolati-terkep.html`, `tools.js` | Feli's OCRC kapcsolati térkép és a VTT-be ágyazása |
| `layers.js` | rétegek (térkép / token / GM) |
| `dice3d.js` | 3D kocka fizikával |
| `spellfx.js` | varázslat-effektek a sablonokon és lövedékek |
| `ust.html`, `ust-adatok.js`, `ust-rajz.js`, `ust-vendeg.js`, `Vendegek\` | Feli üstje (easter egg): a játék és a tartalma |
| `tinta.html` | Tintakártya (easter egg) |
| `szorny.js`, `launcher\KonyvSorok.cs` | Statblokk-felismerő: szavak a helyükkel, és belőlük szörny-adatok |
| `konyvek.html`, `launcher\Konyvek.cs`, `PDF BOOKS\` | Könyvespolc: PDF-olvasó és a könyvek mappája |
| `sugo.html` | Súgó (minden eszköz leírása, kereshető) |
| `automentes.js` | napi automatikus mentés a mentesek\auto mappába |
| `kampany.js`, `kampany.css` | VTT: órák, partikincstár, paraván, ülésnapló, csapatok, hangulat-jelenetek |
| `varosgenerator.html`, `varos-mag.js`, `Map Gen\` | Városgenerátor: felület, városkészítő mag, az eredeti forrás és licenc |
| `vilagterkep.html`, `vilag-mag.js`, `Map Gen\Fractal Worldmap\` | Világtérkép-generátor: felület, világkészítő mag, licenc és leírás |
| `tekercs.html`, `tablak.html`, `alaprajz.html` | Tekercskészítő, Véletlen táblák, Alaprajz-rajzoló |

## Még nem készült el (korábbi ötletek)
Izometrikus rács, Universal VTT (.dd2vtt) import, játékos-látómező keret, kamera követés, folyamatóra, interaktív tárgyak, haladó dobás-jelölés (`4d6kh3`), állapotok szabályszövege, ülés-napló, halasztás/előkészített akció. Többjátékos mód szándékosan kimaradt.
