/**
 * Cozy procedural Web Audio engine for Dorfromantik.
 * Pure Web Audio API (zero external files) with lazy iOS/Android unlock.
 */

const PENTATONIC_HZ = [
  523.25,  // C5
  587.33,  // D5
  659.25,  // E5
  783.99,  // G5
  880.0,   // A5
  1046.5,  // C6
  1174.66, // D6
  1318.51, // E6
  1567.98  // G6
];

const MAJOR9_HARP_HZ = [
  523.25,  // C5
  659.25,  // E5
  783.99,  // G5
  987.77,  // B5
  1174.66, // D6
  1567.98  // G6
];

const QUEST_MARIMBA_HZ = [
  698.46,  // F5
  880.0,   // A5
  1046.5,  // C6
  1396.91  // F6
];

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let reverbSend = null;
  let noiseBuffer = null;
  let muted = false;
  let unlockBound = false;

  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('dorf_muted');
      if (saved === '1') muted = true;
    }
  } catch {
    // Ignore storage access errors in restricted webviews.
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);

        // Lightweight warm-room delay-feedback reverb bus (~120ms low-pass echo at ~16% wet)
        if (typeof ctx.createDelay === 'function') {
          reverbSend = ctx.createGain();
          reverbSend.gain.value = 0.16;

          const reverbDelay = ctx.createDelay(0.5);
          reverbDelay.delayTime.value = 0.12;

          const reverbFilter = ctx.createBiquadFilter();
          reverbFilter.type = 'lowpass';
          reverbFilter.frequency.value = 1450;
          reverbFilter.Q.value = 0.6;

          const reverbFeedback = ctx.createGain();
          reverbFeedback.gain.value = 0.28;

          reverbSend.connect(reverbDelay);
          reverbDelay.connect(reverbFilter);
          reverbFilter.connect(masterGain);
          reverbFilter.connect(reverbFeedback);
          reverbFeedback.connect(reverbDelay);
        }

        noiseBuffer = createNoiseBuffer(ctx);
      } catch {
        return null;
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    return ctx;
  }

  function createNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.12);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    return buffer;
  }

  function bindUnlockListeners() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const unlock = () => {
      ensureContext();
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('touchstart', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  bindUnlockListeners();

  function setMuted(value) {
    muted = Boolean(value);
    if (masterGain && ctx) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.015);
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dorf_muted', muted ? '1' : '0');
      }
    } catch {
      // Ignore storage errors.
    }
  }

  function isMuted() {
    return muted;
  }

  function playTone({
    freq,
    endFreq = null,
    type = 'sine',
    startTime,
    attack = 0.008,
    decay = 0.25,
    peak = 0.22,
    filterHz = 2800,
    wet = 1
  }) {
    if (!ctx || !masterGain) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + decay);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    if (reverbSend && wet > 0) {
      gain.connect(reverbSend);
    }

    osc.start(startTime);
    osc.stop(startTime + attack + decay + 0.03);
  }

  function playWoodClick({ startTime, centerHz = 950, q = 3.2, peak = 0.14, duration = 0.045 }) {
    if (!ctx || !masterGain || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, startTime);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  /**
   * Soft wooden click on tile rotation.
   */
  function playRotate() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    playWoodClick({ startTime: now, centerHz: 1180, q: 3.5, peak: 0.13, duration: 0.036 });
    playTone({
      freq: 360,
      endFreq: 240,
      type: 'triangle',
      startTime: now,
      attack: 0.003,
      decay: 0.055,
      peak: 0.14,
      filterHz: 1400
    });
  }

  /**
   * Warm earthy tile thud + gentle pentatonic chime rising with matchCount & Harmony Streak.
   */
  function playPlace(matchCount = 0, streak = 0) {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Warm tactile cardboard/wood thud
    playTone({
      freq: 148,
      endFreq: 64,
      type: 'sine',
      startTime: now,
      attack: 0.004,
      decay: 0.11,
      peak: 0.28,
      filterHz: 600
    });
    playWoodClick({ startTime: now, centerHz: 520, q: 1.8, peak: 0.12, duration: 0.04 });

    // Gentle kalimba/marimba chime scaled by matches and lifted by Harmony Streak
    const count = Math.max(0, Math.min(6, Math.floor(matchCount || 0)));
    const safeStreak = Math.max(0, Math.min(8, Math.floor(streak || 0)));
    const streakStep = safeStreak >= 2 ? Math.min(3, safeStreak - 1) : 0;
    const baseIdx = Math.min(PENTATONIC_HZ.length - 1, count + streakStep);
    const noteHz = PENTATONIC_HZ[baseIdx];
    const brightnessBoost = Math.min(6, safeStreak) * 240;

    playTone({
      freq: noteHz,
      type: 'triangle',
      startTime: now + 0.02,
      attack: 0.008,
      decay: 0.34,
      peak: 0.16,
      filterHz: 2400 + brightnessBoost
    });

    // Add a warm harmonic fifth shimmer when 2+ edges match
    if (count >= 2) {
      const shimmerIdx = Math.min(PENTATONIC_HZ.length - 1, baseIdx + 2);
      playTone({
        freq: PENTATONIC_HZ[shimmerIdx],
        type: 'sine',
        startTime: now + 0.075,
        attack: 0.01,
        decay: 0.38,
        peak: 0.11,
        filterHz: 3200 + brightnessBoost
      });
    }

    // Soft bright harmonic bell sparkle when on a 3+ Harmony Streak
    if (safeStreak >= 3) {
      playTone({
        freq: noteHz * 1.5,
        type: 'sine',
        startTime: now + 0.11,
        attack: 0.008,
        decay: 0.42,
        peak: 0.055,
        filterHz: 4600
      });
    }
  }

  /**
   * Shimmering major-9th harp arpeggio for 6/6 Perfect placement.
   */
  function playPerfect() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    MAJOR9_HARP_HZ.forEach((hz, i) => {
      const t = now + i * 0.055;
      playTone({
        freq: hz,
        type: 'sine',
        startTime: t,
        attack: 0.008,
        decay: 0.65,
        peak: 0.14 - i * 0.01,
        filterHz: 4200
      });
      // Soft octave sparkle overtone
      playTone({
        freq: hz * 2,
        type: 'sine',
        startTime: t + 0.01,
        attack: 0.01,
        decay: 0.35,
        peak: 0.035,
        filterHz: 5000
      });
    });
  }

  /**
   * Joyful warm marimba triad for Quest completion.
   */
  function playQuestComplete() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    QUEST_MARIMBA_HZ.forEach((hz, i) => {
      const t = now + i * 0.075;
      playWoodClick({ startTime: t, centerHz: hz * 1.4, q: 4.5, peak: 0.05, duration: 0.025 });
      playTone({
        freq: hz,
        type: 'triangle',
        startTime: t,
        attack: 0.005,
        decay: 0.42,
        peak: 0.17,
        filterHz: 2600
      });
      playTone({
        freq: hz * 0.5,
        type: 'sine',
        startTime: t,
        attack: 0.008,
        decay: 0.36,
        peak: 0.08,
        filterHz: 1200
      });
    });
  }

  /**
   * Soft muted low wood tap for invalid placement.
   */
  function playInvalid() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    playTone({
      freq: 170,
      endFreq: 132,
      type: 'triangle',
      startTime: now,
      attack: 0.004,
      decay: 0.07,
      peak: 0.15,
      filterHz: 520
    });
    playTone({
      freq: 136,
      endFreq: 108,
      type: 'triangle',
      startTime: now + 0.085,
      attack: 0.004,
      decay: 0.09,
      peak: 0.13,
      filterHz: 460
    });
  }

  /**
   * Gentle resolving storybook cadence for Game Over.
   */
  function playGameOver() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    const chords = [
      { delay: 0.0, notes: [349.23, 440.0, 523.25, 659.25] },   // Fmaj7
      { delay: 0.42, notes: [392.0, 493.88, 587.33, 659.25] },  // G6
      { delay: 0.88, notes: [261.63, 392.0, 493.88, 523.25, 587.33] } // Cmaj9
    ];

    chords.forEach((chord, cIdx) => {
      const baseTime = now + chord.delay;
      const decay = cIdx === chords.length - 1 ? 1.45 : 0.58;
      chord.notes.forEach((hz, nIdx) => {
        playTone({
          freq: hz,
          type: 'sine',
          startTime: baseTime + nIdx * 0.03,
          attack: 0.03,
          decay,
          peak: 0.085,
          filterHz: 2000
        });
      });
    });
  }

  /**
   * Triumphant warm wooden-flute & harp flourish for closing a Flag group.
   */
  function playFlagClosed() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Warm grounding bass pluck (G4)
    playTone({
      freq: 392.0,
      type: 'sine',
      startTime: now,
      attack: 0.015,
      decay: 0.75,
      peak: 0.14,
      filterHz: 1400
    });

    // Ascending wooden-flute & harp flourish (G5 -> B5 -> D6 -> G6)
    const notes = [783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((hz, i) => {
      const t = now + i * 0.07;
      // Breathy flute body
      playTone({
        freq: hz,
        type: 'sine',
        startTime: t,
        attack: 0.022,
        decay: i === notes.length - 1 ? 0.72 : 0.34,
        peak: 0.13,
        filterHz: 3400
      });
      // Soft harp pluck accent
      playTone({
        freq: hz * 0.5,
        type: 'triangle',
        startTime: t,
        attack: 0.006,
        decay: 0.42,
        peak: 0.085,
        filterHz: 2200
      });
    });
  }

  /**
   * Uplifting 4-note storybook chord bloom for Level Up.
   */
  function playLevelUp() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Warm rising Cmaj9 chord (C5, E5, G5, B5 + high D6 sparkle)
    const chord = [523.25, 659.25, 783.99, 987.77];
    chord.forEach((hz, i) => {
      const t = now + i * 0.065;
      playTone({
        freq: hz,
        type: 'triangle',
        startTime: t,
        attack: 0.014,
        decay: 0.82,
        peak: 0.13,
        filterHz: 2900
      });
      playTone({
        freq: hz * 2,
        type: 'sine',
        startTime: t + 0.012,
        attack: 0.016,
        decay: 0.46,
        peak: 0.032,
        filterHz: 4600
      });
    });
  }

  /**
   * Soft reverse wood-tap for 1-step Undo.
   */
  function playUndo() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Gentle upward-tuck reverse wooden knock
    playTone({
      freq: 210,
      endFreq: 340,
      type: 'triangle',
      startTime: now,
      attack: 0.018,
      decay: 0.075,
      peak: 0.14,
      filterHz: 1100
    });
    playWoodClick({
      startTime: now + 0.032,
      centerHz: 840,
      q: 2.6,
      peak: 0.11,
      duration: 0.04
    });
  }

  /**
   * Rich warm harp + resonant golden bell chord for placing a Landmark tile.
   */
  function playLandmark() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Warm grounding bass tone (C4)
    playTone({
      freq: 261.63,
      type: 'sine',
      startTime: now,
      attack: 0.014,
      decay: 0.85,
      peak: 0.14,
      filterHz: 1100
    });

    // Lush ascending harp chord (C5, E5, G5, B5, D6)
    const harpNotes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    harpNotes.forEach((hz, i) => {
      const t = now + i * 0.045;
      playTone({
        freq: hz,
        type: 'triangle',
        startTime: t,
        attack: 0.008,
        decay: 0.72,
        peak: 0.135 - i * 0.008,
        filterHz: 3200
      });
    });

    // Shimmering golden bell chord overtones
    const bellTime = now + 0.14;
    playTone({
      freq: 1567.98, // G6
      type: 'sine',
      startTime: bellTime,
      attack: 0.005,
      decay: 0.95,
      peak: 0.095,
      filterHz: 5200
    });
    playTone({
      freq: 2093.0, // C7
      type: 'sine',
      startTime: bellTime + 0.03,
      attack: 0.005,
      decay: 0.85,
      peak: 0.055,
      filterHz: 5800
    });
  }

  /**
   * Joyful ascending brass + marimba fanfare for Challenge / Landmark unlocks.
   */
  function playChallengeUnlock() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Crisp ascending marimba arpeggio (C5 -> E5 -> G5 -> C6 -> E6)
    const marimbaNotes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    marimbaNotes.forEach((hz, i) => {
      const t = now + i * 0.068;
      playWoodClick({ startTime: t, centerHz: hz * 1.35, q: 4.0, peak: 0.05, duration: 0.025 });
      playTone({
        freq: hz,
        type: 'triangle',
        startTime: t,
        attack: 0.005,
        decay: i === marimbaNotes.length - 1 ? 0.65 : 0.32,
        peak: 0.15,
        filterHz: 2900
      });
    });

    // Warm storybook brass horn fanfare swell (G4 -> C5 -> E5 + G5 bloom)
    const brassSteps = [
      { delay: 0.0, freq: 392.0, decay: 0.22, peak: 0.065 },
      { delay: 0.13, freq: 523.25, decay: 0.26, peak: 0.075 },
      { delay: 0.26, freq: 659.25, decay: 0.78, peak: 0.08 },
      { delay: 0.26, freq: 783.99, decay: 0.78, peak: 0.065 },
      { delay: 0.26, freq: 1046.5, decay: 0.82, peak: 0.055 }
    ];
    brassSteps.forEach((b) => {
      playTone({
        freq: b.freq,
        type: 'sawtooth',
        startTime: now + b.delay,
        attack: 0.028,
        decay: b.decay,
        peak: b.peak,
        filterHz: 1850
      });
    });
  }

  /**
   * Ultra-soft papery wooden lift (~220Hz -> 310Hz) when picking up a tile to drag.
   */
  function playPickup() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    playWoodClick({ startTime: now, centerHz: 1420, q: 1.5, peak: 0.042, duration: 0.032 });
    playTone({
      freq: 220,
      endFreq: 310,
      type: 'triangle',
      startTime: now,
      attack: 0.006,
      decay: 0.056,
      peak: 0.075,
      filterHz: 1250,
      wet: 0
    });
  }

  /**
   * Delicate, crisp quiet wooden magnetic "tock" (~520Hz, 18ms) when soft-lock engages a frontier hex.
   */
  function playSnap() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    playWoodClick({ startTime: now, centerHz: 1580, q: 4.2, peak: 0.042, duration: 0.018 });
    playTone({
      freq: 520,
      endFreq: 410,
      type: 'triangle',
      startTime: now,
      attack: 0.002,
      decay: 0.018,
      peak: 0.078,
      filterHz: 1850,
      wet: 0
    });
  }

  /**
   * Lush shimmering major-9th ascending harp + celesta flourish for Double / Multi-Perfect placements.
   */
  function playDoublePerfect() {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Warm grounding C4 + G4 acoustic harp resonance
    playTone({
      freq: 261.63,
      type: 'sine',
      startTime: now,
      attack: 0.014,
      decay: 0.95,
      peak: 0.13,
      filterHz: 1300
    });
    playTone({
      freq: 392.0,
      type: 'sine',
      startTime: now + 0.03,
      attack: 0.014,
      decay: 0.9,
      peak: 0.095,
      filterHz: 1600
    });

    // Lush ascending major-9th harp sweep (C5 -> E5 -> G5 -> B5 -> D6 -> E6 -> G6 -> B6)
    const harpSweep = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 1975.53];
    harpSweep.forEach((hz, i) => {
      const t = now + i * 0.044;
      playTone({
        freq: hz,
        type: 'triangle',
        startTime: t,
        attack: 0.006,
        decay: 0.78,
        peak: 0.125 - i * 0.007,
        filterHz: 4200
      });
    });

    // Shimmering high celesta bell sparkle cascade
    const celestaNotes = [1567.98, 1975.53, 2349.32, 2637.02];
    celestaNotes.forEach((hz, i) => {
      const t = now + 0.16 + i * 0.052;
      playTone({
        freq: hz,
        type: 'sine',
        startTime: t,
        attack: 0.004,
        decay: 0.92,
        peak: 0.052 - i * 0.005,
        filterHz: 6200
      });
    });
  }

  return {
    setMuted,
    isMuted,
    playPickup,
    playSnap,
    playRotate,
    playPlace,
    playPerfect,
    playDoublePerfect,
    playQuestComplete,
    playFlagClosed,
    playLevelUp,
    playLandmark,
    playChallengeUnlock,
    playUndo,
    playInvalid,
    playGameOver
  };
}
