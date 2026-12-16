# WME RO Color Speeds

**Colorează segmentele din Waze Map Editor (WME) după limita de viteză, pentru comunitatea editorilor Waze din România.**

> ⚠️ **În dezvoltare.** Scriptul e în dezvoltare și testare, destinat comunității Waze din România. Unele versiuni pot avea încă erori. Verifică întotdeauna editările înainte de a salva. Problemele și sugestiile sunt binevenite în [GitHub Issues](https://github.com/spookyx-pd/WME-RO-Color-Speeds/issues).

Scriptul e un înlocuitor pentru „WME Color Speeds”, rescris de la zero cu accent pe viteză. Interfața e disponibilă în **română și engleză**: urmează automat limba WME, dar o poți alege și manual (*Auto / Română / English*) din partea de sus a tab-ului de setări.

## Funcții

- **Segmente colorate după limita de viteză**, cu linie punctată pe un strat nativ al hărții. La drumurile cu două sensuri se văd ambele.
- **Etichete cu viteza** pe segmentele colorate, de la un zoom minim reglabil.
- **Avertizări de scădere bruscă de viteză** (cu 35 km/h sau mai mult), doar pe drumurile de continuitate, nu acolo unde Waze dă instrucțiune de viraj, menținere sau ieșire:
  - ▼ verde: scădere bruscă confirmată între două segmente consecutive;
  - ⚠️ portocaliu: scădere posibilă, tamponată printr-un segment scurt.
- **Palete de culori pe țară**, complet editabile.
- **Tipuri de drum**: alegi care se colorează și de la ce zoom.
- Offset, opacitate, grosime și întârziere la mutarea hărții reglabile. Se poate opri din meniul de **Straturi** al hărții.

## Instalare

1. Instalează un manager de userscripturi (de exemplu [Tampermonkey](https://www.tampermonkey.net/)).
2. Instalează [`wme-ro-color-speeds.user.js`](https://raw.githubusercontent.com/spookyx-pd/WME-RO-Color-Speeds/main/wme-ro-color-speeds.user.js).
3. Deschide [Waze Map Editor](https://www.waze.com/ro/editor). Setările sunt în panoul **Scripts**, la tab-ul **RO Speeds**.

[English](README.md) · [Changelog](CHANGELOG.md)

## Licență

[CC BY-NC-SA 4.0](LICENSE). Logica pentru instrucțiunile de viraj e portată din [WME Junction Angle Info](https://greasyfork.org/scripts/35547) (© 2016 Michael Wikberg, 2018 seb-d59 și contribuitorii, 2026 JS55CT), sub licență CC BY-NC-SA.
