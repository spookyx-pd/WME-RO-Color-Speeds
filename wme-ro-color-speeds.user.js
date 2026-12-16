// ==UserScript==
// @name         WME RO Color Speeds
// @namespace    https://greasyfork.org/users/5715-spookyx
// @version      0.6.2
// @name:ro      WME RO Color Speeds
// @description:ro  Colorează segmentele după limita de viteză, pe fiecare sens, și semnalează scăderile bruște de viteză (în dezvoltare/testare). Înlocuitor rapid pentru „WME Color Speeds”, cu palete de culori pe țară. Interfață în română și engleză.
// @description  Colors Waze Map Editor segments by speed limit, per direction, and flags sharp speed drops on continuing roads (in development/testing). Lightweight, with per-country color palettes. UI in Romanian and English.
// @author       Paul (spookyx)
// @license      CC-BY-NC-SA-4.0
// @homepageURL  https://github.com/spookyx-pd/WME-RO-Color-Speeds
// @supportURL   https://github.com/spookyx-pd/WME-RO-Color-Speeds/issues
// @downloadURL  https://raw.githubusercontent.com/spookyx-pd/WME-RO-Color-Speeds/main/wme-ro-color-speeds.user.js
// @updateURL    https://raw.githubusercontent.com/spookyx-pd/WME-RO-Color-Speeds/main/wme-ro-color-speeds.user.js
// @match        https://www.waze.com/*/editor*
// @match        https://www.waze.com/editor*
// @match        https://beta.waze.com/*editor*
// @exclude      https://www.waze.com/*user/editor/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/* global W, WazeWrap */

(function () {
  'use strict';

  const SCRIPT_ID = 'wme-ro-color-speeds';
  const SCRIPT_NAME = 'WME RO Color Speeds';
  const SCRIPT_VERSION = '0.6.2';
  const STORAGE_KEY = 'WME RO Color Speeds';
  const LINE_LAYER_NAME = 'wme-ro-color-speeds-lines';
  // Cerere Paul (v0.3.21): "în dreapta există Straturi Hartă... fă-mi ca
  // acest script să poată fi activat/dezactivat de acolo" - la fel ca alte
  // 2 userscript-uri ale lui (PIE, Junction Angle Info), vizibile în
  // secțiunea "Userscripts" a acelui panou, cu propriul checkbox. Motivul
  // lui Paul: "ajută uneori pentru când am nevoie de viteză în afișarea
  // WME" - un mod rapid de oprire temporară, fără să deschidă tab-ul de
  // setări din sidebar. Comutatorul EXISTA deja (`settings.enabled`,
  // checkbox-ul "Activ" din tab-ul de setări, `renderSettingsPanel`) -
  // adăugăm doar un AL DOILEA loc de unde poate fi comutat ACELAȘI
  // `settings.enabled`, sincronizat în ambele sensuri (vezi
  // `setScriptEnabled`/`registerLayerSwitcherCheckbox`). Numele checkbox-
  // ului din panou e chiar `SCRIPT_NAME`, ca să fie ușor de recunoscut
  // lângă celelalte 2 scripturi.
  const LAYER_CHECKBOX_NAME = SCRIPT_NAME;

  // ---------------------------------------------------------------------
  // De ce a fost rescris scriptul (rezumat - detalii complete în CONTEXT.md)
  // ---------------------------------------------------------------------
  // Originalul ("WME Color Speeds") recalculează TOTUL - șterge tot layerul
  // și-l redesenează de la zero, iterând prin *toate* segmentele încărcate
  // (nu doar cele vizibile) și făcând un lanț de căutări stradă->oraș->
  // țară/stat PER SEGMENT - la FIECARE eveniment de pan/zoom/selecție,
  // necondiționat (fără debounce, fără filtrare pe viewport). Acest script
  // rezolvă cauzele găsite:
  //   1. Debounce configurabil pe pan/zoom (implicit 2s) pentru RECALCULUL
  //      culorilor (nu pentru poziția liniilor - vezi punctul 5).
  //   2. Filtrare pe extent-ul curent vizibil (+ marjă) înainte de a intra
  //      în bucla de colorare.
  //   3. sdk.DataModel.Segments.getAddress(...) întoarce deja `country`/
  //      `state` rezolvate direct - un singur apel, plus cache pe
  //      primaryStreetId (invalidat la 'wme-map-data-loaded').
  //   4. Actualizare incrementală (adăugăm/ștergem doar segmentele care au
  //      intrat/ieșit din viewport sau și-au schimbat viteza).
  //   5. v0.2.0: liniile colorate sunt desenate pe un LAYER NATIV
  //      sdk.Map (nu mai e overlay DOM/SVG poziționat manual cu
  //      `position: fixed`). Motiv: la testare, overlay-ul DOM rămânea
  //      "înghețat" pe ecran cât timp Paul trăgea harta (drag), pentru că
  //      SDK-ul nu expune niciun eveniment de "început de mișcare" - doar
  //      `wme-map-move-end`, la finalul mișcării. Un layer nativ e parte
  //      din harta propriu-zisă (OpenLayers), deci se mișcă live, corect,
  //      o dată cu harta, fără cod de-al nostru - problema dispare
  //      structural, nu doar "se ascunde". Vezi CONTEXT.md pentru testele
  //      live comparative (overlay DOM vs. layer nativ).

  let sdk = null;

  // =======================================================================
  // Limbă (v0.6.0, cerere Paul: „la fel ca la RO Tools”)
  // =======================================================================
  // Setarea `language` ('auto' | 'ro' | 'en'); 'auto' urmează limba WME din
  // URL (`/ro/editor` -> ro, orice altceva -> en). Selectorul din tab
  // aplică limba pe loc (panoul și pilulele se redesenează). `L(ro, en)`
  // întoarce textul pentru limba curentă.
  function resolveLang(pref) {
    if (pref === 'ro' || pref === 'en') return pref;
    return /^\/ro(?:[-_/]|$)/i.test(window.location.pathname) ? 'ro' : 'en';
  }
  let LANG = (() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
      return resolveLang(saved && saved.language);
    } catch (e) {
      return resolveLang('auto'); // fără storage
    }
  })();
  const L = (ro, en) => (LANG === 'ro' ? ro : en);

  // =======================================================================
  // Setări implicite
  // =======================================================================

  const DEFAULT_SETTINGS = {
    settingsVersion: 3,
    enabled: true,
    language: 'auto', // 'auto' | 'ro' | 'en' - vezi `LANG`

    speedColors: {
      defaultKmh: {
        10: '#ff6232', 20: '#ff6232', 30: '#ff6232',
        40: '#f9805a', 45: '#fc9a3c', 50: '#ffad2d',
        60: '#fffc28', 70: '#afff23', 80: '#09ff34',
        90: '#14ff88', 100: '#0fffdf', 110: '#0ac2ff', 130: '#076aff',
      },
      defaultMph: {
        5: '#ff6232', 10: '#ff6232', 15: '#ff6232',
        20: '#f9805a', 25: '#fc9a3c', 30: '#ffad2d',
        35: '#fffc28', 40: '#afff23', 45: '#09ff34',
        50: '#14ff88', 55: '#0fffdf', 60: '#0ac2ff', 65: '#076aff',
        70: '#0055dd', 75: '#0036db', 80: '#0b07ff', 85: '#8f07ff',
      },
      others: '#ffffff',
      countries: {
        Romania: {
          kmh: {
            5: '#ff0000', 10: '#dc1e00', 15: '#962814',
            20: '#aa4614', 30: '#ff8200', 40: '#f9805a',
            50: '#ffff00', 60: '#78fc00', 70: '#00c89f',
            80: '#00a0dc', 90: '#0078ff', 100: '#0050ff',
            110: '#4632ff', 120: '#9600ff', 130: '#c800c8',
          },
        },
      },
    },

    onePaletteByCountry: true,
    editingCountry: 'Romania',

    typeOfRoad: {
      3: { name: 'Freeway', checked: true, zoom: 14 },
      6: { name: 'Major Highway', checked: true, zoom: 14 },
      7: { name: 'Minor Highway', checked: true, zoom: 14 },
      4: { name: 'Ramps', checked: true, zoom: 15 },
      2: { name: 'Primary Street', checked: true, zoom: 15 },
      1: { name: 'Street', checked: true, zoom: 17 },
      22: { name: 'Narrow Street', checked: true, zoom: 17 },
      20: { name: 'Parking Lot Road', checked: true, zoom: 17 },
      17: { name: 'Private Road', checked: true, zoom: 17 },
      8: { name: 'Off Road', checked: true, zoom: 17 },
      999: { name: 'Roundabout', checked: true, zoom: 0 },
    },

    // FIX (Paul, testare live): Off Road avea implicit zoom 16, inconsecvent
    // cu cerința inițială ("Street, Narrow Street, Parking Lot Road,
    // Private Road, Off Road - ar trebui să afișeze de la zoom 17+") - acum
    // 17, la fel ca restul tipurilor "mici". Asta rezolvă și observația
    // "la offroad offsetul e mult mai mare decât la restul": offsetul se
    // calculează din pixeli -> metri folosind rezoluția hărții curentă
    // (`getMapResolution()`), care e mai mare la zoom mic - la zoom 16,
    // offsetul geografic real (metri) ieșea vizibil mai mare decât la
    // zoom 17+, unde se afișau toate celelalte tipuri. Cu prag unic (17)
    // pentru toate tipurile "mici", offsetul arată consecvent.
    lineOffsetValue: 8,
    labelOffsetValue: 16,
    opacityValue: 0.54,
    thicknessValue: 3,
    dashedLine: true,

    showDirectionalSpeedLabels: false,
    showUnmatchedSpeedValue: true,
    labelMinZoom: 17,
    renderDelayMs: 2000,
    fastRenderDelayMs: 150,

    // Cerere Paul: "Detectarea de Viteză Redusă" (VR) - pilule la nodul
    // dintre segmente cu o diferență mare de viteză. Dezactivat implicit
    // (opt-in), ca orice funcție nouă cu potențial de fals-pozitive la
    // intersecții complexe - vezi comentariile de la `computeReducedSpeedPills`.
    reducedSpeedDetection: false,
    vrMinZoom: 15,
    vrBufferMaxLenM: 200,
  };

  // Pragul de diferență de viteză pentru VR - FIX (Paul): "pragul diferență
  // de viteză este fix, nu poate fi modificat" - e chiar definiția Waze de
  // "viteză redusă" (35 km/h), deci constantă, nu setare reglabilă din
  // panou.
  const VR_SPEED_DIFF_THRESHOLD = 35;

  // Cerere Paul: sugestia "posibil VR" (⚠️, cazul tamponat/gradual) nu
  // trebuie afișată când tranziția implică ORICE tip de manevră (nu doar
  // un viraj propriu-zis) - "ține stânga/dreapta" (keep), "virează
  // stânga/dreapta" (turn) sau "exit stânga/dreapta". Scăderea de viteză
  // în aceste cazuri se explică natural prin manevră, nu e un avertisment
  // util - Paul: "nici aplicația Waze nu afișează [alertă de viteză redusă
  // în aceste cazuri]".
  //
  // Excluderea offroad/parcare/drum privat/rampă (segmentul final e Off
  // Road/Private Road/Parking Lot Road/Ramps - `VR_EXCLUDED_TARGET_ROAD_TYPES`
  // mai jos) a fost inițial (v0.3.7) aplicată doar sugestiei, dar Paul a
  // arătat live (captură "DC6B") o pilulă DIRECTĂ (▼ VR 90→15, confirmată)
  // tot spre offroad - cerința lui era de fapt mai generală: "nu vrem să
  // afișăm VR înspre offroad" se aplică la ORICE pilulă, nu doar la
  // sugestie (v0.3.10 extinde excluderea și la cazul direct - vezi mai jos,
  // la construirea pilulei ▼). v0.3.14: aceeași excludere extinsă și la
  // Rampe (roadType 4) - Paul: "VR să nu apară când se face trecerea către
  // segmente tip Rampă." Excluderea de "manevră"/"continuitate" de mai jos
  // rămâne în continuare doar pentru sugestie, cum a cerut Paul explicit.
  //
  // Istoric prag "continuitate": runda 1 (v0.3.7) - 45° fix; runda 2
  // (v0.3.8) - 10°; runda 3 (v0.3.9 - v0.3.23) - o reimplementare proprie
  // (`isJunctionContinuity`: plafon 45° + marjă de ambiguitate 15° față de
  // alternativele de la nod). Runda 4 (v0.4.0, cerere Paul: „ideea e ca
  // noi să folosim Junction Angle Info, scriptul JAI”): decizia o ia acum
  // EXACT logica JAI (`jaiGuessInstruction` mai jos, port al funcției
  // `ja_guess_routing_instruction` din JAI 4.0.1) - VR doar unde JAI nu
  // prevede nicio instrucțiune Waze.


  // roadType-uri considerate "offroad" pentru excluderea de mai sus (vezi
  // `typeOfRoad` din DEFAULT_SETTINGS pentru denumirile complete).
  //
  // v0.3.14 (Paul): "VR să nu apară când se face trecerea către segmente
  // tip Rampă" - extindem aceeași excludere (aplicată deja atât pilulei
  // DIRECTE cât și avertizării ⚠️) și la roadType 4 (Ramps). Redenumim
  // constanta ca să reflecte scopul mai general (nu doar "offroad" strict),
  // deși Rampele sunt conceptual distincte de Off Road/Private Road/
  // Parking Lot Road - practic, toate 4 sunt cazuri unde o scădere bruscă
  // de viteză e AȘTEPTATĂ/normală (intrare pe rampă, ieșire de pe drum
  // asfaltat), nu un semnal util de VR.
  const VR_EXCLUDED_TARGET_ROAD_TYPES = new Set([8, 17, 20, 4]); // Off Road, Private Road, Parking Lot Road, Ramps

  // Cerere Paul (v0.3.14): "etichetele cu VR să nu fie fix peste nod... să
  // nu acopere nodul cu VR." Runda 1 (v0.3.14) a deplasat pilula 18px
  // ÎNAPOI, de-a lungul direcției de sosire a segmentului dinspre care vine
  // - insuficient. Runda 2 (v0.3.15) - offset diagonal, unghi FIX (145°)
  // față de direcția UNUI singur segment - mai bine, dar tot cădea peste
  // celălalt segment la anumite unghiuri de intersecție (captură live pe
  // DN65, intersecție în formă de "V"). Runda 3 (v0.3.18, cerere explicită
  // Paul: "există o metodă prin care să se obțină geometria segmentului de
  // pe ecran...?") - DA: `computePillOffsetDirection` (vezi comentariul de
  // acolo) calculează direcția de deplasare din geometria REALĂ, pe ecran,
  // a AMBELOR segmente din jurul nodului, nu dintr-un unghi fix - se
  // adaptează automat la orice unghi de intersecție. `VR_PILL_NODE_OFFSET_PX`
  // rămâne distanța (mărită la 60px în v0.3.17, pentru drumuri late cu mai
  // multe benzi). Linia punctată dintre pilulă și nod
  // (`makeLeaderEl`/`positionLeaderEl`) rămâne cerută explicit de Paul, ca
  // reper vizual la ce transformare se referă pilula deplasată.
  const VR_PILL_NODE_OFFSET_PX = 60;

  let settings = null;

  // =======================================================================
  // Persistență setări (localStorage, fără GM_* - @grant none)
  // =======================================================================

  function deepMerge(target, defaults) {
    if (typeof defaults !== 'object' || defaults === null || Array.isArray(defaults)) {
      return target === undefined ? defaults : target;
    }
    const out = { ...defaults };
    if (typeof target === 'object' && target !== null) {
      for (const key of Object.keys(target)) {
        out[key] = deepMerge(target[key], defaults[key] !== undefined ? defaults[key] : target[key]);
      }
    }
    return out;
  }

  function loadSettings() {
    let stored = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch (e) {
      console.error(`${SCRIPT_NAME}: setări corupte în localStorage, revin la implicite.`, e);
    }
    settings = deepMerge(stored, DEFAULT_SETTINGS);
    migrateSettings();
  }

  let saveTimer = null;
  function saveSettings() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch (e) {
        console.error(`${SCRIPT_NAME}: nu am putut salva setările.`, e);
      }
    }, 200);
  }

  // =======================================================================
  // Rezolvare culoare pentru o viteză
  // =======================================================================

  function getUnitForCountry(countryAbbr) {
    return countryAbbr === 'US' ? 'mph' : 'kmh';
  }

  function getPaletteForCountry(countryName) {
    if (settings.onePaletteByCountry && countryName && settings.speedColors.countries[countryName]) {
      return settings.speedColors.countries[countryName];
    }
    return null;
  }

  function normalizeColor(v) {
    // Uniformizăm la #rrggbb - stilurile native (styleRules) sunt indexate
    // pe valoarea EXACTĂ a culorii (vezi buildStyleRules), deci
    // "rgb(255, 0, 0)" și "#ff0000" trebuie tratate ca aceeași cheie.
    if (!v) return '#ffffff';
    if (v.startsWith('#')) return v.toLowerCase();
    const m = v.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!m) return '#ffffff';
    return '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('');
  }

  // Întoarce { color, matched }.
  function resolveColor(speed, unit, countryName) {
    if (speed === null || speed === undefined) return { color: normalizeColor(settings.speedColors.others), matched: false };
    const perCountry = getPaletteForCountry(countryName);
    const table = (perCountry && perCountry[unit]) || (unit === 'mph' ? settings.speedColors.defaultMph : settings.speedColors.defaultKmh);
    const key = String(Math.round(speed));
    if (Object.prototype.hasOwnProperty.call(table, key)) {
      return { color: normalizeColor(table[key]), matched: true };
    }
    return { color: normalizeColor(settings.speedColors.others), matched: false };
  }

  // =======================================================================
  // Cache stradă -> țară/stat
  // =======================================================================

  const addressCache = new Map();

  async function resolveSegmentAddress(segment) {
    const streetId = segment.primaryStreetId;
    if (streetId !== null && streetId !== undefined && addressCache.has(streetId)) {
      return addressCache.get(streetId);
    }
    let info = { countryName: null, countryAbbr: null, unit: 'kmh', streetName: null };
    try {
      const addr = await sdk.DataModel.Segments.getAddress({ segmentId: segment.id });
      if (addr) {
        if (addr.country) {
          info.countryName = addr.country.name || null;
          info.countryAbbr = addr.country.abbr || null;
          info.unit = getUnitForCountry(addr.country.abbr);
        }
        // Numele străzii - folosit la gruparea etichetelor de viteză (vezi
        // `performRenderPass`: gruparea cere acum același NUME de stradă
        // ȘI același tip de drum, nu doar `primaryStreetId`).
        if (addr.street && addr.street.name) info.streetName = addr.street.name;
      }
    } catch (e) {
      // valorile implicite rămân valabile
    }
    if (streetId !== null && streetId !== undefined) addressCache.set(streetId, info);
    return info;
  }

  function clearAddressCache() {
    addressCache.clear();
  }

  // =======================================================================
  // Geometrie
  // =======================================================================

  const EARTH_RADIUS_M = 6371000;

  // Offset perpendicular pe traseu, în GRADE (lon/lat) - liniile sunt
  // feature-uri reale pe layer-ul nativ, deci geometria trebuie deplasată
  // în spațiul hărții (nu în pixeli, ca la vechea variantă cu overlay
  // DOM). `metersPerPixel` vine din `sdk.Map.getMapResolution()`.
  function offsetLineStringDegrees(coords, offsetPx, metersPerPixel) {
    if (offsetPx === 0 || coords.length < 2 || !metersPerPixel) return coords;
    const offsetM = offsetPx * metersPerPixel;
    const n = coords.length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const lat = coords[i][1];
      let dLon = 0, dLat = 0;
      if (i > 0) {
        dLon += coords[i][0] - coords[i - 1][0];
        dLat += coords[i][1] - coords[i - 1][1];
      }
      if (i < n - 1) {
        dLon += coords[i + 1][0] - coords[i][0];
        dLat += coords[i + 1][1] - coords[i][1];
      }
      // Convertim direcția locală în metri (aprox., suficient de precis la
      // scara unui segment de drum) ca să obținem o normală corectă chiar
      // și lângă poli/la longitudini mari, unde 1° lon != 1° lat în metri.
      const lonScale = Math.cos((lat * Math.PI) / 180) || 0.000001;
      const dxM = dLon * lonScale;
      const dyM = dLat;
      const len = Math.hypot(dxM, dyM) || 1;
      // FIX (Paul, testare live): "viteza de pe un sens să fie pe partea
      // dreaptă a segmentului, nu pe stânga" - formula anterioară
      // (nx=-dyM, ny=dxM) e o rotație de +90° (CCW) a direcției de mers,
      // adică STÂNGA, nu dreapta. Dreapta direcției de mers (rotație -90°,
      // CW) e (dyM, -dxM). `sign` (+1 pt. fwd, -1 pt. rev) rămâne
      // neschimbat: fwd merge pe direcția coordonatelor -> dreapta lui e
      // exact acest N; rev merge în sens opus -> dreapta lui e -N, adică
      // exact partea opusă lui fwd, cum trebuie pe un drum cu 2 sensuri.
      const nx = dyM / len; // normala la DREAPTA direcției de mers (fwd)
      const ny = -dxM / len;
      const offsetLatDeg = (offsetM * ny) / (EARTH_RADIUS_M * (Math.PI / 180));
      const offsetLonDeg = (offsetM * nx) / (EARTH_RADIUS_M * (Math.PI / 180) * lonScale);
      out[i] = [coords[i][0] + offsetLonDeg, coords[i][1] + offsetLatDeg];
    }
    return out;
  }

  // =======================================================================
  // Extent vizibil curent (+ marjă), pentru filtrare
  // =======================================================================

  async function getVisibleExtentWithMargin(marginFraction) {
    let ext;
    try {
      ext = await sdk.Map.getMapExtent();
    } catch (e) {
      return null;
    }
    if (!Array.isArray(ext) || ext.length !== 4) return null;
    const [minLon, minLat, maxLon, maxLat] = ext;
    const marginLon = (maxLon - minLon) * marginFraction;
    const marginLat = (maxLat - minLat) * marginFraction;
    return {
      minLon: minLon - marginLon,
      minLat: minLat - marginLat,
      maxLon: maxLon + marginLon,
      maxLat: maxLat + marginLat,
    };
  }

  function segmentBbox(coords) {
    let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
    for (const [lon, lat] of coords) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
    return { minLon, minLat, maxLon, maxLat };
  }

  function bboxIntersects(a, b) {
    return a.minLon <= b.maxLon && a.maxLon >= b.minLon && a.minLat <= b.maxLat && a.maxLat >= b.minLat;
  }

  function pointInBbox(coord, bbox) {
    return coord[0] >= bbox.minLon && coord[0] <= bbox.maxLon && coord[1] >= bbox.minLat && coord[1] <= bbox.maxLat;
  }

  // =======================================================================
  // Geometrie: mijlocul REAL al unui traseu (nu un punct din listă ales
  // după index) și decuparea porțiunii vizibile pe ecran - pentru
  // poziționarea etichetelor de viteză (vezi cerința Paul: "eticheta
  // rămâne atașată mai degrabă de un nod - determină mijlocul segmentului
  // și acolo atașează eticheta; dacă segmentul iese din ecran, la mijlocul
  // dintre nodul vizibil și limita ecranului").
  // =======================================================================

  function planarDist(a, b) {
    // Distanță aproximativă (plan local, nu haversine) - suficientă ca
    // metrică RELATIVĂ pentru a găsi mijlocul pe lungime a unui traseu
    // scurt (un segment de drum sau câteva la rând), nu o distanță reală
    // în metri.
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }

  function polylineLength(coords) {
    let len = 0;
    for (let i = 1; i < coords.length; i++) len += planarDist(coords[i - 1], coords[i]);
    return len;
  }

  // Punctul aflat la `targetLen` de-a lungul traseului (interpolat pe
  // segmentul care conține acea lungime) - mijlocul REAL geometric, nu un
  // nod/vârf din listă.
  function pointAtArcLength(coords, targetLen) {
    if (coords.length === 1) return coords[0];
    let acc = 0;
    for (let i = 1; i < coords.length; i++) {
      const segLen = planarDist(coords[i - 1], coords[i]);
      if (acc + segLen >= targetLen || i === coords.length - 1) {
        const remain = targetLen - acc;
        const t = segLen > 0 ? Math.min(1, Math.max(0, remain / segLen)) : 0;
        return [
          coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
          coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t,
        ];
      }
      acc += segLen;
    }
    return coords[coords.length - 1];
  }

  function isFullyVisible(coords, bbox) {
    return coords.every((p) => pointInBbox(p, bbox));
  }

  // Decupează un traseu la porțiunea aflată în interiorul `bbox`
  // (Liang-Barsky per segment), întoarce cea mai lungă porțiune continuă
  // "înăuntru" (un traseu poate ieși și reintra de mai multe ori pe
  // ecran - păstrăm doar bucata cea mai lungă, ca reprezentativă pentru
  // "partea vizibilă"). Întoarce `null` dacă nimic nu e în interior.
  function clipPolylineToBbox(coords, bbox) {
    function clipSegment(p0, p1) {
      let t0 = 0, t1 = 1;
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      const checks = [
        [-dx, p0[0] - bbox.minLon],
        [dx, bbox.maxLon - p0[0]],
        [-dy, p0[1] - bbox.minLat],
        [dy, bbox.maxLat - p0[1]],
      ];
      for (const [p, q] of checks) {
        if (p === 0) { if (q < 0) return null; continue; }
        const r = q / p;
        if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
        else { if (r < t0) return null; if (r < t1) t1 = r; }
      }
      return [
        [p0[0] + t0 * dx, p0[1] + t0 * dy],
        [p0[0] + t1 * dx, p0[1] + t1 * dy],
      ];
    }
    const runs = [];
    let current = [];
    for (let i = 1; i < coords.length; i++) {
      const clipped = clipSegment(coords[i - 1], coords[i]);
      if (clipped) {
        if (!current.length) current.push(clipped[0]);
        current.push(clipped[1]);
      } else if (current.length) {
        runs.push(current);
        current = [];
      }
    }
    if (current.length) runs.push(current);
    let best = null, bestLen = -1;
    for (const run of runs) {
      const len = polylineLength(run);
      if (len > bestLen) { bestLen = len; best = run; }
    }
    return best;
  }

  // Mijlocul de afișat pentru o listă de puncte (un traseu sau mai multe
  // concatenate): dacă tot traseul e vizibil pe ecran, mijlocul lui REAL
  // (pe lungime); altfel, mijlocul PORȚIUNII vizibile (între "nodul"
  // vizibil și limita ecranului).
  function displayMidpoint(coords, screenExtent) {
    if (!screenExtent || isFullyVisible(coords, screenExtent)) {
      return pointAtArcLength(coords, polylineLength(coords) / 2);
    }
    const clipped = clipPolylineToBbox(coords, screenExtent);
    if (clipped && clipped.length >= 2) {
      return pointAtArcLength(clipped, polylineLength(clipped) / 2);
    }
    // Nimic vizibil (nu ar trebui să ajungă aici, segmentele sunt deja
    // filtrate pe extent-ul cu marjă) - fallback la mijlocul geometric.
    return pointAtArcLength(coords, polylineLength(coords) / 2);
  }

  // =======================================================================
  // Geometrie: noduri / lungime reală (metri) / unghiuri - folosite atât la
  // clustering-ul segmentelor nedenumite, cât și la detecția de viteză
  // redusă (VR) - vezi mai jos.
  // =======================================================================

  // Cheie de nod stabilă pentru un punct de capăt - rotunjire la 6 zecimale
  // (~0.1m) ca protecție la erori de rotunjire în float, dar segmentele care
  // chiar se ating în WME au capete cu coordonate identice în geometria
  // brută (înainte de offset), deci potrivirea e practic exactă.
  function nodeKeyFor(coord) {
    return `${coord[0].toFixed(6)},${coord[1].toFixed(6)}`;
  }

  function haversineMeters(a, b) {
    const toRad = Math.PI / 180;
    const lat1 = a[1] * toRad, lat2 = b[1] * toRad;
    const dLat = (b[1] - a[1]) * toRad;
    const dLon = (b[0] - a[0]) * toRad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function realWorldLength(coords) {
    let len = 0;
    for (let i = 1; i < coords.length; i++) len += haversineMeters(coords[i - 1], coords[i]);
    return len;
  }

  // Unghiul (grade) al vectorului a->b - folosit doar RELATIV (diferență
  // între 2 unghiuri), deci diferența dintre grade lon/lat (fără corecție
  // de cos(lat)) e suficient de precisă la scara unui nod/intersecție.
  function vecAngleDeg(a, b) {
    return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  }

  function angleDiffDeg(a, b) {
    let d = Math.abs(a - b) % 360;
    if (d > 180) d = 360 - d;
    return d;
  }

  // FIX v0.3.18 (Paul: "există o metodă prin care să se obțină geometria
  // segmentului de pe ecran astfel încât pilula să fie poziționată să nu
  // acopere segmentul de drum în cauză?"). Istoric scurt al încercărilor
  // anterioare, toate bazate pe UN SINGUR unghi (calculat în spațiul
  // lon/lat, nu pe ecran) - v0.3.14 (strict înapoi) și v0.3.15/17 (înapoi +
  // 145° fix): funcționau "de obicei", dar un unghi FIX nu se adaptează la
  // unghiul REAL dintre cele 2 segmente dintr-un nod - la o intersecție în
  // formă de "V" (2 segmente aproape paralele), 145° putea cădea chiar
  // peste unul dintre ele. v0.3.18 a rezolvat asta cu geometria EFECTIVĂ de
  // pe ecran a AMBELOR segmente, dar alegea "oricare parte are mai mult
  // loc liber" - ceea ce putea plasa pilula, imprevizibil, când pe partea
  // stângă a sensului de mers, când pe cea dreaptă, în funcție de forma
  // intersecției. Paul a cerut consecvență: pilula să fie mereu pe partea
  // DREAPTĂ a sensului de mers (aceeași convenție "dreapta direcției de
  // mers" folosită deja pentru liniile/etichetele de viteză colorate, vezi
  // `offsetLineStringDegrees`), nu partea cu mai mult spațiu liber.
  //
  // v0.3.19: `computePillOffsetDirection` calculează acum direcția de mers
  // "prin" nod ca medie vectorială a direcției de sosire (continuarea
  // segmentului de intrare, dincolo de nod) și a direcției de plecare
  // (segmentul de ieșire) - robustă și la un viraj în nod, nu doar la
  // drum drept. Rezultatul (`avgForward`) e apoi rotit cu +90° pentru a
  // obține partea DREAPTĂ a sensului de mers, în spațiul de ecran (unde Y
  // crește în jos): pentru cineva care merge spre est pe ecran (dx=1,
  // dy=0), dreapta lui e spre sud pe hartă = în JOS pe ecran (dy pozitiv) -
  // rotația +90° (convenție matematică standard, CCW) pe (dx,dy) dă exact
  // (-dy,dx), verificat: (1,0) -> (0,1) (jos). Caz degenerat (cele 2
  // direcții aproape opuse - un fel de "acul de cusut"/viraj de 180° rar
  // întâlnit, unde media vectorială e aproape zero): recurgem la direcția
  // de sosire singură.
  //
  // Lucrăm DIRECT în pixeli de ecran (`sdk.Map.getPixelFromLonLat` pe
  // `inNearCoord`/`outNearCoord`, nu pe un unghi lon/lat convertit ulterior
  // cu presupunerea "nordul e mereu în sus") - robust chiar dacă harta WME
  // ar fi rotită.
  function computePillOffsetDirection(nodePx, inNearPx, outNearPx) {
    const FALLBACK_RAD = Math.PI / 2; // "jos" pe ecran - folosit doar dacă nu avem geometrie deloc
    if (!nodePx || !inNearPx || !outNearPx) return FALLBACK_RAD;
    // rayA = direcția DE LA nod ÎNAPOI spre segmentul de intrare (spre
    // "trecut") - direcția de SOSIRE (spre viitor, prin nod) e opusă ei.
    const rayA = Math.atan2(inNearPx.y - nodePx.y, inNearPx.x - nodePx.x);
    const forwardIn = rayA + Math.PI; // continuarea segmentului de intrare, prin nod
    // rayB = direcția DE LA nod spre segmentul de ieșire - chiar direcția
    // de PLECARE (deja "înainte").
    const forwardOut = Math.atan2(outNearPx.y - nodePx.y, outNearPx.x - nodePx.x);
    const vInX = Math.cos(forwardIn), vInY = Math.sin(forwardIn);
    const vOutX = Math.cos(forwardOut), vOutY = Math.sin(forwardOut);
    const sumX = vInX + vOutX, sumY = vInY + vOutY;
    const sumLen = Math.hypot(sumX, sumY);
    // Direcția medie de mers prin nod (sosire + plecare); caz degenerat
    // (viraj ~180°, sumă ~zero) -> folosim doar direcția de sosire.
    const avgForward = sumLen < 1e-6 ? forwardIn : Math.atan2(sumY, sumX);
    // Dreapta sensului de mers = rotație +90° (CCW) în spațiul de ecran
    // (Y în jos) - vezi comentariul de mai sus.
    return avgForward + Math.PI / 2;
  }

  // Deplasare în pixeli de ecran la un unghi dat (radiani, spațiu de
  // ecran direct - fără conversia lon/lat->ecran de dinainte, unghiul e
  // deja calculat de `computePillOffsetDirection` direct din pixeli).
  function pixelOffsetAtAngle(angleRad, offsetPx) {
    return { dx: Math.cos(angleRad) * offsetPx, dy: Math.sin(angleRad) * offsetPx };
  }

  // =======================================================================
  // Clustering geometric pentru segmente NEDENUMITE (ex: "Parking Lot Road")
  // =======================================================================
  //
  // Cerere Paul (cu exemplu concret - o intersecție cu multe segmente de tip
  // "Parking Lot Road", fiecare cu propria etichetă "10"): "fiind segmente
  // nedenumite, putem considera că sunt o continuitate și să afișăm mai
  // puține etichete de viteză. ar ajuta un „clustering" sau ceva de genul."
  //
  // Gruparea existentă (pe `nameKey:roadType:dirKey:speed`, vezi mai jos)
  // NU ajută aici: toate segmentele nedenumite primesc câte o cheie unică
  // (`seg:<id>`), tocmai ca să nu amestecăm segmente fără nicio legătură
  // reală (2 parcări total diferite, ambele fără nume, ambele cu limită
  // 10 km/h, nu ar trebui să împartă o etichetă). Soluție: Union-Find pe
  // ADIACENȚĂ GEOMETRICĂ REALĂ - 2 candidați nedenumiți se unesc într-un
  // cluster doar dacă au același tip de drum + același sens + aceeași
  // viteză, ȘI se ATING printr-un capăt comun (nod de geometrie brută,
  // înainte de offset). Rezultatul: un lanț de segmente nedenumite
  // conectate cap-la-cap devine UN SINGUR grup (o etichetă), exact ca un
  // lanț de segmente cu același nume de stradă.
  function clusterUnnamedLabelCandidates(candidates) {
    const buckets = new Map(); // "roadType:dirKey:speed" -> [indici în candidates]
    candidates.forEach((c, i) => {
      if (typeof c.nameKey === 'string' && c.nameKey.startsWith('seg:')) {
        const bKey = `${c.roadType}:${c.dirKey}:${c.speed}`;
        if (!buckets.has(bKey)) buckets.set(bKey, []);
        buckets.get(bKey).push(i);
      }
    });
    if (!buckets.size) return;

    const parent = new Map();
    function find(x) {
      while (parent.get(x) !== x) {
        parent.set(x, parent.get(parent.get(x)));
        x = parent.get(x);
      }
      return x;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    }

    for (const idxs of buckets.values()) {
      idxs.forEach((i) => parent.set(i, i));
      const nodeMap = new Map(); // cheie nod -> [indici din acest bucket care ating nodul]
      for (const i of idxs) {
        const c = candidates[i];
        for (const nodeCoord of [c.rawFirst, c.rawLast]) {
          const key = nodeKeyFor(nodeCoord);
          if (!nodeMap.has(key)) nodeMap.set(key, []);
          nodeMap.get(key).push(i);
        }
      }
      for (const list of nodeMap.values()) {
        for (let k = 1; k < list.length; k++) union(list[0], list[k]);
      }
      for (const i of idxs) {
        candidates[i].nameKey = `cluster:${find(i)}`;
      }
    }
  }

  // =======================================================================
  // Layer nativ pentru liniile colorate
  // =======================================================================
  //
  // IMPORTANT (confirmat live, testat direct în Chrome pe editorul lui
  // Paul): `styleRules` din SDK-ul WME NU suportă șabloane per-feature de
  // tipul `strokeColor: '${color}'` - am testat explicit și rezultatul a
  // fost o linie invizibilă (fără eroare aruncată). Ce FUNCȚIONEAZĂ sigur:
  // o regulă de stil STATICĂ per `predicate`. Ca soluție, construim câte o
  // regulă de stil pentru fiecare culoare DISTINCTĂ folosită curent în
  // paletă (predicate: `properties.color === '#xxxxxx'`) - practic,
  // maxim ~15-20 reguli, reconstruite doar când se schimbă efectiv o
  // culoare/offset/opacitate/grosime/stil linie (nu la fiecare randare).

  let lineLayerReady = false;
  let lineLayerSignature = null;
  const currentLineFeatureIds = new Set();
  // Semnătura geometriei curente per id (`JSON.stringify` pe coordonate) -
  // FIX (Paul, testare live): a adăugat un nod / a împărțit un segment în
  // 2 - segmentul original își păstrează ID-ul, dar geometria i se
  // scurtează; cheia de diff (`segId:dirKey`) rămâne aceeași, deci vechiul
  // diff (bazat DOAR pe existența cheii) nu detecta schimbarea și linia
  // veche (lungă) rămânea desenată peste/lângă cea nouă. Exact aceeași
  // cauză ca bug-ul de offset din v0.2.2 (vezi `forceLineGeometryRefresh`,
  // eliminat acum) - dar acolo era declanșată doar de propriul nostru
  // slider; aici de o editare live oarecare a lui Paul. Fix general,
  // valabil pentru orice schimbare de geometrie (offset, editare, split,
  // tras un nod): comparăm explicit geometria la fiecare pasadă de
  // randare, nu doar cheia - vezi diff-ul din `performRenderPass`.
  const currentLineFeatureGeom = new Map();

  function buildStyleRules() {
    const colors = new Set();
    colors.add(normalizeColor(settings.speedColors.others));
    const collect = (table) => { if (table) Object.values(table).forEach((c) => colors.add(normalizeColor(c))); };
    collect(settings.speedColors.defaultKmh);
    collect(settings.speedColors.defaultMph);
    Object.values(settings.speedColors.countries).forEach((p) => collect(p.kmh));

    // BUG FIX v0.2.4 (raportat live de Paul: "toate segmentele sunt cu alb,
    // nu se colorează în funcție de paletă"): `styleRules` din WME SDK NU
    // se comportă ca "prima regulă care se potrivește câștigă" - regulile
    // se aplică CUMULATIV, în ordinea din array, iar o regulă care se
    // potrivește MAI TÂRZIU îi suprascrie stilul celei dinainte (exact ca
    // OpenLayers 2 StyleMap cu reguli non-exclusive). Regula de rezervă
    // (`predicate: () => true`) se potrivea la ORICE feature și, fiind
    // ultima din array, își suprascria mereu culoarea peste cea corectă,
    // deja aleasă de regula specifică - de-asta toate liniile ieșeau cu
    // culoarea "others" (alb). Fix: regula de rezervă trebuie să fie
    // PRIMA - orice regulă de culoare specifică vine după ea în array și
    // îi suprascrie corect stilul, doar pentru feature-urile care chiar au
    // acea culoare.
    const fallbackRule = {
      predicate: () => true,
      style: {
        strokeColor: normalizeColor(settings.speedColors.others),
        strokeWidth: settings.thicknessValue,
        strokeOpacity: settings.opacityValue,
        strokeDashstyle: settings.dashedLine ? 'dash' : 'solid',
        strokeLinecap: 'round',
      },
    };

    const colorRules = [...colors].map((color) => ({
      predicate: (props) => props.color === color,
      style: {
        strokeColor: color,
        strokeWidth: settings.thicknessValue,
        strokeOpacity: settings.opacityValue,
        strokeDashstyle: settings.dashedLine ? 'dash' : 'solid',
        strokeLinecap: 'round',
      },
    }));

    return [fallbackRule, ...colorRules];
  }

  function styleSignature() {
    return JSON.stringify({
      t: settings.thicknessValue, o: settings.opacityValue, d: settings.dashedLine,
      kmh: settings.speedColors.defaultKmh, mph: settings.speedColors.defaultMph,
      others: settings.speedColors.others, countries: settings.speedColors.countries,
    });
  }

  // Migrare de la v0.2.0 (`offsetValue` unic) la v0.2.4+ (`lineOffsetValue`
  // separat de `labelOffsetValue`) - vezi cererea lui Paul: "offset trebuie
  // să funcționeze și pentru linii. propun 2 offset-uri: pentru viteză și
  // pentru linie."
  function migrateSettings() {
    if (settings.offsetValue !== undefined) {
      if (settings.lineOffsetValue === undefined) settings.lineOffsetValue = settings.offsetValue;
      if (settings.labelOffsetValue === undefined) settings.labelOffsetValue = settings.offsetValue * 2;
      delete settings.offsetValue;
    }
  }

  async function ensureLineLayer(forceRebuild) {
    const sig = styleSignature();
    if (lineLayerReady && !forceRebuild && sig === lineLayerSignature) return;

    if (lineLayerReady) {
      try { await sdk.Map.removeLayer({ layerName: LINE_LAYER_NAME }); } catch (e) { /* ignorăm */ }
      currentLineFeatureIds.clear();
      currentLineFeatureGeom.clear();
    }
    await sdk.Map.addLayer({
      layerName: LINE_LAYER_NAME,
      styleContext: {},
      styleRules: buildStyleRules(),
    });
    lineLayerReady = true;
    lineLayerSignature = sig;
  }

  // =======================================================================
  // Etichete text (DOM overlay - vezi CONTEXT.md: native `label` din
  // styleRules nu s-a putut confirma funcțional live, deci rămân DOM,
  // dar sunt puține - filtrate pe viewport + zoom minim + opt-in).
  // =======================================================================

  let labelContainerEl = null;
  const drawnLabels = new Map();

  // Ancoră DOM pentru containerele de etichete/pilule: un frate al
  // `#WazeMap`, în interiorul `#waze-map-container`. Vezi explicația
  // completă din istoricul de mai jos - pe scurt, oricine e ATAȘAT în
  // <body> (etichetele noastre, dar și ferestrele/dialogurile WME)
  // concurează direct, la nivelul rădăcinii paginii, cu strămoșul
  // poziționat al hărții (`.edit-area-main`, z-index:1) - deci alegerea
  // unui z-index fix e un joc nesfârșit de "loterie" (fereastra X are
  // z-index mai mic, fereastra Y mai mare). Soluție robustă: atașăm
  // containerele noastre ÎN INTERIORUL subarborelui hărții (frate cu
  // `#WazeMap`, ambii copii ai `#waze-map-container`, care are
  // `z-index:auto` și deci nu creează context de stivă propriu) - asta le
  // face să moștenească AUTOMAT plafonul de stivă al `.edit-area-main`
  // (z-index efectiv 1 la comparație globală), exact ca harta însăși.
  // Rezultat: sidebar-ul, bara de sus și orice altă fereastră din afara
  // `.edit-area-main` acoperă automat conținutul hărții. ATENȚIE: unele
  // panouri WME (meniul "Straturi hartă", fereastra UR, butoanele din
  // dreapta, tooltip-urile) sunt ÎN `#waze-map-container`, frați cu noi -
  // pentru ele contează z-index-ul local al containerului, deci acesta
  // trebuie să fie 0 (vezi runda 5 din `ensureLabelContainer`). Elementele individuale
  // (etichetă/pilulă) rămân `position:fixed` (coordonatele sunt calculate
  // în pixeli de ecran) - asta nu schimbă apartenența la contextul de
  // stivă, doar poziția vizuală; verificat live că niciun strămoș dintre
  // `#waze-map-container` și `<body>` nu are transform/filter/
  // perspective/will-change/contain (care ar fi rupt acest raționament).
  function getMapAnchorParent() {
    const wazeMapEl = document.getElementById('WazeMap');
    if (wazeMapEl && wazeMapEl.parentElement) return wazeMapEl.parentElement;
    return document.body;
  }

  function ensureLabelContainer() {
    if (!labelContainerEl) {
      labelContainerEl = document.createElement('div');
      labelContainerEl.id = 'wme-ro-color-speeds-labels';
      // Istoric complet al încercărilor de z-index (Paul, testare live):
      // Runda 1 - z-index 151 (arbitrar): etichetele apăreau PESTE
      // ferestre WME (ex. panoul "Solicitare actualizare") și peste
      // bara/coloana din dreapta. Confirmat live: sidebar z-index 5,
      // toolbar 6.
      // Runda 2 - la z-index:0, etichetele au dispărut COMPLET, ascunse în
      // spatele hărții. Cauză: harta (`.edit-area-main`, strămoș poziționat
      // cu z-index:1) se comportă, la comparație globală, ca un bloc cu
      // z-index efectiv 1, deși straturile ei interne au z-index >3000
      // (scopite local).
      // Runda 3 - z-index:2 (deasupra hărții, sub sidebar/toolbar):
      // rezolvă sidebar/toolbar, dar Paul a confirmat că etichetele tot
      // apar peste ferestre FLOTANTE (dialogul "Solicitare actualizare"),
      // a căror poziție în `<body>` (și deci z-index-ul relevant) nu-l
      // controlăm și nu-l putem prezice pentru toate cazurile.
      // Runda 4 (fix definitiv) - în loc să mai căutăm un număr magic,
      // mutăm containerul ca FRATE al `#WazeMap` (vezi `getMapAnchorParent`)
      // - astfel etichetele sunt structural "prinse" în subarborele hărții
      // și nu mai pot concura NICIODATĂ cu ferestre atașate mai sus în
      // `<body>`, indiferent de z-index-ul lor.
      // Runda 5 (v0.3.22) - z-index 5 -> 0. Runda 4 presupunea că toate
      // panourile WME sunt în `<body>`; verificat live (2026-09-30): NU -
      // în `#waze-map-container`, frați cu containerul nostru, sunt:
      // `#WazeMap` z 0, `#overlay-buttons` z 1 (butoanele din dreapta),
      // meniul "Straturi hartă" z 2, `#tippy-container` z 4 (tooltip-uri),
      // fereastra UR `#ISSUE_WINDOW_UPDATE_REQUEST` z 6. Cu z 5, pilulele
      // VR/etichetele apăreau PESTE panoul "Straturi hartă" (captura lui
      // Paul cu "VR 90→50"). Cu z 0 și atașat DUPĂ `#WazeMap` (appendChild
      // -> ultimul copil): peste hartă (același z, mai târziu în DOM), sub
      // toate panourile WME.
      labelContainerEl.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:0;';
      getMapAnchorParent().appendChild(labelContainerEl);
    }
  }

  function setLabelsVisible(visible) {
    if (labelContainerEl) labelContainerEl.style.opacity = visible ? '1' : '0';
  }

  function clearLabels() {
    drawnLabels.forEach((el) => el.remove());
    drawnLabels.clear();
  }

  // Cerere Paul: "eticheta de viteză să fie într-un cerc cu contur roșu
  // care respectă opacitatea generală." Badge circular (border-radius
  // mare + flex centrat, nu text simplu) cu contur roșu; opacitatea
  // elementului întreg (fundal + contur + text) e legată de
  // `settings.opacityValue` - vezi bucla de mai jos unde se setează
  // `labelEl.style.opacity`.
  function makeLabelEl(text) {
    const el = document.createElement('div');
    el.className = 'wme-rocs-label';
    el.style.cssText = `
      position: fixed; left: 0; top: 0; transform: translate(-50%, -50%);
      box-sizing: border-box; min-width: 20px; height: 20px; padding: 0 3px;
      border-radius: 999px; border: 2px solid #ff0000; background: rgba(20,20,20,0.85);
      color: #fff; font: 700 11px/1 Arial, sans-serif; text-align: center;
      white-space: nowrap; pointer-events: none;
      display: flex; align-items: center; justify-content: center;
      z-index: 2;
    `;
    // FIX (Paul, testare live): z-index-ul containerului (`labelContainerEl`)
    // NU se moștenește - fiecare etichetă e ea însăși `position: fixed`
    // (nu `absolute` relativ la container), deci fiecare formează PROPRIA
    // ei stivă de context, independentă, pe baza PROPRIULUI z-index. Fără
    // z-index explicit AICI (pe element, nu doar pe container), eticheta
    // rămânea la `auto` și era acoperită de harta întreagă (vezi
    // comentariul din `ensureLabelContainer`).
    el.textContent = text;
    return el;
  }

  // Pilule "Viteză Redusă" (VR) - DOM overlay separat de etichetele de
  // viteză (container/diffing propriu), stil dreptunghiular (nu circular,
  // ca să se distingă vizual de etichetele de viteză). Cazul DIRECT
  // (confirmat, "▼") - contur verde; cazul "tamponat"/avertizare ("⚠️",
  // doar posibil, nu confirmat) - contur portocaliu. Textul e ALB pentru
  // AMBELE (cerere Paul), doar conturul diferă pe culoare. Ambele respectă
  // opacitatea generală `opacityValue`, ca și cercurile de etichete de
  // viteză - vezi bucla de diff din `performRenderPass`.
  const VR_DIRECT_COLOR = '#22cc55';
  const VR_WARN_COLOR = '#ffb300';
  let pillContainerEl = null;
  const drawnPills = new Map();

  function ensurePillContainer() {
    if (!pillContainerEl) {
      pillContainerEl = document.createElement('div');
      pillContainerEl.id = 'wme-ro-color-speeds-vr-pills';
      // Vezi comentariul de la `ensureLabelContainer` - același fix:
      // ancorat ca frate al `#WazeMap`, z-index 0 (runda 5, v0.3.22).
      pillContainerEl.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:0;';
      getMapAnchorParent().appendChild(pillContainerEl);
    }
  }

  function setPillsVisible(visible) {
    if (pillContainerEl) pillContainerEl.style.opacity = visible ? '1' : '0';
  }

  // Cerere Paul (v0.3.14/v0.3.15/v0.3.18) - fiecare pilulă VR e acum
  // deplasată de pe nod (vezi `computePillOffsetDirection`), iar
  // `drawnPills` reține, per cheie, PERECHEA {pillEl, leaderEl} (nu doar
  // pilula) - `leaderEl` e linia punctată care leagă vizual pilula
  // deplasată de nodul real, cerută explicit de Paul ("trage o linie
  // punctată către nodul respectiv").
  function clearPills() {
    drawnPills.forEach(({ pillEl, leaderEl }) => {
      pillEl.remove();
      leaderEl.remove();
    });
    drawnPills.clear();
  }

  function makePillEl(text, kind) {
    const el = document.createElement('div');
    el.className = 'wme-rocs-vr-pill';
    const accentColor = kind === 'direct' ? VR_DIRECT_COLOR : VR_WARN_COLOR;
    // Cerere Paul: textul pilulei VERZI (direct/confirmat) să fie tot ALB,
    // ca la cea portocalie - doar conturul rămâne colorat pe tipul de
    // pilulă (verde/portocaliu).
    el.style.cssText = `
      position: fixed; left: 0; top: 0; transform: translate(-50%, -50%);
      box-sizing: border-box; padding: 2px 6px; border-radius: 6px;
      border: 2px solid ${accentColor}; background: rgba(20,20,20,0.9);
      color: #fff;
      font: 700 11px/1.2 Arial, sans-serif; text-align: center;
      white-space: nowrap; pointer-events: none;
      z-index: 2;
    `;
    // Vezi comentariul din `makeLabelEl` - z-index trebuie pus pe FIECARE
    // element `position: fixed`, nu doar pe container.
    el.textContent = text;
    return el;
  }

  // Linia punctată dintre pilulă (deplasată) și nodul real (cerere Paul,
  // v0.3.15).
  //
  // FIX runda 1 (Paul, testare live, v0.3.17): varianta v0.3.15 folosea un
  // `div` cu lățime 0 și `border-top` punctat, rotit cu CSS `rotate()`.
  // Verificat live, direct pe pagina lui Paul: elementul EXISTA în DOM, cu
  // poziție/unghi corecte (`getBoundingClientRect`), dar `border-top-width`
  // calculat de browser ieșea la ~0.8px în loc de 1.5px cerut - practic
  // invizibil peste fundalul aglomerat de satelit.
  //
  // FIX runda 2 (tot v0.3.17, testat live ÎNAINTE de livrare de data asta):
  // prima încercare de înlocuire (un `<svg>` la (0,0) cu dimensiune 0x0 +
  // `overflow: visible`, trucul "standard" pentru un overlay SVG peste tot
  // ecranul) TOT nu se vedea - verificat live cu un element de test
  // identic: `getBoundingClientRect` raporta geometrie perfect corectă,
  // dar linia rămânea complet invizibilă. Cauza (confirmată printr-un test
  // comparativ live, cu un `<svg>` dimensionat explicit la mărimea
  // ferestrei): Chrome NU pictează conținut care depășește cutia unui
  // `<svg>` RĂDĂCINĂ de 0x0, chiar cu `overflow: visible` setat - acest
  // truc funcționează doar pentru un `<svg>` IMBRICAT (nested) în altul,
  // nu pentru elementul `<svg>` rădăcină dintr-o pagină HTML. Fix real:
  // `<svg>`-ul rădăcină primește dimensiune EXPLICITĂ, cât toată fereastra
  // (`100vw`/`100vh`, prin CSS - se ajustează singur la resize, fără cod
  // suplimentar) - coordonatele liniei (`x1/y1/x2/y2`) rămân date direct
  // în pixeli de ecran (fără `viewBox`, 1 unitate SVG = 1px).
  function makeLeaderEl(kind) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'wme-rocs-vr-leader');
    svg.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:1;';
    const line = document.createElementNS(svgNS, 'line');
    const accentColor = kind === 'direct' ? VR_DIRECT_COLOR : VR_WARN_COLOR;
    line.setAttribute('stroke', accentColor);
    line.setAttribute('stroke-width', '2.5');
    line.setAttribute('stroke-dasharray', '5 4');
    line.setAttribute('stroke-linecap', 'round');
    svg.appendChild(line);
    return svg;
  }

  // Poziționează linia SVG (primul/singurul `<line>` din `leaderEl`) între
  // coordonatele-pixel ale nodului (`nodePx`) și cele ale pilulei deplasate
  // (`pillPx`) - direct în coordonate de ecran, vezi comentariul de la
  // `makeLeaderEl`.
  function positionLeaderEl(leaderEl, nodePx, pillPx) {
    const line = leaderEl.firstChild;
    line.setAttribute('x1', nodePx.x);
    line.setAttribute('y1', nodePx.y);
    line.setAttribute('x2', pillPx.x);
    line.setAttribute('y2', pillPx.y);
  }

  // =======================================================================
  // Detectarea de Viteză Redusă (VR) - cerere Paul
  // =======================================================================
  //
  // Definiție (Paul): trecerea între 2 segmente e "viteză redusă" dacă
  // diferența de viteză (pe direcția de deplasare) e >= 35 km/h (prag FIX,
  // nu e reglabil din panou - vezi `VR_SPEED_DIFF_THRESHOLD`). Pilulă la
  // nodul dintre ele: "▼ VR 70→30" (verde - caz confirmat).
  //
  // Detecție suplimentară "gradual/tamponat": 3 segmente consecutive, pe
  // același sens de deplasare, segment 1 (X) -> segment 2 (Y, X-Y<35) ->
  // segment 3 (Z, X-Z>=35), iar segmentul 2 are cel mult 200m - deci per
  // pas nu pare o reducere bruscă, dar per total (X->Z) chiar e una, doar
  // "ascunsă" într-un segment-tampon scurt. Pilulă: "⚠️ VR? 70→30".
  //
  // Implementare - graf direcționat pe noduri, construit din segmentele deja
  // filtrate pe viewport/tip/zoom (aceleași din bucla principală, geometrie
  // BRUTĂ, înainte de offset):
  //   - pentru fiecare segment + sens de deplasare cu viteză cunoscută,
  //     "intrarea" e primul punct (în direcția de mers), "ieșirea" e ultimul;
  //   - 2 segmente sunt considerate "consecutive pe același sens" dacă
  //     ieșirea unuia coincide cu intrarea celuilalt (nod comun) ȘI, după
  //     logica Junction Angle Info (`jaiAllowsVr`, v0.4.0), Waze nu dă
  //     nicio instrucțiune la acel nod. (Până la v0.3.23 exista în plus un
  //     prag brut de unghi reglabil, `vrBearingToleranceDeg` - eliminat:
  //     JAI decide singur, inclusiv cotul fără alternative, unde Waze nu
  //     dă instrucțiune la niciun unghi sub U-turn.)
  //   - LIMITARE ASUMATĂ: analiza se face doar pe segmentele din viewport-ul
  //     curent (+ marjă) - un lanț care traversează chiar marginea ecranului
  //     poate rata un capăt. Acceptabil pentru performanță (evită un graf
  //     global peste toate segmentele încărcate la fiecare randare).
  async function computeReducedSpeedPills(vrItems, outMap, allSegments) {
    const threshold = VR_SPEED_DIFF_THRESHOLD;
    const bufferMaxLenM = settings.vrBufferMaxLenM;

    const byEntryNode = new Map();
    for (const it of vrItems) {
      if (!byEntryNode.has(it.entryKey)) byEntryNode.set(it.entryKey, []);
      byEntryNode.get(it.entryKey).push(it);
    }

    // Candidații "tamponați" (⚠️) se colectează separat de cei "direcți"
    // (▼) - pe un tronson lung cu scădere treptată (100->70->50->30),
    // fereastra de 3 segmente detectează câte o avertizare pentru FIECARE
    // triplet care sare peste prag (100->70->50 ȘI 70->50->30 sunt ambele
    // valide separat) - Paul a semnalat că asta arată "de 2 ori VR" pentru
    // aceeași cădere de viteză. Cerința lui: "dacă sunt 2 posibil VR
    // detectate, afișăm doar al doilea, cel cu viteza finală mai mică." -
    // vezi `suppressChainedWarnings` mai jos, aplicat după ce colectăm toți
    // candidații.
    //
    // Excluderea manevrelor: v0.3.7-v0.3.8 prag fix de unghi, v0.3.9-v0.3.23
    // logică proprie (`isJunctionContinuity`), v0.4.0 logica Junction
    // Angle Info (`jaiAllowsVr`) - vezi secțiunea JAI de mai jos.
    const warnCandidatesRaw = [];
    // Candidații DIRECȚI (▼) - la fel ca la cei tamponați (⚠️), decizia
    // finală ("e chiar o continuare a traseului, fără nicio instrucțiune de
    // manevră?") se ia după bucla de mai jos, cu `jaiAllowsVr` - aici
    // colectăm doar candidații care trec pragul de viteză brut.
    const directCandidatesRaw = [];
    // Perechile de segmente (`segId:dirKey>segId:dirKey`) care au deja o
    // pilulă DIRECTĂ (confirmată) - vezi filtrarea de mai jos.
    const directPairKeys = new Set();
    // Rezultatele JAI per (nod, intrare, ieșire), refolosite în aceeași
    // pasadă de randare - un nod apare de obicei în mai mulți candidați.
    const jaiCache = new Map();

    for (const inc of vrItems) {
      const candidates = byEntryNode.get(inc.exitKey);
      if (!candidates) continue;
      for (const out of candidates) {
        if (out.segId === inc.segId) continue;

        const diff = inc.speed - out.speed;
        if (diff >= threshold) {
          // FIX (Paul, captură DC6B): excluderea offroad/parcare/drum
          // privat era aplicată doar la pilula de AVERTIZARE (⚠️) - dar
          // Paul a arătat un caz cu pilula DIRECTĂ (▼ VR 90→15), confirmată,
          // spre un offroad. Cerința lui inițială ("nu vrem să afișăm VR
          // înspre offroad, lot de parcare, drum privat") era de fapt mai
          // generală decât am înțeles - se aplică la ORICE pilulă VR, nu
          // doar la sugestie. Excludem deci și cazul direct.
          if (VR_EXCLUDED_TARGET_ROAD_TYPES.has(out.roadType)) continue;
          // v0.3.20 (Paul, exemplu Major Highway -> Street la 67.65°,
          // confirmat live cu "Junction Angle Info"): un viraj care ar primi
          // o instrucțiune Waze (ține/virează/exit) nu trebuie să arate VR,
          // NICI la pilula DIRECTĂ - Waze însuși nu afișează alertă de
          // viteză redusă peste o manevră explicită. Verificarea (logica
          // JAI, `jaiAllowsVr`) se face după buclă - aici păstrăm doar
          // datele candidatului.
          const pairKey = `${inc.segId}:${inc.dirKey}>${out.segId}:${out.dirKey}`;
          // `inNearCoord`/`outNearCoord` = câte un punct geometric REAL de
          // pe fiecare segment implicat, chiar lângă nod - vezi FIX v0.3.18
          // la desenare (`computePillOffsetDirection`): poziționăm pilula
          // pe baza geometriei EFECTIVE de pe ecran a AMBELOR segmente din
          // jurul nodului (nu doar a unui unghi calculat dintr-un singur
          // segment, în spațiul lon/lat), garantând că pilula nu cade peste
          // niciunul dintre ele, indiferent de unghiul dintre ele.
          directCandidatesRaw.push({
            pairKey,
            text: `▼ ${L('VR', 'Drop')} ${inc.speed}→${out.speed}`,
            coord: inc.exitCoord,
            inNearCoord: inc.nearExitCoord,
            outNearCoord: out.nearEntryCoord,
            kind: 'direct',
            nodeId: inc.exitNodeId,
            inSegId: inc.segId,
            outSegId: out.segId,
          });
        } else if (diff > 0 && diff < threshold && out.lengthM <= bufferMaxLenM) {
          // Cazul "tamponat": segmentul `out` e scurt (<=200m) și el însuși
          // nu declanșează o reducere bruscă față de `inc`, dar poate
          // continua spre un segment 3 cu o cădere totală (inc->seg3) mare.
          const seg3s = byEntryNode.get(out.exitKey);
          if (!seg3s) continue;
          for (const seg3 of seg3s) {
            if (seg3.segId === out.segId) continue;
            // Excludere offroad/parcare/drum privat pentru segmentul FINAL
            // al avertizării (Paul: "întotdeauna avem tranziție 50 sau 30
            // asfaltat, apoi 20 neasfaltat și apoi 15 offroad... nu vrem să
            // afișăm VR înspre offroad, lot de parcare, drum privat").
            if (VR_EXCLUDED_TARGET_ROAD_TYPES.has(seg3.roadType)) continue;
            const diff2 = inc.speed - seg3.speed;
            if (diff2 >= threshold) {
              // Verificarea de "continuitate" (fără nicio manevră - ține/
              // virează/exit) se face DUPĂ ce construim indexul complet de
              // noduri (mai jos) - aici doar marcăm cele 2 noduri
              // relevante (inc.exitKey = out.entryKey, respectiv
              // out.exitKey) ca fiind necesare pentru acel index.
              const key = `vrw:${inc.segId}:${inc.dirKey}>${out.segId}:${out.dirKey}>${seg3.segId}:${seg3.dirKey}`;
              warnCandidatesRaw.push({
                key,
                incSegId: inc.segId,
                outSegId: out.segId,
                finalSpeed: seg3.speed,
                text: `⚠️ ${L('VR?', 'Drop?')} ${inc.speed}→${seg3.speed}`,
                coord: out.exitCoord,
                // Vezi comentariul de la pilula DIRECTĂ (FIX v0.3.18) -
                // aici nodul e cel dintre `out` (segmentul-tampon) și
                // `seg3` (segmentul final).
                inNearCoord: out.nearExitCoord,
                outNearCoord: seg3.nearEntryCoord,
                kind: 'warn',
                // Cele 2 noduri ale lanțului, verificate amândouă cu logica
                // JAI (`jaiAllowsVr`).
                node1Id: inc.exitNodeId,
                node1In: inc.segId,
                node1Out: out.segId,
                node2Id: out.exitNodeId,
                node2In: out.segId,
                node2Out: seg3.segId,
                // Perechea "coadă" (out->seg3) a acestei avertizări - dacă
                // exact ACEASTĂ pereche are deja o pilulă DIRECTĂ (cazul
                // din captura lui Paul: warn 100->30 via 100->70->30, dar
                // 70->30 e chiar el însuși o trecere directă >= prag),
                // avertizarea e redundantă și înșelătoare - se elimină,
                // vezi filtrarea de mai jos. Cerință Paul: "dacă segmentele
                // unui posibil VR se suprapun cu segmentele unui VR
                // detectat, lăsăm doar VR-ul detectat (cu verde)."
                tailPairKey: `${out.segId}:${out.dirKey}>${seg3.segId}:${seg3.dirKey}`,
              });
            }
          }
        }
      }
    }

    // Candidații DIRECȚI (▼) confirmați - trec pragul de viteză BRUT
    // (verificat mai sus) ȘI logica JAI: la nodul dintre `inc`/`out` Waze nu
    // dă nicio instrucțiune. `directPairKeys` se construiește DOAR din
    // aceștia, ca să reflecte pilulele DIRECTE care chiar apar - vezi
    // folosirea ei mai jos, la excluderea avertizărilor (⚠️) redundante.
    for (const d of directCandidatesRaw) {
      if (!(await jaiAllowsVr(d.nodeId, d.inSegId, d.outSegId, jaiCache))) continue;
      directPairKeys.add(d.pairKey);
      outMap.set(`vr:${d.pairKey}`, { text: d.text, coord: d.coord, inNearCoord: d.inNearCoord, outNearCoord: d.outNearCoord, kind: d.kind });
    }

    const warnCandidatesContinuous = [];
    for (const w of warnCandidatesRaw) {
      if ((await jaiAllowsVr(w.node1Id, w.node1In, w.node1Out, jaiCache)) &&
          (await jaiAllowsVr(w.node2Id, w.node2In, w.node2Out, jaiCache))) {
        warnCandidatesContinuous.push(w);
      }
    }

    const notOverlappingDirect = warnCandidatesContinuous.filter((w) => !directPairKeys.has(w.tailPairKey));
    for (const w of suppressChainedWarnings(notOverlappingDirect)) {
      outMap.set(w.key, { text: w.text, coord: w.coord, inNearCoord: w.inNearCoord, outNearCoord: w.outNearCoord, kind: w.kind });
    }
  }

  // =======================================================================
  // Logica Junction Angle Info (JAI) - decide dacă Waze dă o instrucțiune
  // =======================================================================
  //
  // v0.4.0, cerere Paul: „ideea e ca noi să folosim Junction Angle Info,
  // scriptul JAI”. Regula lui rămâne: VR doar pe drumurile de continuitate,
  // niciodată unde Waze dă o instrucțiune (virează / ține dreapta-stânga /
  // exit). Până acum aproximam asta cu o logică proprie
  // (`isJunctionContinuity`, plafon 45° + marjă de ambiguitate 15°), care
  // diferea de JAI în destule cazuri (BC după nume/tip de drum, „ține” la
  // ramura cea mai din stânga, exit de pe drum principal, viraje
  // interzise, instrucțiuni forțate de editori, nod cu doar 2 segmente).
  //
  // JAI rulează izolat (context Tampermonkey propriu) și calculează doar
  // pentru selecția curentă, deci nu putem citi rezultatele lui pentru toată
  // harta. Soluția: funcția de decizie a JAI e portată aici, 1:1:
  // `ja_guess_routing_instruction` din „WME Junction Angle Info” 4.0.1
  // (greasyfork.org/scripts/35547, WazeDev; © 2016 Michael Wikberg,
  // 2018 seb-d59 și contribuitorii; licență CC BY-NC-SA). Aceleași praguri,
  // același calcul de unghi (azimut turf.bearing pe primele 2 puncte de la
  // nod), aceleași apeluri SDK (`Turns.isTurnAllowed…`,
  // `Turns.getTurnsThroughNode` pentru instrucțiunile forțate). Funcțiile
  // SDK folosite de JAI sunt sincrone (verificat în documentația SDK), deci
  // portul e sincron.
  //
  // O singură abatere de la JAI, intenționată: intrarea într-un sens
  // giratoriu - JAI o marchează „fără instrucțiune” (instrucțiunea reală e
  // calculată de Waze pe perechea intrare-ieșire), dar Waze anunță sensul
  // giratoriu la intrare, deci pentru VR o tratăm ca instrucțiune.
  const JAI_TURN_ANGLE = 45.5; // „ține” vs „virează” (wiki: 45.04°)
  const JAI_U_TURN_ANGLE = 168.24;
  const JAI_GRAY_ZONE = 1.5;
  const JAI_OVERLAPPING_ANGLE = 0.666;
  const JAI = {
    BC: 'BC', // fără instrucțiune (best continuation)
    KEEP_LEFT: 'KEEP_LEFT', KEEP_RIGHT: 'KEEP_RIGHT',
    EXIT_LEFT: 'EXIT_LEFT', EXIT_RIGHT: 'EXIT_RIGHT',
    TURN: 'TURN', U_TURN: 'U_TURN',
    PROBLEM: 'PROBLEM', // zonă gri (unghi ambiguu)
    NO_TURN: 'NO_TURN', // viraj interzis
    ROUNDABOUT_ENTRY: 'ROUNDABOUT_ENTRY', ROUNDABOUT_EXIT: 'ROUNDABOUT_EXIT',
    OVERRIDE_PREFIX: 'OVERRIDE_', // + opcode (NONE, CONTINUE, TURN_LEFT…)
  };
  const JAI_PRIMARY_ROAD_TYPES = new Set([3, 6, 7]); // Freeway, Major, Minor Highway
  const JAI_RAMP_ROAD_TYPE = 4;

  let jaiLeftHandCache = null;
  async function jaiIsLeftHandTraffic() {
    if (jaiLeftHandCache === null) {
      try {
        const c = (await sdk.DataModel.Countries.getAll())[0];
        jaiLeftHandCache = !!(c && c.isLeftHandTraffic);
      } catch (e) {
        return false;
      }
    }
    return jaiLeftHandCache;
  }

  // turf.bearing (azimut 0=N, sens orar) -> unghi matematic (0=E, antiorar),
  // exact ca `ja_getAngle`.
  function jaiBearingDeg(p1, p2) {
    const toRad = Math.PI / 180;
    const lon1 = p1[0] * toRad, lon2 = p2[0] * toRad;
    const lat1 = p1[1] * toRad, lat2 = p2[1] * toRad;
    const a = Math.sin(lon2 - lon1) * Math.cos(lat2);
    const b = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1);
    return Math.atan2(a, b) / toRad;
  }

  function jaiGetAngle(nodeId, segment) {
    const c = segment && segment.geometry && segment.geometry.coordinates;
    if (!c || c.length < 2) return null;
    const atStart = segment.fromNodeId === nodeId;
    const p1 = atStart ? c[0] : c[c.length - 1];
    const p2 = atStart ? c[1] : c[c.length - 2];
    return (90 - jaiBearingDeg(p1, p2) + 360) % 360;
  }

  function jaiAngleDiff(aIn, aOut, absolute) {
    let a = aOut - aIn;
    if (a > 180) a -= 360;
    if (a < -180) a += 360;
    return absolute ? a : a > 0 ? a - 180 : a + 180;
  }

  function jaiAngleDist(a, inAngle) {
    const d = jaiAngleDiff(a, inAngle, true);
    return d < 0 ? d + 360 : d;
  }

  function jaiOverlapping(a1, a2) {
    return Math.abs(jaiAngleDiff(a1, a2, true)) < JAI_OVERLAPPING_ANGLE;
  }

  async function jaiTurnAllowed(fromSegId, nodeId, toSegId) {
    try {
      const args = { fromSegmentId: fromSegId, nodeId, toSegmentId: toSegId };
      return !!(await sdk.DataModel.Turns.isTurnAllowedBySegmentDirections(args)) && !!(await sdk.DataModel.Turns.isTurnAllowed(args));
    } catch (e) {
      return false;
    }
  }

  async function jaiStreetName(streetId) {
    if (streetId === null || streetId === undefined) return '';
    try {
      const st = await sdk.DataModel.Streets.getById({ streetId });
      return st && st.name != null ? st.name : '';
    } catch (e) {
      return '';
    }
  }

  // { primary: nume, secondary: [nume alternative] } - ca `ja_get_streets`.
  async function jaiStreets(segment) {
    const secondary = [];
    for (const id of segment.alternateStreetIds || []) {
      try {
        const st = await sdk.DataModel.Streets.getById({ streetId: id });
        if (st) secondary.push(st.name != null ? st.name : '');
      } catch (e) { /* ignorăm */ }
    }
    return { primary: await jaiStreetName(segment.primaryStreetId), secondary };
  }

  function jaiNameMatch(inSt, outSt) {
    if (inSt.primary === outSt.primary) return true; // ja_primary_name_match
    if (inSt.secondary.length && outSt.secondary.length &&
        inSt.secondary.some((n) => outSt.secondary.includes(n))) return true; // ja_alt_name_match
    return inSt.secondary.includes(outSt.primary) || outSt.secondary.includes(inSt.primary); // ja_cross_name_match
  }

  // Port al `ja_guess_routing_instruction` (JAI 4.0.1). Întoarce un tip din
  // `JAI` (sau `OVERRIDE_<opcode>`) pentru trecerea inSegId -> nod -> outSegId.
  async function jaiGuessInstruction(nodeId, inSegId, outSegId) {
    let node;
    try { node = await sdk.DataModel.Nodes.getById({ nodeId }); } catch (e) { node = null; }
    if (!node || !Array.isArray(node.connectedSegmentIds)) return JAI.PROBLEM;
    const segIds = node.connectedSegmentIds;

    const segs = new Map();
    const angles = []; // [unghi, segId] - toate segmentele de la nod
    for (const id of segIds) {
      let seg = null;
      try { seg = await sdk.DataModel.Segments.getById({ segmentId: id }); } catch (e) { seg = null; }
      if (!seg) continue;
      segs.set(id, seg);
      const ang = jaiGetAngle(nodeId, seg);
      if (ang !== null) angles.push([ang, id]);
    }
    const sIn = segs.get(inSegId);
    const sOut = segs.get(outSegId);
    const inEntry = angles.find((a) => a[1] === inSegId);
    const outEntry = angles.find((a) => a[1] === outSegId);
    if (!sIn || !sOut || !inEntry || !outEntry) return JAI.PROBLEM;
    const inAngle = inEntry[0];
    const angle = jaiAngleDiff(inAngle, outEntry[0], false);

    if (!(await jaiTurnAllowed(inSegId, nodeId, outSegId))) return JAI.NO_TURN;

    // Instrucțiune forțată de editori (turn instruction override) - JAI o
    // afișează când opțiunea „override” e activă; Waze o aplică mereu.
    try {
      const turn = (await sdk.DataModel.Turns.getTurnsThroughNode({ nodeId }))
        .find((t) => t.fromSegmentId === inSegId && t.toSegmentId === outSegId);
      if (turn && turn.instructionOpCode) return JAI.OVERRIDE_PREFIX + turn.instructionOpCode;
    } catch (e) { /* fără override */ }

    // Sens giratoriu (vezi abaterea intenționată din comentariul de sus).
    if (sIn.junctionId) return sOut.junctionId ? JAI.BC : JAI.ROUNDABOUT_EXIT;
    if (sOut.junctionId) return JAI.ROUNDABOUT_ENTRY;

    if (Math.abs(angle) > JAI_U_TURN_ANGLE + JAI_GRAY_ZONE) return JAI.U_TURN;
    if (Math.abs(angle) > JAI_U_TURN_ANGLE - JAI_GRAY_ZONE) return JAI.PROBLEM;

    if (segIds.length <= 2) return JAI.BC;

    if (Math.abs(angle) < JAI_TURN_ANGLE - JAI_GRAY_ZONE) {
      // Doar viraje permise sub 45.5° rămân alternative (ca la JAI).
      let kept = [];
      for (const a of angles) {
        if (a[1] === outSegId ||
          (a[1] !== inSegId && segs.has(a[1]) &&
            Math.abs(jaiAngleDiff(inAngle, a[0], false)) < JAI_TURN_ANGLE &&
            (await jaiTurnAllowed(inSegId, nodeId, a[1])))) {
          kept.push(a);
        }
      }
      if (kept.length <= 1) return JAI.BC;

      // Best continuation: prioritate 3 = nume + tip, 2 = nume, 1 = tip.
      const inSt = await jaiStreets(sIn);
      let bcPrio = 0, bcIds = [];
      for (const a of kept) {
        const seg = segs.get(a[1]);
        const nameMatch = jaiNameMatch(inSt, await jaiStreets(seg));
        const typeMatch = seg.id !== sIn.id && seg.roadType === sIn.roadType;
        const prio = nameMatch && typeMatch ? 3 : nameMatch ? 2 : typeMatch ? 1 : 0;
        if (prio === 0) continue;
        if (prio > bcPrio) { bcPrio = prio; bcIds = []; }
        if (prio === bcPrio) bcIds.push(a[1]);
      }
      if (bcIds.length === 1 && bcIds[0] === outSegId) return JAI.BC;

      kept = kept.slice().sort((x, y) => jaiAngleDist(x[0], inAngle) - jaiAngleDist(y[0], inAngle));
      const lht = await jaiIsLeftHandTraffic();
      if (!lht) {
        if (kept[0][1] === outSegId && !jaiOverlapping(kept[0][0], kept[1][0])) return JAI.KEEP_LEFT;
      } else {
        const n = kept.length;
        if (kept[n - 1][1] === outSegId && !jaiOverlapping(kept[n - 1][0], kept[n - 2][0])) return JAI.KEEP_RIGHT;
      }
      let overlapI = 1;
      while (overlapI < kept.length && jaiOverlapping(kept[0][0], kept[overlapI][0])) overlapI++;
      if (overlapI > 1 && overlapI === kept.length) return JAI.BC;

      const inPrimary = JAI_PRIMARY_ROAD_TYPES.has(sIn.roadType);
      const outPrimary = JAI_PRIMARY_ROAD_TYPES.has(sOut.roadType);
      if (inPrimary && !outPrimary) return lht ? JAI.EXIT_LEFT : JAI.EXIT_RIGHT;
      if (sIn.roadType === JAI_RAMP_ROAD_TYPE && !outPrimary && sOut.roadType !== JAI_RAMP_ROAD_TYPE) {
        return lht ? JAI.EXIT_LEFT : JAI.EXIT_RIGHT;
      }
      return lht ? JAI.KEEP_LEFT : JAI.KEEP_RIGHT;
    }
    if (Math.abs(angle) < JAI_TURN_ANGLE + JAI_GRAY_ZONE) return JAI.PROBLEM;
    // ja_classify_turn_angle (U-turn deja tratat mai sus)
    return JAI.TURN;
  }

  // VR e permis doar dacă JAI nu prevede nicio instrucțiune: continuare
  // fără instrucțiune (BC) sau instrucțiune forțată „NONE”. Zona gri
  // (PROBLEM) - prudent, fără VR.
  async function jaiAllowsVr(nodeId, inSegId, outSegId, cache) {
    if (nodeId === null || nodeId === undefined) return false;
    const key = `${nodeId}:${inSegId}:${outSegId}`;
    if (cache && cache.has(key)) return cache.get(key);
    const type = await jaiGuessInstruction(nodeId, inSegId, outSegId);
    const ok = type === JAI.BC || type === JAI.OVERRIDE_PREFIX + 'NONE';
    if (cache) cache.set(key, ok);
    return ok;
  }

  // Elimină avertizările "tamponate" (⚠️) suprapuse pe același tronson: 2
  // ferestre de 3 segmente sunt considerate un lanț continuu dacă
  // segmentul-tampon al primeia (`outSegId`) e chiar segmentul de start al
  // celeilalte (`incSegId`) - adică fereastra a 2-a "continuă" prima, un
  // pas mai departe pe același drum. Cerință Paul: "dacă sunt 2 posibil VR
  // detectate, afișăm doar al doilea, cel cu viteza finală mai mică" -
  // păstrăm, dintr-o pereche înlănțuită, doar avertizarea cu viteza finală
  // (Z) mai mică.
  function suppressChainedWarnings(candidates) {
    const dropped = new Set();
    for (let i = 0; i < candidates.length; i++) {
      for (let j = 0; j < candidates.length; j++) {
        if (i === j) continue;
        const a = candidates[i], b = candidates[j];
        if (a.outSegId === b.incSegId && b.finalSpeed < a.finalSpeed) {
          dropped.add(a.key);
        }
      }
    }
    return candidates.filter((c) => !dropped.has(c.key));
  }

  // =======================================================================
  // Randare
  // =======================================================================

  // Segmentele selectate (sărite la colorare). Selecția se citește O DATĂ pe
  // pasadă (în modul async fiecare apel e un Promise), nu pe segment.
  async function getSelectedSegmentIds() {
    try {
      const sel = await sdk.Editing.getSelection();
      if (sel && sel.objectType === 'segment' && Array.isArray(sel.ids)) return new Set(sel.ids);
    } catch (e) {
      // colorăm oricum dacă nu putem afla selecția
    }
    return null;
  }

  function isSegmentSkipped(segment, selectedIds) {
    return !!(selectedIds && selectedIds.has(segment.id));
  }

  function roadTypeConfigFor(segment) {
    return settings.typeOfRoad[segment.roadType];
  }

  // Întoarce 1 sau 2 intrări { dirKey, speed, sign }. FIX față de v0.1.0:
  // un segment cu 2 sensuri desenează ÎNTOTDEAUNA 2 linii (una pe fiecare
  // parte), chiar dacă vitezele sunt egale pe ambele sensuri - Paul a
  // semnalat la testare că altfel părea că lipsește un sens. Doar
  // segmentele cu adevărat cu sens unic (`isTwoWay === false`) sau fără
  // direcție relevantă (`allowNoDirection`) primesc o singură linie.
  // FIX v0.3.8 (Paul, captură "Centura Galați"): la segmentele cu SENS
  // UNIC, offsetul liniei colorate era mereu pus pe partea "dreaptă"
  // implicită (sign:1, hardcodat), indiferent de care sens era de fapt
  // permis - linia colorată apărea pe partea STÂNGĂ a drumului pentru un
  // sens unic "invers" ordinii brute a geometriei (B->A).
  //
  // FIX v0.3.13 (Paul, captură "Str. Slt. Popa" - bug-ul TOT apărea pe
  // unele segmente sens unic, deși v0.3.8 ar fi trebuit să-l rezolve):
  // v0.3.8 folosea `fwdSpeedLimit != null` ca PROXY pentru "sensul permis
  // e A->B" - greșit, pentru că `fwdSpeedLimit`/`revSpeedLimit` pot fi
  // AMBELE null pe o stradă mică fără limită de viteză introdusă explicit
  // (cazul foarte frecvent), INDIFERENT de care sens e permis - proxy-ul
  // "ghicea" greșit sensul exact în aceste cazuri. Confirmat din
  // documentația SDK (interfața `Segment`): câmpurile REALE, corecte, sunt
  // `isAtoB`/`isBtoA` (booleene dedicate sensului, complet independente de
  // limitele de viteză) - le folosim direct acum, nu mai "ghicim" din
  // speed limit.
  function buildDirectionItems(segment) {
    const fwd = segment.fwdSpeedLimit;
    const rev = segment.revSpeedLimit;
    const twoWay = segment.isTwoWay !== false && !segment.allowNoDirection;

    // FIX v0.3.16 (Paul, "DN65 100→30" - VR dispărut la o intersecție unde
    // segmentele implicate erau corecte, Major Highway pe ambele părți, nu
    // Rampă): bug PREEXISTENT, independent de excluderea de Rampă (v0.3.14)
    // - în 2 locuri din detecția VR (fostul `buildNodeDepartureIndex` și bucla
    // principală din `performRenderPass`), sensul REAL de parcurgere al
    // geometriei brute era decis prin `item.dirKey === 'rev'` - corect
    // pentru segmentele cu 2 sensuri (`dirKey` e explicit 'fwd'/'rev'), dar
    // GREȘIT pentru segmentele cu SENS UNIC, care primesc mereu
    // `dirKey: 'single'`, indiferent de sens - deci geometria nu era
    // NICIODATĂ inversată pentru un sens unic B->A (`isAtoB === false`),
    // deși sensul real de parcurgere e opus ordinii brute a coordonatelor.
    // Rezultat: nodul de "intrare"/"ieșire" calculat pentru un asemenea
    // segment era INVERSAT față de realitate, deci lanțul VR nu se mai
    // lega de segmentul vecin real (cazul exact raportat: segmentul-țintă,
    // sens unic B->A, avea `fwd:100`/`rev:30` - viteza reală de parcurs,
    // 30, e pe `rev`, dar geometria nu era inversată, deci "intrarea" lui
    // calculată nu cădea pe nodul comun cu segmentul dinainte).
    //
    // Fix: adăugăm un câmp explicit `reversed` (nu mai deducem din
    // `dirKey`, care e doar o etichetă de afișare/cheie) - `true` exact
    // când parcurgerea REALĂ e inversă ordinii brute a geometriei (sensul
    // 'rev' la segmente cu 2 sensuri, SAU sensul unic cu `isAtoB === false`
    // la segmente cu sens unic). Ambele locuri care inversau geometria
    // verifică acum `item.reversed`, nu `item.dirKey === 'rev'`.
    if (twoWay) {
      return [
        { dirKey: 'fwd', speed: fwd, sign: 1, reversed: false },
        { dirKey: 'rev', speed: rev, sign: -1, reversed: true },
      ];
    }
    const isFwd = segment.isAtoB === true;
    const single = isFwd ? fwd : rev;
    return [{ dirKey: 'single', speed: single, sign: isFwd ? 1 : -1, reversed: !isFwd }];
  }

  // 0.5.0 (SDK async): o pasadă conține acum `await`-uri, deci două pasade
  // ar putea rula întrețesut și s-ar călca pe starea comună (feature-urile
  // curente, etichetele, pilulele). Pasadele sunt SERIALIZATE: dacă una
  // rulează, următoarea cerere se reține (una singură) și rulează după ea.
  let renderRunning = false;
  let renderPending = false;
  async function performRenderPass() {
    if (renderRunning) { renderPending = true; return; }
    renderRunning = true;
    try {
      do {
        renderPending = false;
        try {
          await performRenderPassImpl();
        } catch (e) {
          console.error(`${SCRIPT_NAME}: eroare la randare.`, e);
        }
      } while (renderPending);
    } finally {
      renderRunning = false;
    }
  }

  async function performRenderPassImpl() {
    if (!settings.enabled) {
      if (lineLayerReady) {
        try { await sdk.Map.removeLayer({ layerName: LINE_LAYER_NAME }); } catch (e) { /* ignorăm */ }
        lineLayerReady = false;
        currentLineFeatureIds.clear();
        currentLineFeatureGeom.clear();
      }
      clearLabels();
      clearPills();
      updateMemoryInfo();
      return;
    }

    await ensureLineLayer(false);
    ensureLabelContainer();
    ensurePillContainer();

    let zoom, resolution;
    try {
      zoom = await sdk.Map.getZoomLevel();
      resolution = await sdk.Map.getMapResolution();
    } catch (e) {
      return;
    }
    const extent = await getVisibleExtentWithMargin(0.15);
    // Extent EXACT (fără marjă) - folosit doar pentru poziționarea
    // etichetelor la mijlocul porțiunii vizibile (vezi mai jos), nu pentru
    // filtrarea segmentelor (aia rămâne pe extent-ul cu marjă, ca să nu
    // clipească liniile la un pan ușor).
    const screenExtent = await getVisibleExtentWithMargin(0);

    let segments;
    try {
      segments = await sdk.DataModel.Segments.getAll();
    } catch (e) {
      return;
    }
    const selectedIds = await getSelectedSegmentIds();

    const wantedFeatures = new Map(); // id -> feature GeoJSON
    const labelCandidates = []; // { key, dirKey, streetId, speed, coord, show }
    const labelsAllowed = zoom >= settings.labelMinZoom;
    const vrItems = []; // { segId, dirKey, speed, entryKey, exitKey, entryAngle, exitAngle, lengthM } - vezi computeReducedSpeedPills
    const vrEnabled = settings.reducedSpeedDetection && zoom >= settings.vrMinZoom;

    for (const segment of segments) {
      const rt = roadTypeConfigFor(segment);
      if (!rt || !rt.checked) continue;
      if (rt.zoom && zoom < rt.zoom) continue;
      if (!segment.geometry || !Array.isArray(segment.geometry.coordinates) || segment.geometry.coordinates.length < 2) continue;

      const coords = segment.geometry.coordinates;
      if (extent) {
        const bbox = segmentBbox(coords);
        if (!bboxIntersects(bbox, extent)) continue;
      }
      if (isSegmentSkipped(segment, selectedIds)) continue;

      const addrInfo = await resolveSegmentAddress(segment);
      const dirItems = buildDirectionItems(segment);
      const singleDirection = dirItems.length === 1;

      for (const item of dirItems) {
        const key = `${segment.id}:${item.dirKey}`;
        const { color, matched } = resolveColor(item.speed, addrInfo.unit, addrInfo.countryName);
        // Nu mai tratăm `singleDirection` ca un caz special (vezi fix-ul de
        // la `buildDirectionItems`) - `item.sign` reflectă acum corect
        // sensul real de circulație și pentru segmentele cu sens unic.
        const lineOffsetPx = settings.lineOffsetValue * item.sign;
        const offsetCoords = offsetLineStringDegrees(coords, lineOffsetPx, resolution);

        wantedFeatures.set(key, {
          id: key,
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: offsetCoords },
          properties: { color },
        });

        if (labelsAllowed && item.speed != null) {
          const showDir = settings.showDirectionalSpeedLabels && !singleDirection;
          const showFallback = settings.showUnmatchedSpeedValue && !matched;
          if (showDir || showFallback) {
            // Eticheta e "atașată" liniei ei (aceeași parte/sens), dar la
            // propriul offset (`labelOffsetValue`, separat de cel al
            // liniei) - cerință Paul: "offset trebuie să funcționeze și
            // pentru linii. propun 2 offset-uri: pentru viteză și pentru
            // linie."
            const labelOffsetPx = settings.labelOffsetValue * item.sign;
            const labelCoords = offsetLineStringDegrees(coords, labelOffsetPx, resolution);
            labelCandidates.push({
              key,
              dirKey: item.dirKey,
              // Grupare (cerință Paul, precizată ulterior): segmentele se
              // grupează sub aceeași etichetă DOAR dacă au același NUME de
              // stradă ȘI același TIP de drum (nu doar `primaryStreetId` -
              // 2 segmente pot avea același `primaryStreetId` dar tipuri
              // diferite, ex. o stradă care devine local la un capăt).
              // Fără nume rezolvat, fiecare segment își are propriul grup
              // (cheie unică `seg:<id>`), ca să nu amestecăm segmente fără
              // nicio legătură reală între ele.
              nameKey: addrInfo.streetName != null ? addrInfo.streetName : `seg:${segment.id}`,
              roadType: segment.roadType,
              speed: Math.round(item.speed),
              line: labelCoords, // geometria completă (nu doar mijlocul) - vezi grupare mai jos
              // Capetele geometriei BRUTE (înainte de offset) - folosite
              // doar pentru clustering-ul segmentelor nedenumite pe
              // adiacență reală (vezi `clusterUnnamedLabelCandidates`).
              rawFirst: coords[0],
              rawLast: coords[coords.length - 1],
            });
          }
        }

        // Detectarea de Viteză Redusă (VR) - graf pe geometria BRUTĂ
        // (înainte de offset), orientată pe sensul de deplasare al acestui
        // `item` (`item.reversed` - vezi FIX v0.3.16 din `buildDirectionItems`,
        // nu mai deducem inversarea din `dirKey`, greșit pentru sens unic).
        if (vrEnabled && item.speed != null && coords.length >= 2) {
          const travelCoords = item.reversed ? coords.slice().reverse() : coords;
          const entryCoord = travelCoords[0];
          const exitCoord = travelCoords[travelCoords.length - 1];
          vrItems.push({
            segId: segment.id,
            dirKey: item.dirKey,
            speed: Math.round(item.speed),
            roadType: segment.roadType,
            entryKey: nodeKeyFor(entryCoord),
            exitKey: nodeKeyFor(exitCoord),
            // ID-urile nodurilor (v0.4.0) - necesare logicii JAI
            // (`jaiGuessInstruction`), care lucrează pe nodul real din
            // modelul WME, nu pe coordonate.
            entryNodeId: item.reversed ? segment.toNodeId : segment.fromNodeId,
            exitNodeId: item.reversed ? segment.fromNodeId : segment.toNodeId,
            entryCoord,
            exitCoord,
            entryAngle: vecAngleDeg(travelCoords[0], travelCoords[1]),
            exitAngle: vecAngleDeg(travelCoords[travelCoords.length - 2], travelCoords[travelCoords.length - 1]),
            // Punctul geometric REAL, imediat lângă capăt (nu doar unghiul
            // calculat din el) - vezi FIX v0.3.18: folosit ca să poziționăm
            // pilulele VR pe baza geometriei EFECTIVE de pe ecran a ambelor
            // segmente dintr-un nod, nu a unui unghi fix.
            nearEntryCoord: travelCoords[1],
            nearExitCoord: travelCoords[travelCoords.length - 2],
            lengthM: realWorldLength(travelCoords),
          });
        }
      }
    }

    // Clustering pentru segmentele nedenumite (ex. "Parking Lot Road") -
    // vezi comentariul funcției; rescrie `nameKey` doar pentru candidații
    // cu cheie `seg:<id>`, cei cu nume real de stradă rămân neschimbați.
    clusterUnnamedLabelCandidates(labelCandidates);

    // Reduce etichetele repetate pe un tronson lung cu aceeași viteză -
    // propunere Paul: "dacă mai multe segmente consecutive au aceași
    // viteză, de afișat o singură etichetă cu viteza." Simplificare
    // asumată (fără graf de adiacență noduri, care ar fi mult mai scump de
    // calculat la fiecare randare): grupăm după NUME de stradă + TIP de
    // drum + sens (`dirKey`) + viteza rotunjită - precizare ulterioară a
    // lui Paul: "condiție la etichete pentru segmente: să aibă același
    // nume AND să fie de același tip." (înainte grupam doar pe
    // `primaryStreetId`, care poate fi identic pentru 2 segmente cu tipuri
    // diferite - ex. o stradă care devine drum privat la un capăt - și ar
    // fi amestecat greșit etichetele lor). Păstrăm o singură etichetă per
    // grup - cea de la mijlocul listei de segmente ale grupului (nu
    // neapărat geometric central, dar aproximativ, și stabil între
    // randări consecutive cât timp ordinea din `getAll()` nu se schimbă).
    // Pentru segmente fără nume de stradă rezolvat, grupăm per-segment
    // (cheie unică `seg:<id>`), ca să nu amestecăm segmente fără nicio
    // legătură reală între ele.
    const groups = new Map(); // "nameKey:roadType:dirKey:speed" -> [candidates]
    for (const c of labelCandidates) {
      const gKey = `${c.nameKey}:${c.roadType}:${c.dirKey}:${c.speed}`;
      let arr = groups.get(gKey);
      if (!arr) { arr = []; groups.set(gKey, arr); }
      arr.push(c);
    }

    // Poziția etichetei per grup - a 2-a iterație, după testare live: Paul
    // a semnalat că eticheta rămânea "atașată mai degrabă de un nod" (nu
    // la mijlocul REAL al segmentului). Cauza: varianta anterioară alegea
    // punctul de la mijlocul LISTEI de puncte filtrate (index), nu mijlocul
    // pe lungime al traseului - pe un traseu cu puncte inegal distribuite
    // (mai dese lângă noduri/intersecții), asta cădea vizibil aproape de
    // un nod, nu la mijlocul geometric real. Cerințele exacte (Paul):
    //   1. Mijlocul trebuie să fie mijlocul REAL al segmentului (pe
    //      lungime), nu un vârf din listă ales după index.
    //   2. Dacă segmentul iese din ecran, eticheta merge la mijlocul
    //      PORȚIUNII vizibile (între nodul vizibil și limita ecranului).
    //   3. Dacă mai multe segmente din grup au aceeași viteză, la
    //      determinarea mijlocului se iau în calcul DOAR segmentele care
    //      se văd INTEGRAL pe ecran (nu cele tăiate de margine).
    // Implementare: `displayMidpoint()` face atât mijlocul real pe
    // lungime (arc-length), cât și decuparea la porțiunea vizibilă printr-
    // o singură funcție - pentru un grup de 1 segment complet vizibil,
    // rezultatul e mijlocul lui real; pentru un grup de 1 segment tăiat de
    // ecran, e mijlocul porțiunii vizibile; pentru un grup de mai multe
    // segmente, filtrăm întâi la cele integral vizibile (cerința 3) și
    // concatenăm doar pe-alea înainte de a aplica `displayMidpoint()`.
    const wantedLabels = new Map(); // key -> { text, coord }
    for (const arr of groups.values()) {
      let candidateSegs = arr;
      if (arr.length > 1 && screenExtent) {
        const fullyVisible = arr.filter((c) => isFullyVisible(c.line, screenExtent));
        if (fullyVisible.length) candidateSegs = fullyVisible;
      }

      const combined = [];
      for (const c of candidateSegs) {
        for (const p of c.line) combined.push(p);
      }
      if (!combined.length) continue;

      const coord = displayMidpoint(combined, screenExtent);
      // Cheia elementului DOM: a candidatului "din mijlocul" grupului (ca
      // identitate stabilă între randări succesive, cât timp componența
      // grupului nu se schimbă) - poziția afișată vine din `coord` de mai
      // sus, nu neapărat din geometria acelui candidat anume.
      const repKey = arr[Math.floor(arr.length / 2)].key;
      wantedLabels.set(repKey, { text: String(arr[0].speed), coord });
    }

    // --- diff pe layer-ul nativ ---
    // Actualizarea unei geometrii existente (ex: viteză schimbată -> altă
    // culoare, segment editat/tras un nod, sau segment ÎMPĂRȚIT în 2 -
    // originalul își păstrează ID-ul, dar geometria i se scurtează) se
    // face prin șterge+adaugă (SDK-ul nu expune un "updateFeature"). FIX
    // (Paul, testare live): diff-ul vechi decidea DOAR pe baza existenței
    // cheii (`segId:dirKey`) - dacă geometria se schimbă dar cheia rămâne
    // aceeași (offset schimbat, sau split de segment), linia veche rămânea
    // desenată neschimbată. Acum comparăm explicit semnătura geometriei
    // (`currentLineFeatureGeom`) pentru fiecare id deja existent pe layer,
    // nu doar prezența cheii.
    const toRemove = [];
    for (const id of currentLineFeatureIds) {
      if (!wantedFeatures.has(id)) toRemove.push(id);
    }
    const toAdd = [];
    for (const [id, feature] of wantedFeatures) {
      const geomSig = JSON.stringify(feature.geometry.coordinates);
      if (!currentLineFeatureIds.has(id)) {
        toAdd.push(feature);
      } else if (currentLineFeatureGeom.get(id) !== geomSig) {
        toRemove.push(id);
        toAdd.push(feature);
      }
    }
    if (toRemove.length) {
      try { await sdk.Map.removeFeaturesFromLayer({ layerName: LINE_LAYER_NAME, featureIds: toRemove }); } catch (e) { /* ignorăm */ }
      toRemove.forEach((id) => { currentLineFeatureIds.delete(id); currentLineFeatureGeom.delete(id); });
    }
    if (toAdd.length) {
      try {
        await sdk.Map.addFeaturesToLayer({ layerName: LINE_LAYER_NAME, features: toAdd });
        toAdd.forEach((f) => {
          currentLineFeatureIds.add(f.id);
          currentLineFeatureGeom.set(f.id, JSON.stringify(f.geometry.coordinates));
        });
      } catch (e) {
        console.error(`${SCRIPT_NAME}: eroare la adăugarea feature-urilor pe layer.`, e);
      }
    }

    // --- etichete + pilule VR (DOM) ---
    // FIX v0.5.1 (performanță): `sdk.Map.getPixelFromLonLat` cheamă intern
    // `getBoundingClientRect`. Cu layout-ul curat costă ~0,04 ms, dar după o
    // scriere de stil forțează un layout complet (~5 ms sau mai mult).
    // Înainte, fiecare etichetă/pilulă citea apoi scria, deci un layout
    // forțat per element. Acum: întâi calculăm ce afișăm, apoi facem toate
    // proiecțiile una după alta (fără nicio scriere DOM între ele), abia
    // apoi scriem. Nu intercala scrieri DOM între proiecții.
    const wantedPills = new Map(); // key -> { text, coord, kind }
    if (vrEnabled) await computeReducedSpeedPills(vrItems, wantedPills, segments);

    const project = (coord) => (coord
      ? sdk.Map.getPixelFromLonLat({ lonLat: { lon: coord[0], lat: coord[1] } })
      : null);
    const labelList = [...wantedLabels];
    const pillList = [...wantedPills];
    // `Promise.all` pornește toate apelurile sincron, unul după altul.
    const [labelPx, pillPxList] = await Promise.all([
      Promise.all(labelList.map(([, item]) => project(item.coord))),
      Promise.all(pillList.map(([, item]) => Promise.all(
        [project(item.coord), project(item.inNearCoord), project(item.outNearCoord)],
      ))),
    ]);

    // --- diff pe etichete (DOM) ---
    for (const [key, el] of drawnLabels) {
      if (!wantedLabels.has(key)) {
        el.remove();
        drawnLabels.delete(key);
      }
    }
    labelList.forEach(([key, item], i) => {
      const p = labelPx[i];
      let labelEl = drawnLabels.get(key);
      if (!labelEl) {
        labelEl = makeLabelEl(item.text);
        labelContainerEl.appendChild(labelEl);
        drawnLabels.set(key, labelEl);
      } else if (labelEl.textContent !== item.text) {
        labelEl.textContent = item.text;
      }
      labelEl.style.left = `${p.x}px`;
      labelEl.style.top = `${p.y}px`;
      labelEl.style.opacity = String(settings.opacityValue);
    });

    setLabelsVisible(true);

    // --- diff pe pilulele VR (DOM) ---
    if (vrEnabled) {
      for (const [key, { pillEl, leaderEl }] of drawnPills) {
        if (!wantedPills.has(key)) {
          pillEl.remove();
          leaderEl.remove();
          drawnPills.delete(key);
        }
      }
      pillList.forEach(([key, item], i) => {
        const [nodePx, inNearPx, outNearPx] = pillPxList[i];
        let entry = drawnPills.get(key);
        if (!entry) {
          entry = { pillEl: makePillEl(item.text, item.kind), leaderEl: makeLeaderEl(item.kind) };
          // Linia intră ÎNAINTE de pilulă în DOM (z-index-ul mai mic e
          // suficient să o pună dedesubt, dar ordinea de inserare o pune și
          // "sub" ea vizual în orice caz de egalitate).
          pillContainerEl.appendChild(entry.leaderEl);
          pillContainerEl.appendChild(entry.pillEl);
          drawnPills.set(key, entry);
        } else if (entry.pillEl.textContent !== item.text) {
          entry.pillEl.textContent = item.text;
        }
        // v0.3.18 (Paul: geometria reală de pe ecran a AMBELOR segmente,
        // nu un unghi fix) - vezi `computePillOffsetDirection`: direcția se
        // calculează din câte un punct real de pe fiecare segment implicat.
        const offsetAngle = computePillOffsetDirection(nodePx, inNearPx, outNearPx);
        const off = pixelOffsetAtAngle(offsetAngle, VR_PILL_NODE_OFFSET_PX);
        const pillPx = { x: nodePx.x + off.dx, y: nodePx.y + off.dy };
        entry.pillEl.style.left = `${pillPx.x}px`;
        entry.pillEl.style.top = `${pillPx.y}px`;
        positionLeaderEl(entry.leaderEl, nodePx, pillPx);
        // Cerere Paul: ambele pilule (directă/verde ȘI avertizare/
        // portocalie) respectă acum opacitatea generală, ca etichetele de
        // viteză - inițial doar cea verde o respecta. Linia punctată
        // respectă aceeași opacitate, ca să rămână vizual "un singur
        // element" cu pilula.
        entry.pillEl.style.opacity = String(settings.opacityValue);
        entry.leaderEl.style.opacity = String(settings.opacityValue);
      });
      setPillsVisible(true);
    } else if (drawnPills.size) {
      clearPills();
    }

    updateMemoryInfo();
  }

  // Reconstruiește layer-ul (stil nou) și re-randează imediat. Apelat la
  // orice schimbare din panoul de setări care afectează culori/
  // opacitate/grosime/stil linie (schimbări de STIL, nu de geometrie).
  async function rebuildAndRender() {
    try {
      // Serializat cu pasadele de randare: dacă una rulează, layer-ul nu se
      // reconstruiește la mijlocul ei (ar schimba starea sub ea).
      while (renderRunning) await new Promise((r) => setTimeout(r, 20));
      renderRunning = true;
      try { await ensureLineLayer(true); } finally { renderRunning = false; }
    } catch (e) {
      console.error(`${SCRIPT_NAME}: eroare la reconstruirea layerului.`, e);
    }
    performRenderPass();
  }

  // ISTORIC (v0.2.2 - v0.2.4): aici exista `forceLineGeometryRefresh()`,
  // care ștergea manual toate feature-urile de pe layer înainte de fiecare
  // randare, ca soluție punctuală pentru bug-ul "offset linie nu se
  // modifică în timp real". Eliminată în v0.3.0: diff-ul din
  // `performRenderPass` compară acum explicit SEMNĂTURA geometriei
  // (`currentLineFeatureGeom`) pentru fiecare feature existent, nu doar
  // cheia - rezolvă același bug, dar și cazul mai general "geometria s-a
  // schimbat printr-o editare live" (Paul: împărțire de segment/nod nou),
  // pe care varianta veche NU îl acoperea (era declanșată doar de propriul
  // nostru slider de offset). Nu mai e nevoie de o funcție separată de
  // "forțare" - `performRenderPass()` simplu face asta corect de fiecare
  // dată.

  // =======================================================================
  // Programarea randării
  // =======================================================================
  //
  // Liniile (layer nativ) NU mai trebuie ascunse manual în timpul unui
  // pan/zoom - se mișcă singure, corect, o dată cu harta (vezi comentariul
  // de la începutul fișierului). Ce rămâne de gestionat e doar RECALCULUL
  // culorilor/segmentelor vizibile (costisitor - de-asta debounce), și
  // etichetele DOM (care, spre deosebire de linii, TREBUIE ascunse la
  // începutul unei mișcări, altfel rămân "înghețate" pe ecran - vezi
  // `hideLabelsOnInteractionStart`).

  let renderTimer = null;

  function scheduleRender(delayMs, fn) {
    const run = fn || performRenderPass;
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      renderTimer = null;
      run();
    }, delayMs);
  }

  function scheduleSlowRender() {
    scheduleRender(settings.renderDelayMs);
  }

  function scheduleFastRender() {
    scheduleRender(settings.fastRenderDelayMs);
  }

  // SDK-ul nu expune un eveniment de "început de mișcare" (doar
  // `wme-map-move-end`, la finalul mișcării) - de-asta ascultăm direct
  // mousedown/wheel pe containerul hărții, ca semnal instant de "Paul
  // tocmai a început să miște/zoom-eze harta", ca să ascundem etichetele
  // ÎNAINTE ca ele să rămână vizibil în urma poziției vechi.
  function hideLabelsOnInteractionStart() {
    setLabelsVisible(false);
    setPillsVisible(false);
  }

  // =======================================================================
  // Panou de setări - tab nativ în sidebar-ul WME
  // =======================================================================
  //
  // v0.1.0 folosea un panou flotant lângă hartă. Confirmat live pe
  // 2026-09-14: `sdk.Sidebar.registerScriptTab()` există și funcționează
  // (întoarce `{tabLabel, tabPane}`, un tab Bootstrap standard în panoul
  // lateral WME) - exact tab-ul pe care Paul se aștepta să-l vadă. Migrat
  // aici, în loc de panoul flotant.
  //
  // Re-verificat live pe 2026-09-22 (Paul: "WME și SDK s-au actualizat.
  // verifică compatibilitatea acestui script.") - toate API-urile SDK
  // folosite de script au fost testate direct în editorul lui Paul
  // (v0.3.13, înainte de fix-urile v0.3.14): `sdk.DataModel.Segments.
  // getAll()`/`getAddress()`, câmpurile de segment `isAtoB`/`isBtoA`/
  // `isTwoWay`/`allowNoDirection`/`fwdSpeedLimit`/`revSpeedLimit`/
  // `roadType`/`geometry`/`primaryStreetId`, `sdk.Map.getZoomLevel()`/
  // `getMapResolution()`/`getMapExtent()`/`getPixelFromLonLat()`/
  // `addLayer()`/`addFeaturesToLayer()`/`removeFeaturesFromLayer()`/
  // `removeLayer()`, `sdk.Editing.getSelection()`,
  // `sdk.Sidebar.registerScriptTab`, `sdk.Events.on`/`once` - toate prezente
  // și funcționale, fără schimbări de comportament observate. Concluzie:
  // scriptul rămâne compatibil cu versiunea curentă de WME/SDK, nu a fost
  // nevoie de niciun fix de compatibilitate la această rundă.

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (k === 'style') e.style.cssText = attrs[k];
        else if (k === 'text') e.textContent = attrs[k];
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
    }
    (children || []).forEach((c) => c && e.appendChild(c));
    return e;
  }

  // Numele românești ale tipurilor de drum = cele din WME
  // (`I18n ro segment.road_types`). În setări rămân numele englezești;
  // traducerea se face doar la afișare.
  const ROAD_TYPE_NAMES_RO = {
    1: 'Stradă', 2: 'Stradă principală', 3: 'Autostradă', 4: 'Rampă',
    6: 'Magistrală majoră', 7: 'Magistrală minoră', 8: 'Drum off-road (neîntreținut)',
    17: 'Drum privat', 20: 'Drum în parcare', 22: 'Stradă îngustă', 999: 'Sens giratoriu',
  };

  function buildRoadTypeRow(rtKey) {
    // Fix pentru bug-ul din original ("zoom-ul se poate schimba o singură
    // dată"): `rtKey` e parametru de funcție (const per rând), nu
    // variabilă de buclă partajată - fiecare handler scrie direct în
    // `settings.typeOfRoad[rtKey]`.
    const rt = settings.typeOfRoad[rtKey];
    const checkbox = el('input', {
      type: 'checkbox',
      onchange: (ev) => {
        settings.typeOfRoad[rtKey].checked = ev.target.checked;
        saveSettings();
        scheduleFastRender();
      },
    });
    checkbox.checked = rt.checked;

    const zoomInput = el('input', {
      type: 'number', min: '0', max: '22', style: 'width:44px;',
      onchange: (ev) => {
        const v = Number(ev.target.value);
        settings.typeOfRoad[rtKey].zoom = Number.isFinite(v) ? v : 0;
        saveSettings();
        scheduleFastRender();
      },
    });
    zoomInput.value = String(rt.zoom);

    return el('tr', null, [
      el('td', null, [checkbox]),
      el('td', { text: L(ROAD_TYPE_NAMES_RO[rtKey] || rt.name, rt.name), style: 'padding:2px 8px;' }),
      el('td', null, [zoomInput]),
    ]);
  }

  function buildPaletteRows(countryName) {
    const palette = settings.speedColors.countries[countryName] || (settings.speedColors.countries[countryName] = { kmh: {} });
    const table = palette.kmh;
    const rows = [];

    Object.keys(table)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((speed) => {
        const colorInput = el('input', {
          type: 'color', value: normalizeColor(table[speed]),
          onchange: (ev) => {
            table[speed] = ev.target.value;
            saveSettings();
            rebuildAndRender();
          },
        });
        const removeBtn = el('button', {
          text: '✕', style: 'margin-left:6px;',
          onclick: () => {
            delete table[speed];
            saveSettings();
            renderSettingsPanel();
            rebuildAndRender();
          },
        });
        rows.push(el('tr', null, [
          el('td', { text: String(speed), style: 'padding:2px 8px;' }),
          el('td', null, [colorInput]),
          el('td', null, [removeBtn]),
        ]));
      });
    return rows;
  }

  let tabPaneEl = null;
  // Element persistent pentru info de memorie (cerere Paul) - actualizat
  // direct (fără să reconstruim tot panoul) de `updateMemoryInfo`, apelat
  // din `performRenderPass`, ca să reflecte numărul curent de
  // etichete/pilule/segmente colorate fără costul unui `renderSettingsPanel`
  // complet la fiecare randare.
  let memoryInfoEl = null;

  // NOTĂ (limitare asumată): browserul nu expune memoria RAM reală
  // consumată de UN SCRIPT anume (Tampermonkey rulează în același proces/
  // heap ca restul paginii WME) - nu există niciun API JS pentru asta.
  // Ce PUTEM arăta exact: (1) dimensiunea reală pe disc a setărilor
  // salvate în localStorage (`STORAGE_KEY`) și (2) numărul de
  // elemente/obiecte pe care le ținem noi în memorie chiar acum (etichete
  // DOM, pilule DOM, segmente pe layerul nativ) - un indicator util al
  // "amprentei" scriptului, chiar dacă nu e o cifră exactă de RAM.
  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function updateMemoryInfo() {
    if (!memoryInfoEl) return;
    let storageBytes = 0;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) storageBytes = new Blob([raw]).size;
    } catch (e) {
      // ignorăm - afișăm doar ce reușim să citim
    }
    const labelCount = drawnLabels.size;
    const pillCount = drawnPills.size;
    const lineFeatureCount = currentLineFeatureIds.size;

    // Cache-ul de geometrii ținut în memorie ca să detectăm segmente
    // editate live (vezi diff-ul din `performRenderPass`) - e SINGURA
    // structură a scriptului care reține text propriu-zis (JSON al
    // coordonatelor) proporțional cu numărul de segmente colorate curent,
    // deci merită arătată separat de simplele numărători de mai sus.
    let geomCacheBytes = 0;
    for (const geomSig of currentLineFeatureGeom.values()) geomCacheBytes += geomSig.length * 2; // UTF-16

    const lines = [
      `${L('Setări salvate', 'Saved settings')} (localStorage): ${formatBytes(storageBytes)}`,
      `${L('Cache geometrii (RAM, aprox.)', 'Geometry cache (RAM, approx.)')}: ${formatBytes(geomCacheBytes)}`,
      L(`Randat acum: ${lineFeatureCount} segmente colorate, ${labelCount} etichete, ${pillCount} pilule VR`,
        `Rendered now: ${lineFeatureCount} colored segments, ${labelCount} labels, ${pillCount} speed-drop pills`),
    ];

    // `performance.memory` (doar Chrome/Edge, neoficial) - heap-ul JS al
    // ÎNTREGII pagini (WME + toate scripturile + acesta), nu doar al
    // nostru. Îl arătăm ca ultim rând, etichetat clar, DOAR ca reper de
    // context - vezi explicația completă din comentariul de mai sus.
    if (performance.memory && typeof performance.memory.usedJSHeapSize === 'number') {
      const used = formatBytes(performance.memory.usedJSHeapSize);
      const limit = formatBytes(performance.memory.jsHeapSizeLimit);
      lines.push(L(`Heap JS al întregii pagini (WME + toate scripturile, nu doar al nostru): ${used} din ${limit}`,
        `JS heap of the whole page (WME + all scripts, not just this one): ${used} of ${limit}`));
    }

    memoryInfoEl.textContent = lines.join(' · ');
  }

  function renderSettingsPanel() {
    if (!tabPaneEl) return;
    tabPaneEl.innerHTML = '';

    const wrap = el('div', { style: 'padding:10px;font-family:Arial,sans-serif;font-size:12px;' });

    const enabledRow = el('label', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:8px;' }, [
      (() => {
        const cb = el('input', {
          type: 'checkbox',
          onchange: (ev) => setScriptEnabled(ev.target.checked, 'sidebar'),
        });
        cb.checked = settings.enabled;
        return cb;
      })(),
      el('span', { text: L('Activ', 'Enabled') }),
    ]);

    const rtTable = el('table', { style: 'border-collapse:collapse;margin-bottom:10px;' }, [
      el('tbody', null, Object.keys(settings.typeOfRoad).map(buildRoadTypeRow)),
    ]);

    const countrySelect = el('select', {
      onchange: (ev) => { settings.editingCountry = ev.target.value; saveSettings(); renderSettingsPanel(); },
    }, Object.keys(settings.speedColors.countries).map((c) => {
      const opt = el('option', { value: c, text: c });
      if (c === settings.editingCountry) opt.selected = true;
      return opt;
    }));

    const addCountryInput = el('input', { type: 'text', placeholder: L('Nume țară nou (ex: Bulgaria)', 'New country name (e.g. Bulgaria)'), style: 'width:150px;' });
    const addCountryBtn = el('button', {
      text: L('+ paletă țară', '+ country palette'), onclick: () => {
        const name = addCountryInput.value.trim();
        if (!name) return;
        if (!settings.speedColors.countries[name]) settings.speedColors.countries[name] = { kmh: { ...settings.speedColors.defaultKmh } };
        settings.editingCountry = name;
        saveSettings();
        renderSettingsPanel();
      },
    });

    const onePaletteCb = el('input', {
      type: 'checkbox',
      onchange: (ev) => { settings.onePaletteByCountry = ev.target.checked; saveSettings(); performRenderPass(); },
    });
    onePaletteCb.checked = settings.onePaletteByCountry;

    const addSpeedInput = el('input', { type: 'number', placeholder: L('viteză', 'speed'), style: 'width:60px;' });
    const addSpeedColor = el('input', { type: 'color', value: '#ffffff' });
    const addSpeedBtn = el('button', {
      text: L('+ adaugă', '+ add'), onclick: () => {
        const speed = Number(addSpeedInput.value);
        if (!Number.isFinite(speed) || speed <= 0) return;
        const country = settings.editingCountry;
        if (!settings.speedColors.countries[country]) settings.speedColors.countries[country] = { kmh: {} };
        settings.speedColors.countries[country].kmh[speed] = addSpeedColor.value;
        saveSettings();
        renderSettingsPanel();
        rebuildAndRender();
      },
    });

    const paletteTable = el('table', { style: 'border-collapse:collapse;margin-bottom:10px;' }, [
      el('tbody', null, buildPaletteRows(settings.editingCountry)),
    ]);

    const othersColor = el('input', {
      type: 'color', value: normalizeColor(settings.speedColors.others),
      onchange: (ev) => { settings.speedColors.others = ev.target.value; saveSettings(); rebuildAndRender(); },
    });

    function sliderRow(labelText, value, min, max, step, onInput) {
      const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), style: 'width:110px;vertical-align:middle;' });
      input.value = String(value);
      const numOut = el('span', { text: String(value), style: 'display:inline-block;width:40px;text-align:right;' });
      input.addEventListener('input', (ev) => {
        numOut.textContent = ev.target.value;
        onInput(Number(ev.target.value));
      });
      return el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:4px;' }, [
        el('span', { text: labelText, style: 'width:150px;' }), input, numOut,
      ]);
    }

    function checkboxRow(labelText, checked, onChange) {
      const cb = el('input', { type: 'checkbox', onchange: (ev) => onChange(ev.target.checked) });
      cb.checked = checked;
      return el('label', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:4px;' }, [cb, el('span', { text: labelText })]);
    }

    const lineOffsetRow = sliderRow(L('Offset linie (px)', 'Line offset (px)'), settings.lineOffsetValue, 0, 20, 1, (v) => { settings.lineOffsetValue = v; saveSettings(); scheduleFastRender(); });
    const labelOffsetRow = sliderRow(L('Offset etichetă viteză (px)', 'Speed label offset (px)'), settings.labelOffsetValue, 0, 40, 1, (v) => { settings.labelOffsetValue = v; saveSettings(); performRenderPass(); });
    const opacityRow = sliderRow(L('Opacitate', 'Opacity'), settings.opacityValue, 0.1, 1, 0.01, (v) => { settings.opacityValue = v; saveSettings(); rebuildAndRender(); });
    const thicknessRow = sliderRow(L('Grosime (px)', 'Thickness (px)'), settings.thicknessValue, 1, 10, 1, (v) => { settings.thicknessValue = v; saveSettings(); rebuildAndRender(); });
    const dashedRow = checkboxRow(L('Linie discontinuă (punctată)', 'Dashed line'), settings.dashedLine, (v) => { settings.dashedLine = v; saveSettings(); rebuildAndRender(); });

    const dirLabelsRow = checkboxRow(L('Afișează viteza pe fiecare sens', 'Show the speed for each direction'), settings.showDirectionalSpeedLabels, (v) => {
      settings.showDirectionalSpeedLabels = v; saveSettings(); performRenderPass();
    });
    const unmatchedRow = checkboxRow(L('Afișează valoarea brută dacă viteza nu are culoare în paletă', 'Show the raw value if the speed has no palette color'), settings.showUnmatchedSpeedValue, (v) => {
      settings.showUnmatchedSpeedValue = v; saveSettings(); performRenderPass();
    });

    const labelZoomRow = sliderRow(L('Zoom minim etichete', 'Minimum zoom for labels'), settings.labelMinZoom, 10, 22, 1, (v) => { settings.labelMinZoom = v; saveSettings(); performRenderPass(); });
    const delayRow = sliderRow(L('Întârziere pan/zoom (ms)', 'Pan/zoom delay (ms)'), settings.renderDelayMs, 0, 6000, 100, (v) => { settings.renderDelayMs = v; saveSettings(); });

    const vrEnabledRow = checkboxRow(L('Detecție Viteză Redusă (VR)', 'Speed drop detection'), settings.reducedSpeedDetection, (v) => {
      settings.reducedSpeedDetection = v; saveSettings(); performRenderPass();
    });
    const vrZoomRow = sliderRow(L('Zoom minim VR', 'Minimum zoom for speed drops'), settings.vrMinZoom, 10, 22, 1, (v) => { settings.vrMinZoom = v; saveSettings(); performRenderPass(); });
    // Pragul de diferență de viteză NU mai e reglabil din panou - cerere
    // Paul: "pragul diferență de viteză este fix, nu poate fi modificat.
    // îl ascundem." Vezi constanta `VR_SPEED_DIFF_THRESHOLD` (35 km/h).
    const vrBufferRow = sliderRow(L('Lungime maximă segment-tampon (m)', 'Maximum buffer segment length (m)'), settings.vrBufferMaxLenM, 20, 500, 10, (v) => { settings.vrBufferMaxLenM = v; saveSettings(); performRenderPass(); });

    wrap.appendChild(el('div', { text: `${SCRIPT_NAME} v${SCRIPT_VERSION}`, style: 'font-weight:700;margin-bottom:8px;' }));
    // Selector de limbă: se aplică imediat.
    const langSelect = el('select', {
      onchange: (ev) => {
        settings.language = ev.target.value;
        saveSettings();
        LANG = resolveLang(settings.language);
        renderSettingsPanel();
        performRenderPass(); // textul pilulelor
      },
    }, [['auto', 'Auto'], ['ro', 'Română'], ['en', 'English']].map(([value, text]) => {
      const opt = el('option', { value, text });
      if (value === settings.language) opt.selected = true;
      return opt;
    }));
    wrap.appendChild(el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:8px;' }, [
      el('span', { text: 'Limbă / Language:' }), langSelect,
    ]));
    wrap.appendChild(enabledRow);
    wrap.appendChild(el('div', { text: L('Tipuri de drum (bifat = colorat) și zoom minim per tip:', 'Road types (checked = colored) and minimum zoom per type:'), style: 'font-weight:600;margin-bottom:4px;' }));
    wrap.appendChild(rtTable);
    wrap.appendChild(el('hr'));
    wrap.appendChild(el('div', { style: 'display:flex;align-items:center;gap:8px;margin-bottom:6px;' }, [
      onePaletteCb, el('span', { text: L('O paletă separată per țară', 'A separate palette per country') }),
    ]));
    wrap.appendChild(el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;' }, [
      el('span', { text: L('Editez paleta:', 'Editing palette:') }), countrySelect, addCountryInput, addCountryBtn,
    ]));
    wrap.appendChild(paletteTable);
    wrap.appendChild(el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:6px;' }, [
      addSpeedInput, addSpeedColor, addSpeedBtn,
    ]));
    wrap.appendChild(el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:6px;' }, [
      el('span', { text: L('Culoare implicită (fără corespondent):', 'Default color (no match):') }), othersColor,
    ]));
    wrap.appendChild(el('hr'));
    wrap.appendChild(lineOffsetRow);
    wrap.appendChild(labelOffsetRow);
    wrap.appendChild(opacityRow);
    wrap.appendChild(thicknessRow);
    wrap.appendChild(dashedRow);
    wrap.appendChild(el('hr'));
    wrap.appendChild(dirLabelsRow);
    wrap.appendChild(unmatchedRow);
    wrap.appendChild(labelZoomRow);
    wrap.appendChild(el('hr'));
    wrap.appendChild(vrEnabledRow);
    wrap.appendChild(vrZoomRow);
    wrap.appendChild(vrBufferRow);
    wrap.appendChild(el('div', {
      text: L('▼ (verde) = trecere bruscă CONFIRMATĂ (diferență ≥ 35 km/h) între 2 segmente consecutive. ⚠️ (portocaliu) = trecere "tamponată", doar POSIBILĂ, prin cel mult 3 segmente (un segment scurt, ≤ lungimea maximă de mai sus, ascunde o cădere totală de viteză mare). VR apare doar unde, după logica Junction Angle Info (JAI), Waze nu dă nicio instrucțiune (virează / ține / exit).', '▼ (green) = CONFIRMED sudden drop (difference ≥ 35 km/h) between 2 consecutive segments. ⚠️ (orange) = "buffered", only POSSIBLE drop, across at most 3 segments (a short segment, ≤ the maximum length above, hides a large total drop). Drops are shown only where, following the Junction Angle Info (JAI) logic, Waze gives no instruction (turn / keep / exit).'),
      style: 'font-size:11px;color:#888;margin-top:2px;margin-bottom:6px;max-width:320px;',
    }));
    wrap.appendChild(el('div', { text: L('Performanță:', 'Performance:'), style: 'font-weight:600;margin:6px 0 2px;' }));
    wrap.appendChild(delayRow);
    wrap.appendChild(el('div', {
      text: L('Recomandare: nu coborâți pragurile de zoom de mai sus pentru Street/Narrow Street/Parking Lot/Private Road/Off Road sub 17 - la zoom mic sunt oricum mii de segmente mici, ilizibile, și cresc mult timpul de randare.', 'Tip: do not lower the zoom thresholds above for Street/Narrow Street/Parking Lot/Private Road/Off Road below 17 - at low zoom there are thousands of tiny, unreadable segments and rendering gets much slower.'),
      style: 'font-size:11px;color:#888;margin-top:6px;max-width:320px;',
    }));

    // Cerere Paul: info despre "cât consumă" scriptul. Browserul nu
    // expune memoria RAM per-script (vezi comentariul de la
    // `updateMemoryInfo`), deci arătăm ce se poate măsura exact: mărimea
    // reală a setărilor salvate + câte elemente ținem noi în memorie chiar
    // acum. Textul se actualizează live (fără să reconstruim panoul) la
    // fiecare randare - vezi `updateMemoryInfo`.
    wrap.appendChild(el('hr'));
    memoryInfoEl = el('div', { style: 'font-size:11px;color:#888;' });
    wrap.appendChild(memoryInfoEl);
    updateMemoryInfo();

    tabPaneEl.appendChild(wrap);
  }

  // Comutator central pentru `settings.enabled` - folosit de AMBELE locuri
  // de unde poate fi schimbat (checkbox-ul "Activ" din tab-ul de setări ȘI
  // checkbox-ul din panoul "Straturi hartă" > Userscripts, v0.3.21).
  // `source` evită bucla infinită: schimbarea nu se "ecouă" înapoi spre
  // panoul care a declanșat-o (deja e sincron acolo), dar ACTUALIZEAZĂ pe
  // celălalt, ca ambele să arate mereu aceeași stare.
  async function setScriptEnabled(newValue, source) {
    if (settings.enabled === newValue) return;
    settings.enabled = newValue;
    saveSettings();
    performRenderPass();
    if (source !== 'sidebar' && tabPaneEl) {
      // Panoul de setări e deschis și poate arăta o valoare veche - cel mai
      // simplu mod corect de a-l resincroniza e o re-randare completă (ca
      // la orice altă schimbare de setare din acest fișier).
      renderSettingsPanel();
    }
    if (source !== 'layerSwitcher' && sdk.LayerSwitcher && typeof sdk.LayerSwitcher.setLayerCheckboxChecked === 'function') {
      try {
        await sdk.LayerSwitcher.setLayerCheckboxChecked({ name: LAYER_CHECKBOX_NAME, isChecked: newValue });
      } catch (e) {
        // checkbox-ul din Straturi hartă poate să nu existe încă (SDK vechi
        // fără `LayerSwitcher`) - ignorăm, tab-ul de setări rămâne oricum
        // funcțional de unul singur.
      }
    }
  }

  // Înregistrează checkbox-ul "WME RO Color Speeds" în panoul "Straturi
  // hartă" > Userscripts (v0.3.21, cerere Paul) - un al doilea loc, mai
  // rapid de accesat decât tab-ul din sidebar, de unde poate opri/porni
  // scriptul (util, cum a spus el, "pentru când am nevoie de viteză în
  // afișarea WME"). `sdk.LayerSwitcher.addLayerCheckbox` NU acceptă un
  // callback (verificat live, direct în consolă, pe versiunea curentă a
  // SDK-ului) - reacția la click vine separat, prin evenimentul
  // `wme-layer-checkbox-toggled` (`{ name, checked }`), la care ne
  // abonăm mai jos, filtrând după numele checkbox-ului nostru.
  async function registerLayerSwitcherCheckbox() {
    if (!sdk.LayerSwitcher || typeof sdk.LayerSwitcher.addLayerCheckbox !== 'function') {
      console.error(`${SCRIPT_NAME}: sdk.LayerSwitcher indisponibil - checkbox-ul din Straturi hartă nu poate fi adăugat.`);
      return;
    }
    try {
      await sdk.LayerSwitcher.addLayerCheckbox({ name: LAYER_CHECKBOX_NAME, isChecked: settings.enabled });
    } catch (e) {
      console.error(`${SCRIPT_NAME}: nu am putut adăuga checkbox-ul în Straturi hartă.`, e);
      return;
    }
    sdk.Events.on({
      eventName: 'wme-layer-checkbox-toggled',
      eventHandler: (e) => {
        if (!e || e.name !== LAYER_CHECKBOX_NAME) return;
        setScriptEnabled(!!e.checked, 'layerSwitcher');
      },
    });
  }

  function buildSidebarTab() {
    if (!sdk.Sidebar || typeof sdk.Sidebar.registerScriptTab !== 'function') {
      console.error(`${SCRIPT_NAME}: sdk.Sidebar.registerScriptTab indisponibil - nu pot crea tab-ul de setări.`);
      return;
    }
    sdk.Sidebar.registerScriptTab().then(({ tabLabel, tabPane }) => {
      tabLabel.textContent = 'RO Speeds';
      tabPaneEl = tabPane;
      renderSettingsPanel();
    }).catch((e) => console.error(`${SCRIPT_NAME}: nu am putut crea tab-ul de setări.`, e));
  }

  // =======================================================================
  // Bootstrap
  // =======================================================================

  // 0.5.0: evenimentele `wme-data-model-objects-*` NU se declanșează decât
  // pentru modelele urmărite explicit (confirmat live, WME 2.385).
  // 'turns' NU e nume valid (ValidationError, 2.385): schimbările de viraje
  // vin prin `wme-after-edit`.
  const TRACKED_MODELS = ['segments', 'nodes', 'streets'];
  async function trackModels() {
    for (const dataModelName of TRACKED_MODELS) {
      try {
        await sdk.Events.trackDataModelEvents({ dataModelName });
      } catch (e) {
        console.warn(`${SCRIPT_NAME}: trackDataModelEvents('${dataModelName}') a eșuat.`, e);
      }
    }
  }

  async function wireEvents() {
    await trackModels();
    sdk.Events.on({ eventName: 'wme-map-move-end', eventHandler: scheduleSlowRender });
    sdk.Events.on({ eventName: 'wme-map-zoom-changed', eventHandler: scheduleSlowRender });
    sdk.Events.on({
      eventName: 'wme-map-data-loaded',
      eventHandler: () => { clearAddressCache(); scheduleSlowRender(); },
    });
    sdk.Events.on({ eventName: 'wme-selection-changed', eventHandler: scheduleFastRender });
    sdk.Events.on({ eventName: 'wme-after-undo', eventHandler: scheduleFastRender });
    sdk.Events.on({ eventName: 'wme-after-redo-clear', eventHandler: scheduleFastRender });

    // FIX (Paul, testare live): a adăugat un nod / a împărțit un segment -
    // niciunul din evenimentele de mai sus nu se declanșa, deci linia
    // veche (segmentul original, acum scurtat) rămânea desenată neschimbată
    // până la următorul pan/zoom/selecție. Evenimentele de mai jos există
    // în SDK dar NU erau documentate în cod până acum - confirmate live,
    // direct în editorul lui Paul (`sdk.Events.on` nu aruncă eroare pentru
    // ele): se declanșează la orice adăugare/modificare/ștergere de obiect
    // din modelul de date (segmente, noduri, etc.), exact ce lipsea.
    sdk.Events.on({ eventName: 'wme-data-model-objects-added', eventHandler: scheduleFastRender });
    sdk.Events.on({ eventName: 'wme-data-model-objects-changed', eventHandler: scheduleFastRender });
    sdk.Events.on({ eventName: 'wme-data-model-objects-removed', eventHandler: scheduleFastRender });
    sdk.Events.on({ eventName: 'wme-after-edit', eventHandler: scheduleFastRender });

    let viewportEl = null;
    try {
      viewportEl = await sdk.Map.getMapViewportElement();
    } catch (e) {
      // fără element de viewport, etichetele rămân vizibile în timpul unui
      // pan/zoom (mic neajuns cosmetic, nu funcțional)
    }
    if (viewportEl) {
      viewportEl.addEventListener('mousedown', hideLabelsOnInteractionStart, { passive: true });
      viewportEl.addEventListener('wheel', hideLabelsOnInteractionStart, { passive: true });
      viewportEl.addEventListener('touchstart', hideLabelsOnInteractionStart, { passive: true });
    }
  }

  // Mod SDK 'async' (recomandat de WME; modul sync e depreciat și va fi
  // scos). Dacă build-ul nu acceptă `mode`, cade pe obiectul sync (codul
  // folosește `await` peste tot, deci merge și așa).
  function createSdk() {
    try {
      return window.getWmeSdk({ scriptId: SCRIPT_ID, scriptName: SCRIPT_NAME, mode: 'async' });
    } catch (e) {
      return window.getWmeSdk({ scriptId: SCRIPT_ID, scriptName: SCRIPT_NAME });
    }
  }

  async function init() {
    sdk = createSdk();
    // `State.isReady()` e Promise în modul async (mereu truthy): se așteaptă.
    // (`Events.waitForWmeReady()` dă eroare în 2.385 - nu se folosește.)
    let ready = false;
    try { ready = !!(await sdk.State.isReady()); } catch (e) { ready = false; }
    if (!ready) await sdk.Events.once({ eventName: 'wme-ready' });

    loadSettings();
    buildSidebarTab();
    await registerLayerSwitcherCheckbox();
    await wireEvents();
    scheduleFastRender();

    console.log(`${SCRIPT_NAME} v${SCRIPT_VERSION}: pornit.`);
  }

  function bootstrap() {
    if (!window.SDK_INITIALIZED) {
      console.error(`${SCRIPT_NAME}: window.SDK_INITIALIZED indisponibil - scriptul nu poate porni.`);
      return;
    }
    window.SDK_INITIALIZED.then(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
