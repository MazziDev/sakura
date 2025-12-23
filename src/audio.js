// A tiny, dependency-free audio layer.
// Goals:
// - No heavy assets required for SFX (ripples/turbulence are synthesized).
// - Ambient music template path ready for Vercel static hosting.
// - Mobile/autoplay friendly: AudioContext starts only after a user gesture.

const MUSIC_URL = '/audio/ambient.mp3';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function now(ctx) {
  return ctx.currentTime;
}

function createNoiseBuffer(audioCtx, seconds = 2) {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    // White noise, softened later by filters.
    data[i] = (Math.random() * 2 - 1) * 0.6;
  }

  return buffer;
}

export function createPondAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = AudioCtx ? new AudioCtx() : null;

  let started = false;
  let muted = true; // default OFF to avoid surprise; user gesture toggles it on.

  // If WebAudio isn't available, we still expose no-op methods.
  if (!audioCtx) {
    return {
      isAvailable: false,
      isMuted: () => true,
      ensureStarted: async () => false,
      setMuted: () => {},
      toggleMuted: () => true,
      setChaosLevel: () => {},
      playRipple: () => {},
    };
  }

  // Master graph
  const master = audioCtx.createGain();
  master.gain.value = 0.9;
  master.connect(audioCtx.destination);

  const musicGain = audioCtx.createGain();
  musicGain.gain.value = 0.25;
  musicGain.connect(master);

  const sfxGain = audioCtx.createGain();
  sfxGain.gain.value = 0.8;
  sfxGain.connect(master);

  // Gentle turbulence bed (noise through filters)
  const noiseSource = audioCtx.createBufferSource();
  noiseSource.buffer = createNoiseBuffer(audioCtx, 2);
  noiseSource.loop = true;

  const noiseLP = audioCtx.createBiquadFilter();
  noiseLP.type = 'lowpass';
  noiseLP.frequency.value = 600;
  noiseLP.Q.value = 0.6;

  const noiseHP = audioCtx.createBiquadFilter();
  noiseHP.type = 'highpass';
  noiseHP.frequency.value = 80;
  noiseHP.Q.value = 0.4;

  const turbulenceGain = audioCtx.createGain();
  turbulenceGain.gain.value = 0;

  noiseSource.connect(noiseHP);
  noiseHP.connect(noiseLP);
  noiseLP.connect(turbulenceGain);
  turbulenceGain.connect(master);

  // Ambient music via HTMLMediaElement so user can drop an mp3 easily.
  const musicEl = new Audio();
  musicEl.src = MUSIC_URL;
  musicEl.loop = true;
  musicEl.preload = 'auto';
  musicEl.crossOrigin = 'anonymous';

  let musicNode = null;

  function applyMuteState() {
    const target = muted ? 0 : 1;
    const t = now(audioCtx);

    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(target, t, 0.03);

    // If muted, pause music to save battery.
    if (muted) {
      try { musicEl.pause(); } catch {}
    } else {
      // Will only succeed after a user gesture.
      // If no file is present, it will fail silently.
      musicEl.play().catch(() => {});
    }
  }

  async function ensureStarted() {
    if (started) return true;

    try {
      if (audioCtx.state !== 'running') {
        await audioCtx.resume();
      }

      // Create node only after resume; iOS Safari is picky.
      if (!musicNode) {
        musicNode = audioCtx.createMediaElementSource(musicEl);
        musicNode.connect(musicGain);
      }

      noiseSource.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
    applyMuteState();
  }

  function toggleMuted() {
    muted = !muted;
    applyMuteState();
    return muted;
  }

  function setChaosLevel(level) {
    // A calm lesson: turbulence rises gently and decays smoothly.
    const c = clamp01(level);
    const t = now(audioCtx);

    const bed = Math.pow(c, 1.7);
    turbulenceGain.gain.cancelScheduledValues(t);
    turbulenceGain.gain.setTargetAtTime(bed * 0.18, t, 0.08);

    // Slightly close the low-pass as chaos increases (murkier).
    const cutoff = 700 - bed * 450;
    noiseLP.frequency.cancelScheduledValues(t);
    noiseLP.frequency.setTargetAtTime(cutoff, t, 0.1);

    // Make music subtly quieter when chaos is high.
    const musicVol = 0.25 * (1 - bed * 0.35);
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(musicVol, t, 0.12);
  }

  function playRipple(strength = 0.6, xNorm = 0.5) {
    if (muted || !started) return;

    const s = Math.max(0.1, Math.min(1.5, strength));
    const t0 = now(audioCtx);

    // A soft "water bell" + a tiny noise kiss.
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';

    const gain = audioCtx.createGain();
    gain.gain.value = 0;

    const band = audioCtx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 520 + s * 220;
    band.Q.value = 2.2;

    // Optional stereo panning (subtle): left/right based on X.
    const pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
    if (pan) pan.pan.value = (clamp01(xNorm) - 0.5) * 0.35;

    const n = audioCtx.createBufferSource();
    n.buffer = createNoiseBuffer(audioCtx, 0.25);

    const nGain = audioCtx.createGain();
    nGain.gain.value = 0;

    const nLP = audioCtx.createBiquadFilter();
    nLP.type = 'lowpass';
    nLP.frequency.value = 900;
    nLP.Q.value = 0.7;

    // Routing
    osc.connect(band);
    band.connect(gain);

    n.connect(nLP);
    nLP.connect(nGain);

    if (pan) {
      gain.connect(pan);
      nGain.connect(pan);
      pan.connect(sfxGain);
    } else {
      gain.connect(sfxGain);
      nGain.connect(sfxGain);
    }

    // Envelope: quick bloom, long fade.
    const attack = 0.01;
    const decay = 0.9;
    const peak = 0.06 + s * 0.06;

    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);

    // Tiny noise burst to feel like a surface kiss.
    nGain.gain.setValueAtTime(0, t0);
    nGain.gain.linearRampToValueAtTime(0.02 + s * 0.02, t0 + 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);

    const base = 420 + s * 120;
    osc.frequency.setValueAtTime(base, t0);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, t0 + 0.25);

    osc.start(t0);
    n.start(t0);

    osc.stop(t0 + 1.1);
    n.stop(t0 + 0.2);
  }

  // Start muted; user can unmute.
  applyMuteState();

  return {
    isAvailable: true,
    isMuted: () => muted,
    ensureStarted,
    setMuted,
    toggleMuted,
    setChaosLevel,
    playRipple,
  };
}
