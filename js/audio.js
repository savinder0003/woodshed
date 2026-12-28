/* Woodshed shared Web Audio engine — acoustic-style synthesized drums, bass & chords */
window.Woodshed = window.Woodshed || {};

(function (W) {
  "use strict";

  let audioCtx = null;
  let masterGain = null;
  let compNode = null;
  let noiseBuffer = null;
  let satCurve = null;

  // Classic inharmonic metallic frequency ratios for realistic hats/rides
  const HAT_RATIOS = [263, 400, 421, 474, 587, 845];

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeSaturationCurve(amount) {
    const n = 512;
    const curve = new Float32Array(n);
    const k = amount;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      // Subtle bus compressor to glue drums, bass, and chords together
      compNode = audioCtx.createDynamicsCompressor();
      compNode.threshold.value = -14;
      compNode.knee.value = 18;
      compNode.ratio.value = 3.2;
      compNode.attack.value = 0.008;
      compNode.release.value = 0.14;

      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.9;
      compNode.connect(masterGain);
      masterGain.connect(audioCtx.destination);

      const bufferSize = Math.floor(audioCtx.sampleRate * 0.6);
      noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      satCurve = makeSaturationCurve(18);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function getTime() {
    return audioCtx ? audioCtx.currentTime : 0;
  }

  function outNode() {
    return compNode || masterGain;
  }

  function playClick(time, isBarStart, vol = 1) {
    if (!audioCtx || vol <= 0) return;
    const osc = audioCtx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isBarStart ? 1480 : 980, time);
    osc.frequency.exponentialRampToValueAtTime(isBarStart ? 900 : 620, time + 0.028);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime((isBarStart ? 0.3 : 0.18) * vol, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);
    osc.connect(gain);
    gain.connect(outNode());
    osc.start(time);
    osc.stop(time + 0.05);
  }

  // Punchy acoustic-style kick: sub body + gentle saturation + beater click
  function playKick(time, vol = 1) {
    if (!audioCtx || vol <= 0) return;

    // 1. Sub/body thump
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.22);

    const shaper = audioCtx.createWaveShaper();
    shaper.curve = satCurve;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.95 * vol, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.38 * vol, time + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(outNode());
    osc.start(time);
    osc.stop(time + 0.3);

    // 2. Beater attack click
    const clickSrc = audioCtx.createBufferSource();
    clickSrc.buffer = noiseBuffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2600;
    bp.Q.value = 1.4;
    const cGain = audioCtx.createGain();
    cGain.gain.setValueAtTime(0.24 * vol, time);
    cGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);

    clickSrc.connect(bp);
    bp.connect(cGain);
    cGain.connect(outNode());
    clickSrc.start(time);
    clickSrc.stop(time + 0.024);
  }

  // Dual-layer acoustic snare: shell body + crisp snare wires + optional ghost softness
  function playSnare(time, vol = 1) {
    if (!audioCtx || vol <= 0) return;
    const isGhost = vol < 0.4;

    // 1. Snare wire crack (mid-band body)
    const srcMid = audioCtx.createBufferSource();
    srcMid.buffer = noiseBuffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = isGhost ? 1700 : 2100;
    bp.Q.value = 0.7;
    const midGain = audioCtx.createGain();
    midGain.gain.setValueAtTime(0.0001, time);
    midGain.gain.exponentialRampToValueAtTime(0.46 * vol, time + 0.003);
    midGain.gain.exponentialRampToValueAtTime(0.0001, time + (isGhost ? 0.075 : 0.165));
    srcMid.connect(bp);
    bp.connect(midGain);
    midGain.connect(outNode());
    srcMid.start(time);
    srcMid.stop(time + 0.18);

    // 2. Top-end sizzle wires
    const srcHi = audioCtx.createBufferSource();
    srcHi.buffer = noiseBuffer;
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3400;
    const hiGain = audioCtx.createGain();
    hiGain.gain.setValueAtTime(0.0001, time);
    hiGain.gain.exponentialRampToValueAtTime(0.26 * vol, time + 0.002);
    hiGain.gain.exponentialRampToValueAtTime(0.0001, time + (isGhost ? 0.06 : 0.14));
    srcHi.connect(hp);
    hp.connect(hiGain);
    hiGain.connect(outNode());
    srcHi.start(time);
    srcHi.stop(time + 0.16);

    // 3. Wooden shell tone
    const body = audioCtx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(isGhost ? 195 : 225, time);
    body.frequency.exponentialRampToValueAtTime(118, time + 0.065);
    const bGain = audioCtx.createGain();
    bGain.gain.setValueAtTime(0.0001, time);
    bGain.gain.exponentialRampToValueAtTime(0.32 * vol, time + 0.002);
    bGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);
    body.connect(bGain);
    bGain.connect(outNode());
    body.start(time);
    body.stop(time + 0.11);
  }

  // Metallic hi-hat (6 inharmonic oscillators + filtered noise), supports open/closed
  function playHiHat(time, accent, vol = 1, open = false) {
    if (!audioCtx || vol <= 0) return;
    const decay = open ? 0.24 : accent ? 0.07 : 0.048;
    const amp = (accent ? 0.15 : 0.085) * vol;

    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = open ? 6200 : 7200;

    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 10200;
    bp.Q.value = 0.9;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(amp, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    hp.connect(bp);
    bp.connect(gain);
    gain.connect(outNode());

    // Noise layer for stick/chick texture
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.connect(hp);
    src.start(time);
    src.stop(time + decay + 0.02);

    // Metallic harmonic ring
    HAT_RATIOS.forEach((f) => {
      const osc = audioCtx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(f * 1.45, time);
      const oGain = audioCtx.createGain();
      oGain.gain.value = 0.14;
      osc.connect(oGain);
      oGain.connect(hp);
      osc.start(time);
      osc.stop(time + decay + 0.02);
    });
  }

  // Shimmering ride cymbal with stick ping + metallic sustain
  function playRide(time, accent, vol = 1) {
    if (!audioCtx || vol <= 0) return;
    const decay = accent ? 0.42 : 0.28;
    const amp = (accent ? 0.13 : 0.08) * vol;

    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 4600;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(amp, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    hp.connect(gain);
    gain.connect(outNode());

    // Stick ping
    const ping = audioCtx.createOscillator();
    ping.type = "triangle";
    ping.frequency.value = accent ? 3350 : 2920;
    const pGain = audioCtx.createGain();
    pGain.gain.setValueAtTime(0.28 * amp, time);
    pGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    ping.connect(pGain);
    pGain.connect(outNode());
    ping.start(time);
    ping.stop(time + 0.07);

    // Cymbal shimmer
    HAT_RATIOS.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(f * (1.12 + idx * 0.03), time);
      const oGain = audioCtx.createGain();
      oGain.gain.value = 0.09;
      osc.connect(oGain);
      oGain.connect(hp);
      osc.start(time);
      osc.stop(time + decay + 0.03);
    });

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.connect(hp);
    src.start(time);
    src.stop(time + decay + 0.03);
  }

  // Crisp woodblock/claves cue so Rhythm Lab hits cut clearly through drum grooves
  function playHit(time, accent, vol = 1) {
    if (!audioCtx || vol <= 0) return;

    // 1. Pitched woodblock knock (cuts cleanly through snare/hat noise)
    const osc = audioCtx.createOscillator();
    osc.type = "triangle";
    const baseFreq = accent ? 1160 : 780;
    osc.frequency.setValueAtTime(baseFreq * 1.12, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.018);

    const toneGain = audioCtx.createGain();
    toneGain.gain.setValueAtTime(0.0001, time);
    toneGain.gain.exponentialRampToValueAtTime((accent ? 0.55 : 0.38) * vol, time + 0.002);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, time + (accent ? 0.11 : 0.075));

    osc.connect(toneGain);
    toneGain.connect(outNode());
    osc.start(time);
    osc.stop(time + 0.13);

    // 2. Tight attack snap
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = accent ? 3100 : 2100;
    filter.Q.value = 1.8;
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.0001, time);
    nGain.gain.exponentialRampToValueAtTime((accent ? 0.36 : 0.2) * vol, time + 0.002);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(outNode());
    src.start(time);
    src.stop(time + 0.05);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // Warm fingerstyle electric bass with plucky filter envelope
  function playBass(time, midi, durationSec, vol = 1) {
    if (!audioCtx || vol <= 0) return;
    const freq = midiToFreq(midi);
    const dur = Math.max(0.11, durationSec);

    const oscSub = audioCtx.createOscillator();
    oscSub.type = "triangle";
    oscSub.frequency.setValueAtTime(freq, time);

    const oscTop = audioCtx.createOscillator();
    oscTop.type = "sawtooth";
    oscTop.frequency.setValueAtTime(freq, time);

    const topMix = audioCtx.createGain();
    topMix.gain.value = 0.28;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(760, time);
    filter.frequency.exponentialRampToValueAtTime(240, time + Math.min(0.18, dur * 0.6));

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.42 * vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.28 * vol, time + Math.min(0.1, dur * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.92);

    oscSub.connect(filter);
    oscTop.connect(topMix);
    topMix.connect(filter);
    filter.connect(gain);
    gain.connect(outNode());

    oscSub.start(time);
    oscTop.start(time);
    oscSub.stop(time + dur + 0.03);
    oscTop.stop(time + dur + 0.03);
  }

  function playChord(time, midiNotes, durationSec, vol = 1) {
    if (!audioCtx || vol <= 0 || !midiNotes.length) return;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1150;
    const bus = audioCtx.createGain();
    const perVoice = (0.14 * vol) / Math.max(1, Math.sqrt(midiNotes.length));
    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.exponentialRampToValueAtTime(perVoice, time + 0.03);
    bus.gain.exponentialRampToValueAtTime(
      perVoice * 0.68,
      time + Math.min(0.26, durationSec * 0.42),
    );
    bus.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.25, durationSec * 0.95));
    filter.connect(bus);
    bus.connect(outNode());

    midiNotes.forEach((midi) => {
      const osc = audioCtx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(midiToFreq(midi), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + Math.max(0.28, durationSec));
    });
  }

  function playSwitchChime(time) {
    if (!audioCtx) return;
    const freqs = [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      const t0 = time + idx * 0.07;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.24, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      osc.connect(gain);
      gain.connect(outNode());
      osc.start(t0);
      osc.stop(t0 + 0.37);
    });
  }

  // Warm plucked guitar-like lead note for fretboard & scale ear demos
  function playLeadNote(time, midi, durationSec = 0.85, vol = 0.9) {
    if (!audioCtx || vol <= 0) return;
    const freq = midiToFreq(midi);
    const dur = Math.max(0.18, durationSec);

    const osc1 = audioCtx.createOscillator();
    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = audioCtx.createOscillator();
    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 1.002, time);

    const o2Gain = audioCtx.createGain();
    o2Gain.gain.value = 0.24;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(Math.min(4200, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.1), time + Math.min(0.28, dur * 0.55));

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.32 * vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.14 * vol, time + Math.min(0.2, dur * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(o2Gain);
    o2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(outNode());

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);
  }

  // Soft continuous tonic drone for ear-training chord/scale feel
  let droneNodes = null;

  function stopDrone() {
    if (!droneNodes) return;
    const { oscA, oscB, gain } = droneNodes;
    const now = audioCtx ? audioCtx.currentTime : 0;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      oscA.stop(now + 0.16);
      oscB.stop(now + 0.16);
    } catch (e) {
      // ignore if already stopped
    }
    droneNodes = null;
  }

  function startDrone(midi, vol = 0.22) {
    ensureAudio();
    stopDrone();
    const now = audioCtx.currentTime;
    const rootFreq = midiToFreq(midi);

    const oscA = audioCtx.createOscillator();
    oscA.type = "triangle";
    oscA.frequency.setValueAtTime(rootFreq, now);

    const oscB = audioCtx.createOscillator();
    oscB.type = "sine";
    oscB.frequency.setValueAtTime(rootFreq * 1.5, now); // soft 5th harmonic

    const fifthGain = audioCtx.createGain();
    fifthGain.gain.value = 0.26;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 460;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.25);

    oscA.connect(filter);
    oscB.connect(fifthGain);
    fifthGain.connect(filter);
    filter.connect(gain);
    gain.connect(outNode());

    oscA.start(now);
    oscB.start(now);
    droneNodes = { oscA, oscB, gain, midi };
  }

  function isDroneOn() {
    return Boolean(droneNodes);
  }

  W.audio = {
    mulberry32,
    ensureAudio,
    getTime,
    playClick,
    playKick,
    playSnare,
    playHiHat,
    playRide,
    playHit,
    playBass,
    playChord,
    playLeadNote,
    startDrone,
    stopDrone,
    isDroneOn,
    playSwitchChime,
    midiToFreq,
  };
})(window.Woodshed);
