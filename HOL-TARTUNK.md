# Hol tartunk (2026-12-03, v2.5)

## Mappák
| Mi | Hol |
|---|---|
| **Az aktuális program (itt dolgozunk)** | `C:\Users\User\Desktop\laptop port\vtt` |
| **Teljes mentés** (program + böngészőadatok) | `C:\Users\User\Desktop\laptop port\mentesek\2026-11-30-teljes-mentes` |

(2026-11-30-án rendezve: a korábbi `laptop port\laptop port\vtt` lett a `laptop port\vtt`.
A régi 11-26-i példány és a 11-28/11-29-es részmentések a Lomtárba kerültek, csak a teljes mentés maradt.)

A teljes mentésben a `program` mappa a teljes program, a `bongeszo-adatok` az exe tárolója
(`%LOCALAPPDATA%\FelisDungeonTools\EdgeProfile\Default`, a „Local Storage” és „IndexedDB” mappa).
A visszaállítását nem próbáltam ki. Hordozható mentéshez használd a programban a
**💾 Mentés és költözés** lapot is.

## A program
- **Feli's Dungeon Tools**: főmenü, benne a **Feli's Cauldron VTT** és az eszközök.
- Indítás: `Feli's Dungeon Tools.exe` (helyi szerver: `localhost:47321`, Edge-ablak). A portot soha ne változtasd, mert a mentett adatok ahhoz kötődnek.
- Exe újraépítése: `launcher\build.ps1`. Csak a `launcher` kódjának módosítása után kell.
- A változások listája: `FEJLESZTESEK.md` (utolsó: 79. pont).

## Amit ezekben a napokban csináltunk (mind a laptop port verzióban)
1. **Session-naptár** (főmenü `9`): magyar naptár, ki mikor ér rá, session kitűzése, másolható üzenet.
2. **Átnézés és javítások:** rejtett token dobása és neve nem szivárog ki; `/adv` és `/dis` képlet nélkül is megy.
3. **Arcképcsarnok** (főmenü `5`):
   - `Arcképek` mappa: új képből kártya, a név a fájlnév;
   - karakterenkénti mappa `karakter.json` fájllal (mentés és visszatöltés);
   - nagyítható, húzható képnéző, gyorsabb kártyanyitás;
   - **Fontos karakter** jelölő (piros könyvjelző);
   - **Könyvtári képesség** rész a leírás és a megjegyzés között.

## Karakterek (17)
| Mappa | Ki | Képesség beírva | Könyvjelző |
|---|---|---|---|
| Elenora | A Végtelen Könyvtár Könyvtárosa, a legfontosabb karakter | igen | igen |
| Aldric Vael | TintaLovagok vezetője | – | igen |
| Adrian | A halott katonák serege | igen | |
| Brian | Vadászgép megidézése | igen | |
| Chelsea | Orvos, Brian párja | – | |
| Dennis | The Living Shield | igen | |
| Gabe | Absolute Prison | igen | |
| Hailey | „nincs rögzítve harci képesség” | igen (ez a szöveg) | |
| Isaac | Űrhajós, tudós | – | |
| Marinette | a kártya neve: Mariette | – | |
| Miller | Isaac csapattársa, pilóta | – | |
| Minty | High Elf druida, a Papírkert gondozója | – | |
| Nyx | három képesség | igen | |
| Pris | Sebek visszatükrözése | igen | |
| Samuel | Sírásó | – | |
| Sarah | Isaac csapattársa, rendszertechnikus | – | |
| Thamiela | A könyvtár papnője | – | |

## Történeti szabály
**Ami Elenora lapján van, az az igazi.** Aldric csatában halt meg a teljes seregével, Elenora
nem engedte el a történetet, újraalkotta őt és a csapatát, így lettek a **TintaLovagok**.
Aldric adatlapja ehhez igazítva; a képlapján még a régi „Könyvlovag” felirat látszik.

## Teendő a következő indításkor
1. Indítsd el az exét a laptop port mappából.
2. Arcképcsarnok → **Mappa** gomb: betölti a legutóbbi módosításokat.

## Nyitott pontok (egyik sincs elkezdve)
- ~~Súgó oldal~~ és ~~üdvözlő sáv~~: elkészültek (2026-11-30, FEJLESZTESEK 45. és 48.).
- ~~Marinette / Mariette~~: Mariette (mappa átnevezve). ~~Nyx „Liana”~~: a kártya neve Liana „Nyx”. (2026-11-30)
- A térképlapok képei (Őrzők Csarnoka, Vasútállomás stb.) még nincsenek meg: ha előkerülnek, borítóképként mehetnek a wikioldalakra.
- **Minty** képlapja Sarah stílusában: a kártya szövege kész, a képet képgenerátorral lehet újracsinálni (promptot tudok írni).
- **Nyx** „Liana” neve nincs a kártyáján.
- **Marinette / Mariette** írásmód: a mappa és a kártya neve eltér.
- A **Session-naptár** csak a te gépeden tölthető ki; online, játékosoknak szóló változat nem készült.
- Eszközötletek, amik tetszhetnek még: visszaszámláló órák, levél- és tekercskészítő, mesélői paraván, partikincstár.

## Amit nem ellenőriztem
- Az exét magam nem indítottam el a valódi adataiddal; a próbák böngészőben, tesztmásolaton mentek.
- PDF-, kép- és zeneimport, valódi Discord-küldés.
- Aldric apró betűs képlapjának átírását érdemes egyszer összevetni a képpel.

## 2026-12-01: v0.9.1
- A nagy cél: **stabil, offline 1.0** (az online rész később). A **belépés ki van kapcsolva** (kikommentezve, nem törölve).
- Új: automatikus mentés (mentesek\auto, az exét egyszer újra kell indítani), közös kereső, órák, partikincstár, paraván (G), ülésnapló, hangulat-jelenetek, Tekercskészítő, Véletlen táblák, Alaprajz-rajzoló. Részletek: FEJLESZTESEK.md 53.
- Kimaradt (kérésre): Ma a Könyvtárban kártya; a térképlapok képei még nincsenek meg.
- **2026-12-01:** v2.0; az `app.js` mostantól a `src\app` részeiből épül (`src\build-app.ps1`), lásd FEJLESZTESEK 54.

## 2026-12-01: második csomag (FEJLESZTESEK 59–65)
- Kész és tesztelve (teszt szerveren): 🔄 visszaállítás a főmenüből, 🏆 Vitrin, Elenora a sarokban, „Az előző részben…” + session-idővonal, ⚜ frakciók és hírnév, OCRC kapcsolattípusok + szűrő, egységes sötét kinézet (`feli-sotet.css`), atlasz-jelölők + tűk, gyorsabb VTT-rajzolás.
- **Az exe újra lett építve** (új végpontok: `__automentes.json`, `__automentes/<fájl>`): a programot újra kell indítani, különben a Visszaállítás nem látja a mentéseket.
- Elenora buborék saját képe: `Arcképek\Elenora\elenora-buborek.png` – a felhasználónak kell elmentenie (a chatbe küldött kép nem került fájlba); addig a karakterlap képe látszik.
- Még hátra (kérésre később): Git (22), térképlapok (9).
