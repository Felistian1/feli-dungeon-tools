# Feli's Dungeon Tools

Offline D&D eszközkészlet: VTT, OCRC, világ-wiki, NPC-generátor, Arcképcsarnok, karakterlapok, zenelejátszó, Könyvespolc és még sok minden.

## Elindítás új gépen

1. Töltsd le: a GitHubon **Code → Download ZIP**, vagy `git clone`.
2. Csomagold ki egy mappába (pl. `Asztal\laptop port\vtt`).
3. Indítsd el a **`Feli's Dungeon Tools.exe`**-t. Kész, telepíteni nem kell semmit (Windows 10/11, Edge).

A mentések a program mappája melletti `mentesek` mappába kerülnek, ezért érdemes a `vtt` mappát egy saját mappába tenni.

## Ami NINCS benne a repóban

- **A kampányaid, karaktereid, térképeid.** Ezek a böngészőben tárolódnak. Áthozni így tudod: a régi gépen főmenü → *Minden adat egy fájlba mentése* (`atkoltozes.html`), az új gépen ugyanott visszatöltöd. Vagy hozd magaddal a `mentesek` mappát.
- **A PDF-könyvek eredeti minősége.** A `PDF BOOKS` mappában tömörített változatok vannak (élesebb képekhez tedd vissza az eredetieket ugyanazzal a fájlnévvel).

## Ha módosítasz rajta

- A VTT kódja az `src\app` részeiből épül: szerkesztés után `powershell -ExecutionPolicy Bypass -File src\build-app.ps1`.
- Az exe a `launcher` mappából fordul: `powershell -ExecutionPolicy Bypass -File launcher\build.ps1`.
- A változások listája: `FEJLESZTESEK.md`, az állapot: `HOL-TARTUNK.md`.
