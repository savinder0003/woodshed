/* Woodshed Practice Tools — Scalable Exercise Registry & Unified Drill Player */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  const FINGER_NAMES = { 1: "Index", 2: "Middle", 3: "Ring", 4: "Pinky" };

  // To add a new exercise for your YouTube channel, just append an object here!
  const EXERCISES = [
    {
      id: "two-finger-6min",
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
  ];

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
      const totalMin = Math.round((ex.steps.length * ex.durationSec) / 60);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "drill-card";
      card.innerHTML =
        '<div>' +
        '<div class="drill-card-top">' +
        '<span class="drill-tag">' + ex.tag + "</span>" +
        '<span class="drill-meta">' + totalMin + " min · " + ex.steps.length + " steps</span>" +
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
    pause();
    activeExercise = ex;
    stepIdx = 0;
    elapsedSec = 0;
    bpm = ex.defaultBpm;
    sub = ex.defaultSub || "8th";
    beatCount = 0;

    document.getElementById("drillGrid").style.display = "none";
    document.getElementById("drillPlayer").style.display = "block";
    document.getElementById("dpTitle").textContent = ex.title;
    document.getElementById("dpDesc").textContent = ex.summary;
    document.getElementById("dpBpmSlider").value = bpm;
    document.getElementById("dpBpmVal").textContent = bpm + " BPM";

    syncSubSeg();
    updateUI();
  }

  function closeDrill() {
    pause();
    activeExercise = null;
    document.getElementById("drillPlayer").style.display = "none";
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
    if (!activeExercise) return;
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

      // Schedule live beat dot pulse
      const hb = setTimeout(() => updateBeatDot(beatInBar), delayMs);
      uiHandles.push(hb);

      // Schedule live alternate-pick direction arrows on every subdivision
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

  function start() {
    if (running || !activeExercise) return;
    if (W.rhythmLab && W.rhythmLab.stop) W.rhythmLab.stop();
    if (W.backing && W.backing.stop) W.backing.stop();
    if (W.harmony && W.harmony.stop) W.harmony.stop();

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

      // Auto-Ladder: smoothly escalate 8th -> Triplet -> 16th across each step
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
          pause();
          elapsedSec = activeExercise.durationSec;
          A.playSwitchChime(A.getTime());
        }
      }
      updateUI();
    }, 100);

    audioHandle = setInterval(audioTick, 25);
    updateUI();
  }

  function pause() {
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
    if (activeExercise) updateUI();
  }

  function reset() {
    pause();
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

  function init() {
    renderLibrary();

    document.getElementById("dpBackBtn").addEventListener("click", closeDrill);
    document.getElementById("dpStartBtn").addEventListener("click", start);
    document.getElementById("dpPauseBtn").addEventListener("click", pause);
    document.getElementById("dpResetBtn").addEventListener("click", reset);
    document.getElementById("dpNextBtn").addEventListener("click", () => {
      if (!activeExercise) return;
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
        if (autoLadder) {
          sub = "8th";
          syncSubSeg();
        } else {
          syncSubSeg();
        }
      });
    });
  }

  function applyQuery(params) {
    const drillId = params.get("drill");
    if (drillId && EXERCISES.some((e) => e.id === drillId)) {
      openDrill(drillId);
    } else if (EXERCISES.length === 1 && (params.get("bpm") || params.get("sub") || params.get("ladder"))) {
      openDrill(EXERCISES[0].id);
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
      p.set("bpm", String(bpm));
      p.set("sub", sub);
      p.set("backing", backing);
      if (autoLadder) p.set("ladder", "1");
    }
    return p;
  }

  W.drills = {
    init,
    start,
    pause,
    openDrill,
    applyQuery,
    getQueryParams,
    EXERCISES,
    isRunning: () => running,
  };
})(window.Woodshed);
