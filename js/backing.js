/* Woodshed Backing Track Studio — Realistic Drums + Bass + Pre-Selected Cadences */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  const NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const KEYS = [
    { label: "C", midi: 48 },
    { label: "G", midi: 43 },
    { label: "D", midi: 50 },
    { label: "A", midi: 45 },
    { label: "E", midi: 40 },
    { label: "F", midi: 41 },
    { label: "Bb", midi: 46 },
    { label: "B", midi: 47 },
  ];

  const CHORD_QUALITIES = {
    maj: { suffix: "", intervals: [0, 4, 7] },
    min: { suffix: "m", intervals: [0, 3, 7] },
    "7": { suffix: "7", intervals: [0, 4, 7, 10] },
    maj7: { suffix: "maj7", intervals: [0, 4, 7, 11] },
    m7: { suffix: "m7", intervals: [0, 3, 7, 10] },
    dim: { suffix: "dim", intervals: [0, 3, 6] },
    aug: { suffix: "aug", intervals: [0, 4, 8] },
    sus2: { suffix: "sus2", intervals: [0, 2, 7] },
    sus4: { suffix: "sus4", intervals: [0, 5, 7] },
    "5": { suffix: "5", intervals: [0, 7] },
    "6": { suffix: "6", intervals: [0, 4, 7, 9] },
    m6: { suffix: "m6", intervals: [0, 3, 7, 9] },
    add9: { suffix: "add9", intervals: [0, 4, 7, 14] },
    "9": { suffix: "9", intervals: [0, 4, 7, 10, 14] },
    m9: { suffix: "m9", intervals: [0, 3, 7, 10, 14] },
    maj9: { suffix: "maj9", intervals: [0, 4, 7, 11, 14] },
  };

  const NOTE_SEMITONES = {
    C: 0, "B#": 0,
    "C#": 1, Db: 1,
    D: 2,
    "D#": 3, Eb: 3,
    E: 4, Fb: 4,
    F: 5, "E#": 5,
    "F#": 6, Gb: 6,
    G: 7,
    "G#": 8, Ab: 8,
    A: 9,
    "A#": 10, Bb: 10,
    B: 11, Cb: 11,
  };

  const CUSTOM_STORAGE_KEY = "woodshedCustomCadences";
  let customCadences = {}; // { name: [ { name, rootSemi, q } ] }
  let activeCustomSteps = null; // when non-null, overrides transposing CADENCES

  const CADENCES = [
    {
      id: "pop",
      name: "Pop / Rock (I – V – vi – IV)",
      defaultBpm: 96,
      defaultGroove: "rock",
      steps: [
        { roman: "I", deg: 0, q: "maj" },
        { roman: "V", deg: 7, q: "maj" },
        { roman: "vi", deg: 9, q: "min" },
        { roman: "IV", deg: 5, q: "maj" },
      ],
    },
    {
      id: "jazz-251",
      name: "Jazz Cadence (ii7 – V7 – Imaj7)",
      defaultBpm: 112,
      defaultGroove: "jazz",
      steps: [
        { roman: "ii7", deg: 2, q: "m7" },
        { roman: "V7", deg: 7, q: "7" },
        { roman: "Imaj7", deg: 0, q: "maj7" },
        { roman: "Imaj7", deg: 0, q: "maj7" },
      ],
    },
    {
      id: "blues-12",
      name: "12-Bar Blues (I7 – IV7 – V7)",
      defaultBpm: 94,
      defaultGroove: "shuffle",
      steps: [
        { roman: "I7", deg: 0, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "IV7", deg: 5, q: "7" },
        { roman: "IV7", deg: 5, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "V7", deg: 7, q: "7" },
        { roman: "IV7", deg: 5, q: "7" },
        { roman: "I7", deg: 0, q: "7" },
        { roman: "V7", deg: 7, q: "7" },
      ],
    },
    {
      id: "rock-145",
      name: "Classic Rock (I – IV – V – IV)",
      defaultBpm: 108,
      defaultGroove: "rock",
      steps: [
        { roman: "I", deg: 0, q: "maj" },
        { roman: "IV", deg: 5, q: "maj" },
        { roman: "V", deg: 7, q: "maj" },
        { roman: "IV", deg: 5, q: "maj" },
      ],
    },
    {
      id: "dorian-vamp",
      name: "Dorian Jam Vamp (i7 – IV7)",
      defaultBpm: 98,
      defaultGroove: "funk",
      steps: [
        { roman: "i7", deg: 0, q: "m7" },
        { roman: "IV7", deg: 5, q: "7" },
      ],
    },
    {
      id: "andalusian",
      name: "Minor / Andalusian (i – bVII – bVI – V)",
      defaultBpm: 92,
      defaultGroove: "halftime",
      steps: [
        { roman: "i", deg: 0, q: "min" },
        { roman: "bVII", deg: 10, q: "maj" },
        { roman: "bVI", deg: 8, q: "maj" },
        { roman: "V", deg: 7, q: "maj" },
      ],
    },
    {
      id: "mixolydian",
      name: "Mixolydian Jam (I – bVII – IV – I)",
      defaultBpm: 100,
      defaultGroove: "rock",
      steps: [
        { roman: "I", deg: 0, q: "maj" },
        { roman: "bVII", deg: 10, q: "maj" },
        { roman: "IV", deg: 5, q: "maj" },
        { roman: "I", deg: 0, q: "maj" },
      ],
    },
  ];

  const GROOVES = [
    { id: "rock", name: "Rock 4/4" },
    { id: "shuffle", name: "Shuffle / Blues" },
    { id: "funk", name: "Funk 16th" },
    { id: "jazz", name: "Jazz Ride" },
    { id: "halftime", name: "Half-Time" },
    { id: "click", name: "Click Only" },
  ];

  const state = {
    cadenceId: "pop",
    keyLabel: "C",
    grooveId: "rock",
    bpm: 96,
    barsPerChord: 1,
    countInBars: 1,
    drumVol: 0.8,
    chordVol: 0.6,
    bassVol: 0.7,
    clickVol: 0.0,
    isPlaying: false,
    beatIndex: 0,
    nextBeatTime: 0,
    currentStepIdx: 0,
    currentBeatInChord: 0,
  };

  let schedHandle = null;
  let uiHandles = [];

  // Tiny micro-timing jitter (±4ms) so drums feel human instead of robotic
  function humanize(t, maxSec = 0.004) {
    return t + (Math.random() * 2 - 1) * maxSec;
  }

  function getCadence() {
    if (activeCustomSteps && activeCustomSteps.length) {
      return {
        id: "custom",
        name: "Custom Progression",
        defaultBpm: state.bpm,
        defaultGroove: state.grooveId,
        steps: activeCustomSteps,
      };
    }
    return CADENCES.find((c) => c.id === state.cadenceId) || CADENCES[0];
  }

  function parseChordToken(raw) {
    const token = raw.trim();
    if (!token) return null;
    const m = token.match(/^([A-Ga-g])([#b]?)(.*)$/);
    if (!m) return null;
    const rootName = m[1].toUpperCase() + m[2];
    const semi = NOTE_SEMITONES[rootName];
    if (semi === undefined) return null;

    let qRaw = m[3].trim();
    let q = "maj";
    if (qRaw === "" || qRaw.toLowerCase() === "maj") q = "maj";
    else if (qRaw === "m" || qRaw === "min" || qRaw === "-") q = "min";
    else if (qRaw === "M7" || qRaw.toLowerCase() === "maj7" || qRaw === "Δ7") q = "maj7";
    else if (qRaw === "min7" || qRaw === "m7" || qRaw === "-7") q = "m7";
    else if (qRaw === "M9" || qRaw.toLowerCase() === "maj9") q = "maj9";
    else if (qRaw === "min9" || qRaw === "m9") q = "m9";
    else if (qRaw === "min6" || qRaw === "m6") q = "m6";
    else if (qRaw === "sus") q = "sus4";
    else if (CHORD_QUALITIES[qRaw.toLowerCase()]) q = qRaw.toLowerCase();
    else return null;

    return {
      literal: true,
      roman: "CUSTOM",
      name: rootName + CHORD_QUALITIES[q].suffix,
      rootSemi: semi,
      q,
    };
  }

  function parseCustomProgression(text) {
    const parts = text
      .replace(/→/g, "|")
      .split(/[|,\s]+/)
      .filter(Boolean);
    const steps = [];
    const bad = [];
    parts.forEach((p) => {
      if (p === "-") return;
      const parsed = parseChordToken(p);
      if (parsed) steps.push(parsed);
      else bad.push(p);
    });
    return { steps, bad };
  }

  function loadCustomStorage() {
    try {
      customCadences = JSON.parse(localStorage.getItem(CUSTOM_STORAGE_KEY) || "{}");
    } catch (e) {
      customCadences = {};
    }
  }

  function populateCadenceSelect() {
    const cadSel = document.getElementById("btCadenceSelect");
    cadSel.innerHTML = "";

    const biGroup = document.createElement("optgroup");
    biGroup.label = "Built-in Cadences";
    CADENCES.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = "builtin:" + c.id;
      opt.textContent = c.name;
      biGroup.appendChild(opt);
    });
    cadSel.appendChild(biGroup);

    const names = Object.keys(customCadences);
    if (names.length) {
      const myGroup = document.createElement("optgroup");
      myGroup.label = "My Saved Cadences";
      names.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = "custom:" + name;
        opt.textContent = name;
        myGroup.appendChild(opt);
      });
      cadSel.appendChild(myGroup);
    }
  }

  function getKeyObj() {
    return KEYS.find((k) => k.label === state.keyLabel) || KEYS[0];
  }

  function getGrooveName() {
    const g = GROOVES.find((x) => x.id === state.grooveId);
    return g ? g.name : "Rock 4/4";
  }

  function resolveChord(step) {
    if (step.literal) {
      // Keep bass around C2-B2 range and chords cleanly around C4-B4
      const rootMidi = 48 + step.rootSemi;
      const intervals = CHORD_QUALITIES[step.q].intervals;
      const voicing = intervals.map((iv) => rootMidi + 12 + iv);
      const bassMidi = rootMidi - (step.rootSemi >= 7 ? 24 : 12);
      const thirdIv = intervals[1] || 4;
      const fifthIv = intervals[2] || 7;
      return { name: step.name, roman: "BAR", voicing, bassMidi, thirdIv, fifthIv };
    }
    const key = getKeyObj();
    const rootMidi = key.midi + step.deg;
    const intervals = CHORD_QUALITIES[step.q].intervals;
    const name = NOTE_NAMES[rootMidi % 12] + CHORD_QUALITIES[step.q].suffix;
    const voicing = intervals.map((iv) => rootMidi + 12 + iv);
    const bassMidi = rootMidi - 12;
    const thirdIv = intervals[1] || 4;
    const fifthIv = intervals[2] || 7;
    return { name, roman: step.roman, voicing, bassMidi, thirdIv, fifthIv };
  }

  function renderStrip() {
    const strip = document.getElementById("btChordStrip");
    if (!strip) return;
    const cad = getCadence();
    strip.innerHTML = "";
    cad.steps.forEach((step, idx) => {
      const ch = resolveChord(step);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chord-card" + (idx === state.currentStepIdx ? " active" : "");
      btn.innerHTML =
        '<div class="cc-roman">' + ch.roman + '</div><div class="cc-name">' + ch.name + "</div>";
      btn.addEventListener("click", () => {
        state.currentStepIdx = idx;
        state.currentBeatInChord = 0;
        if (state.isPlaying) {
          state.beatIndex = idx * state.barsPerChord * 4;
        }
        updateStageUI(0);
      });
      strip.appendChild(btn);
    });
  }

  function updateStageUI(beatInBar, isCountIn, countInBeatLeft) {
    const cad = getCadence();
    const curStep = cad.steps[state.currentStepIdx % cad.steps.length];
    const nextStep = cad.steps[(state.currentStepIdx + 1) % cad.steps.length];
    const curChord = resolveChord(curStep);
    const nextChord = resolveChord(nextStep);

    document.getElementById("btKeyBadge").textContent = activeCustomSteps
      ? "Custom Chords"
      : "Key: " + state.keyLabel;
    document.getElementById("btBpmBadge").textContent = state.bpm + " BPM";

    if (isCountIn) {
      document.getElementById("btRomanNow").textContent = "COUNT-IN";
      document.getElementById("btChordNow").textContent = String(countInBeatLeft);
      document.getElementById("btGrooveNow").textContent = getGrooveName() + " · Get ready…";
    } else {
      document.getElementById("btRomanNow").textContent = curChord.roman;
      document.getElementById("btChordNow").textContent = curChord.name;
      document.getElementById("btGrooveNow").textContent =
        getGrooveName() +
        " · Bar " +
        (state.currentStepIdx + 1) +
        " of " +
        cad.steps.length;
    }

    document.getElementById("btChordNext").textContent = nextChord.name;

    document.querySelectorAll("#btBeatDots .beat-dot").forEach((d, i) => {
      const lit = state.isPlaying && i === beatInBar;
      d.classList.toggle("lit", lit);
      d.classList.toggle("one", lit && i === 0);
    });

    document.querySelectorAll("#btChordStrip .chord-card").forEach((el, idx) => {
      el.classList.toggle("active", idx === state.currentStepIdx);
    });
  }

  function scheduleDrumBeat(time, beatInBar, beatSec, isLastBarOfChord) {
    const A = W.audio;
    const v = state.drumVol;
    if (v <= 0) return;

    switch (state.grooveId) {
      case "rock": {
        if (beatInBar === 0) {
          A.playKick(time, v);
        } else if (beatInBar === 2) {
          A.playKick(time, v * 0.92);
          A.playKick(humanize(time + beatSec * 0.5, 0.003), v * 0.62);
        } else {
          A.playSnare(time, v);
        }
        A.playHiHat(humanize(time, 0.003), beatInBar === 0, v * 0.95);
        // Open hat splash on the '&' of 4 at the end of a chord bar for lift
        const openEnd = isLastBarOfChord && beatInBar === 3;
        A.playHiHat(humanize(time + beatSec * 0.5, 0.004), openEnd, v * 0.72, openEnd);
        break;
      }
      case "shuffle": {
        if (beatInBar === 0 || beatInBar === 2) {
          A.playKick(time, v * 0.95);
        } else {
          A.playSnare(time, v * 0.95);
          // Soft ghost snare on the shuffle skip
          A.playSnare(humanize(time + beatSec * (2 / 3), 0.004), v * 0.22);
        }
        A.playRide(humanize(time, 0.003), beatInBar === 0, v * 0.92);
        A.playRide(humanize(time + beatSec * (2 / 3), 0.004), false, v * 0.68);
        break;
      }
      case "funk": {
        if (beatInBar === 0) {
          A.playKick(time, v);
          A.playKick(humanize(time + beatSec * 0.75, 0.003), v * 0.72);
        } else if (beatInBar === 1) {
          A.playSnare(time, v * 0.98);
          A.playSnare(humanize(time + beatSec * 0.75, 0.003), v * 0.26); // ghost
        } else if (beatInBar === 2) {
          A.playKick(humanize(time + beatSec * 0.5, 0.003), v * 0.88);
          A.playSnare(humanize(time + beatSec * 0.25, 0.003), v * 0.24); // ghost
        } else {
          A.playSnare(time, v * 0.96);
          A.playSnare(humanize(time + beatSec * 0.5, 0.003), v * 0.28); // ghost
        }
        for (let s = 0; s < 4; s++) {
          const isAccent = s === 0;
          const isOpen = isLastBarOfChord && beatInBar === 3 && s === 2;
          A.playHiHat(
            humanize(time + beatSec * (s * 0.25), 0.003),
            isAccent || isOpen,
            v * (s % 2 === 0 ? 0.9 : 0.52),
            isOpen,
          );
        }
        break;
      }
      case "jazz": {
        if (beatInBar === 0) A.playKick(time, v * 0.45);
        A.playRide(humanize(time, 0.003), beatInBar === 0 || beatInBar === 2, v * 0.95);
        if (beatInBar === 1 || beatInBar === 3) {
          A.playHiHat(humanize(time, 0.003), true, v * 0.78);
          A.playRide(humanize(time + beatSec * (2 / 3), 0.005), false, v * 0.65);
        }
        // Subtle feathered ghost snare
        if (beatInBar === 3 && isLastBarOfChord) {
          A.playSnare(humanize(time + beatSec * (2 / 3), 0.004), v * 0.24);
        }
        break;
      }
      case "halftime": {
        if (beatInBar === 0) {
          A.playKick(time, v);
          A.playKick(humanize(time + beatSec * 0.75, 0.003), v * 0.58);
        } else if (beatInBar === 2) {
          A.playSnare(time, v);
        } else if (beatInBar === 3) {
          A.playSnare(humanize(time + beatSec * 0.5, 0.003), v * 0.25);
        }
        A.playHiHat(humanize(time, 0.003), beatInBar === 0, v * 0.75);
        A.playHiHat(
          humanize(time + beatSec * 0.5, 0.004),
          false,
          v * 0.55,
          isLastBarOfChord && beatInBar === 3,
        );
        break;
      }
      case "click":
      default:
        A.playClick(time, beatInBar === 0, Math.max(0.6, v));
        break;
    }
  }

  // Rhythm-locked bassline following chord roots, 5ths, octaves, and approach tones
  function scheduleBassBeat(time, beatInBar, beatSec, chord, nextChord, isLastBarOfChord) {
    const A = W.audio;
    const v = state.bassVol;
    if (v <= 0) return;

    const r = chord.bassMidi;
    const third = r + chord.thirdIv;
    const fifth = r + chord.fifthIv;
    const oct = r + 12;
    const approach =
      nextChord.bassMidi > r ? nextChord.bassMidi - 1 : nextChord.bassMidi + 1;

    switch (state.grooveId) {
      case "rock":
        if (beatInBar === 0) {
          A.playBass(time, r, beatSec * 0.55, v);
          A.playBass(time + beatSec * 0.5, r, beatSec * 0.42, v * 0.72);
        } else if (beatInBar === 1) {
          A.playBass(time, r, beatSec * 0.45, v * 0.65);
          A.playBass(time + beatSec * 0.5, fifth, beatSec * 0.42, v * 0.75);
        } else if (beatInBar === 2) {
          A.playBass(time, r, beatSec * 0.52, v * 0.92);
          A.playBass(time + beatSec * 0.5, r, beatSec * 0.45, v * 0.78);
        } else {
          A.playBass(time, fifth, beatSec * 0.45, v * 0.72);
          A.playBass(
            time + beatSec * 0.5,
            isLastBarOfChord ? approach : r,
            beatSec * 0.45,
            v * 0.8,
          );
        }
        break;

      case "shuffle":
        if (beatInBar === 0) {
          A.playBass(time, r, beatSec * 0.68, v);
        } else if (beatInBar === 1) {
          A.playBass(time, third, beatSec * 0.65, v * 0.84);
        } else if (beatInBar === 2) {
          A.playBass(time, fifth, beatSec * 0.65, v * 0.88);
        } else {
          A.playBass(time, isLastBarOfChord ? approach : third, beatSec * 0.62, v * 0.82);
        }
        break;

      case "funk":
        if (beatInBar === 0) {
          A.playBass(time, r, beatSec * 0.34, v);
          A.playBass(time + beatSec * 0.75, r, beatSec * 0.24, v * 0.78);
        } else if (beatInBar === 1) {
          A.playBass(time + beatSec * 0.5, oct, beatSec * 0.24, v * 0.7);
        } else if (beatInBar === 2) {
          A.playBass(time + beatSec * 0.5, r, beatSec * 0.32, v * 0.88);
        } else {
          A.playBass(time, fifth, beatSec * 0.28, v * 0.76);
          A.playBass(
            time + beatSec * 0.5,
            isLastBarOfChord ? approach : r,
            beatSec * 0.26,
            v * 0.78,
          );
        }
        break;

      case "jazz":
        // Classic walking quarter-note bass line
        if (beatInBar === 0) A.playBass(time, r, beatSec * 0.9, v * 0.95);
        else if (beatInBar === 1) A.playBass(time, third, beatSec * 0.88, v * 0.82);
        else if (beatInBar === 2) A.playBass(time, fifth, beatSec * 0.88, v * 0.84);
        else A.playBass(time, isLastBarOfChord ? approach : r + 2, beatSec * 0.85, v * 0.86);
        break;

      case "halftime":
        if (beatInBar === 0) {
          A.playBass(time, r, beatSec * 0.75, v);
          A.playBass(time + beatSec * 0.75, r, beatSec * 0.38, v * 0.68);
        } else if (beatInBar === 2) {
          A.playBass(time, fifth, beatSec * 0.9, v * 0.75);
        } else if (beatInBar === 3 && isLastBarOfChord) {
          A.playBass(time + beatSec * 0.5, approach, beatSec * 0.45, v * 0.76);
        }
        break;

      case "click":
      default:
        if (beatInBar === 0) A.playBass(time, r, beatSec * 1.4, v * 0.78);
        break;
    }
  }

  function schedulerTick() {
    if (!state.isPlaying) return;
    const A = W.audio;
    const now = A.getTime();
    const beatSec = 60 / state.bpm;
    const cad = getCadence();
    const beatsPerChord = state.barsPerChord * 4;
    const totalBeatsInCycle = cad.steps.length * beatsPerChord;

    while (state.nextBeatTime < now + 0.14) {
      const bi = state.beatIndex;
      const t = state.nextBeatTime;
      const delayMs = Math.max(0, (t - now) * 1000);

      if (bi < 0) {
        const ciBeatInBar = (bi + 400) % 4;
        const beatsLeft = Math.abs(bi);
        A.playClick(t, ciBeatInBar === 0, 0.9);
        const h = setTimeout(() => {
          if (state.isPlaying) updateStageUI(ciBeatInBar, true, beatsLeft);
        }, delayMs);
        uiHandles.push(h);
      } else {
        const cycleBeat = bi % totalBeatsInCycle;
        const stepIdx = Math.floor(cycleBeat / beatsPerChord);
        const nextStepIdx = (stepIdx + 1) % cad.steps.length;
        const beatInChord = cycleBeat % beatsPerChord;
        const beatInBar = beatInChord % 4;
        const isLastBarOfChord = beatInChord >= beatsPerChord - 4;
        const chord = resolveChord(cad.steps[stepIdx]);
        const nextChord = resolveChord(cad.steps[nextStepIdx]);

        if (state.clickVol > 0) A.playClick(t, beatInBar === 0, state.clickVol);
        scheduleDrumBeat(t, beatInBar, beatSec, isLastBarOfChord);
        scheduleBassBeat(t, beatInBar, beatSec, chord, nextChord, isLastBarOfChord);

        if (beatInChord === 0) {
          A.playChord(t, chord.voicing, beatSec * Math.min(4, beatsPerChord), state.chordVol);
        } else if (beatInBar === 0) {
          A.playChord(t, chord.voicing, beatSec * 4, state.chordVol * 0.85);
        }

        const h = setTimeout(() => {
          if (!state.isPlaying) return;
          state.currentStepIdx = stepIdx;
          state.currentBeatInChord = beatInChord;
          updateStageUI(beatInBar, false, 0);
        }, delayMs);
        uiHandles.push(h);
      }

      state.beatIndex++;
      state.nextBeatTime += beatSec;
    }
  }

  function start() {
    if (state.isPlaying) return;
    if (W.rhythmLab && W.rhythmLab.stop) W.rhythmLab.stop();
    if (W.drills && W.drills.pause) W.drills.pause();

    const A = W.audio;
    A.ensureAudio();
    state.isPlaying = true;
    state.beatIndex = -(state.countInBars * 4);
    state.nextBeatTime = A.getTime() + 0.06;
    schedHandle = setInterval(schedulerTick, 25);

    document.getElementById("btPlayBtn").disabled = true;
    document.getElementById("btStopBtn").disabled = false;
  }

  function stop() {
    state.isPlaying = false;
    if (schedHandle) {
      clearInterval(schedHandle);
      schedHandle = null;
    }
    uiHandles.forEach((h) => clearTimeout(h));
    uiHandles = [];
    document.getElementById("btPlayBtn").disabled = false;
    document.getElementById("btStopBtn").disabled = true;
    updateStageUI(0, false, 0);
  }

  function init() {
    const cadSel = document.getElementById("btCadenceSelect");
    const keySel = document.getElementById("btKeySelect");
    const grvSel = document.getElementById("btGrooveSelect");
    const statusEl = document.getElementById("btCustomStatus");
    const customInput = document.getElementById("btCustomInput");

    loadCustomStorage();
    populateCadenceSelect();

    KEYS.forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k.label;
      opt.textContent = k.label;
      keySel.appendChild(opt);
    });
    GROOVES.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.name;
      grvSel.appendChild(opt);
    });

    cadSel.value = "builtin:" + state.cadenceId;
    keySel.value = state.keyLabel;
    grvSel.value = state.grooveId;

    cadSel.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val.startsWith("custom:")) {
        const name = val.slice(7);
        const saved = customCadences[name];
        if (!saved) return;
        activeCustomSteps = saved.map((s) => Object.assign({}, s));
        customInput.value = saved.map((s) => s.name).join(" | ");
        statusEl.textContent = 'Loaded "' + name + '".';
        statusEl.style.color = "var(--green-deep)";
      } else {
        activeCustomSteps = null;
        state.cadenceId = val.replace(/^builtin:/, "");
        const cad = getCadence();
        state.bpm = cad.defaultBpm;
        state.grooveId = cad.defaultGroove;
        document.getElementById("btBpmSlider").value = state.bpm;
        document.getElementById("btBpmVal").textContent = state.bpm + " BPM";
        grvSel.value = state.grooveId;
      }
      state.currentStepIdx = 0;
      if (state.isPlaying) state.beatIndex = 0;
      renderStrip();
      updateStageUI(0, false, 0);
    });

    function applyCustomInput() {
      const { steps, bad } = parseCustomProgression(customInput.value);
      if (!steps.length) {
        statusEl.textContent = "Could not parse any chords — try something like: Am | F | C | G";
        statusEl.style.color = "var(--red-deep)";
        return null;
      }
      activeCustomSteps = steps;
      state.currentStepIdx = 0;
      if (state.isPlaying) state.beatIndex = 0;
      renderStrip();
      updateStageUI(0, false, 0);
      statusEl.textContent =
        "Loaded: " +
        steps.map((s) => s.name).join(" | ") +
        (bad.length ? " (skipped: " + bad.join(", ") + ")" : "");
      statusEl.style.color = "var(--green-deep)";
      return steps;
    }

    document.getElementById("btCustomApplyBtn").addEventListener("click", applyCustomInput);
    customInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCustomInput();
      }
    });

    document.getElementById("btCustomSaveBtn").addEventListener("click", () => {
      const steps = applyCustomInput();
      if (!steps) return;
      const name = prompt("Name this custom cadence:");
      if (!name || !name.trim()) return;
      customCadences[name.trim()] = steps;
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customCadences));
      populateCadenceSelect();
      cadSel.value = "custom:" + name.trim();
      statusEl.textContent = 'Saved "' + name.trim() + '" to My Saved Cadences!';
    });

    keySel.addEventListener("change", (e) => {
      state.keyLabel = e.target.value;
      renderStrip();
      updateStageUI(0, false, 0);
    });

    grvSel.addEventListener("change", (e) => {
      state.grooveId = e.target.value;
      updateStageUI(0, false, 0);
    });

    document.getElementById("btBpmSlider").addEventListener("input", (e) => {
      state.bpm = parseInt(e.target.value, 10);
      document.getElementById("btBpmVal").textContent = state.bpm + " BPM";
      document.getElementById("btBpmBadge").textContent = state.bpm + " BPM";
    });

    document.querySelectorAll("#btBarsPerChordSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.barsPerChord = parseInt(b.dataset.bpc, 10);
        document
          .querySelectorAll("#btBarsPerChordSeg button")
          .forEach((x) => x.classList.toggle("active", x === b));
        if (state.isPlaying) state.beatIndex = state.currentStepIdx * state.barsPerChord * 4;
      });
    });

    document.querySelectorAll("#btCountInSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.countInBars = parseInt(b.dataset.ci, 10);
        document
          .querySelectorAll("#btCountInSeg button")
          .forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    const bindVol = (id, valId, key) => {
      document.getElementById(id).addEventListener("input", (e) => {
        const pct = parseInt(e.target.value, 10);
        state[key] = pct / 100;
        document.getElementById(valId).textContent = pct + "%";
      });
    };
    bindVol("btDrumVol", "btDrumVolVal", "drumVol");
    bindVol("btChordVol", "btChordVolVal", "chordVol");
    bindVol("btBassVol", "btBassVolVal", "bassVol");
    bindVol("btClickVol", "btClickVolVal", "clickVol");

    document.getElementById("btPlayBtn").addEventListener("click", start);
    document.getElementById("btStopBtn").addEventListener("click", stop);
    document.getElementById("btNextChordBtn").addEventListener("click", () => {
      const cad = getCadence();
      state.currentStepIdx = (state.currentStepIdx + 1) % cad.steps.length;
      if (state.isPlaying) {
        state.beatIndex = state.currentStepIdx * state.barsPerChord * 4;
      }
      updateStageUI(0, false, 0);
    });

    renderStrip();
    updateStageUI(0, false, 0);
  }

  // Helper used by Rhythm Lab to sync chords/drums/bass on Rhythm Lab's clock
  function getChordForBar(absBarIdx) {
    const cad = getCadence();
    const bpc = Math.max(1, state.barsPerChord);
    const stepIdx = Math.floor(absBarIdx / bpc) % cad.steps.length;
    const nextStepIdx = (stepIdx + 1) % cad.steps.length;
    const isLastBarOfChord = absBarIdx % bpc === bpc - 1;
    return {
      stepIdx,
      isLastBarOfChord,
      chord: resolveChord(cad.steps[stepIdx]),
      nextChord: resolveChord(cad.steps[nextStepIdx]),
    };
  }

  function scheduleBackingBeat(time, beatInBar, beatSec, absBarIdx, playChordOnBeat) {
    const A = W.audio;
    const info = getChordForBar(absBarIdx);
    if (state.clickVol > 0) A.playClick(time, beatInBar === 0, state.clickVol);
    scheduleDrumBeat(time, beatInBar, beatSec, info.isLastBarOfChord);
    scheduleBassBeat(
      time,
      beatInBar,
      beatSec,
      info.chord,
      info.nextChord,
      info.isLastBarOfChord,
    );
    if (playChordOnBeat && beatInBar === 0) {
      A.playChord(time, info.chord.voicing, beatSec * 4, state.chordVol * 0.9);
    }
  }

  function getSummary() {
    const cad = getCadence();
    const keyPart = activeCustomSteps ? "Custom" : "Key " + state.keyLabel;
    return cad.name + " · " + keyPart + " · " + getGrooveName();
  }

  function loadExternalProgression(chordLine, newBpm) {
    const { steps } = parseCustomProgression(chordLine);
    if (!steps.length) return;
    activeCustomSteps = steps;
    state.currentStepIdx = 0;
    if (newBpm) {
      state.bpm = Math.max(50, Math.min(180, Math.round(newBpm)));
      document.getElementById("btBpmSlider").value = state.bpm;
      document.getElementById("btBpmVal").textContent = state.bpm + " BPM";
    }
    const input = document.getElementById("btCustomInput");
    if (input) input.value = chordLine;
    const statusEl = document.getElementById("btCustomStatus");
    if (statusEl) {
      statusEl.textContent = "Loaded from Harmony Lab: " + steps.map((s) => s.name).join(" | ");
      statusEl.style.color = "var(--green-deep)";
    }
    if (state.isPlaying) state.beatIndex = 0;
    renderStrip();
    updateStageUI(0, false, 0);
  }

  function applyQuery(params) {
    const chords = params.get("chords");
    const cadence = params.get("cadence");
    const keyParam = params.get("key");
    const groove = params.get("groove");
    const bpmParam = parseInt(params.get("bpm"), 10);
    const bpcParam = parseInt(params.get("bpc"), 10);

    if (keyParam) {
      const kMatch = KEYS.find((k) => k.label.toLowerCase() === keyParam.toLowerCase());
      if (kMatch) {
        state.keyLabel = kMatch.label;
        document.getElementById("btKeySelect").value = kMatch.label;
      }
    }

    if (cadence && CADENCES.some((c) => c.id === cadence)) {
      activeCustomSteps = null;
      state.cadenceId = cadence;
      const cad = getCadence();
      state.bpm = cad.defaultBpm;
      state.grooveId = cad.defaultGroove;
      document.getElementById("btCadenceSelect").value = "builtin:" + cadence;
      document.getElementById("btGrooveSelect").value = state.grooveId;
      document.getElementById("btBpmSlider").value = state.bpm;
      document.getElementById("btBpmVal").textContent = state.bpm + " BPM";
    }

    if (chords) {
      const { steps } = parseCustomProgression(chords);
      if (steps.length) {
        activeCustomSteps = steps;
        document.getElementById("btCustomInput").value = steps.map((s) => s.name).join(" | ");
      }
    }

    if (groove && GROOVES.some((g) => g.id === groove)) {
      state.grooveId = groove;
      document.getElementById("btGrooveSelect").value = groove;
    }

    if (bpmParam >= 50 && bpmParam <= 180) {
      state.bpm = bpmParam;
      document.getElementById("btBpmSlider").value = bpmParam;
      document.getElementById("btBpmVal").textContent = bpmParam + " BPM";
    }

    if (bpcParam === 1 || bpcParam === 2) {
      state.barsPerChord = bpcParam;
      document.querySelectorAll("#btBarsPerChordSeg button").forEach((x) => {
        x.classList.toggle("active", parseInt(x.dataset.bpc, 10) === bpcParam);
      });
    }

    state.currentStepIdx = 0;
    renderStrip();
    updateStageUI(0, false, 0);
  }

  function getQueryParams() {
    const p = new URLSearchParams();
    p.set("tab", "backing");
    if (activeCustomSteps && activeCustomSteps.length) {
      p.set("chords", activeCustomSteps.map((s) => s.name).join("|"));
    } else {
      p.set("cadence", state.cadenceId);
      p.set("key", state.keyLabel);
    }
    p.set("groove", state.grooveId);
    p.set("bpm", String(state.bpm));
    if (state.barsPerChord !== 1) p.set("bpc", String(state.barsPerChord));
    return p;
  }

  W.backing = {
    init,
    start,
    stop,
    getChordForBar,
    scheduleBackingBeat,
    getSummary,
    loadExternalProgression,
    applyQuery,
    getQueryParams,
    CADENCES,
    GROOVES,
    isPlaying: () => state.isPlaying,
  };
})(window.Woodshed);
