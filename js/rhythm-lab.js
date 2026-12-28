/* Woodshed Rhythm Lab — phrase-based rhythm generator */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  const state = {
    difficulty: "intermediate",
    bars: 2,
    beatsPerBar: 4,
    bpm: 100,
    resolution: "16th",
    intensity: 50,
    complexity: 30,
    metronomeOn: true,
    anchorDownbeat: true,
    backingMode: "click",
    gapBars: 0,
    seed: Math.floor(Math.random() * 1e6),
  };

  let events = [];
  let beatMeta = [];
  let totalTicks = 0;
  let schedule = [];
  let beatWidthPx = 90;

  let isPlaying = false;
  let schedIndex = 0;
  let loopCount = 0;
  let playbackStartTime = 0;
  let schedulerHandle = null;
  let rafHandle = null;

  const builtInPresets = {
    "Beginner - Simple Quarter Notes": {
      difficulty: "beginner",
      bars: 2,
      beatsPerBar: 4,
      bpm: 80,
      resolution: "8th",
      intensity: 30,
      complexity: 10,
      metronomeOn: true,
      anchorDownbeat: true,
    },
    "Beginner - Eighth Note Grooves": {
      difficulty: "beginner",
      bars: 2,
      beatsPerBar: 4,
      bpm: 100,
      resolution: "8th",
      intensity: 50,
      complexity: 20,
      metronomeOn: true,
      anchorDownbeat: true,
    },
    "Intermediate - 16th Note Licks": {
      difficulty: "intermediate",
      bars: 2,
      beatsPerBar: 4,
      bpm: 100,
      resolution: "16th",
      intensity: 50,
      complexity: 40,
      metronomeOn: true,
      anchorDownbeat: true,
    },
    "Intermediate - Mixed Subdivisions": {
      difficulty: "intermediate",
      bars: 3,
      beatsPerBar: 4,
      bpm: 110,
      resolution: "mixed",
      intensity: 60,
      complexity: 50,
      metronomeOn: true,
      anchorDownbeat: false,
    },
    "Advanced - Fast 16th Runs": {
      difficulty: "advanced",
      bars: 4,
      beatsPerBar: 4,
      bpm: 140,
      resolution: "16th",
      intensity: 75,
      complexity: 70,
      metronomeOn: true,
      anchorDownbeat: false,
    },
    "Gap Click Test - 90 BPM": {
      difficulty: "beginner",
      bars: 2,
      beatsPerBar: 4,
      bpm: 90,
      resolution: "8th",
      intensity: 40,
      complexity: 15,
      metronomeOn: true,
      anchorDownbeat: true,
      backingMode: "groove",
      gapBars: 1,
    },
    "Advanced - Complex Syncopation": {
      difficulty: "advanced",
      bars: 2,
      beatsPerBar: 4,
      bpm: 120,
      resolution: "mixed",
      intensity: 65,
      complexity: 85,
      metronomeOn: false,
      anchorDownbeat: false,
    },
  };

  function generate() {
    const rng = W.audio.mulberry32(state.seed);
    const totalBeats = state.bars * state.beatsPerBar;
    const intensityN = state.intensity / 100;
    const complexityN = state.complexity / 100;

    let dp;
    if (state.difficulty === "beginner") {
      dp = {
        maxCells: 2,
        allowTriplets: false,
        minRunLength: 1,
        maxRunLengthBase: 2,
        runVariance: 1,
        minRestLength: 2,
        maxRestLengthBase: 3,
        restVariance: 1,
        accentBias: 0.3,
        syncopationBias: 0.1,
        legatoHoleProb: 0.02,
      };
    } else if (state.difficulty === "advanced") {
      dp = {
        maxCells: 4,
        allowTriplets: true,
        minRunLength: 2,
        maxRunLengthBase: 6,
        runVariance: 4,
        minRestLength: 0,
        maxRestLengthBase: 1,
        restVariance: 2,
        accentBias: 0.6,
        syncopationBias: 0.5,
        legatoHoleProb: 0.08,
      };
    } else {
      dp = {
        maxCells: 4,
        allowTriplets: true,
        minRunLength: 1,
        maxRunLengthBase: 4,
        runVariance: 2,
        minRestLength: 1,
        maxRestLengthBase: 2,
        restVariance: 2,
        accentBias: 0.5,
        syncopationBias: 0.3,
        legatoHoleProb: 0.05,
      };
    }

    const bm = [];
    const flatCells = [];

    for (let beat = 0; beat < totalBeats; beat++) {
      let cells;
      if (state.resolution === "8th") cells = 2;
      else if (state.resolution === "triplet") cells = 3;
      else if (state.resolution === "16th") cells = Math.min(4, dp.maxCells);
      else {
        if (dp.allowTriplets) {
          cells = rng() < 0.25 + complexityN * 0.45 ? 3 : Math.min(4, dp.maxCells);
        } else {
          cells = Math.min(2, dp.maxCells);
        }
      }
      const ticksPerCell = 48 / cells;
      const startTick = beat * 48;
      const isBarStart = beat % state.beatsPerBar === 0;
      bm.push({ startTick, cells, ticksPerCell, isBarStart });
      for (let c = 0; c < cells; c++) {
        flatCells.push(startTick + c * ticksPerCell);
      }
    }

    beatMeta = bm;
    totalTicks = totalBeats * 48;

    const ev = [];
    const N = flatCells.length;
    let pos = 0;
    while (pos < N) {
      const minRest = intensityN > 0.8 ? dp.minRestLength : Math.max(1, dp.minRestLength);
      const maxRestBase = dp.maxRestLengthBase + Math.round((1 - intensityN) * 3);
      const restVariance = Math.round(complexityN * dp.restVariance);
      pos += minRest + Math.floor(rng() * (maxRestBase + restVariance + 1));
      if (pos >= N) break;

      const maxRunBase = dp.maxRunLengthBase + Math.round(intensityN * 2);
      const runVariance = Math.round(complexityN * dp.runVariance);
      let runLen = dp.minRunLength + Math.floor(rng() * (maxRunBase + runVariance + 1));
      runLen = Math.min(runLen, N - pos);

      const accentChance = dp.accentBias + intensityN * 0.3;
      let accentIdx = -1;
      if (rng() < accentChance) {
        const r = rng();
        const firstThresh = 0.5 - complexityN * dp.syncopationBias;
        const lastThresh = firstThresh + 0.4;
        if (r < firstThresh) accentIdx = 0;
        else if (r < lastThresh) accentIdx = runLen - 1;
        else accentIdx = Math.floor(rng() * runLen);
      }

      const holeProb = dp.legatoHoleProb * complexityN;
      for (let i = 0; i < runLen; i++) {
        if (i > 0 && rng() < holeProb) continue;
        ev.push({ tick: flatCells[pos + i], accent: i === accentIdx });
      }
      pos += runLen;
    }

    if (state.anchorDownbeat) {
      for (const b of bm) {
        if (b.isBarStart && !ev.some((e) => e.tick === b.startTick)) {
          ev.push({ tick: b.startTick, accent: true });
        }
      }
      ev.sort((a, b) => a.tick - b.tick);
    }

    events = ev;
    schedule = buildSchedule();
    document.getElementById("serial").textContent = "SN · " + String(state.seed).padStart(6, "0");
    document.getElementById("rhythmTempoBadge").textContent = state.bpm + " BPM";
  }

  function buildSchedule() {
    const map = new Map();
    for (const b of beatMeta) {
      map.set(b.startTick, {
        tick: b.startTick,
        metronome: true,
        isBarStart: b.isBarStart,
        hit: false,
        accent: false,
      });
    }
    for (const e of events) {
      const ex = map.get(e.tick);
      if (ex) {
        ex.hit = true;
        ex.accent = ex.accent || e.accent;
      } else {
        map.set(e.tick, {
          tick: e.tick,
          metronome: false,
          isBarStart: false,
          hit: true,
          accent: e.accent,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.tick - b.tick);
  }

  function render() {
    const gridOuter = document.getElementById("gridOuter");
    const gridInner = document.getElementById("gridInner");
    const playheadEl = document.getElementById("playhead");
    if (!gridOuter || !gridInner) return;

    const hitMap = new Map(events.map((e) => [e.tick, e.accent]));
    const totalBeats = state.bars * state.beatsPerBar;
    const availWidth = Math.max(320, gridOuter.clientWidth - 24);
    beatWidthPx = Math.max(46, Math.min(118, availWidth / totalBeats));

    gridInner.innerHTML = "";
    gridInner.appendChild(playheadEl);
    gridInner.style.width = beatWidthPx * totalBeats + "px";

    beatMeta.forEach((bm, beatIdx) => {
      const beatDiv = document.createElement("div");
      beatDiv.className = "beat" + (bm.isBarStart ? " bar-start" : "");
      beatDiv.style.width = beatWidthPx + "px";
      if (bm.isBarStart) {
        const barIdx = Math.floor(beatIdx / state.beatsPerBar);
        const label = document.createElement("div");
        label.className = "bar-label";
        let txt = "BAR " + (barIdx + 1);
        if (state.backingMode === "backing" && W.backing && W.backing.getChordForBar) {
          txt += " · " + W.backing.getChordForBar(barIdx).chord.name;
        }
        label.textContent = txt;
        beatDiv.appendChild(label);
      }
      const cellsWrap = document.createElement("div");
      cellsWrap.className = "cells";
      for (let c = 0; c < bm.cells; c++) {
        const tick = bm.startTick + c * bm.ticksPerCell;
        const hasHit = hitMap.has(tick);
        const accent = hasHit && hitMap.get(tick);
        const cellDiv = document.createElement("div");
        cellDiv.className =
          "cell" +
          (hasHit ? " hit" : "") +
          (accent ? " accent" : "") +
          (c === 0 ? " downbeat" : "");
        cellDiv.style.width = beatWidthPx / bm.cells + "px";
        const bulb = document.createElement("div");
        bulb.className = "bulb";
        cellDiv.appendChild(bulb);
        cellsWrap.appendChild(cellDiv);
      }
      beatDiv.appendChild(cellsWrap);
      gridInner.appendChild(beatDiv);
    });
  }

  function isInGap(absBarIdx) {
    if (!state.gapBars || state.gapBars <= 0) return false;
    const activeBars = 2;
    return absBarIdx % (activeBars + state.gapBars) >= activeBars;
  }

  function secondsPerTick() {
    return 60 / state.bpm / 48;
  }

  function schedulerTick() {
    if (!schedule.length || !isPlaying) return;
    const A = W.audio;
    const spt = secondsPerTick();
    const gapBadge = document.getElementById("gapBadge");

    while (true) {
      const item = schedule[schedIndex];
      const absTick = loopCount * totalTicks + item.tick;
      const t = playbackStartTime + absTick * spt;
      if (t < A.getTime() + 0.12) {
        const absBarIdx = Math.floor(absTick / (state.beatsPerBar * 48));
        const inGap = isInGap(absBarIdx);
        if (item.metronome && !inGap) {
          const beatInBar = Math.floor(item.tick / 48) % state.beatsPerBar;
          if (state.backingMode === "backing" && W.backing && W.backing.scheduleBackingBeat) {
            const beatSec = 60 / state.bpm;
            W.backing.scheduleBackingBeat(t, beatInBar, beatSec, absBarIdx, true);
            if (state.metronomeOn) A.playClick(t, item.isBarStart, item.isBarStart ? 0.9 : 0.6);
          } else if (state.backingMode === "groove") {
            if (beatInBar === 0 || (state.beatsPerBar >= 4 && beatInBar === 2)) {
              A.playKick(t, 0.72);
            } else if (beatInBar === 1 || beatInBar === 3) {
              A.playSnare(t, 0.62);
            }
            A.playHiHat(t, item.isBarStart, 0.6);
            A.playHiHat(t + 24 * spt, false, 0.48);
            if (state.metronomeOn) A.playClick(t, item.isBarStart, item.isBarStart ? 0.95 : 0.62);
          } else if (state.metronomeOn) {
            A.playClick(t, item.isBarStart, 1);
          }
        }
        if (item.hit && !inGap) {
          const hitVol = state.backingMode === "click" ? 1 : 1.15;
          A.playHit(t, item.accent, hitVol);
        }
        if (gapBadge) gapBadge.classList.toggle("show", inGap);

        schedIndex++;
        if (schedIndex >= schedule.length) {
          schedIndex = 0;
          loopCount++;
        }
      } else {
        break;
      }
    }
  }

  function updatePlayhead() {
    if (isPlaying) {
      const spt = secondsPerTick();
      let elapsed = W.audio.getTime() - playbackStartTime;
      if (elapsed < 0) elapsed = 0;
      const tickFloat = (elapsed / spt) % totalTicks;
      const px = tickFloat * (beatWidthPx / 48);
      document.getElementById("playhead").style.transform = "translateX(" + px + "px)";
    }
    rafHandle = requestAnimationFrame(updatePlayhead);
  }

  function start() {
    if (isPlaying || !schedule.length) return;
    if (W.backing && W.backing.stop) W.backing.stop();
    if (W.drills && W.drills.pause) W.drills.pause();

    W.audio.ensureAudio();
    playbackStartTime = W.audio.getTime() + 0.05;
    schedIndex = 0;
    loopCount = 0;
    isPlaying = true;
    document.getElementById("playhead").style.display = "block";
    schedulerHandle = setInterval(schedulerTick, 25);
    document.getElementById("playBtn").disabled = true;
    document.getElementById("stopBtn").disabled = false;
    document.getElementById("hint").textContent =
      "Looping — improvise your pitches over the orange hits!";
  }

  function stop() {
    isPlaying = false;
    if (schedulerHandle) {
      clearInterval(schedulerHandle);
      schedulerHandle = null;
    }
    const ph = document.getElementById("playhead");
    if (ph) ph.style.display = "none";
    const gb = document.getElementById("gapBadge");
    if (gb) gb.classList.remove("show");
    const playBtn = document.getElementById("playBtn");
    const stopBtn = document.getElementById("stopBtn");
    if (playBtn) playBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;
    const hint = document.getElementById("hint");
    if (hint) {
      hint.innerHTML =
        "Tap <b>Play</b> to hear it — orange bars are hits, yellow bars are accents, and the red marker tracks the beat.";
    }
  }

  function restartIfPlaying() {
    if (isPlaying) {
      stop();
      start();
    }
  }

  function setToggle(id, labelId, on) {
    const el = document.getElementById(id);
    el.classList.toggle("on", on);
    el.setAttribute("aria-checked", String(on));
    document.getElementById(labelId).textContent = on ? "On" : "Off";
  }

  function loadPresets() {
    const select = document.getElementById("presetSelect");
    select.innerHTML = '<option value="">-- Select Preset --</option>';

    const biGroup = document.createElement("optgroup");
    biGroup.label = "Built-in Presets";
    Object.keys(builtInPresets).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = "builtin:" + name;
      opt.textContent = name;
      biGroup.appendChild(opt);
    });
    select.appendChild(biGroup);

    const userPresets = JSON.parse(localStorage.getItem("woodshedPresets") || "{}");
    const userKeys = Object.keys(userPresets);
    if (userKeys.length) {
      const uGroup = document.createElement("optgroup");
      uGroup.label = "My Presets";
      userKeys.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = "user:" + name;
        opt.textContent = name;
        uGroup.appendChild(opt);
      });
      select.appendChild(uGroup);
    }
  }

  function applyPreset(data) {
    Object.assign(state, {
      difficulty: data.difficulty,
      bars: data.bars,
      beatsPerBar: data.beatsPerBar,
      bpm: data.bpm,
      resolution: data.resolution,
      intensity: data.intensity,
      complexity: data.complexity,
      metronomeOn: data.metronomeOn,
      anchorDownbeat: data.anchorDownbeat,
      backingMode: data.backingMode || "click",
      gapBars: data.gapBars || 0,
    });
    document.getElementById("barsVal").textContent = state.bars;
    document.getElementById("bpbVal").textContent = state.beatsPerBar;
    document.getElementById("bpmSlider").value = state.bpm;
    document.getElementById("bpmVal").textContent = state.bpm + " BPM";
    document.getElementById("intSlider").value = state.intensity;
    document.getElementById("intVal").textContent = state.intensity;
    document.getElementById("cplxSlider").value = state.complexity;
    document.getElementById("cplxVal").textContent = state.complexity;

    document.querySelectorAll("#diffSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.diff === state.difficulty);
    });
    document.querySelectorAll("#resSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.res === state.resolution);
    });
    document.querySelectorAll("#backingSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.backing === state.backingMode);
    });
    document.querySelectorAll("#gapSeg button").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.gap, 10) === state.gapBars);
    });

    setToggle("metroToggle", "metroLabel", state.metronomeOn);
    setToggle("anchorToggle", "anchorLabel", state.anchorDownbeat);
    generate();
    render();
    restartIfPlaying();
  }

  function init() {
    loadPresets();

    document.getElementById("toggleControlsBtn").addEventListener("click", () => {
      const drawer = document.getElementById("rhythmControlsDrawer");
      drawer.classList.toggle("collapsed");
    });

    document.getElementById("playBtn").addEventListener("click", start);
    document.getElementById("stopBtn").addEventListener("click", stop);
    document.getElementById("regenBtn").addEventListener("click", () => {
      state.seed = Math.floor(Math.random() * 1e6);
      generate();
      render();
      restartIfPlaying();
    });

    document.getElementById("presetSelect").addEventListener("change", (e) => {
      const val = e.target.value;
      if (!val) return;
      if (val.startsWith("builtin:")) {
        applyPreset(builtInPresets[val.slice(8)]);
      } else if (val.startsWith("user:")) {
        const up = JSON.parse(localStorage.getItem("woodshedPresets") || "{}");
        if (up[val.slice(5)]) applyPreset(up[val.slice(5)]);
      }
    });

    document.getElementById("savePresetBtn").addEventListener("click", () => {
      const name = prompt("Enter a name for this preset:");
      if (!name || !name.trim()) return;
      const up = JSON.parse(localStorage.getItem("woodshedPresets") || "{}");
      up[name.trim()] = {
        difficulty: state.difficulty,
        bars: state.bars,
        beatsPerBar: state.beatsPerBar,
        bpm: state.bpm,
        resolution: state.resolution,
        intensity: state.intensity,
        complexity: state.complexity,
        metronomeOn: state.metronomeOn,
        anchorDownbeat: state.anchorDownbeat,
        backingMode: state.backingMode,
        gapBars: state.gapBars,
      };
      localStorage.setItem("woodshedPresets", JSON.stringify(up));
      loadPresets();
      document.getElementById("presetSelect").value = "user:" + name.trim();
    });

    document.getElementById("barsMinus").addEventListener("click", () => {
      if (state.bars > 1) {
        state.bars--;
        document.getElementById("barsVal").textContent = state.bars;
        generate();
        render();
        restartIfPlaying();
      }
    });
    document.getElementById("barsPlus").addEventListener("click", () => {
      if (state.bars < 8) {
        state.bars++;
        document.getElementById("barsVal").textContent = state.bars;
        generate();
        render();
        restartIfPlaying();
      }
    });
    document.getElementById("bpbMinus").addEventListener("click", () => {
      if (state.beatsPerBar > 2) {
        state.beatsPerBar--;
        document.getElementById("bpbVal").textContent = state.beatsPerBar;
        generate();
        render();
        restartIfPlaying();
      }
    });
    document.getElementById("bpbPlus").addEventListener("click", () => {
      if (state.beatsPerBar < 7) {
        state.beatsPerBar++;
        document.getElementById("bpbVal").textContent = state.beatsPerBar;
        generate();
        render();
        restartIfPlaying();
      }
    });

    document.getElementById("bpmSlider").addEventListener("input", (e) => {
      state.bpm = parseInt(e.target.value, 10);
      document.getElementById("bpmVal").textContent = state.bpm + " BPM";
      document.getElementById("rhythmTempoBadge").textContent = state.bpm + " BPM";
    });
    document.getElementById("intSlider").addEventListener("input", (e) => {
      state.intensity = parseInt(e.target.value, 10);
      document.getElementById("intVal").textContent = state.intensity;
      generate();
      render();
      restartIfPlaying();
    });
    document.getElementById("cplxSlider").addEventListener("input", (e) => {
      state.complexity = parseInt(e.target.value, 10);
      document.getElementById("cplxVal").textContent = state.complexity;
      generate();
      render();
      restartIfPlaying();
    });

    document.querySelectorAll("#diffSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.difficulty = b.dataset.diff;
        document.querySelectorAll("#diffSeg button").forEach((x) => x.classList.toggle("active", x === b));
        generate();
        render();
        restartIfPlaying();
      });
    });
    document.querySelectorAll("#resSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.resolution = b.dataset.res;
        document.querySelectorAll("#resSeg button").forEach((x) => x.classList.toggle("active", x === b));
        generate();
        render();
        restartIfPlaying();
      });
    });
    document.querySelectorAll("#backingSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.backingMode = b.dataset.backing;
        document.querySelectorAll("#backingSeg button").forEach((x) => x.classList.toggle("active", x === b));
        render();
        const hint = document.getElementById("hint");
        if (state.backingMode === "backing" && W.backing && W.backing.getSummary && !isPlaying) {
          hint.innerHTML =
            "Synced with <b>" + W.backing.getSummary() + "</b> — change chords/groove in the Backing Track tab.";
        } else if (!isPlaying) {
          hint.innerHTML =
            "Tap <b>Play</b> to hear it — orange bars are hits, yellow bars are accents, and the red marker tracks the beat.";
        }
      });
    });
    document.querySelectorAll("#gapSeg button").forEach((b) => {
      b.addEventListener("click", () => {
        state.gapBars = parseInt(b.dataset.gap, 10);
        document.querySelectorAll("#gapSeg button").forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    document.getElementById("metroToggle").addEventListener("click", () => {
      state.metronomeOn = !state.metronomeOn;
      setToggle("metroToggle", "metroLabel", state.metronomeOn);
    });
    document.getElementById("anchorToggle").addEventListener("click", () => {
      state.anchorDownbeat = !state.anchorDownbeat;
      setToggle("anchorToggle", "anchorLabel", state.anchorDownbeat);
      generate();
      render();
      restartIfPlaying();
    });

    window.addEventListener("resize", render);

    generate();
    render();
    rafHandle = requestAnimationFrame(updatePlayhead);
  }

  function applyQuery(params) {
    let changed = false;
    const diff = params.get("diff");
    if (diff && ["beginner", "intermediate", "advanced"].includes(diff)) {
      state.difficulty = diff;
      document.querySelectorAll("#diffSeg button").forEach((x) => x.classList.toggle("active", x.dataset.diff === diff));
      changed = true;
    }
    const bars = parseInt(params.get("bars"), 10);
    if (bars >= 1 && bars <= 8) {
      state.bars = bars;
      document.getElementById("barsVal").textContent = bars;
      changed = true;
    }
    const bpb = parseInt(params.get("bpb"), 10);
    if (bpb >= 2 && bpb <= 7) {
      state.beatsPerBar = bpb;
      document.getElementById("bpbVal").textContent = bpb;
      changed = true;
    }
    const bpmParam = parseInt(params.get("bpm"), 10);
    if (bpmParam >= 40 && bpmParam <= 220) {
      state.bpm = bpmParam;
      document.getElementById("bpmSlider").value = bpmParam;
      document.getElementById("bpmVal").textContent = bpmParam + " BPM";
      document.getElementById("rhythmTempoBadge").textContent = bpmParam + " BPM";
    }
    const res = params.get("res");
    if (res && ["8th", "triplet", "16th", "mixed"].includes(res)) {
      state.resolution = res;
      document.querySelectorAll("#resSeg button").forEach((x) => x.classList.toggle("active", x.dataset.res === res));
      changed = true;
    }
    const bk = params.get("backing");
    if (bk && ["click", "groove", "backing"].includes(bk)) {
      state.backingMode = bk;
      document.querySelectorAll("#backingSeg button").forEach((x) => x.classList.toggle("active", x.dataset.backing === bk));
      changed = true;
    }
    const gap = parseInt(params.get("gap"), 10);
    if (gap === 0 || gap === 1 || gap === 2) {
      state.gapBars = gap;
      document.querySelectorAll("#gapSeg button").forEach((x) => x.classList.toggle("active", parseInt(x.dataset.gap, 10) === gap));
    }
    const seed = parseInt(params.get("seed"), 10);
    if (!isNaN(seed) && seed >= 0) {
      state.seed = seed;
      changed = true;
    }
    if (changed) {
      generate();
      render();
    }
  }

  function getQueryParams() {
    const p = new URLSearchParams();
    p.set("tab", "rhythm");
    p.set("bpm", String(state.bpm));
    p.set("bars", String(state.bars));
    if (state.beatsPerBar !== 4) p.set("bpb", String(state.beatsPerBar));
    p.set("res", state.resolution);
    p.set("diff", state.difficulty);
    if (state.backingMode !== "click") p.set("backing", state.backingMode);
    if (state.gapBars > 0) p.set("gap", String(state.gapBars));
    p.set("seed", String(state.seed));
    return p;
  }

  W.rhythmLab = {
    init,
    start,
    stop,
    render,
    applyQuery,
    getQueryParams,
    isPlaying: () => isPlaying,
  };
})(window.Woodshed);
