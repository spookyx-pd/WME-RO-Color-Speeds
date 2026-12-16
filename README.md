# WME RO Color Speeds

**Colors Waze Map Editor (WME) road segments by speed limit, built for the Romanian Waze editing community.**

> ⚠️ **Work in progress.** This script is in active development and testing, and is aimed at the Waze community in Romania. Some versions may still have bugs. Always review your edits before saving. Feedback and bug reports are welcome in [GitHub Issues](https://github.com/spookyx-pd/WME-RO-Color-Speeds/issues).

The script is a from-scratch, performance-focused replacement for "WME Color Speeds". The interface is available in **Romanian and English**: it follows the WME language automatically, and you can also choose *Auto / Română / English* at the top of the settings tab.

## Features

- **Segments colored by speed limit**, drawn as dashed lines on a native map layer. On two-way roads both directions are shown.
- **Speed labels** on the colored segments, with a configurable minimum zoom.
- **Sharp speed drop warnings** (a drop of 35 km/h or more), only on continuing roads, not where Waze gives a turn, keep or exit instruction:
  - ▼ green: a confirmed sudden drop between two consecutive segments;
  - ⚠️ orange: a possible drop, buffered through a short segment.
- **Per-country color palettes**, fully editable.
- **Road types**: choose which ones are colored and from which zoom level.
- Adjustable offset, opacity, thickness and pan/zoom delay. It can be switched off from the map **Layers** menu.

## Install

1. Install a userscript manager (for example [Tampermonkey](https://www.tampermonkey.net/)).
2. Install [`wme-ro-color-speeds.user.js`](https://raw.githubusercontent.com/spookyx-pd/WME-RO-Color-Speeds/main/wme-ro-color-speeds.user.js).
3. Open the [Waze Map Editor](https://www.waze.com/editor). The settings are in the **Scripts** panel, under the **RO Speeds** tab.

[Română](README.ro.md) · [Changelog (RO)](CHANGELOG.md)

## License

[CC BY-NC-SA 4.0](LICENSE). The turn-instruction logic is ported from [WME Junction Angle Info](https://greasyfork.org/scripts/35547) (© 2016 Michael Wikberg, 2018 seb-d59 and contributors, 2026 JS55CT), licensed CC BY-NC-SA.
