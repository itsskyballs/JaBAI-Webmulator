/* SPDX-License-Identifier: MIT */

/**
 * JaBAI Soundtrip — Independent in-house SoundFont 2.01 (SF2) + Standard MIDI (SMF)
 * synthesizer and zero-drift Web Audio scheduler inspired by FluidSynth's architecture.
 */

export const DEFAULT_SOUNDTRIP_SETTINGS = {
  enabled: true,
  name: 'JaBAI Soundtrip',
  soundfontUrl: './assets/soundfonts/base.sf2',
  sampleRate: 44100,
  polyphony: 64,
  masterGain: 0.35,
  attenuationScale: 0.4,
  velocityCurve: 'concave',
  limiterEnabled: true,
  percussionGain: 0.85,
  lookaheadMs: 100,
  scheduleIntervalMs: 20,
  syncToleranceMs: 2,
  interpolation: 'linear',
  reverb: { enabled: true, mix: 0.16, decaySeconds: 1.25 },
  chorus: { enabled: false, depthMs: 3.5, rateHz: 1.1 },
  defaultTempoBpm: 120,
  percussionChannel: 9
};

export function normalizeSoundtripConfig(raw = {}) {
  const s = raw?.soundtrip ? raw.soundtrip : (raw || {});
  const clamp = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  return {
    enabled: s.enabled !== false,
    name: String(s.name || DEFAULT_SOUNDTRIP_SETTINGS.name),
    soundfontUrl: String(s.soundfontUrl || DEFAULT_SOUNDTRIP_SETTINGS.soundfontUrl),
    sampleRate: clamp(s.sampleRate, 8000, 96000, DEFAULT_SOUNDTRIP_SETTINGS.sampleRate) | 0,
    polyphony: clamp(s.polyphony, 4, 256, DEFAULT_SOUNDTRIP_SETTINGS.polyphony) | 0,
    masterGain: clamp(s.masterGain, 0, 2, DEFAULT_SOUNDTRIP_SETTINGS.masterGain),
    attenuationScale: clamp(s.attenuationScale, 0.1, 1.0, DEFAULT_SOUNDTRIP_SETTINGS.attenuationScale),
    velocityCurve: s.velocityCurve === 'linear' ? 'linear' : 'concave',
    limiterEnabled: s.limiterEnabled !== false,
    percussionGain: clamp(s.percussionGain, 0.1, 2.0, DEFAULT_SOUNDTRIP_SETTINGS.percussionGain),
    lookaheadMs: clamp(s.lookaheadMs, 20, 500, DEFAULT_SOUNDTRIP_SETTINGS.lookaheadMs),
    scheduleIntervalMs: clamp(s.scheduleIntervalMs, 5, 100, DEFAULT_SOUNDTRIP_SETTINGS.scheduleIntervalMs),
    syncToleranceMs: clamp(s.syncToleranceMs, 0.1, 50, DEFAULT_SOUNDTRIP_SETTINGS.syncToleranceMs),
    interpolation: ['none', 'linear', 'cubic'].includes(s.interpolation) ? s.interpolation : 'linear',
    reverb: {
      enabled: s.reverb?.enabled !== false,
      mix: clamp(s.reverb?.mix, 0, 1, DEFAULT_SOUNDTRIP_SETTINGS.reverb.mix),
      decaySeconds: clamp(s.reverb?.decaySeconds, 0.1, 6, DEFAULT_SOUNDTRIP_SETTINGS.reverb.decaySeconds)
    },
    chorus: {
      enabled: Boolean(s.chorus?.enabled),
      depthMs: clamp(s.chorus?.depthMs, 0.5, 20, DEFAULT_SOUNDTRIP_SETTINGS.chorus.depthMs),
      rateHz: clamp(s.chorus?.rateHz, 0.1, 10, DEFAULT_SOUNDTRIP_SETTINGS.chorus.rateHz)
    },
    defaultTempoBpm: clamp(s.defaultTempoBpm, 20, 400, DEFAULT_SOUNDTRIP_SETTINGS.defaultTempoBpm),
    percussionChannel: clamp(s.percussionChannel, 0, 15, DEFAULT_SOUNDTRIP_SETTINGS.percussionChannel) | 0
  };
}

// SF2 Generator IDs (SoundFont 2.01 Spec Section 8.1.2)
export const SF2_GEN = {
  startAddrsOffset: 0,
  endAddrsOffset: 1,
  startloopAddrsOffset: 2,
  endloopAddrsOffset: 3,
  startAddrsCoarseOffset: 4,
  initialFilterFc: 8,
  initialFilterQ: 9,
  endAddrsCoarseOffset: 12,
  pan: 17,
  delayVolEnv: 33,
  attackVolEnv: 34,
  holdVolEnv: 35,
  decayVolEnv: 36,
  sustainVolEnv: 37,
  releaseVolEnv: 38,
  instrument: 41,
  keyRange: 43,
  velRange: 44,
  startloopAddrsCoarseOffset: 45,
  keynum: 46,
  velocity: 47,
  initialAttenuation: 48,
  endloopAddrsCoarseOffset: 50,
  coarseTune: 51,
  fineTune: 52,
  sampleID: 53,
  sampleModes: 54,
  scaleTuning: 56,
  exclusiveClass: 57,
  overridingRootKey: 58
};

function readAscii(bytes, start, len) {
  let out = '';
  for (let i = 0; i < len; i++) {
    const c = bytes[start + i];
    if (!c) break;
    out += String.fromCharCode(c);
  }
  return out;
}

export function timecentsToSeconds(tc) {
  if (!Number.isFinite(tc) || tc <= -12000) return 0.001;
  return Math.max(0.001, Math.min(30, Math.pow(2, tc / 1200)));
}

export function centibelsToGain(cb, scale = 1.0) {
  if (!Number.isFinite(cb) || cb <= 0) return 1;
  return Math.pow(10, -(cb * scale) / 200);
}

/**
 * Parses a SoundFont 2.01 (RIFF 'sfbk') binary into presets, instruments, zones, and PCM samples.
 */
export function parseSF2(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'sfbk') {
    throw new Error('Invalid SF2 header: expected RIFF/sfbk.');
  }
  const info = {};
  let smplOffset = 0, smplLength = 0;
  const pdta = {};
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const cid = readAscii(bytes, pos, 4);
    const csize = view.getUint32(pos + 4, true);
    if (cid === 'LIST' && pos + 12 <= bytes.length) {
      const listType = readAscii(bytes, pos + 8, 4);
      let sub = pos + 12;
      const listEnd = Math.min(bytes.length, pos + 8 + csize);
      while (sub + 8 <= listEnd) {
        const scid = readAscii(bytes, sub, 4);
        const ssize = view.getUint32(sub + 4, true);
        const dataStart = sub + 8;
        if (listType === 'INFO') info[scid] = readAscii(bytes, dataStart, ssize);
        else if (listType === 'sdta' && scid === 'smpl') { smplOffset = dataStart; smplLength = ssize; }
        else if (listType === 'pdta') pdta[scid] = { offset: dataStart, size: ssize };
        sub += 8 + ssize + (ssize & 1);
      }
    }
    pos += 8 + csize + (csize & 1);
  }
  if (!smplOffset || !pdta.phdr || !pdta.pbag || !pdta.pgen || !pdta.inst || !pdta.ibag || !pdta.igen || !pdta.shdr) {
    throw new Error('Incomplete SF2 structure: missing sdta.smpl or pdta chunks.');
  }

  // Decode 16-bit signed PCM sample pool to Float32Array [-1, 1]
  const sampleCount = Math.floor(smplLength / 2);
  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = view.getInt16(smplOffset + i * 2, true) / 32768;
  }

  const readGenList = (chunk) => {
    const count = Math.floor(chunk.size / 4);
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const off = chunk.offset + i * 4;
      const op = view.getUint16(off, true);
      const u16 = view.getUint16(off + 2, true);
      const i16 = view.getInt16(off + 2, true);
      out[i] = { op, u16, i16, lo: bytes[off + 2], hi: bytes[off + 3] };
    }
    return out;
  };
  const readBagList = (chunk) => {
    const count = Math.floor(chunk.size / 4);
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const off = chunk.offset + i * 4;
      out[i] = { genNdx: view.getUint16(off, true), modNdx: view.getUint16(off + 2, true) };
    }
    return out;
  };

  const pgen = readGenList(pdta.pgen);
  const pbag = readBagList(pdta.pbag);
  const igen = readGenList(pdta.igen);
  const ibag = readBagList(pdta.ibag);

  const phdrCount = Math.floor(pdta.phdr.size / 38);
  const phdrs = [];
  for (let i = 0; i < phdrCount; i++) {
    const off = pdta.phdr.offset + i * 38;
    phdrs.push({
      name: readAscii(bytes, off, 20),
      preset: view.getUint16(off + 20, true),
      bank: view.getUint16(off + 22, true),
      bagNdx: view.getUint16(off + 24, true)
    });
  }

  const instCount = Math.floor(pdta.inst.size / 22);
  const insts = [];
  for (let i = 0; i < instCount; i++) {
    const off = pdta.inst.offset + i * 22;
    insts.push({
      name: readAscii(bytes, off, 20),
      bagNdx: view.getUint16(off + 20, true)
    });
  }

  const shdrCount = Math.floor(pdta.shdr.size / 46);
  const shdrs = [];
  for (let i = 0; i < Math.max(0, shdrCount - 1); i++) {
    const off = pdta.shdr.offset + i * 46;
    shdrs.push({
      name: readAscii(bytes, off, 20),
      start: view.getUint32(off + 20, true),
      end: view.getUint32(off + 24, true),
      startLoop: view.getUint32(off + 28, true),
      endLoop: view.getUint32(off + 32, true),
      sampleRate: view.getUint32(off + 36, true) || 44100,
      originalPitch: bytes[off + 40],
      correction: view.getInt8(off + 41),
      sampleLink: view.getUint16(off + 42, true),
      sampleType: view.getUint16(off + 44, true)
    });
  }

  const buildZones = (bagStart, bagEnd, bags, gens, linkOp) => {
    const zones = [];
    let globalGens = {};
    for (let b = bagStart; b < bagEnd; b++) {
      const gStart = bags[b]?.genNdx ?? 0;
      const gEnd = bags[b + 1]?.genNdx ?? gens.length;
      const map = {};
      for (let g = gStart; g < gEnd; g++) map[gens[g].op] = gens[g];
      const hasLink = map[linkOp] !== undefined;
      if (b === bagStart && !hasLink) {
        globalGens = map;
      } else if (hasLink) {
        zones.push({ ...globalGens, ...map });
      }
    }
    return zones;
  };

  const instruments = [];
  for (let i = 0; i < Math.max(0, insts.length - 1); i++) {
    const zones = buildZones(insts[i].bagNdx, insts[i + 1].bagNdx, ibag, igen, SF2_GEN.sampleID);
    instruments.push({ name: insts[i].name, zones });
  }

  const presets = new Map();
  for (let i = 0; i < Math.max(0, phdrs.length - 1); i++) {
    const p = phdrs[i];
    const zones = buildZones(p.bagNdx, phdrs[i + 1].bagNdx, pbag, pgen, SF2_GEN.instrument);
    const key = `${p.bank}:${p.preset}`;
    presets.set(key, { name: p.name, bank: p.bank, preset: p.preset, zones });
  }

  return { info, samples, shdrs, instruments, presets };
}

/**
 * Resolves matching SF2 voice parameters for a (bank, program, key, velocity).
 */
export function resolveSF2Zones(sf2, bank, program, key, velocity, attenuationScale = 0.4) {
  if (!sf2) return [];
  const preset = sf2.presets.get(`${bank}:${program}`)
    || sf2.presets.get(`0:${program}`)
    || sf2.presets.get('0:0')
    || sf2.presets.values().next().value;
  if (!preset) return [];

  const inRange = (gen, val) => !gen || (val >= gen.lo && val <= gen.hi);
  const matches = [];
  for (const pzone of preset.zones) {
    if (!inRange(pzone[SF2_GEN.keyRange], key) || !inRange(pzone[SF2_GEN.velRange], velocity)) continue;
    const inst = sf2.instruments[pzone[SF2_GEN.instrument]?.u16 ?? -1];
    if (!inst) continue;
    for (const izone of inst.zones) {
      if (!inRange(izone[SF2_GEN.keyRange], key) || !inRange(izone[SF2_GEN.velRange], velocity)) continue;
      const sample = sf2.shdrs[izone[SF2_GEN.sampleID]?.u16 ?? -1];
      if (!sample || sample.end <= sample.start) continue;
      const genVal = (op, def = 0) => {
        const iv = izone[op]?.i16 ?? def;
        const pv = pzone[op]?.i16 ?? 0;
        return iv + pv;
      };
      const rootKey = izone[SF2_GEN.overridingRootKey]?.i16 >= 0 && izone[SF2_GEN.overridingRootKey]?.i16 <= 127
        ? izone[SF2_GEN.overridingRootKey].i16
        : (sample.originalPitch <= 127 ? sample.originalPitch : 60);
      const scaleTuning = izone[SF2_GEN.scaleTuning]?.i16 ?? 100;
      const coarseTune = genVal(SF2_GEN.coarseTune, 0);
      const fineTune = genVal(SF2_GEN.fineTune, 0) + (sample.correction || 0);
      const semitones = ((key - rootKey) * (scaleTuning / 100)) + coarseTune + (fineTune / 100);
      const playbackRate = Math.pow(2, semitones / 12);
      const attenuationCb = Math.max(0, genVal(SF2_GEN.initialAttenuation, 0));
      const panRaw = Math.max(-500, Math.min(500, genVal(SF2_GEN.pan, 0)));
      const sampleModes = izone[SF2_GEN.sampleModes]?.u16 ?? 0;
      const attack = timecentsToSeconds(genVal(SF2_GEN.attackVolEnv, -12000));
      const hold = timecentsToSeconds(genVal(SF2_GEN.holdVolEnv, -12000));
      const decay = timecentsToSeconds(genVal(SF2_GEN.decayVolEnv, -12000));
      const sustainDb = Math.max(0, Math.min(1440, genVal(SF2_GEN.sustainVolEnv, 0)));
      const sustain = Math.max(0.0001, centibelsToGain(sustainDb));
      const release = timecentsToSeconds(genVal(SF2_GEN.releaseVolEnv, -3000));
      const filterCents = izone[SF2_GEN.initialFilterFc]?.i16 !== undefined
        ? genVal(SF2_GEN.initialFilterFc, 13500)
        : 13500;
      const filterHz = Math.max(20, Math.min(20000, 8.176 * Math.pow(2, filterCents / 1200)));
      const filterQDb = Math.max(0, genVal(SF2_GEN.initialFilterQ, 0)) / 10;

      matches.push({
        sample,
        playbackRate,
        gain: centibelsToGain(attenuationCb, attenuationScale),
        pan: panRaw / 500,
        loop: (sampleModes & 1) === 1 && sample.endLoop > sample.startLoop,
        attack,
        hold,
        decay,
        sustain,
        release,
        filterHz,
        filterQ: Math.pow(10, filterQDb / 20)
      });
    }
  }
  return matches;
}

/**
 * Parses a Standard MIDI File (SMF Format 0, 1, or 2) with VLQ delta times,
 * running status, and tempo-mapped exact timestamps in seconds.
 */
export function parseMIDI(input, defaultTempoBpm = 120) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 14 || readAscii(bytes, 0, 4) !== 'MThd') {
    throw new Error('Invalid MIDI header: expected MThd.');
  }
  const headerLen = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const trackCount = view.getUint16(10, false);
  const division = view.getUint16(12, false);
  const smpte = (division & 0x8000) !== 0;
  const ppqn = smpte ? 480 : (division || 480);
  const smpteFps = smpte ? (256 - ((division >> 8) & 0xff)) : 0;
  const smpteRes = smpte ? (division & 0xff) : 0;

  let offset = 8 + headerLen;
  const rawEvents = [];
  let seqIndex = 0;

  for (let t = 0; t < trackCount && offset + 8 <= bytes.length; t++) {
    const cid = readAscii(bytes, offset, 4);
    const len = view.getUint32(offset + 4, false);
    const trackStart = offset + 8;
    const trackEnd = Math.min(bytes.length, trackStart + len);
    offset = trackEnd;
    if (cid !== 'MTrk') continue;

    let pos = trackStart;
    let tick = 0;
    let runningStatus = 0;

    const readVLQ = () => {
      let val = 0;
      for (let i = 0; i < 4 && pos < trackEnd; i++) {
        const b = bytes[pos++];
        val = (val << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      return val;
    };

    while (pos < trackEnd) {
      tick += readVLQ();
      if (pos >= trackEnd) break;
      let status = bytes[pos];
      if (status < 0x80) {
        if (!runningStatus) break;
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (pos >= trackEnd) break;
        const metaType = bytes[pos++];
        const metaLen = readVLQ();
        const dataStart = pos;
        pos = Math.min(trackEnd, pos + metaLen);
        if (metaType === 0x51 && metaLen >= 3) {
          const usPerQuarter = (bytes[dataStart] << 16) | (bytes[dataStart + 1] << 8) | bytes[dataStart + 2];
          rawEvents.push({ tick, seq: seqIndex++, type: 'tempo', usPerQuarter });
        } else if (metaType === 0x2f) {
          rawEvents.push({ tick, seq: seqIndex++, type: 'eot', track: t });
          break;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        const sysLen = readVLQ();
        pos = Math.min(trackEnd, pos + sysLen);
        runningStatus = 0;
      } else {
        const cmd = status & 0xf0;
        const ch = status & 0x0f;
        const d1 = pos < trackEnd ? bytes[pos++] : 0;
        const hasD2 = cmd !== 0xc0 && cmd !== 0xd0;
        const d2 = hasD2 && pos < trackEnd ? bytes[pos++] : 0;
        rawEvents.push({ tick, seq: seqIndex++, type: 'midi', cmd, ch, d1, d2 });
      }
    }
  }

  rawEvents.sort((a, b) => a.tick - b.tick || a.seq - b.seq);

  // Convert ticks to exact seconds using tempo map (no cumulative drift)
  let usPerQuarter = Math.round(60000000 / (defaultTempoBpm || 120));
  let lastTick = 0;
  let elapsedSec = 0;
  const events = [];
  for (const ev of rawEvents) {
    const deltaTicks = ev.tick - lastTick;
    if (deltaTicks > 0) {
      if (smpte) elapsedSec += deltaTicks / (smpteFps * smpteRes);
      else elapsedSec += (deltaTicks * usPerQuarter) / (ppqn * 1000000);
      lastTick = ev.tick;
    }
    if (ev.type === 'tempo' && ev.usPerQuarter > 0) {
      usPerQuarter = ev.usPerQuarter;
    } else if (ev.type === 'midi') {
      events.push({ timeSec: elapsedSec, tick: ev.tick, cmd: ev.cmd, ch: ev.ch, d1: ev.d1, d2: ev.d2 });
    }
  }
  const durationSec = elapsedSec;
  return { format, trackCount, ppqn, durationSec, events };
}

/**
 * Decodes JSR-135 ToneControl byte[] sequences into timed note events.
 */
export function parseToneSequence(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let tempo = 120;
  let resolution = 64;
  let i = 0;
  if (data.length >= 2 && data[0] === 0x45 && data[1] === 0x56) i = 2; // version header if present
  const events = [];
  let timeSec = 0;
  while (i + 1 < data.length) {
    const cmd = (data[i] << 24) >> 24;
    const val = (data[i + 1] << 24) >> 24;
    i += 2;
    if (cmd === -3) { tempo = Math.max(20, val * 4); continue; } // SET_TEMPO
    if (cmd === -4) { resolution = Math.max(1, val); continue; } // RESOLUTION
    if (cmd < -1) continue;
    const durSec = (60 / tempo) * (4 / resolution) * Math.max(1, val);
    if (cmd >= 0 && cmd <= 127) {
      events.push({ timeSec, cmd: 0x90, ch: 0, d1: cmd, d2: 100 });
      events.push({ timeSec: timeSec + durSec * 0.9, cmd: 0x80, ch: 0, d1: cmd, d2: 0 });
    }
    timeSec += durSec;
  }
  return { format: 0, trackCount: 1, ppqn: resolution, durationSec: timeSec, events };
}

export class JaBAISoundtrip {
  constructor(config = {}, { audioContextFactory = null, fetchFn = null, onLog = () => {} } = {}) {
    this.config = normalizeSoundtripConfig(config);
    this.audioContextFactory = audioContextFactory;
    this.fetchFn = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.onLog = onLog;
    this.ctx = null;
    this.masterGainNode = null;
    this.reverbNode = null;
    this.reverbGainNode = null;
    this.sf2 = null;
    this.sf2LoadPromise = null;
    this.sampleBufferCache = new Map();
    this.channels = Array.from({ length: 16 }, (_, ch) => ({
      bank: ch === this.config.percussionChannel ? 128 : 0,
      program: 0,
      volume: 100 / 127,
      expression: 1,
      pan: 0,
      pitchBend: 0,
      sustain: false,
      reverbSend: 0.25
    }));
    this.activeVoices = [];
    this.players = new Map();
    this.syncMetrics = { scheduledEvents: 0, maxDriftMs: 0, lastDriftMs: 0 };
  }

  configure(partial) {
    this.config = normalizeSoundtripConfig({ ...this.config, ...partial });
    if (this.masterGainNode && this.ctx) {
      this.masterGainNode.gain.setValueAtTime(this.config.enabled ? this.config.masterGain : 0, this.ctx.currentTime);
    }
    return this.config;
  }

  async ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        try { await this.ctx.resume(); } catch {}
      }
      return this.ctx;
    }
    const Ctor = this.audioContextFactory || (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext));
    if (!Ctor) return null;
    this.ctx = new Ctor({ sampleRate: this.config.sampleRate });
    this.masterGainNode = this.ctx.createGain();
    this.masterGainNode.gain.value = this.config.enabled ? this.config.masterGain : 0;
    if (this.config.limiterEnabled && typeof this.ctx.createDynamicsCompressor === 'function') {
      this.limiterNode = this.ctx.createDynamicsCompressor();
      this.limiterNode.threshold.value = -6;
      this.limiterNode.knee.value = 12;
      this.limiterNode.ratio.value = 8;
      this.limiterNode.attack.value = 0.002;
      this.limiterNode.release.value = 0.12;
      this.masterGainNode.connect(this.limiterNode);
      this.limiterNode.connect(this.ctx.destination);
    } else {
      this.masterGainNode.connect(this.ctx.destination);
    }
    if (this.config.reverb.enabled && typeof this.ctx.createConvolver === 'function') {
      try {
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * this.config.reverb.decaySeconds));
        const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
          const ch = ir.getChannelData(c);
          for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
        }
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = ir;
        this.reverbGainNode = this.ctx.createGain();
        this.reverbGainNode.gain.value = this.config.reverb.mix;
        this.reverbNode.connect(this.reverbGainNode);
        this.reverbGainNode.connect(this.masterGainNode);
      } catch {
        this.reverbNode = null;
      }
    }
    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try { await this.ctx.resume(); } catch {}
    }
    return this.ctx;
  }

  async loadSoundFont(source = this.config.soundfontUrl) {
    if (this.sf2) return this.sf2;
    if (this.sf2LoadPromise) return this.sf2LoadPromise;
    this.sf2LoadPromise = (async () => {
      let bytes;
      if (source instanceof Uint8Array || ArrayBuffer.isView(source)) {
        bytes = new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
      } else if (source instanceof ArrayBuffer) {
        bytes = new Uint8Array(source);
      } else if (this.fetchFn) {
        const res = await this.fetchFn(String(source));
        if (!res.ok) throw new Error(`Failed to fetch SoundFont ${source}: ${res.status}`);
        bytes = new Uint8Array(await res.arrayBuffer());
      } else {
        throw new Error('No SoundFont bytes or fetch implementation available.');
      }
      this.sf2 = parseSF2(bytes);
      this.sampleBufferCache.clear();
      this.onLog(`JaBAI Soundtrip loaded ${this.sf2.info.INAM || 'base.sf2'} (${this.sf2.presets.size} presets, ${this.sf2.shdrs.length} samples).`);
      return this.sf2;
    })();
    try {
      return await this.sf2LoadPromise;
    } finally {
      this.sf2LoadPromise = null;
    }
  }

  getSampleGainBalance(sample) {
    if (!this.sf2?.samples || !sample) return 1;
    const cache = this.sampleRmsCache || (this.sampleRmsCache = new WeakMap());
    let cached = cache.get(sample);
    if (cached !== undefined) return cached;
    const start = Math.max(0, sample.start | 0);
    const end = Math.min(this.sf2.samples.length, sample.end | 0);
    const len = end - start;
    if (len <= 0) { cache.set(sample, 1); return 1; }
    const step = Math.max(1, (len / 4096) | 0);
    let sumSq = 0, count = 0;
    const samples = this.sf2.samples;
    for (let i = start; i < end; i += step) {
      const v = samples[i];
      sumSq += v * v;
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    const balance = rms > 0.005 ? Math.max(0.45, Math.min(1.75, 0.16 / rms)) : 1;
    cache.set(sample, balance);
    return balance;
  }

  getSampleAudioBuffer(ctx, sample) {
    let buf = this.sampleBufferCache.get(sample);
    if (buf) return buf;
    const len = Math.max(1, sample.end - sample.start);
    buf = ctx.createBuffer(1, len, sample.sampleRate || 44100);
    buf.getChannelData(0).set(this.sf2.samples.subarray(sample.start, sample.end));
    this.sampleBufferCache.set(sample, buf);
    return buf;
  }

  handleMidiEvent(ev, whenSec) {
    const ch = this.channels[ev.ch & 15];
    if (!ch) return;
    if (ev.cmd === 0x90 && ev.d2 > 0) {
      this.noteOn(ev.ch & 15, ev.d1 & 127, ev.d2 & 127, whenSec);
    } else if (ev.cmd === 0x80 || (ev.cmd === 0x90 && ev.d2 === 0)) {
      this.noteOff(ev.ch & 15, ev.d1 & 127, whenSec);
    } else if (ev.cmd === 0xc0) {
      ch.program = ev.d1 & 127;
    } else if (ev.cmd === 0xb0) {
      const cc = ev.d1 & 127, val = ev.d2 & 127;
      if (cc === 0) ch.bank = ev.ch === this.config.percussionChannel ? 128 : val;
      else if (cc === 7) { ch.volume = val / 127; this._updateChannelVoices(ev.ch & 15, whenSec); }
      else if (cc === 10) { ch.pan = (val - 64) / 64; this._updateChannelVoices(ev.ch & 15, whenSec); }
      else if (cc === 11) { ch.expression = val / 127; this._updateChannelVoices(ev.ch & 15, whenSec); }
      else if (cc === 91) ch.reverbSend = val / 127;
      else if (cc === 64) {
        ch.sustain = val >= 64;
        if (!ch.sustain) this.releaseSustained(ev.ch & 15, whenSec);
      } else if (cc === 120 || cc === 123) {
        this.allNotesOff(ev.ch & 15, whenSec, cc === 120);
      } else if (cc === 121) {
        ch.volume = 100 / 127; ch.expression = 1; ch.pan = 0; ch.pitchBend = 0; ch.sustain = false;
        this._updateChannelVoices(ev.ch & 15, whenSec);
      }
    } else if (ev.cmd === 0xe0) {
      const bend = ((ev.d2 << 7) | ev.d1) - 8192;
      ch.pitchBend = (bend / 8192) * 2;
      this._updateChannelVoices(ev.ch & 15, whenSec);
    }
  }

  _updateChannelVoices(channel, whenSec) {
    const ch = this.channels[channel];
    if (!ch || !this.ctx) return;
    const bendRate = ch.pitchBend ? Math.pow(2, ch.pitchBend / 12) : 1;
    const ccScale = (ch.volume * ch.volume) * (ch.expression * ch.expression);
    for (const v of this.activeVoices) {
      if (v.channel !== channel || v.released) continue;
      if (v.src?.playbackRate && v.baseRate) {
        v.src.playbackRate.setValueAtTime(v.baseRate * bendRate, whenSec);
      }
      if (v.ccGainNode) {
        v.ccGainNode.gain.setValueAtTime(Math.max(0.0001, ccScale), whenSec);
      }
      if (v.pannerNode) {
        v.pannerNode.pan.setValueAtTime(Math.max(-1, Math.min(1, (v.zonePan || 0) + ch.pan)), whenSec);
      }
    }
  }

  noteOn(channel, key, velocity, whenSec) {
    if (!this.ctx || !this.sf2 || !this.config.enabled) return;
    const ch = this.channels[channel];
    const zones = resolveSF2Zones(this.sf2, ch.bank, ch.program, key, velocity, this.config.attenuationScale);
    for (const zone of zones) {
      if (this.activeVoices.length >= this.config.polyphony) {
        const oldest = this.activeVoices.shift();
        try { oldest.src.stop(whenSec); } catch {}
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.getSampleAudioBuffer(this.ctx, zone.sample);
      const bendRate = ch.pitchBend ? Math.pow(2, ch.pitchBend / 12) : 1;
      src.playbackRate.setValueAtTime(zone.playbackRate * bendRate, whenSec);
      if (zone.loop) {
        src.loop = true;
        src.loopStart = Math.max(0, (zone.sample.startLoop - zone.sample.start) / zone.sample.sampleRate);
        src.loopEnd = Math.max(src.loopStart + 0.001, (zone.sample.endLoop - zone.sample.start) / zone.sample.sampleRate);
      }
      const env = this.ctx.createGain();
      const velNorm = velocity / 127;
      const velCurve = this.config.velocityCurve === 'concave' ? velNorm * velNorm : velNorm;
      const chTrim = channel === this.config.percussionChannel ? this.config.percussionGain : 1.0;
      const zoneTrim = 1 / Math.sqrt(Math.max(1, zones.length));
      const rmsBalance = this.getSampleGainBalance(zone.sample);
      const peak = Math.max(0.0001, Math.min(1, velCurve * zone.gain * chTrim * zoneTrim * rmsBalance * 0.35));
      env.gain.setValueAtTime(0.0001, whenSec);
      env.gain.linearRampToValueAtTime(peak, whenSec + zone.attack);
      const sustainLevel = Math.max(0.0001, peak * zone.sustain);
      env.gain.linearRampToValueAtTime(sustainLevel, whenSec + zone.attack + zone.hold + zone.decay);

      let tail = env;
      if (zone.filterHz < 18000 && typeof this.ctx.createBiquadFilter === 'function') {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(zone.filterHz, whenSec);
        filter.Q.setValueAtTime(Math.min(20, zone.filterQ), whenSec);
        src.connect(filter);
        filter.connect(env);
      } else {
        src.connect(env);
      }

      const ccGainNode = this.ctx.createGain();
      ccGainNode.gain.setValueAtTime(Math.max(0.0001, (ch.volume * ch.volume) * (ch.expression * ch.expression)), whenSec);
      tail.connect(ccGainNode);
      tail = ccGainNode;

      let pannerNode = null;
      if (typeof this.ctx.createStereoPanner === 'function') {
        pannerNode = this.ctx.createStereoPanner();
        pannerNode.pan.setValueAtTime(Math.max(-1, Math.min(1, zone.pan + ch.pan)), whenSec);
        tail.connect(pannerNode);
        tail = pannerNode;
      }

      tail.connect(this.masterGainNode);
      if (this.reverbNode && ch.reverbSend > 0.01) {
        const revSend = this.ctx.createGain();
        revSend.gain.setValueAtTime(ch.reverbSend, whenSec);
        tail.connect(revSend);
        revSend.connect(this.reverbNode);
      }

      const voice = { channel, key, src, env, ccGainNode, pannerNode, baseRate: zone.playbackRate, zonePan: zone.pan, release: zone.release, released: false, sustained: false };
      this.activeVoices.push(voice);
      src.onended = () => {
        const idx = this.activeVoices.indexOf(voice);
        if (idx >= 0) this.activeVoices.splice(idx, 1);
      };
      src.start(whenSec);
    }
  }

  noteOff(channel, key, whenSec) {
    const ch = this.channels[channel];
    for (const v of this.activeVoices) {
      if (v.channel === channel && v.key === key && !v.released) {
        if (ch?.sustain) { v.sustained = true; continue; }
        this.releaseVoice(v, whenSec);
      }
    }
  }

  releaseSustained(channel, whenSec) {
    for (const v of this.activeVoices) {
      if (v.channel === channel && v.sustained && !v.released) this.releaseVoice(v, whenSec);
    }
  }

  releaseVoice(v, whenSec) {
    v.released = true;
    try {
      v.env.gain.cancelScheduledValues(whenSec);
      v.env.gain.setValueAtTime(Math.max(0.0001, v.env.gain.value || 0.1), whenSec);
      v.env.gain.exponentialRampToValueAtTime(0.0001, whenSec + v.release);
      v.src.stop(whenSec + v.release + 0.02);
    } catch {}
  }

  allNotesOff(channel, whenSec, immediate = false) {
    for (const v of [...this.activeVoices]) {
      if (channel === null || v.channel === channel) {
        if (immediate) { try { v.src.stop(whenSec); } catch {} }
        else if (!v.released) this.releaseVoice(v, whenSec);
      }
    }
  }

  /**
   * Plays a parsed MIDI/tone sequence using hardware-clock lookahead scheduling (zero drift).
   */
  async playMidiBytes(id, bytes, { loops = 1, volume = 1, isToneSeq = false } = {}) {
    this.stopPlayer(id);
    const ctx = await this.ensureContext();
    if (!ctx) return { ok: false, reason: 'Web Audio unavailable' };
    await this.loadSoundFont().catch(() => null);
    const song = isToneSeq ? parseToneSequence(bytes) : parseMIDI(bytes, this.config.defaultTempoBpm);
    const lookaheadSec = this.config.lookaheadMs / 1000;
    const player = {
      id,
      song,
      loopsRemaining: loops < 0 ? Infinity : Math.max(1, loops | 0),
      eventIndex: 0,
      loopStartAudioTime: ctx.currentTime + 0.015,
      timer: null,
      stopped: false,
      volume
    };
    this.players.set(id, player);

    const tick = () => {
      if (player.stopped) return;
      const now = ctx.currentTime;
      const horizon = now + lookaheadSec;
      let noteBurst = 0;
      while (player.eventIndex < song.events.length) {
        const ev = song.events[player.eventIndex];
        let targetTime = player.loopStartAudioTime + ev.timeSec;
        if (targetTime > horizon) break;
        const lagSec = now - targetTime;
        // If the main thread lagged, advance clock and drop stale note triggers
        // so missed notes never pile up at high volume on the same instant.
        if (lagSec > 0.25) {
          player.loopStartAudioTime += lagSec;
          targetTime = now;
          if (ev.type === 'noteOn' || ev.type === 'noteOff') {
            player.eventIndex++;
            continue;
          }
        } else if (lagSec > 0.08 && (ev.type === 'noteOn' || ev.type === 'noteOff')) {
          player.eventIndex++;
          continue;
        }
        if (ev.type === 'noteOn') {
          if (noteBurst >= 6) { player.eventIndex++; continue; }
          noteBurst++;
        }
        const driftMs = Math.max(0, (now - targetTime) * 1000);
        this.syncMetrics.lastDriftMs = driftMs;
        this.syncMetrics.maxDriftMs = Math.max(this.syncMetrics.maxDriftMs, driftMs);
        this.syncMetrics.scheduledEvents++;
        this.handleMidiEvent(ev, Math.max(now, targetTime));
        player.eventIndex++;
      }
      if (player.eventIndex >= song.events.length) {
        if (player.loopsRemaining > 1) {
          player.loopsRemaining--;
          player.eventIndex = 0;
          player.loopStartAudioTime += Math.max(0.05, song.durationSec);
        } else {
          this.stopPlayer(id, false);
        }
      }
    };
    tick();
    player.timer = setInterval(tick, this.config.scheduleIntervalMs);
    return { ok: true, durationSec: song.durationSec, eventCount: song.events.length };
  }

  async playTone(id, frequency, durationMs, gain = 1) {
    this.stopPlayer(id);
    const ctx = await this.ensureContext();
    if (!ctx || !this.config.enabled) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(40, Math.min(12000, frequency)), now);
    g.gain.setValueAtTime(Math.max(0.0001, Math.min(1, gain)), now);
    osc.connect(g);
    g.connect(this.masterGainNode);
    osc.start(now);
    const stopAt = now + Math.max(0.01, durationMs / 1000);
    osc.stop(stopAt);
    this.players.set(id, { id, stopped: false, osc, stop: () => { try { osc.stop(); } catch {} } });
  }

  stopPlayer(id, killVoices = true) {
    const p = this.players.get(id);
    if (!p) return;
    p.stopped = true;
    if (p.timer) clearInterval(p.timer);
    if (p.stop) p.stop();
    this.players.delete(id);
    if (killVoices && this.ctx) this.allNotesOff(null, this.ctx.currentTime, true);
  }

  getSyncMetrics() {
    return {
      ...this.syncMetrics,
      activeVoices: this.activeVoices.length,
      activePlayers: this.players.size,
      soundfontLoaded: Boolean(this.sf2),
      presetCount: this.sf2?.presets?.size || 0,
      audioClockSec: this.ctx?.currentTime || 0,
      withinSyncTolerance: this.syncMetrics.maxDriftMs <= this.config.syncToleranceMs
    };
  }
}
