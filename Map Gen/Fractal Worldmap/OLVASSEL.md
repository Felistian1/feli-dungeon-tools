# Fractal Worldmap Generator (John Olsson, 1999)

A **Világtérkép-generátor** (`vilagterkep.html`, `vilag-mag.js`) alapja:

- **Fractal Worldmap Generator 2.2**, Copyright (C) 1999 John Olsson
- Eredeti oldala: http://www.lysator.liu.se/~johol/fwmg/fwmg.html
- Licenc: **GNU General Public License, 2. vagy (választás szerint) bármely későbbi változat**. A teljes szöveg: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

A `vilag-mag.js` az eredeti C-program (`worldgen.c`) eljárásának JavaScript-átirata, ezért ugyanezzel a licenccel (GPL v2+) használható.

## Mi maradt meg az eredetiből

- A világ a gömbön véletlen főkörök („törésvonalak”) mentén emelkedik és süllyed; a gömb egyik felét számolja, a másikat tükrözi.
- A magasságokból a víz aránya adja a vízszintet.
- Az *Eredeti (1999)* színvilág az eredeti program 49 színes palettája.

## Mi változott

- Ismételhető véletlen (mag), tetszőleges felbontás (képernyőn 1024, kivitelnél 2048 képpont széles).
- A víz és a jég aránya a gömb valódi területe szerint számolva.
- Simítás, ami a sarkok felé szélesebb kelet–nyugat irányban (a gömbön ott egy pixel kisebb terület).
- A jégsapka a sarkoktól a szélesség és a domborzat szerint nő. Az eredeti elárasztásos kitöltése nagy felbontásnál a partok mentén végigkúszott.
- Domborzat-árnyékolás, további színvilágok, glóbusz nézet, feliratok.
- Saját kiegészítések (nem Olsson munkája): folyók és tavak (elárasztás + vízgyűjtő), éghajlati övek, városok és országok, kinagyított régió részletzajjal, díszítés. A mag a `vilag-mag.js`-ben, a felület a `vilagterkep.html`-ben.

Saját használatra nincs vele teendő. Ha a programot egyszer nyilvánosan terjeszted, a GPL feltételeit be kell tartani: ez a leírás maradjon a forrás mellett.
