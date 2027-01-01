/* Woodshed Harmony Lab — Chord Movement Map, Circle of 5ths & Real-Time Fretboard Bridge */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

  // Circle of 5ths clockwise order (major key + relative minor)
  const COF_KEYS = [
    { label: "C", pc: 0, flat: false, relMinor: "Am", relPc: 9 },
    { label: "G", pc: 7, flat: false, relMinor: "Em", relPc: 4 },
    { label: "D", pc: 2, flat: false, relMinor: "Bm", relPc: 11 },
    { label: "A", pc: 9, flat: false, relMinor: "F#m", relPc: 6 },
    { label: "E", pc: 4, flat: false, relMinor: "C#m", relPc: 1 },
    { label: "B", pc: 11, flat: false, relMinor: "G#m", relPc: 8 },
    { label: "F#", pc: 6, flat: false, relMinor: "D#m", relPc: 3 },
    { label: "Db", pc: 1, flat: true, relMinor: "Bbm", relPc: 10 },
    { label: "Ab", pc: 8, flat: true, relMinor: "Fm", relPc: 5 },
    { label: "Eb", pc: 3, flat: true, relMinor: "Cm", relPc: 0 },
    { label: "Bb", pc: 10, flat: true, relMinor: "Gm", relPc: 7 },
    { label: "F", pc: 5, flat: true, relMinor: "Dm", relPc: 2 },
  ];

  const CHORD_SPECS = {
    maj: { suffix: "", intervals: [0, 4, 7], degs: ["R", "3", "5"] },
    min: { suffix: "m", intervals: [0, 3, 7], degs: ["R", "b3", "5"] },
    dim: { suffix: "°", intervals: [0, 3, 6], degs: ["R", "b3", "b5"] },
    maj7: { suffix: "maj7", intervals: [0, 4, 7, 11], degs: ["R", "3", "5", "7"] },
    m7: { suffix: "m7", intervals: [0, 3, 7, 10], degs: ["R", "b3", "5", "b7"] },
    "7": { suffix: "7", intervals: [0, 4, 7, 10], degs: ["R", "3", "5", "b7"] },
    m7b5: { suffix: "ø7", intervals: [0, 3, 6, 10], degs: ["R", "b3", "b5", "b7"] },
  };

  const SCALES = {
    major: {
      name: "Major",
      intervals: [0, 2, 4, 5, 7, 9, 11],
      degLabels: ["1", "2", "3", "4", "5", "6", "7"],
      pentIdx: [0, 1, 2, 4, 5],
      triads: ["maj", "min", "min", "maj", "maj", "min", "dim"],
      sevenths: ["maj7", "m7", "m7", "maj7", "7", "m7", "m7b5"],
      romans: ["I", "ii", "iii", "IV", "V", "vi", "vii°"],
      zones: { tonic: [0, 5, 2], predom: [3, 1], dom: [4, 6] },
    },
    minor: {
      name: "Minor",
      intervals: [0, 2, 3, 5, 7, 8, 10],
      degLabels: ["1", "2", "b3", "4", "5", "b6", "b7"],
      pentIdx: [0, 2, 3, 4, 6],
      triads: ["min", "dim", "maj", "min", "min", "maj", "maj"],
      sevenths: ["m7", "m7b5", "maj7", "m7", "m7", "maj7", "7"],
      romans: ["i", "ii°", "bIII", "iv", "v", "bVI", "bVII"],
      zones: { tonic: [0, 2, 5], predom: [3, 1], dom: [4, 6] },
    },
    dorian: {
      name: "Dorian",
      intervals: [0, 2, 3, 5, 7, 9, 10],
      degLabels: ["1", "2", "b3", "4", "5", "6", "b7"],
      pentIdx: [0, 2, 3, 4, 6],
      triads: ["min", "min", "maj", "maj", "min", "dim", "maj"],
      sevenths: ["m7", "m7", "maj7", "7", "m7", "m7b5", "maj7"],
      romans: ["i", "ii", "bIII", "IV", "v", "vi°", "bVII"],
      zones: { tonic: [0, 2], predom: [3, 1, 5], dom: [6, 4] },
    },
    mixolydian: {
      name: "Mixolydian",
      intervals: [0, 2, 4, 5, 7, 9, 10],
      degLabels: ["1", "2", "3", "4", "5", "6", "b7"],
      pentIdx: [0, 1, 2, 4, 5],
      triads: ["maj", "min", "dim", "maj", "min", "min", "maj"],
      sevenths: ["7", "m7", "m7b5", "maj7", "m7", "m7", "maj7"],
      romans: ["I", "ii", "iii°", "IV", "v", "vi", "bVII"],
      zones: { tonic: [0, 5], predom: [3, 1], dom: [6, 4, 2] },
    },
  };

  // Standard guitar tuning (high e top row -> low E bottom row)
  const STRINGS = [
    { name: "e", midi: 64 },
    { name: "B", midi: 59 },
    { name: "G", midi: 55 },
    { name: "D", midi: 50 },
    { name: "A", midi: 45 },
    { name: "E", midi: 40 },
  ];

  const PROG_PRESETS = {
    pop: [
      { kind: "diatonic", deg: 0 },
      { kind: "diatonic", deg: 4 },
      { kind: "diatonic", deg: 5 },
      { kind: "diatonic", deg: 3 },
    ],
    classic: [
      { kind: "diatonic", deg: 0 },
      { kind: "diatonic", deg: 3 },
      { kind: "diatonic", deg: 4 },
      { kind: "diatonic", deg: 0 },
    ],
    jazz: [
      { kind: "diatonic", deg: 1 },
      { kind: "diatonic", deg: 4 },
      { kind: "diatonic", deg: 0 },
      { kind: "diatonic", deg: 5 },
    ],
    axis: [
      { kind: "diatonic", deg: 5 },
      { kind: "diatonic", deg: 3 },
      { kind: "diatonic", deg: 0 },
      { kind: "diatonic", deg: 4 },
    ],
    mixo: [
      { kind: "diatonic", deg: 0 },
      { kind: "borrowed", id: "bVII" },
      { kind: "diatonic", deg: 3 },
      { kind: "diatonic", deg: 0 },
    ],
    plagal: [
      { kind: "diatonic", deg: 0 },
      { kind: "diatonic", deg: 3 },
      { kind: "borrowed", id: "iv" },
      { kind: "diatonic", deg: 0 },
    ],
    "sec-dom": [
      { kind: "diatonic", deg: 0 },
      { kind: "borrowed", id: "V/V" },
      { kind: "diatonic", deg: 4 },
      { kind: "diatonic", deg: 0 },
    ],
  };

  const state = {
    subView: "map", // 'map' | 'circle' | 'fretboard'
    keyLabel: "C",
    scaleId: "major",
    use7ths: false,
    showSpicy: false,
    showCofArrows: true,
    fbLabelMode: "notes", // 'notes' | 'degrees'
    fbScaleMode: "full", // 'full' | 'pent'
    fbBox: "all", // 'all' | '0-4' | '4-8' | '7-11' | '9-15'
    fbSpotlight: "all", // 'all' | '1string' | '2string' | 'diagonal'
    fbTwoStrPair: "ad", // 'ea' | 'ad' | 'dg' | 'gb' | 'be'
    bpm: 92,
    activeChord: null,
    prevChord: null,
    progression: [],
    isPlaying: false,
    loopStepIdx: 0,
    beatIndex: 0,
    nextBeatTime: 0,
  };

  let schedHandle = null;
  let uiHandles = [];

  function getKeyObj() {
    return COF_KEYS.find((k) => k.label === state.keyLabel) || COF_KEYS[0];
  }

  function useFlats() {
    const k = getKeyObj();
    if (k.flat) return true;
    if ((state.scaleId === "minor" || state.scaleId === "dorian") && (k.pc === 0 || k.pc === 2 || k.pc === 7)) {
      return true;
    }
    return false;
  }

  function pcName(pc) {
    const n = ((pc % 12) + 12) % 12;
    return useFlats() ? FLAT_NAMES[n] : SHARP_NAMES[n];
  }

  function buildChordObj(rootPc, quality, roman, funcLabel, keyId) {
    const spec = CHORD_SPECS[quality] || CHORD_SPECS.maj;
    const pcs = spec.intervals.map((iv) => (rootPc + iv) % 12);
    const noteNames = pcs.map((p) => pcName(p));
    const rootMidi = 48 + rootPc;
    const voicing = spec.intervals.map((iv) => rootMidi + 12 + iv);
    const bassMidi = rootMidi - (rootPc >= 7 ? 24 : 12);
    return {
      keyId,
      rootPc,
      quality,
      roman,
      funcLabel,
      name: pcName(rootPc) + spec.suffix,
      pcs,
      degs: spec.degs,
      noteNames,
      voicing,
      bassMidi,
    };
  }

  function getDiatonicChords() {
    const key = getKeyObj();
    const sc = SCALES[state.scaleId];
    return sc.intervals.map((iv, idx) => {
      const rootPc = (key.pc + iv) % 12;
      const q = state.use7ths ? sc.sevenths[idx] : sc.triads[idx];
      let func = "Home";
      if (sc.zones.predom.includes(idx)) func = "Motion";
      else if (sc.zones.dom.includes(idx)) func = "Tension";
      return buildChordObj(rootPc, q, sc.romans[idx], func, "d-" + idx);
    });
  }

  function getBorrowedChords() {
    const key = getKeyObj();
    const isMinorLike = state.scaleId === "minor" || state.scaleId === "dorian";
    if (isMinorLike) {
      return [
        buildChordObj((key.pc + 7) % 12, state.use7ths ? "7" : "maj", "V", "Borrowed Dom", "b-V"),
        buildChordObj((key.pc + 5) % 12, state.use7ths ? "7" : "maj", "IV", "Dorian Lift", "b-IV"),
        buildChordObj((key.pc + 1) % 12, "maj", "bII", "Neapolitan", "b-bII"),
        buildChordObj(key.pc, "maj", "I", "Picardy", "b-I"),
      ];
    }
    return [
      buildChordObj((key.pc + 2) % 12, state.use7ths ? "7" : "maj", "V/V", "→ V Pull", "b-V/V"),
      buildChordObj((key.pc + 4) % 12, state.use7ths ? "7" : "maj", "V/vi", "→ vi Pull", "b-V/vi"),
      buildChordObj((key.pc + 10) % 12, "maj", "bVII", "Modal Rock", "b-bVII"),
      buildChordObj((key.pc + 5) % 12, state.use7ths ? "m7" : "min", "iv", "Minor Plagal", "b-iv"),
    ];
  }

  function resolveRef(ref) {
    const diat = getDiatonicChords();
    if (ref.kind === "diatonic") {
      return diat[ref.deg % diat.length];
    }
    const borrowed = getBorrowedChords();
    const match = borrowed.find((b) => b.roman === ref.id);
    if (match) return match;
    // Fallback if preset uses a borrowed chord not in minor list
    const key = getKeyObj();
    if (ref.id === "bVII") return buildChordObj((key.pc + 10) % 12, "maj", "bVII", "Modal", "b-bVII");
    if (ref.id === "iv") return buildChordObj((key.pc + 5) % 12, "min", "iv", "Minor Plagal", "b-iv");
    if (ref.id === "V/V") return buildChordObj((key.pc + 2) % 12, "7", "V/V", "→ V Pull", "b-V/V");
    return diat[0];
  }

  function auditionChord(chord, durSec = 1.25) {
    const A = W.audio;
    A.ensureAudio();
    const t = A.getTime() + 0.01;
    A.playBass(t, chord.bassMidi, durSec * 0.9, 0.7);
    A.playChord(t, chord.voicing, durSec, 0.72);
  }

  function selectChord(chord, playAudio = true) {
    if (state.activeChord && state.activeChord.name !== chord.name) {
      state.prevChord = state.activeChord;
    }
    state.activeChord = chord;
    if (playAudio) auditionChord(chord);
    renderAll();
  }

  function addChordToProg(chord) {
    if (state.progression.length >= 12) return;
    state.progression.push(Object.assign({}, chord));
    renderProgBar();
  }

  function loadPresetProgression(presetKey) {
    const refs = PROG_PRESETS[presetKey] || PROG_PRESETS.pop;
    state.progression = refs.map((r) => resolveRef(r));
    state.loopStepIdx = 0;
    if (state.progression.length) {
      state.activeChord = state.progression[0];
      state.prevChord = null;
    }
    renderAll();
  }

  // ---------- Render: Header & Progression Bar ----------
  function renderHeader() {
    const key = getKeyObj();
    const sc = SCALES[state.scaleId];
    document.getElementById("hmKeyBadge").textContent = key.label + " " + sc.name;
    const ac = state.activeChord || getDiatonicChords()[0];
    document.getElementById("hmActiveChordBadge").textContent = ac.roman + " · " + ac.name;

    const droneBtn = document.getElementById("hmDroneBtn");
    const on = W.audio && W.audio.isDroneOn && W.audio.isDroneOn();
    droneBtn.classList.toggle("active", on);
    droneBtn.textContent = on ? "● Drone On" : "◎ Drone";
  }

  function renderProgBar(activeBeat = -1) {
    const wrap = document.getElementById("hmProgPills");
    wrap.innerHTML = "";

    state.progression.forEach((ch, idx) => {
      const pill = document.createElement("div");
      pill.className = "hm-prog-pill" + (idx === state.loopStepIdx && state.isPlaying ? " active" : "");
      pill.innerHTML =
        '<span class="pp-rom">' + ch.roman + "</span><span>" + ch.name + "</span>";
      pill.addEventListener("click", () => {
        state.loopStepIdx = idx;
        if (state.isPlaying) state.beatIndex = idx * 4;
        selectChord(ch, true);
      });

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "pp-rm";
      rm.textContent = "×";
      rm.title = "Remove";
      rm.addEventListener("click", (e) => {
        e.stopPropagation();
        state.progression.splice(idx, 1);
        if (state.loopStepIdx >= state.progression.length) state.loopStepIdx = 0;
        if (!state.progression.length && state.isPlaying) stop();
        renderProgBar();
      });
      pill.appendChild(rm);
      wrap.appendChild(pill);
    });

    document.querySelectorAll("#hmBeatDots .beat-dot").forEach((d, i) => {
      const lit = state.isPlaying && i === activeBeat;
      d.classList.toggle("lit", lit);
      d.classList.toggle("one", lit && i === 0);
    });
  }

  // ---------- View A: Chord Movement Map ----------
  function makeChordTile(ch) {
    const active = state.activeChord && state.activeChord.name === ch.name && state.activeChord.roman === ch.roman;
    const tile = document.createElement("div");
    tile.className = "hm-chord-tile" + (active ? " active" : "");
    tile.setAttribute("role", "button");
    tile.setAttribute("tabindex", "0");

    tile.innerHTML =
      '<div class="hm-ct-left">' +
      '<span class="hm-ct-rom">' + ch.roman + "</span>" +
      '<span class="hm-ct-name">' + ch.name + "</span>" +
      "</div>" +
      '<div class="hm-ct-right">' +
      '<span class="hm-ct-notes">' + ch.noteNames.join("·") + "</span>" +
      '<button type="button" class="hm-ct-add" title="Add to loop">+</button>' +
      "</div>";

    tile.addEventListener("click", () => selectChord(ch, true));
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectChord(ch, true);
      }
    });
    tile.querySelector(".hm-ct-add").addEventListener("click", (e) => {
      e.stopPropagation();
      addChordToProg(ch);
      auditionChord(ch, 0.7);
    });
    return tile;
  }

  function renderMovementStrip() {
    const strip = document.getElementById("hmMoveStrip");
    const cur = state.activeChord || getDiatonicChords()[0];
    const prev = state.prevChord;

    if (!prev || prev.name === cur.name) {
      strip.innerHTML =
        '<span class="hm-move-chip pair">' + cur.roman + " · " + cur.name + "</span>" +
        '<span class="hm-move-chip">' + cur.funcLabel + "</span>" +
        '<span class="hm-move-chip shared">Tones: ' + cur.noteNames.join(" – ") + "</span>";
      return;
    }

    const shared = cur.pcs.filter((p) => prev.pcs.includes(p)).map((p) => pcName(p));
    const pulls = [];
    prev.pcs.forEach((pA) => {
      cur.pcs.forEach((pB) => {
        const diff = (pB - pA + 12) % 12;
        if (diff === 1 || diff === 11) {
          pulls.push(pcName(pA) + " → " + pcName(pB));
        }
      });
    });

    const uniquePulls = Array.from(new Set(pulls)).slice(0, 2);
    let html =
      '<span class="hm-move-chip pair">' +
      prev.name + " (" + prev.roman + ") → " + cur.name + " (" + cur.roman + ")" +
      "</span>" +
      '<span class="hm-move-chip">' + prev.funcLabel + " → " + cur.funcLabel + "</span>";

    if (shared.length) {
      html += '<span class="hm-move-chip shared">Shared: ' + shared.join(", ") + "</span>";
    }
    if (uniquePulls.length) {
      html += '<span class="hm-move-chip pull">½-Step Pull: ' + uniquePulls.join(" · ") + "</span>";
    }
    strip.innerHTML = html;
  }

  function renderChordMap() {
    const sc = SCALES[state.scaleId];
    const diat = getDiatonicChords();

    const fillZone = (id, indices) => {
      const el = document.getElementById(id);
      el.innerHTML = "";
      indices.forEach((i) => el.appendChild(makeChordTile(diat[i])));
    };

    fillZone("hmZoneTonic", sc.zones.tonic);
    fillZone("hmZonePredom", sc.zones.predom);
    fillZone("hmZoneDom", sc.zones.dom);

    const bWrap = document.getElementById("hmBorrowedWrap");
    bWrap.style.display = state.showSpicy ? "block" : "none";
    if (state.showSpicy) {
      const bEl = document.getElementById("hmZoneBorrowed");
      bEl.innerHTML = "";
      getBorrowedChords().forEach((ch) => bEl.appendChild(makeChordTile(ch)));
    }

    renderMovementStrip();
  }

  // ---------- View B: Interactive SVG Circle of Fifths ----------
  function polar(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function wedgePath(cx, cy, rIn, rOut, a0, a1) {
    const p1 = polar(cx, cy, rOut, a0);
    const p2 = polar(cx, cy, rOut, a1);
    const p3 = polar(cx, cy, rIn, a1);
    const p4 = polar(cx, cy, rIn, a0);
    return (
      "M " + p1.x.toFixed(1) + " " + p1.y.toFixed(1) +
      " A " + rOut + " " + rOut + " 0 0 1 " + p2.x.toFixed(1) + " " + p2.y.toFixed(1) +
      " L " + p3.x.toFixed(1) + " " + p3.y.toFixed(1) +
      " A " + rIn + " " + rIn + " 0 0 0 " + p4.x.toFixed(1) + " " + p4.y.toFixed(1) + " Z"
    );
  }

  function renderCircle() {
    const stage = document.getElementById("hmCircleStage");
    const keyIdx = COF_KEYS.findIndex((k) => k.label === state.keyLabel);
    const kIdx = keyIdx >= 0 ? keyIdx : 0;
    const ac = state.activeChord || getDiatonicChords()[0];

    // Neighbor indices in Circle of 5ths for the active major key
    const ivIdx = (kIdx + 11) % 12;
    const vIdx = (kIdx + 1) % 12;

    const cx = 210;
    const cy = 210;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 420 420");
    svg.setAttribute("class", "hm-circle-svg");

    // Arrowhead marker for falling-5ths pull
    const defs = document.createElementNS(ns, "defs");
    defs.innerHTML =
      '<marker id="cofArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M 1 1 L 9 5 L 1 9 z" fill="#c94638"/></marker>';
    svg.appendChild(defs);

    const makeSlice = (idx, isInner) => {
      const a0 = idx * 30 - 15;
      const a1 = idx * 30 + 15;
      const rIn = isInner ? 74 : 132;
      const rOut = isInner ? 132 : 196;
      const item = COF_KEYS[idx];
      const chordPc = isInner ? item.relPc : item.pc;
      const chordQ = isInner ? "min" : "maj";
      const chordName = isInner ? item.relMinor : item.label;

      let fill = isInner ? "#f5efe1" : "#fffdf8";
      let romanTag = "";
      let funcLabel = "Outside";

      if (!isInner) {
        if (idx === kIdx) { fill = "#a8ddb5"; romanTag = "I"; funcLabel = "Home"; }
        else if (idx === ivIdx) { fill = "#a9cbe8"; romanTag = "IV"; funcLabel = "Motion"; }
        else if (idx === vIdx) { fill = "#ffb07c"; romanTag = "V"; funcLabel = "Tension"; }
      } else {
        if (idx === kIdx) { fill = "#c5e8cd"; romanTag = "vi"; funcLabel = "Home"; }
        else if (idx === ivIdx) { fill = "#c4ddf2"; romanTag = "ii"; funcLabel = "Motion"; }
        else if (idx === vIdx) { fill = "#d6efdb"; romanTag = "iii"; funcLabel = "Home"; }
      }

      const isSelected = ac && ac.rootPc === chordPc && ((isInner && ac.quality.startsWith("m") && ac.quality !== "maj" && ac.quality !== "maj7") || (!isInner && (ac.quality === "maj" || ac.quality === "maj7" || ac.quality === "7")));

      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", wedgePath(cx, cy, rIn, rOut, a0, a1));
      path.setAttribute("fill", isSelected ? "#ffd859" : fill);
      path.setAttribute("stroke", "#22201d");
      path.setAttribute("stroke-width", isSelected ? "3.2" : "1.8");
      path.setAttribute("class", "cof-wedge");

      path.addEventListener("click", () => {
        const ch = buildChordObj(chordPc, chordQ, romanTag || "—", funcLabel, "cof-" + chordName);
        selectChord(ch, true);
      });
      path.addEventListener("dblclick", () => {
        state.keyLabel = item.label;
        document.getElementById("hmKeySelect").value = item.label;
        syncKeyChange();
      });

      svg.appendChild(path);

      const mid = polar(cx, cy, (rIn + rOut) / 2, idx * 30);
      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", mid.x.toFixed(1));
      txt.setAttribute("y", (mid.y - (romanTag ? 5 : 0)).toFixed(1));
      txt.setAttribute("font-size", isInner ? "13" : "16");
      txt.setAttribute("class", "cof-label");
      txt.textContent = chordName;
      svg.appendChild(txt);

      if (romanTag) {
        const sub = document.createElementNS(ns, "text");
        sub.setAttribute("x", mid.x.toFixed(1));
        sub.setAttribute("y", (mid.y + 11).toFixed(1));
        sub.setAttribute("class", "cof-sub");
        sub.textContent = romanTag;
        svg.appendChild(sub);
      }
    };

    for (let i = 0; i < 12; i++) {
      makeSlice(i, false);
      makeSlice(i, true);
    }

    // Center hub showing key name
    const hub = document.createElementNS(ns, "circle");
    hub.setAttribute("cx", cx);
    hub.setAttribute("cy", cy);
    hub.setAttribute("r", "70");
    hub.setAttribute("fill", "#fbf6ec");
    hub.setAttribute("stroke", "#22201d");
    hub.setAttribute("stroke-width", "2.2");
    svg.appendChild(hub);

    const hubTitle = document.createElementNS(ns, "text");
    hubTitle.setAttribute("x", cx);
    hubTitle.setAttribute("y", cy - 7);
    hubTitle.setAttribute("font-size", "22");
    hubTitle.setAttribute("class", "cof-label");
    hubTitle.textContent = state.keyLabel;
    svg.appendChild(hubTitle);

    const hubSub = document.createElementNS(ns, "text");
    hubSub.setAttribute("x", cx);
    hubSub.setAttribute("y", cy + 15);
    hubSub.setAttribute("class", "cof-sub");
    hubSub.textContent = SCALES[state.scaleId].name.toUpperCase();
    svg.appendChild(hubSub);

    // Optional counter-clockwise 5ths pull arc (V -> I)
    if (state.showCofArrows) {
      const startDeg = vIdx * 30;
      const endDeg = kIdx * 30;
      const pStart = polar(cx, cy, 206, startDeg);
      const pEnd = polar(cx, cy, 206, endDeg);
      const arc = document.createElementNS(ns, "path");
      arc.setAttribute(
        "d",
        "M " + pStart.x.toFixed(1) + " " + pStart.y.toFixed(1) +
        " A 206 206 0 0 0 " + pEnd.x.toFixed(1) + " " + pEnd.y.toFixed(1),
      );
      arc.setAttribute("fill", "none");
      arc.setAttribute("stroke", "#c94638");
      arc.setAttribute("stroke-width", "3");
      arc.setAttribute("stroke-dasharray", "6 4");
      arc.setAttribute("marker-end", "url(#cofArrow)");
      svg.appendChild(arc);
    }

    stage.innerHTML = "";
    stage.appendChild(svg);

    // Update right-hand Inspector card
    document.getElementById("hmCircRoman").textContent = ac.roman;
    document.getElementById("hmCircFunc").textContent = ac.funcLabel;
    document.getElementById("hmCircName").textContent = ac.name;
    const notesWrap = document.getElementById("hmCircNotes");
    notesWrap.innerHTML = "";
    ac.noteNames.forEach((n, i) => {
      const sp = document.createElement("span");
      sp.className = "hm-note-pill" + (i === 0 ? " is-root" : "");
      sp.textContent = ac.degs[i] + ": " + n;
      notesWrap.appendChild(sp);
    });
  }

  // ---------- View C: Fretboard & Melody Bridge ----------
  function renderFretboard() {
    const key = getKeyObj();
    const sc = SCALES[state.scaleId];
    const ac = state.activeChord || getDiatonicChords()[0];

    const fullScalePcs = sc.intervals.map((iv) => (key.pc + iv) % 12);
    const pentScalePcs = sc.pentIdx.map((i) => (key.pc + sc.intervals[i]) % 12);
    const activeScalePcs = state.fbScaleMode === "pent" ? pentScalePcs : fullScalePcs;

    // 1. Scale Degree Ribbon (1..7)
    const ribbon = document.getElementById("hmScaleRibbon");
    ribbon.innerHTML = "";
    sc.intervals.forEach((iv, idx) => {
      const pc = (key.pc + iv) % 12;
      const ctIdx = ac.pcs.indexOf(pc);
      const isRoot = pc === ac.rootPc;
      const isCT = ctIdx >= 0;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hm-deg-btn" + (isRoot ? " is-root" : isCT ? " is-ct" : "");
      btn.innerHTML =
        '<span class="deg-num">' + sc.degLabels[idx] + "</span>" +
        '<span class="deg-note">' + pcName(pc) + "</span>" +
        '<span class="deg-role">' + (isCT ? ac.degs[ctIdx] : "scale") + "</span>";
      const midi = 60 + key.pc + iv - (key.pc >= 7 ? 12 : 0);
      btn.addEventListener("click", () => {
        W.audio.ensureAudio();
        W.audio.playLeadNote(W.audio.getTime() + 0.005, midi, 0.9, 0.92);
      });
      ribbon.appendChild(btn);
    });

    // 2. Interactive SVG Guitar Fretboard (Frets 0..17)
    const container = document.getElementById("hmFretboard");
    const ns = "http://www.w3.org/2000/svg";
    const W_SVG = 1040;
    const H_SVG = 228;
    const padL = 44;
    const padR = 18;
    const padT = 24;
    const padB = 30;
    const numFrets = 17;
    const nutX = padL + 36;
    const fretW = (W_SVG - nutX - padR) / numFrets;
    const strGap = (H_SVG - padT - padB) / (STRINGS.length - 1);

    // Dynamic 2-string box calculator for any key (STRINGS: 0=e, 1=B, 2=G, 3=D, 4=A, 5=E)
    function rootFretOnString(sIdx, rootPc, minFret) {
      let f = (rootPc - (STRINGS[sIdx].midi % 12) + 12) % 12;
      if (f < minFret) f += 12;
      return f;
    }
    function buildTwoStrBox(pairId, lowS, highS, bShift, preferHigh) {
      let rf = rootFretOnString(lowS, key.pc, 1);
      if (preferHigh && rf <= 1 && rf + 12 + 4 + bShift <= numFrets) rf += 12;
      if (rf + 4 + bShift > numFrets && rf >= 12) rf -= 12;
      return {
        id: pairId,
        lowS,
        highS,
        rootFret: rf,
        bShift,
        lowMin: rf,
        lowMax: Math.min(numFrets, rf + 4),
        highMin: rf + bShift,
        highMax: Math.min(numFrets, rf + 4 + bShift),
      };
    }
    const TWO_STR_BOXES = {
      ea: buildTwoStrBox("ea", 5, 4, 0, false),
      ad: buildTwoStrBox("ad", 4, 3, 0, false),
      dg: buildTwoStrBox("dg", 3, 2, 0, false),
      gb: buildTwoStrBox("gb", 2, 1, 1, false),
      be: buildTwoStrBox("be", 1, 0, 0, true),
    };
    const activeTwoStr = TWO_STR_BOXES[state.fbTwoStrPair] || TWO_STR_BOXES.ad;
    const diagBoxes = [TWO_STR_BOXES.ea, TWO_STR_BOXES.dg, TWO_STR_BOXES.be];
    const aStringRoot = rootFretOnString(4, key.pc, 1);

    // Sync 2-string selector bar visibility & hint text
    const twoStrBar = document.getElementById("hmTwoStrBar");
    const twoStrHint = document.getElementById("hmTwoStrHint");
    if (twoStrBar) {
      twoStrBar.style.display = state.fbSpotlight === "2string" ? "flex" : "none";
    }
    if (twoStrHint && state.fbSpotlight === "2string") {
      const b = activeTwoStr;
      const lowName = STRINGS[b.lowS].name;
      const highName = STRINGS[b.highS].name;
      const lf = `${b.lowMin}–${b.lowMin + 2}–${b.lowMax}`;
      const hf = `${b.highMin}–${b.highMin + 2}–${b.highMax}`;
      if (b.bShift) {
        twoStrHint.textContent = `⚠️ B-String +1 Shift! ${lowName}: ${lf} → ${highName}: ${hf} (7th at ${lowName} fret ${Math.max(0, b.rootFret - 1)})`;
      } else {
        twoStrHint.textContent = `${key.label} · ${lowName}+${highName}: ${lf} / ${hf} · 7th = 1 fret behind root (${lowName} fret ${Math.max(0, b.rootFret - 1)})`;
      }
    }

    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W_SVG + " " + H_SVG);
    svg.setAttribute("class", "fb-svg");

    // Warm fretboard wood tint
    const board = document.createElementNS(ns, "rect");
    board.setAttribute("x", nutX);
    board.setAttribute("y", padT - 8);
    board.setAttribute("width", W_SVG - nutX - padR);
    board.setAttribute("height", H_SVG - padT - padB + 16);
    board.setAttribute("rx", "6");
    board.setAttribute("fill", "#faf2e1");
    board.setAttribute("stroke", "#22201d");
    board.setAttribute("stroke-width", "1.8");
    svg.appendChild(board);

    // Optional Box Spotlight shading (when fbSpotlight === 'all')
    let boxMin = 0;
    let boxMax = numFrets;
    if (state.fbSpotlight === "all" && state.fbBox !== "all") {
      const parts = state.fbBox.split("-").map((n) => parseInt(n, 10));
      boxMin = parts[0];
      boxMax = parts[1];
      const bx0 = boxMin === 0 ? nutX - 34 : nutX + (boxMin - 1) * fretW;
      const bx1 = nutX + boxMax * fretW;
      const spot = document.createElementNS(ns, "rect");
      spot.setAttribute("x", bx0);
      spot.setAttribute("y", padT - 11);
      spot.setAttribute("width", bx1 - bx0);
      spot.setAttribute("height", H_SVG - padT - padB + 22);
      spot.setAttribute("rx", "8");
      spot.setAttribute("fill", "rgba(255, 216, 89, 0.28)");
      spot.setAttribute("stroke", "#e8722c");
      spot.setAttribute("stroke-width", "2");
      spot.setAttribute("stroke-dasharray", "6 4");
      svg.appendChild(spot);
    }

    // Helper to draw a crisp 2-string rectangle (with B-string +1 visual indicator)
    function drawTwoStrRect(b, showBadge) {
      const yTop = padT + b.highS * strGap - 15;
      const yBot = padT + b.lowS * strGap + 15;
      const xLeft = nutX + (Math.min(b.lowMin, b.highMin) - 1) * fretW + 3;
      const xRight = nutX + Math.max(b.lowMax, b.highMax) * fretW - 3;
      const r = document.createElementNS(ns, "rect");
      r.setAttribute("x", xLeft);
      r.setAttribute("y", yTop);
      r.setAttribute("width", Math.max(24, xRight - xLeft));
      r.setAttribute("height", yBot - yTop);
      r.setAttribute("rx", "9");
      r.setAttribute("fill", "rgba(232, 104, 90, 0.14)");
      r.setAttribute("stroke", "#e8685a");
      r.setAttribute("stroke-width", "2.6");
      svg.appendChild(r);

      if (showBadge && b.bShift) {
        const bx = nutX + (b.highMin - 0.5) * fretW;
        const by = yTop - 5;
        const tag = document.createElementNS(ns, "text");
        tag.setAttribute("x", bx + 26);
        tag.setAttribute("y", by);
        tag.setAttribute("text-anchor", "middle");
        tag.setAttribute("font-family", "Space Mono, monospace");
        tag.setAttribute("font-size", "10");
        tag.setAttribute("font-weight", "700");
        tag.setAttribute("fill", "#d64538");
        tag.textContent = "B +1 FRET →";
        svg.appendChild(tag);
      }
    }

    if (state.fbSpotlight === "1string") {
      const yA = padT + 4 * strGap;
      const x0 = nutX + (aStringRoot - 1) * fretW + 2;
      const x1 = nutX + Math.min(numFrets, aStringRoot + 12) * fretW - 2;
      const strip = document.createElementNS(ns, "rect");
      strip.setAttribute("x", x0);
      strip.setAttribute("y", yA - 16);
      strip.setAttribute("width", Math.max(40, x1 - x0));
      strip.setAttribute("height", 32);
      strip.setAttribute("rx", "10");
      strip.setAttribute("fill", "rgba(255, 216, 89, 0.30)");
      strip.setAttribute("stroke", "#e8722c");
      strip.setAttribute("stroke-width", "2.2");
      strip.setAttribute("stroke-dasharray", "6 4");
      svg.appendChild(strip);
    } else if (state.fbSpotlight === "2string") {
      drawTwoStrRect(activeTwoStr, true);
    } else if (state.fbSpotlight === "diagonal") {
      diagBoxes.forEach((b) => drawTwoStrRect(b, false));
      // Diagonal connector lines between octaves
      for (let i = 0; i < diagBoxes.length - 1; i++) {
        const a = diagBoxes[i];
        const b = diagBoxes[i + 1];
        const x1 = nutX + (a.highMax - 0.5) * fretW;
        const y1 = padT + a.highS * strGap;
        const x2 = nutX + (b.lowMin - 0.5) * fretW;
        const y2 = padT + b.lowS * strGap;
        const conn = document.createElementNS(ns, "line");
        conn.setAttribute("x1", x1);
        conn.setAttribute("y1", y1);
        conn.setAttribute("x2", x2);
        conn.setAttribute("y2", y2);
        conn.setAttribute("stroke", "#e8685a");
        conn.setAttribute("stroke-width", "2.2");
        conn.setAttribute("stroke-dasharray", "5 4");
        svg.appendChild(conn);
      }
    }

    // Fret inlay dots (3, 5, 7, 9, 12, 15, 17)
    [3, 5, 7, 9, 12, 15, 17].forEach((f) => {
      const fx = nutX + (f - 0.5) * fretW;
      const midY = padT + ((STRINGS.length - 1) * strGap) / 2;
      const ys = f === 12 ? [midY - strGap, midY + strGap] : [midY];
      ys.forEach((y) => {
        const c = document.createElementNS(ns, "circle");
        c.setAttribute("cx", fx);
        c.setAttribute("cy", y);
        c.setAttribute("r", "4.5");
        c.setAttribute("fill", "#dfd3bc");
        svg.appendChild(c);
      });
    });

    // Nut & fret wires + fret numbers
    for (let f = 0; f <= numFrets; f++) {
      const x = nutX + f * fretW;
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", x);
      line.setAttribute("y1", padT - 8);
      line.setAttribute("x2", x);
      line.setAttribute("y2", H_SVG - padB + 8);
      line.setAttribute("stroke", "#22201d");
      line.setAttribute("stroke-width", f === 0 ? "5" : "1.5");
      line.setAttribute("opacity", f === 0 ? "1" : "0.45");
      svg.appendChild(line);

      if (f > 0) {
        const lbl = document.createElementNS(ns, "text");
        lbl.setAttribute("x", nutX + (f - 0.5) * fretW);
        lbl.setAttribute("y", H_SVG - 7);
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("font-family", "Space Mono, monospace");
        lbl.setAttribute("font-size", "10");
        lbl.setAttribute("font-weight", [3, 5, 7, 9, 12, 15, 17].includes(f) ? "700" : "400");
        lbl.setAttribute("fill", [3, 5, 7, 9, 12, 15, 17].includes(f) ? "#22201d" : "#766e61");
        lbl.textContent = String(f);
        svg.appendChild(lbl);
      }
    }

    // Strings & tuning labels
    STRINGS.forEach((st, sIdx) => {
      const y = padT + sIdx * strGap;
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", nutX);
      line.setAttribute("y1", y);
      line.setAttribute("x2", W_SVG - padR);
      line.setAttribute("y2", y);
      line.setAttribute("stroke", "#4e4940");
      line.setAttribute("stroke-width", (1.1 + sIdx * 0.35).toFixed(2));
      svg.appendChild(line);

      const sLbl = document.createElementNS(ns, "text");
      sLbl.setAttribute("x", padL - 16);
      sLbl.setAttribute("y", y + 4);
      sLbl.setAttribute("text-anchor", "middle");
      sLbl.setAttribute("font-family", "Space Mono, monospace");
      sLbl.setAttribute("font-size", "12");
      sLbl.setAttribute("font-weight", "700");
      sLbl.setAttribute("fill", "#4e4940");
      sLbl.textContent = st.name;
      svg.appendChild(sLbl);
    });

    // Note dots
    STRINGS.forEach((st, sIdx) => {
      const y = padT + sIdx * strGap;
      for (let f = 0; f <= numFrets; f++) {
        const midi = st.midi + f;
        const pc = midi % 12;
        const ctIdx = ac.pcs.indexOf(pc);
        const isRoot = pc === ac.rootPc;
        const isCT = ctIdx >= 0;
        const inScale = activeScalePcs.includes(pc);

        if (!isCT && !inScale) continue;

        const x = f === 0 ? nutX - 20 : nutX + (f - 0.5) * fretW;
        let inSpot = true;
        if (state.fbSpotlight === "1string") {
          inSpot = sIdx === 4 && f >= aStringRoot && f <= aStringRoot + 12;
        } else if (state.fbSpotlight === "2string") {
          const b = activeTwoStr;
          const inLow = sIdx === b.lowS && ((f >= b.lowMin && f <= b.lowMax) || f === b.rootFret - 1);
          const inHigh = sIdx === b.highS && f >= b.highMin && f <= b.highMax;
          inSpot = inLow || inHigh;
        } else if (state.fbSpotlight === "diagonal") {
          inSpot = diagBoxes.some(
            (b) =>
              (sIdx === b.lowS && f >= b.lowMin && f <= b.lowMax) ||
              (sIdx === b.highS && f >= b.highMin && f <= b.highMax)
          );
        } else {
          inSpot = state.fbBox === "all" || (f >= boxMin && f <= boxMax);
        }
        const g = document.createElementNS(ns, "g");
        g.setAttribute("class", "fb-note-group");
        if (!inSpot) g.setAttribute("opacity", "0.14");

        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", x);
        circle.setAttribute("cy", y);
        circle.setAttribute("r", isRoot ? "12.5" : isCT ? "11.5" : "9.5");
        circle.setAttribute("fill", isRoot ? "#e8685a" : isCT ? "#ffd859" : "#fffdf8");
        circle.setAttribute("stroke", "#22201d");
        circle.setAttribute("stroke-width", isCT ? "2.1" : "1.5");
        g.appendChild(circle);

        const label = document.createElementNS(ns, "text");
        label.setAttribute("x", x);
        label.setAttribute("y", y + 3.5);
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("font-family", "Space Mono, monospace");
        label.setAttribute("font-size", isCT ? "10" : "9");
        label.setAttribute("font-weight", "700");
        label.setAttribute("fill", isRoot ? "#ffffff" : "#22201d");

        if (state.fbLabelMode === "notes") {
          label.textContent = pcName(pc);
        } else {
          if (isCT) {
            label.textContent = ac.degs[ctIdx];
          } else {
            const scIdx = fullScalePcs.indexOf(pc);
            label.textContent = scIdx >= 0 ? sc.degLabels[scIdx] : pcName(pc);
          }
        }
        g.appendChild(label);

        g.addEventListener("click", () => {
          W.audio.ensureAudio();
          W.audio.playLeadNote(W.audio.getTime() + 0.005, midi, 0.9, 0.92);
          circle.setAttribute("r", isRoot ? "15" : "13.5");
          setTimeout(() => circle.setAttribute("r", isRoot ? "12.5" : isCT ? "11.5" : "9.5"), 150);
        });

        svg.appendChild(g);
      }
    });

    container.innerHTML = "";
    container.appendChild(svg);

    // Auto-center active 2-string box on narrow mobile screens
    const outer = container.parentElement;
    if (outer && state.fbSpotlight === "2string" && outer.scrollWidth > outer.clientWidth + 10) {
      const b = activeTwoStr;
      const cxRatio = (nutX + ((b.lowMin + b.highMax) / 2 - 0.5) * fretW) / W_SVG;
      const targetScroll = Math.max(0, cxRatio * outer.scrollWidth - outer.clientWidth / 2);
      outer.scrollTo({ left: targetScroll, behavior: "smooth" });
    }
  }

  function renderAll() {
    renderHeader();
    renderProgBar();
    renderChordMap();
    renderCircle();
    renderFretboard();
  }

  // ---------- Real-Time Progression Loop Scheduler ----------
  function schedulerTick() {
    if (!state.isPlaying || !state.progression.length) return;
    const A = W.audio;
    const now = A.getTime();
    const beatSec = 60 / state.bpm;
    const totalBeats = state.progression.length * 4;

    while (state.nextBeatTime < now + 0.14) {
      const bi = state.beatIndex;
      const t = state.nextBeatTime;
      const delayMs = Math.max(0, (t - now) * 1000);

      const cycleBeat = bi % totalBeats;
      const stepIdx = Math.floor(cycleBeat / 4);
      const beatInBar = cycleBeat % 4;
      const ch = state.progression[stepIdx];

      // Subtle practice pulse + clear harmony so chord tones stand out on fretboard
      if (beatInBar === 0) {
        A.playKick(t, 0.55);
        A.playChord(t, ch.voicing, beatSec * 3.85, 0.65);
        A.playBass(t, ch.bassMidi, beatSec * 1.8, 0.72);
      } else if (beatInBar === 2) {
        A.playKick(t, 0.42);
        A.playBass(t, ch.bassMidi + 7, beatSec * 1.4, 0.5);
      } else {
        A.playSnare(t, 0.34);
      }
      A.playHiHat(t, beatInBar === 0, 0.42);

      const h = setTimeout(() => {
        if (!state.isPlaying) return;
        const changed = state.loopStepIdx !== stepIdx || state.activeChord !== ch;
        state.loopStepIdx = stepIdx;
        if (changed) {
          if (state.activeChord && state.activeChord.name !== ch.name) {
            state.prevChord = state.activeChord;
          }
          state.activeChord = ch;
          renderHeader();
          renderChordMap();
          renderCircle();
          renderFretboard();
        }
        renderProgBar(beatInBar);
      }, delayMs);
      uiHandles.push(h);

      state.beatIndex++;
      state.nextBeatTime += beatSec;
    }
  }

  function start() {
    if (state.isPlaying) return;
    if (!state.progression.length) loadPresetProgression(document.getElementById("hmProgPreset").value);
    if (W.rhythmLab && W.rhythmLab.stop) W.rhythmLab.stop();
    if (W.backing && W.backing.stop) W.backing.stop();
    if (W.drills && W.drills.pause) W.drills.pause();

    const A = W.audio;
    A.ensureAudio();
    state.isPlaying = true;
    state.beatIndex = state.loopStepIdx * 4;
    state.nextBeatTime = A.getTime() + 0.05;
    schedHandle = setInterval(schedulerTick, 25);

    document.getElementById("hmPlayBtn").disabled = true;
    document.getElementById("hmStopBtn").disabled = false;
  }

  function stop() {
    state.isPlaying = false;
    if (schedHandle) {
      clearInterval(schedHandle);
      schedHandle = null;
    }
    uiHandles.forEach((h) => clearTimeout(h));
    uiHandles = [];
    const playBtn = document.getElementById("hmPlayBtn");
    const stopBtn = document.getElementById("hmStopBtn");
    if (playBtn) playBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;
    renderProgBar(-1);
  }

  function syncKeyChange() {
    if (W.audio && W.audio.isDroneOn && W.audio.isDroneOn()) {
      const k = getKeyObj();
      W.audio.startDrone(36 + k.pc, 0.2);
    }
    loadPresetProgression(document.getElementById("hmProgPreset").value);
  }

  function switchSubView(v) {
    state.subView = v;
    document.querySelectorAll("#hmSubTabs button").forEach((b) => {
      b.classList.toggle("active", b.dataset.hview === v);
    });
    document.getElementById("hmViewMap").classList.toggle("active", v === "map");
    document.getElementById("hmViewCircle").classList.toggle("active", v === "circle");
    document.getElementById("hmViewFretboard").classList.toggle("active", v === "fretboard");
  }

  function init() {
    const keySel = document.getElementById("hmKeySelect");
    COF_KEYS.forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k.label;
      opt.textContent = k.label;
      keySel.appendChild(opt);
    });
    keySel.value = state.keyLabel;

    keySel.addEventListener("change", (e) => {
      state.keyLabel = e.target.value;
      syncKeyChange();
    });

    document.querySelectorAll("#hmSubTabs button").forEach((b) => {
      b.addEventListener("click", () => switchSubView(b.dataset.hview));
    });

    document.querySelectorAll("#hmScaleSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.scaleId = b.dataset.hscale;
        document.querySelectorAll("#hmScaleSeg button").forEach((x) => x.classList.toggle("active", x === b));
        syncKeyChange();
      });
    });

    document.querySelectorAll("#hmExtSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.use7ths = b.dataset.hext === "7th";
        document.querySelectorAll("#hmExtSeg button").forEach((x) => x.classList.toggle("active", x === b));
        syncKeyChange();
      });
    });

    document.querySelectorAll("#hmSpicySeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.showSpicy = b.dataset.hspicy === "1";
        document.querySelectorAll("#hmSpicySeg button").forEach((x) => x.classList.toggle("active", x === b));
        renderChordMap();
      });
    });

    document.getElementById("hmBpmSlider").addEventListener("input", (e) => {
      state.bpm = parseInt(e.target.value, 10);
      document.getElementById("hmBpmVal").textContent = state.bpm + " BPM";
    });

    document.getElementById("hmDroneBtn").addEventListener("click", () => {
      const A = W.audio;
      if (A.isDroneOn()) {
        A.stopDrone();
      } else {
        const k = getKeyObj();
        A.startDrone(36 + k.pc, 0.2);
      }
      renderHeader();
    });

    document.getElementById("hmProgPreset").addEventListener("change", (e) => {
      const val = e.target.value;
      if (val === "mixo" || val === "plagal" || val === "sec-dom") {
        state.showSpicy = true;
        document.querySelectorAll("#hmSpicySeg button").forEach((x) => x.classList.toggle("active", x.dataset.hspicy === "1"));
      }
      loadPresetProgression(val);
    });

    document.getElementById("hmPlayBtn").addEventListener("click", start);
    document.getElementById("hmStopBtn").addEventListener("click", stop);
    document.getElementById("hmClearProgBtn").addEventListener("click", () => {
      stop();
      state.progression = [];
      renderProgBar(-1);
    });

    document.getElementById("hmSendBackingBtn").addEventListener("click", () => {
      if (!state.progression.length) return;
      stop();
      if (W.audio && W.audio.stopDrone) W.audio.stopDrone();
      const chordLine = state.progression.map((c) => c.name.replace("°", "dim").replace("ø7", "m7")).join(" | ");
      if (W.backing && W.backing.loadExternalProgression) {
        W.backing.loadExternalProgression(chordLine, state.bpm);
      }
      if (W.switchTab) W.switchTab("backing");
    });

    // Circle inspector controls
    document.getElementById("hmCircAddBtn").addEventListener("click", () => {
      if (state.activeChord) addChordToProg(state.activeChord);
    });
    document.getElementById("hmCircSetKeyBtn").addEventListener("click", () => {
      if (!state.activeChord) return;
      const found = COF_KEYS.find((k) => k.pc === state.activeChord.rootPc);
      if (found) {
        state.keyLabel = found.label;
        document.getElementById("hmKeySelect").value = found.label;
        const isMin = state.activeChord.quality === "min" || state.activeChord.quality === "m7";
        state.scaleId = isMin ? "minor" : "major";
        document.querySelectorAll("#hmScaleSeg button").forEach((x) => x.classList.toggle("active", x.dataset.hscale === state.scaleId));
        syncKeyChange();
      }
    });
    document.getElementById("hmCircArrowsToggle").addEventListener("change", (e) => {
      state.showCofArrows = e.target.checked;
      renderCircle();
    });

    // Fretboard toggles
    document.querySelectorAll("#hmFbLabelSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.fbLabelMode = b.dataset.fblabel;
        document.querySelectorAll("#hmFbLabelSeg button").forEach((x) => x.classList.toggle("active", x === b));
        renderFretboard();
      });
    });
    document.querySelectorAll("#hmFbScaleSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.fbScaleMode = b.dataset.fbmode;
        document.querySelectorAll("#hmFbScaleSeg button").forEach((x) => x.classList.toggle("active", x === b));
        renderFretboard();
      });
    });
    document.querySelectorAll("#hmFbBoxSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.fbBox = b.dataset.fbbox;
        document.querySelectorAll("#hmFbBoxSeg button").forEach((x) => x.classList.toggle("active", x === b));
        if (state.fbBox !== "all" && state.fbSpotlight !== "all") {
          state.fbSpotlight = "all";
          document.querySelectorAll("#hmFbSpotSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbspot === "all"));
        }
        renderFretboard();
      });
    });
    document.querySelectorAll("#hmFbSpotSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.fbSpotlight = b.dataset.fbspot;
        document.querySelectorAll("#hmFbSpotSeg button").forEach((x) => x.classList.toggle("active", x === b));
        if (state.fbSpotlight !== "all" && state.fbBox !== "all") {
          state.fbBox = "all";
          document.querySelectorAll("#hmFbBoxSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbbox === "all"));
        }
        renderFretboard();
      });
    });
    document.querySelectorAll("#hmTwoStrSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.fbTwoStrPair = b.dataset.twostr;
        state.fbSpotlight = "2string";
        document.querySelectorAll("#hmTwoStrSeg button").forEach((x) => x.classList.toggle("active", x === b));
        document.querySelectorAll("#hmFbSpotSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbspot === "2string"));
        renderFretboard();
      });
    });

    loadPresetProgression("pop");
  }

  function applyQuery(params) {
    const view = params.get("view");
    if (view && ["map", "circle", "fretboard"].includes(view)) switchSubView(view);

    const k = params.get("key");
    if (k && COF_KEYS.some((x) => x.label.toLowerCase() === k.toLowerCase())) {
      const match = COF_KEYS.find((x) => x.label.toLowerCase() === k.toLowerCase());
      state.keyLabel = match.label;
      document.getElementById("hmKeySelect").value = match.label;
    }

    const sc = params.get("scale");
    if (sc && SCALES[sc]) {
      state.scaleId = sc;
      document.querySelectorAll("#hmScaleSeg button").forEach((x) => x.classList.toggle("active", x.dataset.hscale === sc));
    }

    const ext = params.get("ext");
    if (ext === "7th" || ext === "triad") {
      state.use7ths = ext === "7th";
      document.querySelectorAll("#hmExtSeg button").forEach((x) => x.classList.toggle("active", x.dataset.hext === ext));
    }

    const spicy = params.get("spicy");
    if (spicy === "1" || spicy === "0") {
      state.showSpicy = spicy === "1";
      document.querySelectorAll("#hmSpicySeg button").forEach((x) => x.classList.toggle("active", x.dataset.hspicy === spicy));
    }

    const box = params.get("box");
    if (box && ["all", "0-4", "4-8", "7-11", "9-12", "9-15"].includes(box)) {
      state.fbBox = box === "9-12" ? "9-15" : box;
      document.querySelectorAll("#hmFbBoxSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbbox === state.fbBox));
    }

    const spotlight = params.get("spotlight");
    if (spotlight && ["all", "1string", "2string", "diagonal"].includes(spotlight)) {
      state.fbSpotlight = spotlight;
      document.querySelectorAll("#hmFbSpotSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbspot === spotlight));
    }

    const pair = params.get("pair");
    if (pair && ["ea", "ad", "dg", "gb", "be"].includes(pair)) {
      state.fbTwoStrPair = pair;
      document.querySelectorAll("#hmTwoStrSeg button").forEach((x) => x.classList.toggle("active", x.dataset.twostr === pair));
    }

    const label = params.get("label") || params.get("labels");
    if (label === "notes" || label === "degrees") {
      state.fbLabelMode = label;
      document.querySelectorAll("#hmFbLabelSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fblabel === label));
    }

    const mode = params.get("mode");
    if (mode === "full" || mode === "pent") {
      state.fbScaleMode = mode;
      document.querySelectorAll("#hmFbScaleSeg button").forEach((x) => x.classList.toggle("active", x.dataset.fbmode === mode));
    }

    const bpmParam = parseInt(params.get("bpm"), 10);
    if (bpmParam >= 55 && bpmParam <= 150) {
      state.bpm = bpmParam;
      document.getElementById("hmBpmSlider").value = bpmParam;
      document.getElementById("hmBpmVal").textContent = bpmParam + " BPM";
    }

    const prog = params.get("prog");
    if (prog && PROG_PRESETS[prog]) {
      document.getElementById("hmProgPreset").value = prog;
      loadPresetProgression(prog);
    } else {
      loadPresetProgression(document.getElementById("hmProgPreset").value);
    }
  }

  function getQueryParams() {
    const p = new URLSearchParams();
    p.set("tab", "harmony");
    p.set("view", state.subView);
    p.set("key", state.keyLabel);
    p.set("scale", state.scaleId);
    if (state.use7ths) p.set("ext", "7th");
    if (state.showSpicy) p.set("spicy", "1");
    if (state.subView === "fretboard") {
      if (state.fbBox !== "all") p.set("box", state.fbBox);
      if (state.fbSpotlight !== "all") p.set("spotlight", state.fbSpotlight);
      if (state.fbSpotlight === "2string" && state.fbTwoStrPair !== "ad") p.set("pair", state.fbTwoStrPair);
      if (state.fbLabelMode !== "notes") p.set("label", state.fbLabelMode);
      if (state.fbScaleMode !== "full") p.set("mode", state.fbScaleMode);
    }
    p.set("prog", document.getElementById("hmProgPreset").value);
    p.set("bpm", String(state.bpm));
    return p;
  }

  W.harmony = {
    init,
    start,
    stop,
    applyQuery,
    getQueryParams,
    isPlaying: () => state.isPlaying,
  };
})(window.Woodshed);
