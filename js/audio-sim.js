(() => {
  'use strict';

  const FREQS = [32, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 14000];

  const PROFILES = {
    m4_stock: {
      name: 'Sennheiser Momentum 4 (Stock)',
      short: 'M4 Stock',
      color: '#0ea5e9',
      gains: [7.9, 5.2, 2.4, 1.0, 0.4, -2.2, -3.5, -0.8, 0.2, -2.4],
      stageWidth: 1.18,
      stageLabel: 'Amplio · 42 mm (118%)',
      ancDb: { low: 21, mid: 24, high: 36, total: 25.0 },
      insight: `<strong>Cómo suena el Momentum 4 de fábrica:</strong> Empuje profundo en <em>sub-graves</em> (+7.9 dB en 30 Hz que sientes físicamente), pero con <em>medio-graves</em> muy controlados (+2.4 dB en 125 Hz) para no ensuciar las voces. Los agudos tienen chispa y aire real. Es mucho más abierto y nítido que el XM5, aunque en canciones muy cargadas de bajo puede sentirse un poco retumbón hasta bajarle el 63 Hz.`,
    },
    m4_eq: {
      name: 'Sennheiser Momentum 4 + EQ Recomendada',
      short: 'M4 + EQ',
      color: '#22c55e',
      gains: [3.2, 1.2, 0.9, 0.1, 0.4, -1.0, -1.5, 0.8, 0.2, -2.0],
      stageWidth: 1.24,
      stageLabel: 'Referencia Hi-Fi (124%)',
      ancDb: { low: 21, mid: 24, high: 36, total: 25.0 },
      insight: `<strong>El verdadero potencial del Momentum 4 (30 seg en la app Smart Control):</strong> Al recortar <code>-4 dB en 63 Hz</code> y subir <code>+1.5 dB en 2–4 kHz</code>, el sub-grave sigue bajando profundo pero desaparece cualquier exceso de retumbe. Las voces saltan al frente con transparencia casi de audífono cableado y la escena se siente notablemente más amplia que en los XM5.`,
    },
    xm5_stock: {
      name: 'Sony WH-1000XM5 (Stock)',
      short: 'Sony XM5',
      color: '#f97316',
      gains: [4.5, 5.6, 6.0, 3.2, 1.2, -4.4, -4.8, -0.5, -2.6, -7.2],
      stageWidth: 0.86,
      stageLabel: 'Íntimo / Cerrado (86%)',
      ancDb: { low: 27, mid: 30, high: 45, total: 31.0 },
      insight: `<strong>Cómo suenan los Sony WH-1000XM5 de fábrica:</strong> Firma muy cálida y gruesa dominada por una joroba de <strong>+6.0 dB en 100–200 Hz</strong> (medio-graves) que da "cuerpo", pero vela los medios (caída de <strong>-4.8 dB en 1–2.5 kHz</strong>) y recorta la última octava de agudos (<strong>-7.2 dB</strong>). Escenario más estrecho, pero su <strong>ANC bloquea ~5–6 dB más ruido</strong> (prueba activar el entorno "Metro" o "Avión").`,
    },
    neutral: {
      name: 'Referencia Neutra (Objetivo Harman)',
      short: 'Harman 0 dB',
      color: '#94a3b8',
      gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      stageWidth: 1.0,
      stageLabel: 'Referencia plana (100%)',
      ancDb: { low: 0, mid: 0, high: 0, total: 0 },
      insight: `<strong>Referencia plana (0 dB):</strong> Úsala como punto neutro de comparación para escuchar cuánto colorea cada audífono. Al pasar de Referencia → XM5 notarás cómo se infla el grave medio y se "tapan" las voces/platillos; al pasar a Momentum 4 + EQ notarás lo cerca que queda del sonido natural de estudio.`,
    },
  };

  const ENVIRONMENTS = {
    quiet: { label: 'Casa / Silencio', ambDb: 32, low: 0.0, mid: 0.0, high: 0.0 },
    metro: { label: 'Metro / Tráfico', ambDb: 84, low: 0.52, mid: 0.24, high: 0.14 },
    cafe:  { label: 'Cafetería / Voces', ambDb: 74, low: 0.14, mid: 0.42, high: 0.20 },
    plane: { label: 'Cabina de Avión', ambDb: 85, low: 0.60, mid: 0.22, high: 0.16 },
  };

  const state = {
    profile: 'm4_stock',
    track: 'edm',
    env: 'quiet',
    ancOn: true,
    volume: 0.65,
    rfLoad: 20,
    playing: false,
    weights: { sound: 9, anc: 6, bat: 8, game: 8, mic: 4 },
  };

  let audioCtx = null;
  let musicBus = null;
  let eqFilters = [];
  let msSplitter = null, msMerger = null, midGain = null, sideGainPos = null, sideGainNeg = null;
  let masterGain = null, analyser = null;
  let noiseNodes = null;
  let stepTimer = null;
  let stepIdx = 0;

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();

    musicBus = audioCtx.createGain();
    musicBus.gain.value = 0.85;

    let prev = musicBus;
    eqFilters = FREQS.map((f, idx) => {
      const biq = audioCtx.createBiquadFilter();
      biq.type = idx === 0 ? 'lowshelf' : (idx === FREQS.length - 1 ? 'highshelf' : 'peaking');
      biq.frequency.value = f;
      biq.Q.value = idx === 0 || idx === FREQS.length - 1 ? 0.8 : 1.35;
      biq.gain.value = 0;
      prev.connect(biq);
      prev = biq;
      return biq;
    });

    msSplitter = audioCtx.createChannelSplitter(2);
    msMerger = audioCtx.createChannelMerger(2);
    const gLL = audioCtx.createGain(), gLR = audioCtx.createGain();
    const gRR = audioCtx.createGain(), gRL = audioCtx.createGain();
    prev.connect(msSplitter);
    msSplitter.connect(gLL, 0); msSplitter.connect(gRL, 0);
    msSplitter.connect(gRR, 1); msSplitter.connect(gLR, 1);
    gLL.connect(msMerger, 0, 0); gLR.connect(msMerger, 0, 0);
    gRR.connect(msMerger, 0, 1); gRL.connect(msMerger, 0, 1);
    midGain = { gLL, gRR };
    sideGainPos = { gLR, gRL };

    masterGain = audioCtx.createGain();
    masterGain.gain.value = state.volume * 0.72;

    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;

    msMerger.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);

    const bufLen = audioCtx.sampleRate * 3;
    const buf = audioCtx.createBuffer(2, bufLen, audioCtx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.035) * 0.65;
      }
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const fLow = audioCtx.createBiquadFilter(); fLow.type = 'lowpass'; fLow.frequency.value = 180;
    const fMid = audioCtx.createBiquadFilter(); fMid.type = 'bandpass'; fMid.frequency.value = 950; fMid.Q.value = 0.7;
    const fHigh = audioCtx.createBiquadFilter(); fHigh.type = 'highpass'; fHigh.frequency.value = 2800;

    const gLow = audioCtx.createGain(); gLow.gain.value = 0;
    const gMid = audioCtx.createGain(); gMid.gain.value = 0;
    const gHigh = audioCtx.createGain(); gHigh.gain.value = 0;

    src.connect(fLow); fLow.connect(gLow); gLow.connect(masterGain);
    src.connect(fMid); fMid.connect(gMid); gMid.connect(masterGain);
    src.connect(fHigh); fHigh.connect(gHigh); gHigh.connect(masterGain);
    src.start();

    noiseNodes = { gLow, gMid, gHigh };
    applyAcousticDSP();
  }

  function applyAcousticDSP() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const p = PROFILES[state.profile];

    p.gains.forEach((g, idx) => {
      eqFilters[idx].gain.setTargetAtTime(g * 0.92, now, 0.03);
    });

    const w = p.stageWidth;
    const same = 0.5 + 0.5 * w;
    const cross = 0.5 - 0.5 * w;
    midGain.gLL.gain.setTargetAtTime(same, now, 0.03);
    midGain.gRR.gain.setTargetAtTime(same, now, 0.03);
    sideGainPos.gLR.gain.setTargetAtTime(cross, now, 0.03);
    sideGainPos.gRL.gain.setTargetAtTime(cross, now, 0.03);

    masterGain.gain.setTargetAtTime(state.volume * 0.70, now, 0.03);

    const env = ENVIRONMENTS[state.env];
    if (!state.playing || (env.low === 0 && env.mid === 0 && env.high === 0)) {
      noiseNodes.gLow.gain.setTargetAtTime(0, now, 0.05);
      noiseNodes.gMid.gain.setTargetAtTime(0, now, 0.05);
      noiseNodes.gHigh.gain.setTargetAtTime(0, now, 0.05);
    } else {
      const attL = state.ancOn ? p.ancDb.low : (p.ancDb.total > 0 ? 6 : 0);
      const attM = state.ancOn ? p.ancDb.mid : (p.ancDb.total > 0 ? 11 : 0);
      const attH = state.ancOn ? p.ancDb.high : (p.ancDb.total > 0 ? 22 : 0);
      const factor = (db) => Math.pow(10, -(db * 0.62) / 20);
      noiseNodes.gLow.gain.setTargetAtTime(env.low * factor(attL), now, 0.06);
      noiseNodes.gMid.gain.setTargetAtTime(env.mid * factor(attM), now, 0.06);
      noiseNodes.gHigh.gain.setTargetAtTime(env.high * factor(attH), now, 0.06);
    }
  }

  function playKick(t, subFreq = 38, punchFreq = 128, gainAmt = 0.62) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(punchFreq, t);
    osc.frequency.exponentialRampToValueAtTime(subFreq, t + 0.11);
    g.gain.setValueAtTime(gainAmt, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(g); g.connect(musicBus);
    osc.start(t); osc.stop(t + 0.35);
  }

  function playNoisePerc(t, hpFreq, dur, gainAmt, panVal = 0) {
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hpFreq;
    const g = audioCtx.createGain(); g.gain.value = gainAmt;
    const pan = audioCtx.createStereoPanner(); pan.pan.value = panVal;
    src.connect(f); f.connect(g); g.connect(pan); pan.connect(musicBus);
    src.start(t);
  }

  function playTone(t, freq, dur, type, gainAmt, panVal = 0, lpFreq = 14000, bpFreq = null) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const pan = audioCtx.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    pan.pan.value = panVal;

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainAmt, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    let last = osc;
    if (bpFreq) {
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = bpFreq; bp.Q.value = 1.8;
      last.connect(bp); last = bp;
    } else {
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = lpFreq;
      last.connect(lp); last = lp;
    }
    last.connect(g); g.connect(pan); pan.connect(musicBus);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function triggerStep() {
    if (!audioCtx || !state.playing) return;
    const t = audioCtx.currentTime + 0.02;
    const s = stepIdx % 16;

    if (state.track === 'edm') {
      if (s % 4 === 0) playKick(t, 36, 130, 0.56);
      const subNotes = [36.7, 36.7, 43.65, 49.0];
      if (s === 0 || s === 6 || s === 10 || s === 14) {
        playTone(t, subNotes[Math.floor(s / 4) % 4], 0.42, 'sine', 0.34, 0, 160);
        playTone(t, subNotes[Math.floor(s / 4) % 4] * 3, 0.25, 'triangle', 0.14, 0, 400);
      }
      if (s === 4 || s === 12) playNoisePerc(t, 1600, 0.14, 0.24, 0);
      if (s % 2 === 1) playNoisePerc(t, 8200, 0.05, 0.15, s % 4 === 1 ? -0.45 : 0.45);
      const arp = [293.7, 440.0, 523.3, 659.3, 880.0, 659.3, 523.3, 440.0];
      playTone(t, arp[s % 8], 0.16, 'sawtooth', 0.075, (s % 2 === 0 ? -0.7 : 0.7), 9500);
      if (s % 8 === 0) {
        [293.7, 349.2, 440.0, 523.3].forEach((f, i) =>
          playTone(t, f, 0.95, 'triangle', 0.055, (i - 1.5) * 0.48, 6000)
        );
      }
    } else if (state.track === 'vocal') {
      if (s % 8 === 0) playKick(t, 52, 115, 0.36);
      const bass = [98.0, 110.0, 130.8, 146.8];
      if (s % 4 === 0) playTone(t, bass[Math.floor(s / 4)], 0.55, 'triangle', 0.24, -0.1, 380);
      const mel = [392, 440, 523.3, 493.9, 440, 392, 329.6, 392];
      if (s % 2 === 0) {
        const f = mel[(s / 2) % 8];
        playTone(t, f, 0.34, 'sawtooth', 0.16, 0, 4200, 1650);
        playTone(t, f * 2, 0.28, 'sine', 0.05, 0, 6000);
      }
      const chord = [329.6, 392.0, 493.9, 659.3];
      if (s === 0 || s === 6 || s === 10) {
        chord.forEach((f, i) => playTone(t + i * 0.015, f, 0.48, 'triangle', 0.06, -0.65 + i * 0.43, 12000));
      }
      if (s % 2 === 0) playNoisePerc(t, 9200, 0.04, 0.09, 0.55);
    } else if (state.track === 'gaming') {
      if (s === 0) {
        playKick(t, 30, 95, 0.62);
        playNoisePerc(t, 120, 0.48, 0.22, -0.35);
      }
      if (s % 2 === 0) {
        const panPos = Math.sin((stepIdx / 8) * Math.PI) * 0.88;
        playNoisePerc(t, 2400, 0.055, 0.16, panPos);
        playTone(t, 165, 0.05, 'triangle', 0.12, panPos, 450);
      }
      if (s === 4 || s === 12) {
        playTone(t, 1850, 0.14, 'sine', 0.11, s === 4 ? -0.82 : 0.82, 12000);
        playNoisePerc(t, 6800, 0.07, 0.14, s === 4 ? 0.78 : -0.78);
      }
      if (s % 8 === 0) {
        playTone(t, 55, 0.9, 'sawtooth', 0.12, -0.5, 220);
        playTone(t, 82.4, 0.9, 'sawtooth', 0.10, 0.5, 260);
      }
    } else {
      if (s % 2 === 0 && (s < 6 || s === 8 || s === 10)) playKick(t, 48, 138, 0.45);
      if (s === 4 || s === 12) playNoisePerc(t, 1200, 0.12, 0.26, 0);
      const riff = [110, 110, 130.8, 110, 146.8, 130.8, 98, 110];
      const rf = riff[s % 8];
      playTone(t, rf, 0.17, 'sawtooth', 0.10, -0.78, 3800);
      playTone(t, rf * 1.498, 0.17, 'sawtooth', 0.09, 0.78, 4200);
      if (s % 4 === 0) playNoisePerc(t, 7500, 0.22, 0.16, s % 8 === 0 ? -0.6 : 0.6);
      if (s % 4 === 2) playTone(t, rf * 4, 0.22, 'sawtooth', 0.08, 0.15, 5500, 2200);
    }

    stepIdx++;
  }

  function togglePlayback() {
    ensureAudio();
    state.playing = !state.playing;
    const btn = document.getElementById('btn-play');
    document.getElementById('play-icon').textContent = state.playing ? '■' : '▶';
    document.getElementById('play-label').textContent = state.playing ? 'Detener simulación' : 'Escuchar simulación A/B';
    if (state.playing) {
      stepIdx = 0;
      triggerStep();
      stepTimer = setInterval(triggerStep, 175);
      applyAcousticDSP();
    } else {
      clearInterval(stepTimer);
      if (noiseNodes) {
        const now = audioCtx.currentTime;
        noiseNodes.gLow.gain.setTargetAtTime(0, now, 0.04);
        noiseNodes.gMid.gain.setTargetAtTime(0, now, 0.04);
        noiseNodes.gHigh.gain.setTargetAtTime(0, now, 0.04);
      }
    }
  }

  function triggerLatencyTest() {
    ensureAudio();
    const tests = [
      { id: 'lat-usbc', ms: 15,  freq: 1046 },
      { id: 'lat-aptx', ms: 65,  freq: 784 },
      { id: 'lat-ldac', ms: 210, freq: 523 },
    ];
    tests.forEach((item, idx) => {
      const startOffset = idx * 550;
      setTimeout(() => {
        const el = document.getElementById(item.id);
        el.style.borderColor = 'var(--primary)';
        el.style.transform = 'scale(1.04)';
        setTimeout(() => { el.style.transform = 'scale(1)'; }, 110);
        const t = audioCtx.currentTime + item.ms / 1000;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(item.freq, t);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(t); osc.stop(t + 0.09);
        setTimeout(() => { el.style.borderColor = 'var(--border)'; }, item.ms + 180);
      }, startOffset);
    });
  }

  const frCanvas = document.getElementById('fr-canvas');
  const frCtx = frCanvas.getContext('2d');
  const stageCanvas = document.getElementById('stage-canvas');
  const stageCtx = stageCanvas.getContext('2d');

  function evalCurve(gains, logXNorm) {
    const minL = Math.log10(20), maxL = Math.log10(20000);
    const freq = Math.pow(10, minL + logXNorm * (maxL - minL));
    if (freq <= FREQS[0]) return gains[0];
    if (freq >= FREQS[FREQS.length - 1]) return gains[gains.length - 1];
    let i = 0;
    while (i < FREQS.length - 2 && freq > FREQS[i + 1]) i++;
    const x0 = Math.log10(FREQS[i]), x1 = Math.log10(FREQS[i + 1]);
    const t = (Math.log10(freq) - x0) / (x1 - x0);
    const p0 = gains[Math.max(0, i - 1)];
    const p1 = gains[i];
    const p2 = gains[i + 1];
    const p3 = gains[Math.min(gains.length - 1, i + 2)];
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  let fftData = null;

  function drawFRPlot() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = frCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (frCanvas.width !== w || frCanvas.height !== h) {
      frCanvas.width = w; frCanvas.height = h;
    }

    const cssW = w / dpr, cssH = h / dpr;
    const isLight = document.documentElement.classList.contains('light');
    frCtx.save();
    frCtx.scale(dpr, dpr);

    frCtx.fillStyle = isLight ? '#f8fafc' : '#0f172a';
    frCtx.fillRect(0, 0, cssW, cssH);

    const padL = 42, padR = 14, padT = 26, padB = 28;
    const pw = cssW - padL - padR, ph = cssH - padT - padB;
    const minL = Math.log10(20), maxL = Math.log10(20000);
    const xOfF = (f) => padL + ((Math.log10(f) - minL) / (maxL - minL)) * pw;
    const yOfDb = (db) => padT + ((11 - db) / 22) * ph;

    const zones = [
      { f0: 20,   f1: 80,    name: 'Sub-graves',   col: isLight ? 'rgba(14,165,233,0.07)' : 'rgba(14,165,233,0.10)' },
      { f0: 80,   f1: 250,   name: 'Medio-graves', col: isLight ? 'rgba(249,115,22,0.07)' : 'rgba(249,115,22,0.10)' },
      { f0: 250,  f1: 2000,  name: 'Medios/Voces', col: isLight ? 'rgba(148,163,184,0.06)' : 'rgba(148,163,184,0.06)' },
      { f0: 2000, f1: 6000,  name: 'Presencia',    col: isLight ? 'rgba(34,197,94,0.06)'  : 'rgba(34,197,94,0.08)' },
      { f0: 6000, f1: 20000, name: 'Aire/Brillo',  col: isLight ? 'rgba(168,85,247,0.06)' : 'rgba(168,85,247,0.09)' },
    ];
    zones.forEach(z => {
      const x0 = xOfF(z.f0), x1 = xOfF(z.f1);
      frCtx.fillStyle = z.col;
      frCtx.fillRect(x0, padT, x1 - x0, ph);
      if (x1 - x0 > 46) {
        frCtx.fillStyle = isLight ? 'rgba(15,23,42,0.58)' : 'rgba(203,213,225,0.68)';
        frCtx.font = '600 11px system-ui, sans-serif';
        frCtx.textAlign = 'center';
        frCtx.fillText(z.name, (x0 + x1) / 2, padT - 8);
      }
    });

    if (analyser && state.playing) {
      if (!fftData || fftData.length !== analyser.frequencyBinCount) {
        fftData = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(fftData);
      const nyquist = audioCtx.sampleRate / 2;
      const actColor = PROFILES[state.profile].color;
      frCtx.beginPath();
      frCtx.moveTo(padL, padT + ph);
      const bars = 96;
      for (let i = 0; i <= bars; i++) {
        const u = i / bars;
        const f = Math.pow(10, minL + u * (maxL - minL));
        const bin = Math.min(fftData.length - 1, Math.max(1, Math.round((f / nyquist) * fftData.length)));
        const v = fftData[bin] / 255;
        const px = padL + u * pw;
        const py = padT + ph - v * ph * 0.78;
        frCtx.lineTo(px, py);
      }
      frCtx.lineTo(padL + pw, padT + ph);
      frCtx.closePath();
      frCtx.fillStyle = actColor + '2b';
      frCtx.fill();
    }

    const gridCol = isLight ? 'rgba(15,23,42,0.10)' : 'rgba(148,163,184,0.14)';
    const labelCol = isLight ? '#475569' : '#94a3b8';
    [-8, -4, 0, 4, 8].forEach(db => {
      const y = yOfDb(db);
      frCtx.strokeStyle = db === 0 ? (isLight ? 'rgba(15,23,42,0.34)' : 'rgba(226,232,240,0.34)') : gridCol;
      frCtx.lineWidth = db === 0 ? 1.2 : 1;
      frCtx.setLineDash(db === 0 ? [5, 4] : []);
      frCtx.beginPath(); frCtx.moveTo(padL, y); frCtx.lineTo(padL + pw, y); frCtx.stroke();
      frCtx.setLineDash([]);
      frCtx.fillStyle = labelCol;
      frCtx.font = '11px ui-monospace, monospace';
      frCtx.textAlign = 'right';
      frCtx.fillText((db > 0 ? '+' : '') + db + ' dB', padL - 5, y + 4);
    });

    [20, 50, 100, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach(f => {
      const x = xOfF(f);
      frCtx.strokeStyle = gridCol;
      frCtx.lineWidth = 1;
      frCtx.beginPath(); frCtx.moveTo(x, padT); frCtx.lineTo(x, padT + ph); frCtx.stroke();
      frCtx.fillStyle = labelCol;
      frCtx.font = '11px ui-monospace, monospace';
      frCtx.textAlign = 'center';
      frCtx.fillText(f >= 1000 ? (f / 1000) + 'k' : String(f), x, cssH - 8);
    });

    const keys = ['xm5_stock', 'm4_stock', 'm4_eq'];
    keys.forEach(k => {
      const p = PROFILES[k];
      const active = state.profile === k;
      frCtx.beginPath();
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const db = evalCurve(p.gains, u);
        const x = padL + u * pw;
        const y = yOfDb(db);
        if (i === 0) frCtx.moveTo(x, y); else frCtx.lineTo(x, y);
      }
      frCtx.strokeStyle = p.color;
      frCtx.globalAlpha = active ? 1.0 : 0.42;
      frCtx.lineWidth = active ? 3.0 : 1.7;
      frCtx.stroke();
      frCtx.globalAlpha = 1.0;
    });

    const pins = [
      { f: 34,   db: 7.9,  txt: 'M4 sub-grave +7.9 dB', col: '#0ea5e9', dy: -12 },
      { f: 145,  db: 6.0,  txt: 'XM5 retumbe +6 dB',    col: '#f97316', dy: -12 },
      { f: 1600, db: -4.8, txt: 'XM5 voces veladas',     col: '#f97316', dy: 16 },
      { f: 12500,db: -7.0, txt: 'XM5 -7 dB aire',        col: '#f97316', dy: 14 },
    ];
    if (cssW > 460) {
      pins.forEach(pin => {
        const px = xOfF(pin.f), py = yOfDb(pin.db);
        frCtx.fillStyle = pin.col;
        frCtx.beginPath(); frCtx.arc(px, py, 3.2, 0, Math.PI * 2); frCtx.fill();
        frCtx.font = '600 11px system-ui, sans-serif';
        frCtx.textAlign = pin.f > 8000 ? 'right' : 'center';
        frCtx.fillText(pin.txt, px, py + pin.dy);
      });
    }

    frCtx.restore();
  }

  let pulsePhase = 0;
  function drawStageCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = stageCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (stageCanvas.width !== w || stageCanvas.height !== h) {
      stageCanvas.width = w; stageCanvas.height = h;
    }

    const cssW = w / dpr, cssH = h / dpr;
    const isLight = document.documentElement.classList.contains('light');
    const p = PROFILES[state.profile];
    const env = ENVIRONMENTS[state.env];

    stageCtx.save();
    stageCtx.scale(dpr, dpr);
    stageCtx.fillStyle = isLight ? '#f8fafc' : '#0f172a';
    stageCtx.fillRect(0, 0, cssW, cssH);

    const cx = cssW / 2, cy = cssH * 0.56;
    const baseRx = cssW * 0.27, baseRy = cssH * 0.30;

    if (env.ambDb > 40) {
      const leakRatio = state.ancOn ? Math.max(0.12, (42 - p.ancDb.total) / 42) : 0.85;
      for (let r = 0; r < 3; r++) {
        const rad = baseRx * 1.48 - ((pulsePhase * 22 + r * 18) % 54);
        stageCtx.strokeStyle = `rgba(239, 68, 68, ${(0.35 * leakRatio).toFixed(2)})`;
        stageCtx.lineWidth = 1.6;
        stageCtx.beginPath();
        stageCtx.ellipse(cx, cy, Math.max(10, rad), Math.max(8, rad * 0.62), 0, 0, Math.PI * 2);
        stageCtx.stroke();
      }
    }

    const drawBubble = (widthFactor, col, dashed, fillAlpha) => {
      const rx = baseRx * widthFactor;
      const ry = baseRy * (0.88 + 0.16 * widthFactor);
      stageCtx.beginPath();
      stageCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (fillAlpha > 0) {
        stageCtx.fillStyle = col + fillAlpha;
        stageCtx.fill();
      }
      stageCtx.strokeStyle = col;
      stageCtx.lineWidth = dashed ? 1.2 : 2.4;
      stageCtx.setLineDash(dashed ? [4, 4] : []);
      stageCtx.stroke();
      stageCtx.setLineDash([]);
    };

    drawBubble(PROFILES.xm5_stock.stageWidth, '#f97316', true, '');
    drawBubble(PROFILES.m4_stock.stageWidth, '#0ea5e9', true, '');
    const pulse = state.playing ? 1 + 0.025 * Math.sin(pulsePhase * 4) : 1;
    drawBubble(p.stageWidth * pulse, p.color, false, '26');

    stageCtx.fillStyle = isLight ? '#334155' : '#cbd5e1';
    stageCtx.beginPath(); stageCtx.arc(cx, cy, 11, 0, Math.PI * 2); stageCtx.fill();
    stageCtx.beginPath();
    stageCtx.moveTo(cx - 4, cy - 10); stageCtx.lineTo(cx, cy - 16); stageCtx.lineTo(cx + 4, cy - 10);
    stageCtx.fill();

    const instr = [
      { label: 'Voz',     dx: 0,     dy: -0.78 },
      { label: 'Guitarra',dx: -0.78, dy: -0.35 },
      { label: 'Platillo',dx: 0.80,  dy: -0.32 },
      { label: 'Sub-bass',dx: 0,     dy: 0.62  },
    ];
    stageCtx.font = '600 11px system-ui, sans-serif';
    stageCtx.textAlign = 'center';
    instr.forEach(ins => {
      const ix = cx + ins.dx * baseRx * p.stageWidth;
      const iy = cy + ins.dy * baseRy * (0.9 + 0.14 * p.stageWidth);
      stageCtx.fillStyle = p.color;
      stageCtx.beginPath(); stageCtx.arc(ix, iy, 3.5, 0, Math.PI * 2); stageCtx.fill();
      stageCtx.fillStyle = isLight ? '#0f172a' : '#e2e8f0';
      stageCtx.fillText(ins.label, ix, iy - 6);
    });

    stageCtx.fillStyle = isLight ? '#475569' : '#94a3b8';
    stageCtx.font = '11px ui-monospace, monospace';
    stageCtx.textAlign = 'left';
    stageCtx.fillText('← Izq.', 10, 16);
    stageCtx.textAlign = 'right';
    stageCtx.fillText('Der. →', cssW - 10, 16);

    stageCtx.restore();
  }

  function updateAllUI() {
    const p = PROFILES[state.profile];
    const env = ENVIRONMENTS[state.env];

    document.getElementById('active-profile-tag').textContent =
      state.profile === 'xm5_stock'
        ? 'Driver 30 mm · LDAC 24/96 · Escena 86%'
        : (state.profile === 'neutral' ? 'Referencia Harman 0 dB' : `Driver 42 mm · aptX Adaptive 24/96 · Escena ${Math.round(p.stageWidth * 100)}%`);
    document.getElementById('stage-badge').textContent = p.stageLabel;
    document.getElementById('sound-insight').innerHTML = p.insight;

    const effAtt = state.ancOn ? p.ancDb.total : (p.ancDb.total > 0 ? 11 : 0);
    const perceivedDb = Math.max(24, env.ambDb - effAtt);
    document.getElementById('anc-readout').innerHTML = `
      <div class="p-1.5 rounded bg-[var(--content)] border border-[var(--border)]">
        <div class="font-sans text-[11px] text-[var(--muted-foreground)]">Ambiente</div>
        <div class="font-semibold">${env.ambDb} dB</div>
      </div>
      <div class="p-1.5 rounded bg-[var(--content)] border border-[var(--border)]">
        <div class="font-sans text-[11px] text-[var(--muted-foreground)]">Atenuación</div>
        <div class="font-semibold text-[var(--primary)]">-${effAtt.toFixed(0)} dB</div>
      </div>
      <div class="p-1.5 rounded bg-[var(--content)] border border-[var(--border)]">
        <div class="font-sans text-[11px] text-[var(--muted-foreground)]">Ruido oído</div>
        <div class="font-semibold">${perceivedDb.toFixed(0)} dB</div>
      </div>
    `;

    const rf = state.rfLoad;
    document.getElementById('val-rf').textContent =
      rf < 35 ? 'Baja (Casa)' : (rf < 70 ? 'Media (Oficina/Calle)' : 'Alta (Metro saturado)');

    const aptxRate = Math.round(420 - (rf / 100) * 141);
    const ldacRate = rf < 38 ? 990 : (rf < 68 ? 660 : 330);
    const ldacStutter = rf >= 72;

    document.getElementById('codec-cards').innerHTML = `
      <div class="p-2 rounded-lg bg-[var(--content)] border border-[var(--border)]">
        <div class="flex items-center justify-between">
          <span class="font-semibold">Momentum 4 · aptX Adaptive</span>
          <span class="font-mono text-[var(--success)]">${aptxRate} kbps · 24/96</span>
        </div>
        <div class="text-[var(--muted-foreground)] mt-0.5">
          Estabilidad: <strong class="text-[var(--success)]">Sin cortes</strong> · El POCO F9 Pro soporta aptX Adaptive nativo (algo que Samsung y Apple no tienen).
        </div>
      </div>
      <div class="p-2 rounded-lg bg-[var(--content)] border border-[var(--border)]">
        <div class="flex items-center justify-between">
          <span class="font-semibold">Sony XM5 · LDAC</span>
          <span class="font-mono ${ldacStutter ? 'text-[var(--warning)]' : 'text-[var(--foreground)]'}">${ldacRate} kbps · 24/96</span>
        </div>
        <div class="text-[var(--muted-foreground)] mt-0.5">
          ${ldacStutter
            ? 'En zonas saturadas LDAC cae a 330 kbps o presenta micro-cortes si se fuerza a 990 kbps.'
            : (ldacRate === 990
                ? 'Máximo bitrate en casa despejada (990 kbps), pero limitado por la afinación más cálida del driver de 30 mm.'
                : 'Baja automáticamente a 660 kbps para mantener señal estable.')}
        </div>
      </div>
    `;

    updateVerdict();
  }

  function updateVerdict() {
    const w = state.weights;
    const scoresM4  = { sound: 93, anc: 79, bat: 99, game: 90, mic: 66 };
    const scoresXM5 = { sound: 78, anc: 95, bat: 64, game: 58, mic: 92 };

    const totalW = Math.max(1, w.sound + w.anc + w.bat + w.game + w.mic);
    const m4Final = (
      scoresM4.sound * w.sound + scoresM4.anc * w.anc +
      scoresM4.bat * w.bat + scoresM4.game * w.game + scoresM4.mic * w.mic
    ) / totalW;
    const xm5Final = (
      scoresXM5.sound * w.sound + scoresXM5.anc * w.anc +
      scoresXM5.bat * w.bat + scoresXM5.game * w.game + scoresXM5.mic * w.mic
    ) / totalW;

    const diff = m4Final - xm5Final;
    let headline, col, detail;
    if (diff >= 6) {
      headline = 'VENTAJA CLARA · Momentum 4 supera a los XM5';
      col = 'var(--success)';
      detail = 'Con estas prioridades en un POCO F9 Pro con aptX Adaptive + USB-C, el salto en claridad, escena estéreo, batería (60 h) y latencia para juegos compensa de sobra ceder un poco de ANC.';
    } else if (diff >= 0) {
      headline = 'BUENA COMPRA · Mejora equilibrada';
      col = 'var(--success)';
      detail = 'Mejora notable en calidad musical, batería y latencia, aunque los XM5 conservan ventaja en aislamiento de voces y llamadas en transporte ruidoso.';
    } else {
      headline = 'VENTAJA XM5 · Mejor ajuste para estas prioridades';
      col = 'var(--warning)';
      detail = 'Con prioridad alta en ANC máximo y llamadas en exteriores sobre fidelidad musical o gaming, los XM5 siguen siendo más fuertes en esos dos puntos específicos.';
    }

    document.getElementById('verdict-box').innerHTML = `
      <div class="font-semibold" style="color:${col}">${headline}</div>
      <div class="grid grid-cols-2 gap-2 font-mono tabular-nums">
        <div class="p-2 rounded bg-[var(--card)] border border-[var(--border)]">
          <div class="font-sans text-[11px] text-[var(--muted-foreground)]">Momentum 4</div>
          <div class="text-base font-bold text-[#0ea5e9]">${m4Final.toFixed(1)} / 100</div>
        </div>
        <div class="p-2 rounded bg-[var(--card)] border border-[var(--border)]">
          <div class="font-sans text-[11px] text-[var(--muted-foreground)]">Sony XM5</div>
          <div class="text-base font-bold text-[#f97316]">${xm5Final.toFixed(1)} / 100</div>
        </div>
      </div>
      <p class="text-[var(--muted-foreground)] leading-relaxed">${detail}</p>
    `;
  }

  document.getElementById('btn-play').addEventListener('click', togglePlayback);
  document.getElementById('btn-ping').addEventListener('click', triggerLatencyTest);

  document.querySelectorAll('#profile-buttons [data-profile]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.profile = btn.dataset.profile;
      document.querySelectorAll('#profile-buttons [data-profile]').forEach(b => b.classList.toggle('active', b === btn));
      applyAcousticDSP();
      updateAllUI();
    });
  });

  document.querySelectorAll('#track-buttons [data-track]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.track = btn.dataset.track;
      document.querySelectorAll('#track-buttons [data-track]').forEach(b => b.classList.toggle('active', b === btn));
      if (!state.playing) togglePlayback();
    });
  });

  document.querySelectorAll('#env-buttons [data-env]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.env = btn.dataset.env;
      document.querySelectorAll('#env-buttons [data-env]').forEach(b => b.classList.toggle('active', b === btn));
      applyAcousticDSP();
      updateAllUI();
    });
  });

  document.getElementById('chk-anc').addEventListener('change', (e) => {
    state.ancOn = e.target.checked;
    applyAcousticDSP();
    updateAllUI();
  });

  document.getElementById('slider-vol').addEventListener('input', (e) => {
    state.volume = Number(e.target.value) / 100;
    document.getElementById('val-vol').textContent = `${e.target.value}%`;
    applyAcousticDSP();
  });

  document.getElementById('slider-rf').addEventListener('input', (e) => {
    state.rfLoad = Number(e.target.value);
    updateAllUI();
  });

  ['sound', 'anc', 'bat', 'game', 'mic'].forEach(k => {
    const el = document.getElementById(`w-${k}`);
    el.addEventListener('input', () => {
      state.weights[k] = Number(el.value);
      document.getElementById(`w-${k}-v`).textContent = `${el.value} / 10`;
      updateVerdict();
    });
  });

  window.addEventListener('themechange', () => {
    drawFRPlot();
    drawStageCanvas();
  });

  function frame() {
    pulsePhase += 0.04;
    drawFRPlot();
    drawStageCanvas();
    requestAnimationFrame(frame);
  }

  updateAllUI();
  requestAnimationFrame(frame);
})();
