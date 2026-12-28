/* Woodshed Studio Shell — Navigation, Focus Mode & Keyboard Shortcuts */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  let activeTab = "rhythm";

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.querySelectorAll(".view").forEach((view) => {
      view.classList.toggle("active", view.id === "view-" + tab);
    });

    // Stop any audio running in another tab
    if (tab !== "rhythm" && W.rhythmLab) W.rhythmLab.stop();
    if (tab !== "backing" && W.backing) W.backing.stop();
    if (tab !== "harmony" && W.harmony) {
      W.harmony.stop();
      if (W.audio && W.audio.stopDrone) W.audio.stopDrone();
    }
    if (tab !== "drills" && W.drills) W.drills.pause();

    if (tab === "rhythm" && W.rhythmLab) {
      requestAnimationFrame(() => W.rhythmLab.render());
    }
  }

  function toggleFocusMode() {
    document.body.classList.toggle("focus-mode");
    const on = document.body.classList.contains("focus-mode");
    const btn = document.getElementById("focusToggleBtn");
    if (btn) btn.textContent = on ? "✕ Exit Focus" : "🎬 Focus Mode";
    if (activeTab === "rhythm" && W.rhythmLab) {
      requestAnimationFrame(() => W.rhythmLab.render());
    }
  }

  function buildShareUrl() {
    let params = new URLSearchParams();
    if (activeTab === "rhythm" && W.rhythmLab && W.rhythmLab.getQueryParams) {
      params = W.rhythmLab.getQueryParams();
    } else if (activeTab === "backing" && W.backing && W.backing.getQueryParams) {
      params = W.backing.getQueryParams();
    } else if (activeTab === "harmony" && W.harmony && W.harmony.getQueryParams) {
      params = W.harmony.getQueryParams();
    } else if (activeTab === "drills" && W.drills && W.drills.getQueryParams) {
      params = W.drills.getQueryParams();
    }
    if (document.body.classList.contains("focus-mode")) {
      params.set("focus", "1");
    }
    const base = window.location.href.split("?")[0];
    return base + "?" + params.toString();
  }

  function copyShareLink() {
    const url = buildShareUrl();
    const btn = document.getElementById("copyLinkBtn");
    const flash = () => {
      if (!btn) return;
      const orig = btn.textContent;
      btn.textContent = "✓ Copied!";
      setTimeout(() => {
        btn.textContent = orig;
      }, 1500);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(flash).catch(() => fallbackCopy(url, flash));
    } else {
      fallbackCopy(url, flash);
    }
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {
      // ignore
    }
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  function applyUrlDeepLink() {
    const params = new URLSearchParams(window.location.search);
    if (!params.toString()) return;

    const tab = params.get("tab");
    if (tab && ["rhythm", "backing", "harmony", "drills"].includes(tab)) {
      switchTab(tab);
    }

    if (activeTab === "drills" && W.drills && W.drills.applyQuery) {
      W.drills.applyQuery(params);
    } else if (activeTab === "harmony" && W.harmony && W.harmony.applyQuery) {
      W.harmony.applyQuery(params);
    } else if (activeTab === "backing" && W.backing && W.backing.applyQuery) {
      W.backing.applyQuery(params);
    } else if (activeTab === "rhythm" && W.rhythmLab && W.rhythmLab.applyQuery) {
      if (params.get("chords") || params.get("cadence")) {
        if (W.backing && W.backing.applyQuery) W.backing.applyQuery(params);
      }
      W.rhythmLab.applyQuery(params);
    }

    if (params.get("focus") === "1" && !document.body.classList.contains("focus-mode")) {
      toggleFocusMode();
    }
  }

  function init() {
    W.rhythmLab.init();
    W.backing.init();
    if (W.harmony) W.harmony.init();
    W.drills.init();
    W.switchTab = switchTab;

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("brandHomeBtn").addEventListener("click", () => switchTab("rhythm"));
    document.getElementById("focusToggleBtn").addEventListener("click", toggleFocusMode);
    document.getElementById("focusExitBtn").addEventListener("click", toggleFocusMode);
    const copyBtn = document.getElementById("copyLinkBtn");
    if (copyBtn) copyBtn.addEventListener("click", copyShareLink);

    applyUrlDeepLink();

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFocusMode();
      } else if (e.code === "Space") {
        e.preventDefault();
        if (activeTab === "rhythm") {
          W.rhythmLab.isPlaying() ? W.rhythmLab.stop() : W.rhythmLab.start();
        } else if (activeTab === "backing") {
          W.backing.isPlaying() ? W.backing.stop() : W.backing.start();
        } else if (activeTab === "harmony" && W.harmony) {
          W.harmony.isPlaying() ? W.harmony.stop() : W.harmony.start();
        } else if (activeTab === "drills") {
          W.drills.isRunning() ? W.drills.pause() : W.drills.start();
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.Woodshed);
