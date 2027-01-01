/* Woodshed Practice Tools — Scalable Exercise Registry, 2-Finger Drill & 5-Note Pentatonic Phrasing Trainer */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  const FINGER_NAMES = { 1: "Index", 2: "Middle", 3: "Ring", 4: "Pinky" };

  // Practice Tools library cards
  const EXERCISES = [
    {
      id: "two-finger-6min",
      kind: "classic",
      title: "6-Min 2-Finger Workout",
      tag: "Warm-Up",
      durationSec: 30,
      defaultBpm: 90,
      defaultSub: "8th",
      summary: "All 12 finger pairs × 30s each. Improvise string jumps with clean legato.",
      cues: ["↔ Strict Alternate Picking", "〜 Keep Notes Legato", "👀 No-Look Last 10s"],
      steps: [
        [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4],
        [2, 1], [3, 1], [4, 1], [3, 2], [4, 2], [4, 3],
      ].map((p) => ({
        pill: p[0] + "-" + p[1],
        hero: p[0] + " — " + p[1],
        sub: FINGER_NAMES[p[0]] + " → " + FINGER_NAMES[p[1]],
      })),
    },
    {
      id: "penta-phrasing",
      kind: "penta",
      title: "5-Note Pentatonic Phrasing",
      tag: "Phrasing",
      metaLabel: "4 Techniques + 10s Test",
      summary:
        "Pick a chord progression & 1 fretboard box — drill Slides, Hammer-Ons, Pull-Offs, Bends/Vibrato, then take the 10s Switch Test.",
    },
  ];

  // =========================================================================
  // PART A: CLASSIC DRILL PLAYER (6-Min 2-Finger Workout)
  // =========================================================================
  let activeExercise = null;
  let stepIdx = 0;
  let elapsedSec = 0;
  let running = false;
  let bpm = 90;
  let sub = "8th";
  let backing = "groove";
  let autoLadder = false;

  let timerHandle = null;
  let audioHandle = null;
  let uiHandles = [];
  let beatCount = 0;
  let pickCount = 0;
  let nextBeatTime = 0;

  function fmtClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    return m + ":" + String(s % 60).padStart(2, "0");
  }

  function renderLibrary() {
    const grid = document.getElementById("drillGrid");
    document.getElementById("drillCountBadge").textContent =
      EXERCISES.length + (EXERCISES.length === 1 ? " Drill" : " Drills");
    grid.innerHTML = "";
    EXERCISES.forEach((ex) => {
      const meta = ex.metaLabel
        ? ex.metaLabel
        : Math.round((ex.steps.length * ex.durationSec) / 60) + " min · " + ex.steps.length + " steps";
      const card = document.createElement("button");
      card.type = "button";
      card.className = "drill-card";
      card.innerHTML =
        "<div>" +
        '<div class="drill-card-top">' +
        '<span class="drill-tag">' + ex.tag + "</span>" +
        '<span class="drill-meta">' + meta + "</span>" +
        "</div>" +
        "<h3>" + ex.title + "</h3>" +
        "<p>" + ex.summary + "</p>" +
        "</div>" +
        '<span class="drill-meta">Open drill →</span>';
      card.addEventListener("click", () => openDrill(ex.id));
      grid.appendChild(card);
    });
  }

  function openDrill(id) {
    const ex = EXERCISES.find((x) => x.id === id);
    if (!ex) return;
    pauseAll();
    activeExercise = ex;

    document.getElementById("drillGrid").style.display = "none";

    if (ex.kind === "penta") {
      document.getElementById("drillPlayer").style.display = "none";
      document.getElementById("pentaPlayer").style.display = "block";
      pentaRenderAll();
      return;
    }

    document.getElementById("pentaPlayer").style.display = "none";
    document.getElementById("drillPlayer").style.display = "block";
    stepIdx = 0;
    elapsedSec = 0;
    bpm = ex.defaultBpm;
    sub = ex.defaultSub || "8th";
    beatCount = 0;

    document.getElementById("dpTitle").textContent = ex.title;
    document.getElementById("dpDesc").textContent = ex.summary;
    document.getElementById("dpBpmSlider").value = bpm;
    document.getElementById("dpBpmVal").textContent = bpm + " BPM";

    syncSubSeg();
    updateUI();
  }

  function closeDrill() {
    pauseAll();
    activeExercise = null;
    document.getElementById("drillPlayer").style.display = "none";
    document.getElementById("pentaPlayer").style.display = "none";
    document.getElementById("drillGrid").style.display = "";
  }

  function syncSubSeg() {
    document.querySelectorAll("#dpSubSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.dpsub === sub);
    });
    const badge = document.getElementById("dpFeelBadge");
    if (badge) {
      badge.textContent = sub === "8th" ? "8TH" : sub === "triplet" ? "TRIPLET" : "16TH";
      badge.classList.toggle("escalated", autoLadder && sub !== "8th");
    }
  }

  function clearBeatVisuals() {
    uiHandles.forEach((h) => clearTimeout(h));
    uiHandles = [];
    document.querySelectorAll("#dpBeatDots .beat-dot").forEach((d) => {
      d.classList.remove("lit", "one");
    });
    const pk = document.getElementById("dpPickIndicator");
    if (pk) {
      pk.classList.remove("down", "up");
      pk.textContent = "↓ D";
    }
  }

  function updateBeatDot(beatInBar) {
    document.querySelectorAll("#dpBeatDots .beat-dot").forEach((d, i) => {
      const lit = running && i === beatInBar;
      d.classList.toggle("lit", lit);
      d.classList.toggle("one", lit && i === 0);
    });
  }

  function flashPick(isDown) {
    const pk = document.getElementById("dpPickIndicator");
    if (!pk || !running) return;
    pk.textContent = isDown ? "↓ D" : "↑ U";
    pk.classList.toggle("down", isDown);
    pk.classList.toggle("up", !isDown);
  }

  function updateUI() {
    if (!activeExercise || activeExercise.kind !== "classic") return;
    const ex = activeExercise;
    const step = ex.steps[stepIdx];
    const next = ex.steps[stepIdx + 1];

    document.getElementById("dpHeroMain").textContent = step.hero;
    document.getElementById("dpHeroSub").textContent =
      step.sub + (next ? " · Next: " + next.pill : " · Final Step!");

    const left = Math.max(0, ex.durationSec - elapsedSec);
    const totalLeft = (ex.steps.length - 1 - stepIdx) * ex.durationSec + left;
    document.getElementById("dpSecLeft").textContent = fmtClock(left);
    document.getElementById("dpTotalLeft").textContent =
      "STEP " + (stepIdx + 1) + " / " + ex.steps.length + " · " + fmtClock(totalLeft) + " LEFT";

    const pct = Math.min(100, (elapsedSec / ex.durationSec) * 100);
    document.getElementById("dpProgressFill").style.width = pct + "%";

    const pills = document.getElementById("dpStepPills");
    pills.innerHTML = "";
    ex.steps.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pair-pill" + (i < stepIdx ? " done" : "") + (i === stepIdx ? " active" : "");
      b.textContent = s.pill;
      b.addEventListener("click", () => {
        stepIdx = i;
        elapsedSec = 0;
        if (s.subOverride) {
          sub = s.subOverride;
          syncSubSeg();
        }
        if (running) W.audio.playSwitchChime(W.audio.getTime());
        updateUI();
      });
      pills.appendChild(b);
    });

    const cuesEl = document.getElementById("dpCues");
    cuesEl.innerHTML = "";
    ex.cues.forEach((c, i) => {
      const span = document.createElement("span");
      const highlight = running && left <= 10 && i === ex.cues.length - 1;
      span.className = "cue-badge" + (highlight ? " highlight" : "");
      span.textContent = highlight ? "🔥 " + c + " (Last 10s!)" : c;
      cuesEl.appendChild(span);
    });
  }

  function audioTick() {
    if (!running) return;
    const A = W.audio;
    const now = A.getTime();
    const beatSec = 60 / bpm;
    const subCount = sub === "8th" ? 2 : sub === "triplet" ? 3 : 4;
    const subSec = beatSec / subCount;

    while (nextBeatTime < now + 0.12) {
      const beatInBar = beatCount % 4;
      const t = nextBeatTime;
      const delayMs = Math.max(0, (t - now) * 1000);

      if (backing === "groove") {
        if (beatInBar === 0 || beatInBar === 2) A.playKick(t, 0.82);
        else A.playSnare(t, 0.78);
        for (let s = 0; s < subCount; s++) {
          A.playHiHat(t + s * subSec, s === 0, 0.78);
        }
      } else {
        A.playClick(t, beatInBar === 0, 0.95);
        for (let s = 1; s < subCount; s++) {
          A.playHiHat(t + s * subSec, false, 0.62);
        }
      }

      const hb = setTimeout(() => updateBeatDot(beatInBar), delayMs);
      uiHandles.push(hb);

      for (let s = 0; s < subCount; s++) {
        const isDown = pickCount % 2 === 0;
        const subDelay = Math.max(0, (t + s * subSec - now) * 1000);
        const hp = setTimeout(() => flashPick(isDown), subDelay);
        uiHandles.push(hp);
        pickCount++;
      }

      beatCount++;
      nextBeatTime += beatSec;
    }
  }

  function startClassic() {
    if (running || !activeExercise || activeExercise.kind !== "classic") return;
    stopOtherTabs();

    const A = W.audio;
    A.ensureAudio();
    running = true;
    pickCount = 0;
    nextBeatTime = A.getTime() + 0.05;
    document.getElementById("dpStartBtn").disabled = true;
    document.getElementById("dpPauseBtn").disabled = false;

    let last = performance.now();
    timerHandle = setInterval(() => {
      const now = performance.now();
      elapsedSec += (now - last) / 1000;
      last = now;

      if (autoLadder && activeExercise) {
        const frac = elapsedSec / activeExercise.durationSec;
        const targetSub = frac < 1 / 3 ? "8th" : frac < 2 / 3 ? "triplet" : "16th";
        if (targetSub !== sub) {
          sub = targetSub;
          syncSubSeg();
        }
      }

      if (elapsedSec >= activeExercise.durationSec) {
        if (stepIdx < activeExercise.steps.length - 1) {
          stepIdx++;
          elapsedSec = 0;
          if (autoLadder) {
            sub = "8th";
            syncSubSeg();
          } else {
            const nextStep = activeExercise.steps[stepIdx];
            if (nextStep.subOverride) {
              sub = nextStep.subOverride;
              syncSubSeg();
            }
          }
          A.playSwitchChime(A.getTime());
        } else {
          pauseClassic();
          elapsedSec = activeExercise.durationSec;
          A.playSwitchChime(A.getTime());
        }
      }
      updateUI();
    }, 100);

    audioHandle = setInterval(audioTick, 25);
    updateUI();
  }

  function pauseClassic() {
    running = false;
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
    if (audioHandle) {
      clearInterval(audioHandle);
      audioHandle = null;
    }
    clearBeatVisuals();
    const startBtn = document.getElementById("dpStartBtn");
    const pauseBtn = document.getElementById("dpPauseBtn");
    if (startBtn) startBtn.disabled = false;
    if (pauseBtn) pauseBtn.disabled = true;
    if (activeExercise && activeExercise.kind === "classic") updateUI();
  }

  function resetClassic() {
    pauseClassic();
    stepIdx = 0;
    elapsedSec = 0;
    beatCount = 0;
    pickCount = 0;
    if (autoLadder) {
      sub = "8th";
      syncSubSeg();
    }
    updateUI();
  }

  // =========================================================================
  // PART B: 5-NOTE PENTATONIC PHRASING TRAINER
  // =========================================================================
  const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

  const PP_KEYS = [
    { label: "E", pc: 4, flatMaj: false, flatMin: false },
    { label: "A", pc: 9, flatMaj: false, flatMin: false },
    { label: "G", pc: 7, flatMaj: false, flatMin: true },
    { label: "C", pc: 0, flatMaj: false, flatMin: true },
    { label: "D", pc: 2, flatMaj: false, flatMin: true },
    { label: "B", pc: 11, flatMaj: false, flatMin: false },
    { label: "F", pc: 5, flatMaj: true, flatMin: true },
    { label: "F#", pc: 6, flatMaj: false, flatMin: false },
    { label: "Bb", pc: 10, flatMaj: true, flatMin: true },
    { label: "Eb", pc: 3, flatMaj: true, flatMin: true },
    { label: "Ab", pc: 8, flatMaj: true, flatMin: true },
    { label: "Db", pc: 1, flatMaj: true, flatMin: true },
  ];

  // High-to-low guitar strings matching standard tuning
  const STRINGS = [
    { name: "e", midi: 64 },
    { name: "B", midi: 59 },
    { name: "G", midi: 55 },
    { name: "D", midi: 50 },
    { name: "A", midi: 45 },
    { name: "E", midi: 40 },
  ];

  const STRING_PAIRS = [
    { id: "ea", label: "E+A", lowS: 5, highS: 4, bShift: 0 },
    { id: "ad", label: "A+D", lowS: 4, highS: 3, bShift: 0 },
    { id: "dg", label: "D+G", lowS: 3, highS: 2, bShift: 0 },
    { id: "gb", label: "G+B", lowS: 2, highS: 1, bShift: 1 },
    { id: "be", label: "B+e", lowS: 1, highS: 0, bShift: 0 },
  ];

  const PP_TECHNIQUES = [
    {
      id: "slides",
      short: "1. Slides",
      title: "↗ Slides Only",
      cue: "Glide smoothly between frets on each string — keep finger pressure steady while sliding.",
    },
    {
      id: "hammer",
      short: "2. Hammer-Ons",
      title: "⌒ Hammer-Ons Only",
      cue: "Pick the lower note once, then snap your fingertip firmly onto the higher fret.",
    },
    {
      id: "pulloff",
      short: "3. Pull-Offs",
      title: "⌣ Pull-Offs Only",
      cue: "Pick the higher note, then flick slightly downward so the lower fret rings loudly.",
    },
    {
      id: "bends",
      short: "4. Bends & Vibrato",
      title: "⤴ Bends & Vibrato",
      cue: "Push the orange-ringed bend targets (+1 whole step) cleanly to pitch, add ~ vibrato on Root!",
    },
  ];

  const PP_PROGRESSIONS = {
    major: [
      {
        id: "maj-pop",
        name: "Pop Anthem (I – V – vi – IV)",
        chords: [
          { roman: "I", semi: 0, qual: "maj" },
          { roman: "V", semi: 7, qual: "maj" },
          { roman: "vi", semi: 9, qual: "min" },
          { roman: "IV", semi: 5, qual: "maj" },
        ],
      },
      {
        id: "maj-vamp",
        name: "Chill 2-Chord Vamp (I – IV)",
        chords: [
          { roman: "I", semi: 0, qual: "maj" },
          { roman: "I", semi: 0, qual: "maj" },
          { roman: "IV", semi: 5, qual: "maj" },
          { roman: "IV", semi: 5, qual: "maj" },
        ],
      },
      {
        id: "maj-soul",
        name: "Classic Soul (I – vi – IV – V)",
        chords: [
          { roman: "I", semi: 0, qual: "maj" },
          { roman: "vi", semi: 9, qual: "min" },
          { roman: "IV", semi: 5, qual: "maj" },
          { roman: "V", semi: 7, qual: "maj" },
        ],
      },
      {
        id: "maj-blues",
        name: "Major Blues Groove (I7 – IV7 – I7 – V7)",
        chords: [
          { roman: "I7", semi: 0, qual: "dom7" },
          { roman: "IV7", semi: 5, qual: "dom7" },
          { roman: "I7", semi: 0, qual: "dom7" },
          { roman: "V7", semi: 7, qual: "dom7" },
        ],
      },
    ],
    minor: [
      {
        id: "min-epic",
        name: "Rock / Pop Minor (i – VI – III – VII)",
        chords: [
          { roman: "i", semi: 0, qual: "min" },
          { roman: "VI", semi: 8, qual: "maj" },
          { roman: "III", semi: 3, qual: "maj" },
          { roman: "VII", semi: 10, qual: "maj" },
        ],
      },
      {
        id: "min-vamp",
        name: "2-Chord Blues/Soul Vamp (i – iv)",
        chords: [
          { roman: "i", semi: 0, qual: "min" },
          { roman: "i", semi: 0, qual: "min" },
          { roman: "iv", semi: 5, qual: "min" },
          { roman: "iv", semi: 5, qual: "min" },
        ],
      },
      {
        id: "min-walk",
        name: "Classic Rock Walkdown (i – VII – VI – VII)",
        chords: [
          { roman: "i", semi: 0, qual: "min" },
          { roman: "VII", semi: 10, qual: "maj" },
          { roman: "VI", semi: 8, qual: "maj" },
          { roman: "VII", semi: 10, qual: "maj" },
        ],
      },
      {
        id: "min-blues",
        name: "Minor Blues (i7 – iv7 – i7 – V7)",
        chords: [
          { roman: "i7", semi: 0, qual: "m7" },
          { roman: "iv7", semi: 5, qual: "m7" },
          { roman: "i7", semi: 0, qual: "m7" },
          { roman: "V7", semi: 7, qual: "dom7" },
        ],
      },
    ],
  };

  const pp = {
    keyLabel: "E",
    scale: "major", // 'major' | 'minor'
    progId: "maj-pop",
    locId: "dg", // 'ea' | 'ad' | 'dg' | 'gb' | 'be'
    labelMode: "notes", // 'notes' | 'degrees'
    mode: "guided", // 'guided' | 'test'
    bpm: 88,
    guidedBars: 8, // 2 full 4-bar chord cycles per technique (~22s @ 88 BPM)
    testBars: 4, // ~10.9s @ 88 BPM (~10s @ 96 BPM)
    techIdx: 0,
    nextTechIdx: 1,
    isPlaying: false,
    beatIndex: 0, // counts beats within current technique segment
    chordBeatIndex: 0, // continuous chord loop beat counter
    nextBeatTime: 0,
    schedHandle: null,
    uiHandles: [],
    activeChordIdx: 0,
    activeBeatInBar: -1,
    testRoundsDone: 0,
  };

  function ppKeyObj() {
    return PP_KEYS.find((k) => k.label === pp.keyLabel) || PP_KEYS[0];
  }

  function ppNoteName(pc) {
    const k = ppKeyObj();
    const useFlat = pp.scale === "major" ? k.flatMaj : k.flatMin;
    const names = useFlat ? FLAT_NAMES : SHARP_NAMES;
    return names[((pc % 12) + 12) % 12];
  }

  function ppBuildChordObj(def) {
    const k = ppKeyObj();
    const rootPc = (k.pc + def.semi) % 12;
    const rootName = ppNoteName(rootPc);
    let suffix = "";
    let ivs = [0, 4, 7];
    if (def.qual === "min") {
      suffix = "m";
      ivs = [0, 3, 7];
    } else if (def.qual === "dom7") {
      suffix = "7";
      ivs = [0, 4, 7, 10];
    } else if (def.qual === "m7") {
      suffix = "m7";
      ivs = [0, 3, 7, 10];
    }
    const baseOct = rootPc <= 4 ? 52 : 48; // comfortable mid-range comping
    const voicing = ivs.map((iv) => baseOct + ((rootPc - (baseOct % 12) + 12) % 12) + iv);
    const bassMidi = 36 + rootPc;
    return {
      roman: def.roman,
      name: rootName + suffix,
      voicing,
      bassMidi,
    };
  }

  function ppGetProg() {
    const list = PP_PROGRESSIONS[pp.scale] || PP_PROGRESSIONS.major;
    const found = list.find((p) => p.id === pp.progId) || list[0];
    pp.progId = found.id;
    return {
      id: found.id,
      name: found.name,
      chords: found.chords.map(ppBuildChordObj),
    };
  }

  // Compute all 5 5-note Pentatonic pockets sorted low-to-high fret
  // Major Penta: lower = [5, 6] (+0,+2) ; upper = [●1, 2, 3] (+0,+2,+4 + bShift)
  // Minor Penta: lower = [●1, b3] (+0,+3) ; upper = [4, 5, b7] (+0,+2,+5 + bShift)
  function ppGetBoxes() {
    const k = ppKeyObj();
    const isMaj = pp.scale === "major";
    const basePc = isMaj ? (k.pc + 7) % 12 : k.pc;
    const maxFret = 18;

    const boxes = STRING_PAIRS.map((pair) => {
      const lowMidi = STRINGS[pair.lowS].midi;
      const highMidi = STRINGS[pair.highS].midi;
      const span = (isMaj ? 4 : 5) + pair.bShift;
      let f = (basePc - (lowMidi % 12) + 12) % 12;
      // Keep every box fretted (no open string 0) so slides/bends/pull-offs always work
      if (f === 0 && 12 + span <= maxFret) f = 12;
      if (f + span > maxFret && f >= 12) f -= 12;

      const lowFrets = isMaj ? [f, f + 2] : [f, f + 3];
      const highFrets = isMaj
        ? [f + pair.bShift, f + 2 + pair.bShift, f + 4 + pair.bShift]
        : [f + pair.bShift, f + 2 + pair.bShift, f + 5 + pair.bShift];
      const lowDegs = isMaj ? ["5", "6"] : ["1", "b3"];
      const highDegs = isMaj ? ["1", "2", "3"] : ["4", "5", "b7"];

      const notes = [
        ...lowFrets.map((fr, idx) => {
          const midi = lowMidi + fr;
          const deg = lowDegs[idx];
          return {
            sIdx: pair.lowS,
            fret: fr,
            midi,
            pc: midi % 12,
            deg,
            isRoot: deg === "1",
            isBend: isMaj ? deg === "5" : false,
            row: "low",
            col: idx,
          };
        }),
        ...highFrets.map((fr, idx) => {
          const midi = highMidi + fr;
          const deg = highDegs[idx];
          return {
            sIdx: pair.highS,
            fret: fr,
            midi,
            pc: midi % 12,
            deg,
            isRoot: deg === "1",
            isBend: isMaj ? deg === "2" : deg === "4" || deg === "b7",
            row: "high",
            col: idx,
          };
        }),
      ];

      return {
        id: pair.id,
        label: pair.label,
        lowS: pair.lowS,
        highS: pair.highS,
        bShift: pair.bShift,
        startFret: f,
        endFret: highFrets[2],
        notes,
      };
    });

    boxes.sort((a, b) => a.startFret - b.startFret);
    return boxes;
  }

  function ppActiveBox() {
    const boxes = ppGetBoxes();
    return boxes.find((b) => b.id === pp.locId) || boxes[0];
  }

  function ppPickRandomNextTech(excludeIdx) {
    const candidates = [];
    for (let i = 0; i < PP_TECHNIQUES.length; i++) {
      if (i !== excludeIdx) candidates.push(i);
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function ppSegmentBars() {
    return pp.mode === "guided" ? pp.guidedBars : pp.testBars;
  }

  function ppSyncProgSelect() {
    const sel = document.getElementById("ppProgSelect");
    const list = PP_PROGRESSIONS[pp.scale] || PP_PROGRESSIONS.major;
    sel.innerHTML = "";
    list.forEach((pr) => {
      const opt = document.createElement("option");
      opt.value = pr.id;
      opt.textContent = pr.name;
      sel.appendChild(opt);
    });
    if (!list.some((p) => p.id === pp.progId)) {
      pp.progId = list[0].id;
    }
    sel.value = pp.progId;
  }

  function ppRenderLocBar() {
    const boxes = ppGetBoxes();
    const wrap = document.getElementById("ppLocSeg");
    const hint = document.getElementById("ppLocHint");
    wrap.innerHTML = "";

    boxes.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = b.id === pp.locId ? "active" : "";
      btn.textContent = b.label + " · Fr " + b.startFret + (b.bShift ? " (+1)" : "");
      btn.addEventListener("click", () => {
        pp.locId = b.id;
        ppRenderLocBar();
        ppRenderFretboard();
      });
      wrap.appendChild(btn);
    });

    const cur = ppActiveBox();
    if (cur.bShift) {
      hint.textContent = "⚠️ B-string +1 fret shift active (Frets " + cur.startFret + "–" + cur.endFret + ")";
    } else {
      hint.textContent =
        pp.keyLabel +
        (pp.scale === "major" ? " Maj" : " Min") +
        " Penta · " +
        cur.label +
        " (Frets " +
        cur.startFret +
        "–" +
        cur.endFret +
        ")";
    }
  }

  function ppRenderChords() {
    const prog = ppGetProg();
    const wrap = document.getElementById("ppChordPills");
    wrap.innerHTML = "";
    prog.chords.forEach((ch, idx) => {
      const sp = document.createElement("span");
      sp.className = "penta-chord-pill" + (pp.isPlaying && idx === pp.activeChordIdx ? " active" : "");
      sp.innerHTML = '<span class="pc-roman">' + ch.roman + "</span>" + ch.name;
      wrap.appendChild(sp);
    });

    document.querySelectorAll("#ppBeatDots .beat-dot").forEach((d, i) => {
      const lit = pp.isPlaying && i === pp.activeBeatInBar;
      d.classList.toggle("lit", lit);
      d.classList.toggle("one", lit && i === 0);
    });
  }

  function ppRenderHeroAndPills() {
    const tech = PP_TECHNIQUES[pp.techIdx];
    const segBars = ppSegmentBars();
    const totalBeats = segBars * 4;
    const beatsElapsed = pp.beatIndex % totalBeats;
    const beatsLeft = pp.isPlaying ? totalBeats - beatsElapsed : totalBeats;
    const barsLeft = Math.ceil(beatsLeft / 4);
    const secLeft = Math.max(0, Math.round((beatsLeft * 60) / pp.bpm));

    const badge = document.getElementById("ppTechBadge");
    const nextAlert = document.getElementById("ppNextAlert");

    if (pp.mode === "guided") {
      badge.textContent = "GUIDED · STEP " + (pp.techIdx + 1) + " / 4";
      const nextStepLabel =
        pp.techIdx < 3 ? PP_TECHNIQUES[pp.techIdx + 1].title : "⚡ 10s Switch Test!";
      if (pp.isPlaying && beatsLeft <= 4) {
        nextAlert.style.display = "inline-block";
        nextAlert.textContent = "NEXT IN " + beatsLeft + ": " + nextStepLabel;
      } else {
        nextAlert.style.display = "none";
      }
      document.getElementById("ppTimerMain").textContent = pp.isPlaying
        ? fmtClock(secLeft)
        : segBars + " BARS";
      document.getElementById("ppTimerSub").textContent =
        barsLeft + " BAR" + (barsLeft === 1 ? "" : "S") + " LEFT · ~" + Math.round((totalBeats * 60) / pp.bpm) + "s / STEP";
    } else {
      badge.textContent = "⚡ 10s TEST · ROUND " + (pp.testRoundsDone + 1);
      const upcoming = PP_TECHNIQUES[pp.nextTechIdx];
      if (pp.isPlaying && beatsLeft <= 4) {
        nextAlert.style.display = "inline-block";
        nextAlert.textContent = "SWITCH IN " + beatsLeft + " → " + upcoming.title.toUpperCase();
      } else {
        nextAlert.style.display = "none";
      }
      document.getElementById("ppTimerMain").textContent = fmtClock(secLeft);
      document.getElementById("ppTimerSub").textContent =
        "SWITCH EVERY " + segBars + " BARS (~" + Math.round((totalBeats * 60) / pp.bpm) + "s)";
    }

    document.getElementById("ppTechTitle").textContent = tech.title;
    document.getElementById("ppTechCue").textContent = tech.cue;

    const pct = pp.isPlaying ? Math.min(100, (beatsElapsed / totalBeats) * 100) : 0;
    document.getElementById("ppProgressFill").style.width = pct + "%";

    // Mode toggles & buttons
    document.querySelectorAll("#ppModeSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.ppmode === pp.mode);
    });
    document.getElementById("ppSwitchPaceWrap").style.display = pp.mode === "test" ? "" : "none";
    document.getElementById("ppTestJumpBtn").textContent =
      pp.mode === "guided" ? "⚡ Switch to 10s Test" : "🎓 Back to Guided";

    // Step pills
    const pills = document.getElementById("ppStepPills");
    pills.innerHTML = "";
    PP_TECHNIQUES.forEach((t, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "pair-pill" +
        (pp.mode === "guided" && idx < pp.techIdx ? " done" : "") +
        (idx === pp.techIdx ? " active" : "");
      btn.textContent = t.short;
      btn.addEventListener("click", () => {
        pp.techIdx = idx;
        pp.beatIndex = 0;
        if (pp.mode === "test") pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
        if (pp.isPlaying) W.audio.playSwitchChime(W.audio.getTime());
        ppRenderHeroAndPills();
        ppRenderFretboard();
      });
      pills.appendChild(btn);
    });
  }

  function ppRenderFretboard() {
    const container = document.getElementById("ppFretboard");
    const ns = "http://www.w3.org/2000/svg";
    const W_SVG = 1060;
    const H_SVG = 236;
    const padL = 38;
    const padR = 16;
    const padT = 28;
    const padB = 30;
    const numFrets = 18;
    const nutX = padL + 16;
    const fretW = (W_SVG - nutX - padR) / numFrets;
    const strGap = (H_SVG - padT - padB) / (STRINGS.length - 1);

    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W_SVG + " " + H_SVG);
    svg.setAttribute("class", "fb-svg");

    const addEl = (tag, attrs, parent) => {
      const n = document.createElementNS(ns, tag);
      Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, String(attrs[k])));
      (parent || svg).appendChild(n);
      return n;
    };

    // Warm cream fretboard base
    addEl("rect", {
      x: nutX,
      y: padT - 10,
      width: W_SVG - nutX - padR,
      height: H_SVG - padT - padB + 20,
      rx: 7,
      fill: "#faf2e1",
      stroke: "#22201d",
      "stroke-width": 1.9,
    });

    // Inlay dots (3, 5, 7, 9, 12, 15, 17)
    [3, 5, 7, 9, 12, 15, 17].forEach((f) => {
      const fx = nutX + (f - 0.5) * fretW;
      const midY = padT + ((STRINGS.length - 1) * strGap) / 2;
      const ys = f === 12 ? [midY - strGap, midY + strGap] : [midY];
      ys.forEach((y) => {
        addEl("circle", { cx: fx, cy: y, r: 4.8, fill: "#dfd3bc" });
      });
    });

    // Nut, fret wires, fret numbers
    for (let f = 0; f <= numFrets; f++) {
      const x = nutX + f * fretW;
      addEl("line", {
        x1: x,
        y1: padT - 10,
        x2: x,
        y2: H_SVG - padB + 10,
        stroke: "#22201d",
        "stroke-width": f === 0 ? 5 : 1.5,
        opacity: f === 0 ? 1 : 0.45,
      });
      if (f > 0) {
        const lbl = addEl("text", {
          x: nutX + (f - 0.5) * fretW,
          y: H_SVG - 7,
          "text-anchor": "middle",
          "font-family": "Space Mono, monospace",
          "font-size": 10.5,
          "font-weight": [3, 5, 7, 9, 12, 15, 17].includes(f) ? 700 : 400,
          fill: [3, 5, 7, 9, 12, 15, 17].includes(f) ? "#22201d" : "#766e61",
        });
        lbl.textContent = String(f);
      }
    }

    // Strings & crisp tuning badges right beside the nut
    STRINGS.forEach((st, sIdx) => {
      const y = padT + sIdx * strGap;
      addEl("line", {
        x1: nutX,
        y1: y,
        x2: W_SVG - padR,
        y2: y,
        stroke: "#4e4940",
        "stroke-width": (1.1 + sIdx * 0.35).toFixed(2),
      });
      addEl("rect", {
        x: nutX - 36,
        y: y - 11,
        width: 24,
        height: 22,
        rx: 5,
        fill: "#2563eb",
        stroke: "#141a29",
        "stroke-width": 1.6,
      });
      const sLbl = addEl("text", {
        x: nutX - 24,
        y: y + 4,
        "text-anchor": "middle",
        "font-family": "Space Mono, monospace",
        "font-size": 12,
        "font-weight": 700,
        fill: "#ffffff",
      });
      sLbl.textContent = st.name;
    });

    // Active 5-note box highlight frame
    const box = ppActiveBox();
    const yTop = padT + box.highS * strGap - 17;
    const yBot = padT + box.lowS * strGap + 17;
    const xL = nutX + (box.startFret - 1) * fretW + 3;
    const xR = nutX + box.endFret * fretW - 3;

    addEl("rect", {
      x: xL,
      y: yTop,
      width: Math.max(40, xR - xL),
      height: yBot - yTop,
      rx: 10,
      fill: "rgba(37, 99, 235, 0.08)",
      stroke: "#2563eb",
      "stroke-width": 2.2,
      "stroke-dasharray": "6 4",
    });

    // Technique visual overlays (drawn right between/above the 5 notes!)
    const techId = PP_TECHNIQUES[pp.techIdx].id;
    const lowNotes = box.notes.filter((n) => n.row === "low");
    const highNotes = box.notes.filter((n) => n.row === "high");
    const noteXY = (n) => ({
      x: nutX + (n.fret - 0.5) * fretW,
      y: padT + n.sIdx * strGap,
    });

    if (techId === "slides") {
      // Crisp coral slide slashes between adjacent notes on both strings
      const pairs = [
        [lowNotes[0], lowNotes[1]],
        [highNotes[0], highNotes[1]],
        [highNotes[1], highNotes[2]],
      ];
      pairs.forEach(([a, b]) => {
        const pa = noteXY(a);
        const pb = noteXY(b);
        const mx = (pa.x + pb.x) / 2;
        addEl("line", {
          x1: pa.x + 15,
          y1: pa.y + 4,
          x2: pb.x - 15,
          y2: pb.y - 4,
          stroke: "#e8685a",
          "stroke-width": 3.4,
          "stroke-linecap": "round",
        });
        const t = addEl("text", {
          x: mx,
          y: pa.y - 10,
          "text-anchor": "middle",
          "font-family": "Space Mono, monospace",
          "font-size": 10,
          "font-weight": 700,
          fill: "#c93f32",
        });
        t.textContent = "SL";
      });
    } else if (techId === "hammer" || techId === "pulloff") {
      const isH = techId === "hammer";
      const arcs = [
        { a: lowNotes[0], b: lowNotes[1], dir: 1 },
        { a: highNotes[0], b: highNotes[1], dir: -1 },
        { a: highNotes[1], b: highNotes[2], dir: -1 },
      ];
      arcs.forEach(({ a, b, dir }) => {
        const pa = noteXY(a);
        const pb = noteXY(b);
        const mx = (pa.x + pb.x) / 2;
        const cy = pa.y + dir * 24;
        const startX = isH ? pa.x + 6 : pb.x - 6;
        const endX = isH ? pb.x - 6 : pa.x + 6;
        const yOff = pa.y + dir * 13;
        addEl("path", {
          d: "M " + startX + " " + yOff + " Q " + mx + " " + cy + " " + endX + " " + yOff,
          fill: "none",
          stroke: "#e8685a",
          "stroke-width": 2.6,
        });
        const t = addEl("text", {
          x: mx,
          y: dir < 0 ? cy - 2 : cy + 9,
          "text-anchor": "middle",
          "font-family": "Space Mono, monospace",
          "font-size": 10.5,
          "font-weight": 700,
          fill: "#c93f32",
        });
        t.textContent = isH ? "H →" : "← P";
      });
    } else if (techId === "bends") {
      box.notes.forEach((n) => {
        const p = noteXY(n);
        if (n.isBend) {
          // Orange halo + upward bend arrow
          addEl("circle", {
            cx: p.x,
            cy: p.y,
            r: 17.5,
            fill: "none",
            stroke: "#e8722c",
            "stroke-width": 2.6,
            "stroke-dasharray": "4 3",
          });
          const t = addEl("text", {
            x: p.x,
            y: p.y - 20,
            "text-anchor": "middle",
            "font-family": "Space Mono, monospace",
            "font-size": 10.5,
            "font-weight": 700,
            fill: "#c94a15",
          });
          t.textContent = "⤴ BEND";
        } else if (n.isRoot) {
          const t = addEl("text", {
            x: p.x,
            y: p.y - 19,
            "text-anchor": "middle",
            "font-family": "Space Mono, monospace",
            "font-size": 11,
            "font-weight": 700,
            fill: "#2563eb",
          });
          t.textContent = "〜 VIB";
        }
      });
    }

    // Draw ONLY the 5 notes of the active box (exact match to user's screenshot!)
    box.notes.forEach((n) => {
      const p = noteXY(n);
      const g = addEl("g", { class: "fb-note-group" });

      const circle = addEl(
        "circle",
        {
          cx: p.x,
          cy: p.y,
          r: n.isRoot ? 14 : 13,
          fill: n.isRoot ? "#2563eb" : "#fffdf8",
          stroke: n.isRoot ? "#141a29" : "#2563eb",
          "stroke-width": n.isRoot ? 2.4 : 2.2,
        },
        g,
      );

      const lbl = addEl(
        "text",
        {
          x: p.x,
          y: p.y + 4,
          "text-anchor": "middle",
          "font-family": "Space Mono, monospace",
          "font-size": 11,
          "font-weight": 700,
          fill: n.isRoot ? "#ffffff" : "#141a29",
        },
        g,
      );
      lbl.textContent = pp.labelMode === "notes" ? ppNoteName(n.pc) : n.deg;

      g.addEventListener("click", () => {
        W.audio.ensureAudio();
        W.audio.playLeadNote(W.audio.getTime() + 0.005, n.midi, 0.95, 0.92);
        circle.setAttribute("r", n.isRoot ? "16.5" : "15.5");
        setTimeout(() => circle.setAttribute("r", n.isRoot ? "14" : "13"), 160);
      });
    });

    container.innerHTML = "";
    container.appendChild(svg);

    // Auto-center active 5-note box on narrow mobile screens
    const outer = container.parentElement;
    if (outer && outer.scrollWidth > outer.clientWidth + 10) {
      const boxCenterRatio = (xL + xR) / 2 / W_SVG;
      const targetScroll = Math.max(0, boxCenterRatio * outer.scrollWidth - outer.clientWidth / 2);
      outer.scrollTo({ left: targetScroll, behavior: "smooth" });
    }
  }

  function ppRenderAll() {
    ppSyncProgSelect();
    ppRenderLocBar();
    ppRenderChords();
    ppRenderHeroAndPills();
    ppRenderFretboard();
  }

  function ppSchedulerTick() {
    if (!pp.isPlaying) return;
    const A = W.audio;
    const now = A.getTime();
    const beatSec = 60 / pp.bpm;
    const prog = ppGetProg();
    const totalProgBeats = prog.chords.length * 4;
    const segBeats = ppSegmentBars() * 4;

    while (pp.nextBeatTime < now + 0.14) {
      const t = pp.nextBeatTime;
      const delayMs = Math.max(0, (t - now) * 1000);

      // Check technique transition right on Beat 0 of new segment
      if (pp.beatIndex > 0 && pp.beatIndex % segBeats === 0) {
        if (pp.mode === "guided") {
          if (pp.techIdx < PP_TECHNIQUES.length - 1) {
            pp.techIdx++;
          } else {
            // Completed all 4 guided techniques -> transition seamlessly into 10s Test Mode!
            pp.mode = "test";
            pp.testRoundsDone = 0;
            pp.techIdx = ppPickRandomNextTech(pp.techIdx);
            pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
          }
        } else {
          pp.techIdx = pp.nextTechIdx;
          pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
          pp.testRoundsDone++;
        }
        pp.beatIndex = 0;
        A.playSwitchChime(t);
      }

      const cycleBeat = pp.chordBeatIndex % totalProgBeats;
      const chordIdx = Math.floor(cycleBeat / 4);
      const beatInBar = cycleBeat % 4;
      const ch = prog.chords[chordIdx];

      // Groove + Harmony playback
      if (beatInBar === 0) {
        A.playKick(t, 0.72);
        A.playChord(t, ch.voicing, beatSec * 3.85, 0.68);
        A.playBass(t, ch.bassMidi, beatSec * 1.85, 0.76);
      } else if (beatInBar === 2) {
        A.playKick(t, 0.56);
        A.playBass(t, ch.bassMidi + 7, beatSec * 1.5, 0.55);
        A.playChord(t, ch.voicing, beatSec * 1.8, 0.38);
      } else {
        A.playSnare(t, 0.52);
      }
      A.playHiHat(t, beatInBar === 0, 0.52);
      A.playHiHat(t + beatSec * 0.5, false, 0.32);

      // Snapshot UI state for scheduled frame
      const snapBeatIdx = pp.beatIndex;
      const snapTechIdx = pp.techIdx;
      const snapNextTechIdx = pp.nextTechIdx;
      const snapMode = pp.mode;
      const snapRounds = pp.testRoundsDone;

      const h = setTimeout(() => {
        if (!pp.isPlaying) return;
        const techChanged = pp.lastRenderedTech !== snapTechIdx;
        pp.activeChordIdx = chordIdx;
        pp.activeBeatInBar = beatInBar;
        pp.lastRenderedTech = snapTechIdx;
        ppRenderChords();

        // Sync hero & progress
        const prevBeat = pp.beatIndex;
        pp.beatIndex = snapBeatIdx;
        pp.techIdx = snapTechIdx;
        pp.nextTechIdx = snapNextTechIdx;
        pp.mode = snapMode;
        pp.testRoundsDone = snapRounds;
        ppRenderHeroAndPills();
        if (techChanged) ppRenderFretboard();
        pp.beatIndex = prevBeat;
      }, delayMs);
      pp.uiHandles.push(h);

      pp.beatIndex++;
      pp.chordBeatIndex++;
      pp.nextBeatTime += beatSec;
    }
  }

  function startPenta() {
    if (pp.isPlaying) return;
    stopOtherTabs();

    const A = W.audio;
    A.ensureAudio();
    pp.isPlaying = true;
    pp.lastRenderedTech = -1;
    if (pp.mode === "test" && pp.nextTechIdx === pp.techIdx) {
      pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
    }
    pp.nextBeatTime = A.getTime() + 0.05;
    pp.schedHandle = setInterval(ppSchedulerTick, 25);

    document.getElementById("ppStartBtn").disabled = true;
    document.getElementById("ppPauseBtn").disabled = false;
    ppRenderAll();
  }

  function pausePenta() {
    pp.isPlaying = false;
    if (pp.schedHandle) {
      clearInterval(pp.schedHandle);
      pp.schedHandle = null;
    }
    pp.uiHandles.forEach((h) => clearTimeout(h));
    pp.uiHandles = [];
    pp.activeBeatInBar = -1;

    const sBtn = document.getElementById("ppStartBtn");
    const pBtn = document.getElementById("ppPauseBtn");
    if (sBtn) sBtn.disabled = false;
    if (pBtn) pBtn.disabled = true;
    if (activeExercise && activeExercise.kind === "penta") {
      ppRenderChords();
      ppRenderHeroAndPills();
    }
  }

  function resetPenta() {
    pausePenta();
    pp.techIdx = 0;
    pp.nextTechIdx = pp.mode === "test" ? ppPickRandomNextTech(0) : 1;
    pp.beatIndex = 0;
    pp.chordBeatIndex = 0;
    pp.activeChordIdx = 0;
    pp.testRoundsDone = 0;
    ppRenderAll();
  }

  // =========================================================================
  // SHARED CONTROLS, INIT & DEEP-LINKING
  // =========================================================================
  function stopOtherTabs() {
    if (W.rhythmLab && W.rhythmLab.stop) W.rhythmLab.stop();
    if (W.backing && W.backing.stop) W.backing.stop();
    if (W.harmony && W.harmony.stop) W.harmony.stop();
  }

  function start() {
    if (!activeExercise) return;
    if (activeExercise.kind === "penta") startPenta();
    else startClassic();
  }

  function pauseAll() {
    pauseClassic();
    pausePenta();
  }

  function init() {
    renderLibrary();

    // Classic Drill listeners
    document.getElementById("dpBackBtn").addEventListener("click", closeDrill);
    document.getElementById("dpStartBtn").addEventListener("click", startClassic);
    document.getElementById("dpPauseBtn").addEventListener("click", pauseClassic);
    document.getElementById("dpResetBtn").addEventListener("click", resetClassic);
    document.getElementById("dpNextBtn").addEventListener("click", () => {
      if (!activeExercise || activeExercise.kind !== "classic") return;
      stepIdx = (stepIdx + 1) % activeExercise.steps.length;
      elapsedSec = 0;
      const s = activeExercise.steps[stepIdx];
      if (s.subOverride) {
        sub = s.subOverride;
        syncSubSeg();
      }
      if (running) W.audio.playSwitchChime(W.audio.getTime());
      updateUI();
    });

    document.getElementById("dpBpmSlider").addEventListener("input", (e) => {
      bpm = parseInt(e.target.value, 10);
      document.getElementById("dpBpmVal").textContent = bpm + " BPM";
    });
    document.querySelectorAll("#dpSubSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        sub = b.dataset.dpsub;
        syncSubSeg();
      });
    });
    document.querySelectorAll("#dpBackingSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        backing = b.dataset.dpbacking;
        document.querySelectorAll("#dpBackingSeg button").forEach((x) => x.classList.toggle("active", x === b));
      });
    });
    document.querySelectorAll("#dpLadderSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        autoLadder = b.dataset.dpladder === "1";
        document.querySelectorAll("#dpLadderSeg button").forEach((x) => x.classList.toggle("active", x === b));
        if (autoLadder) sub = "8th";
        syncSubSeg();
      });
    });

    // Pentatonic Phrasing Trainer listeners
    const ppKeySel = document.getElementById("ppKeySelect");
    PP_KEYS.forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k.label;
      opt.textContent = k.label;
      ppKeySel.appendChild(opt);
    });
    ppKeySel.value = pp.keyLabel;

    ppKeySel.addEventListener("change", (e) => {
      pp.keyLabel = e.target.value;
      ppRenderAll();
    });

    document.querySelectorAll("#ppScaleSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        pp.scale = b.dataset.ppscale;
        document.querySelectorAll("#ppScaleSeg button").forEach((x) => x.classList.toggle("active", x === b));
        ppSyncProgSelect();
        ppRenderAll();
      });
    });

    document.getElementById("ppProgSelect").addEventListener("change", (e) => {
      pp.progId = e.target.value;
      pp.chordBeatIndex = 0;
      pp.activeChordIdx = 0;
      ppRenderChords();
    });

    document.getElementById("ppBpmSlider").addEventListener("input", (e) => {
      pp.bpm = parseInt(e.target.value, 10);
      document.getElementById("ppBpmVal").textContent = pp.bpm + " BPM";
      ppRenderHeroAndPills();
    });

    document.querySelectorAll("#ppLabelSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        pp.labelMode = b.dataset.pplabel;
        document.querySelectorAll("#ppLabelSeg button").forEach((x) => x.classList.toggle("active", x === b));
        ppRenderFretboard();
      });
    });

    document.querySelectorAll("#ppModeSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        pp.mode = b.dataset.ppmode;
        pp.beatIndex = 0;
        pp.testRoundsDone = 0;
        if (pp.mode === "test") {
          pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
        } else {
          pp.techIdx = 0;
        }
        ppRenderAll();
      });
    });

    document.querySelectorAll("#ppPaceSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        pp.testBars = parseInt(b.dataset.pppace, 10);
        pp.beatIndex = 0;
        document.querySelectorAll("#ppPaceSeg button").forEach((x) => x.classList.toggle("active", x === b));
        ppRenderHeroAndPills();
      });
    });

    document.getElementById("ppBackBtn").addEventListener("click", closeDrill);
    document.getElementById("ppStartBtn").addEventListener("click", startPenta);
    document.getElementById("ppPauseBtn").addEventListener("click", pausePenta);
    document.getElementById("ppResetBtn").addEventListener("click", resetPenta);

    document.getElementById("ppNextBtn").addEventListener("click", () => {
      if (pp.mode === "test") {
        pp.techIdx = ppPickRandomNextTech(pp.techIdx);
        pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
        pp.testRoundsDone++;
      } else {
        pp.techIdx = (pp.techIdx + 1) % PP_TECHNIQUES.length;
      }
      pp.beatIndex = 0;
      if (pp.isPlaying) W.audio.playSwitchChime(W.audio.getTime());
      ppRenderHeroAndPills();
      ppRenderFretboard();
    });

    document.getElementById("ppTestJumpBtn").addEventListener("click", () => {
      pp.mode = pp.mode === "guided" ? "test" : "guided";
      pp.beatIndex = 0;
      pp.testRoundsDone = 0;
      if (pp.mode === "test") {
        pp.nextTechIdx = ppPickRandomNextTech(pp.techIdx);
      }
      if (pp.isPlaying) W.audio.playSwitchChime(W.audio.getTime());
      ppRenderAll();
    });

    ppSyncProgSelect();
  }

  function applyQuery(params) {
    const drillId = params.get("drill");
    if (drillId && EXERCISES.some((e) => e.id === drillId)) {
      openDrill(drillId);
    }

    if (activeExercise && activeExercise.kind === "penta") {
      const k = params.get("key");
      if (k) {
        const match = PP_KEYS.find((x) => x.label.toLowerCase() === k.toLowerCase());
        if (match) {
          pp.keyLabel = match.label;
          document.getElementById("ppKeySelect").value = match.label;
        }
      }
      const sc = params.get("scale");
      if (sc === "major" || sc === "minor") {
        pp.scale = sc;
        document.querySelectorAll("#ppScaleSeg button").forEach((x) => x.classList.toggle("active", x.dataset.ppscale === sc));
        ppSyncProgSelect();
      }
      const pr = params.get("prog");
      if (pr) {
        pp.progId = pr;
      }
      const loc = params.get("loc");
      if (loc && STRING_PAIRS.some((p) => p.id === loc)) {
        pp.locId = loc;
      }
      const mode = params.get("mode");
      if (mode === "guided" || mode === "test") {
        pp.mode = mode;
      }
      const lbl = params.get("label") || params.get("labels");
      if (lbl === "notes" || lbl === "degrees") {
        pp.labelMode = lbl;
        document.querySelectorAll("#ppLabelSeg button").forEach((x) => x.classList.toggle("active", x.dataset.pplabel === lbl));
      }
      const bpmParam = parseInt(params.get("bpm"), 10);
      if (bpmParam >= 60 && bpmParam <= 140) {
        pp.bpm = bpmParam;
        document.getElementById("ppBpmSlider").value = pp.bpm;
        document.getElementById("ppBpmVal").textContent = pp.bpm + " BPM";
      }
      ppRenderAll();
      return;
    }

    const bpmParam = parseInt(params.get("bpm"), 10);
    if (bpmParam >= 50 && bpmParam <= 170) {
      bpm = bpmParam;
      document.getElementById("dpBpmSlider").value = bpm;
      document.getElementById("dpBpmVal").textContent = bpm + " BPM";
    }
    const subParam = params.get("sub");
    if (subParam && ["8th", "triplet", "16th"].includes(subParam)) {
      sub = subParam;
      syncSubSeg();
    }
    const bk = params.get("backing");
    if (bk === "groove" || bk === "click") {
      backing = bk;
      document.querySelectorAll("#dpBackingSeg button").forEach((x) => x.classList.toggle("active", x.dataset.dpbacking === bk));
    }
    const lad = params.get("ladder");
    if (lad === "1" || lad === "0") {
      autoLadder = lad === "1";
      document.querySelectorAll("#dpLadderSeg button").forEach((x) => x.classList.toggle("active", x.dataset.dpladder === lad));
      syncSubSeg();
    }
  }

  function getQueryParams() {
    const p = new URLSearchParams();
    p.set("tab", "drills");
    if (activeExercise) {
      p.set("drill", activeExercise.id);
      if (activeExercise.kind === "penta") {
        p.set("key", pp.keyLabel);
        p.set("scale", pp.scale);
        p.set("prog", pp.progId);
        p.set("loc", pp.locId);
        p.set("mode", pp.mode);
        p.set("bpm", String(pp.bpm));
        if (pp.labelMode !== "notes") p.set("label", pp.labelMode);
      } else {
        p.set("bpm", String(bpm));
        p.set("sub", sub);
        p.set("backing", backing);
        if (autoLadder) p.set("ladder", "1");
      }
    }
    return p;
  }

  W.drills = {
    init,
    start,
    pause: pauseAll,
    openDrill,
    applyQuery,
    getQueryParams,
    EXERCISES,
    isRunning: () => running || pp.isPlaying,
  };
})(window.Woodshed);
