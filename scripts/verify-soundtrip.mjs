/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DEFAULT_SOUNDTRIP_SETTINGS,
  JaBAISoundtrip,
  normalizeSoundtripConfig,
  parseMIDI,
  parseSF2,
  parseToneSequence,
  resolveSF2Zones
} from '../src/core/soundtrip.js';
import { parseJar } from '../src/core/archive.js';
import { CLDCVM } from '../src/core/vm.js';

// 1. Validate settings.json configurator
const rawSettings = JSON.parse(await readFile(new URL('../settings.json', import.meta.url), 'utf8'));
const cfg = normalizeSoundtripConfig(rawSettings);
assert.equal(cfg.enabled, true);
assert.equal(cfg.soundfontUrl, './assets/soundfonts/base.sf2');
assert.ok(cfg.polyphony >= 4 && cfg.polyphony <= 256);
assert.ok(cfg.syncToleranceMs <= 5);
const clamped = normalizeSoundtripConfig({ soundtrip: { polyphony: 9999, masterGain: -5, interpolation: 'invalid' } });
assert.equal(clamped.polyphony, 256);
assert.equal(clamped.masterGain, 0);
assert.equal(clamped.interpolation, DEFAULT_SOUNDTRIP_SETTINGS.interpolation);

// 2. Parse renamed SoundFont assets/soundfonts/base.sf2
const sf2Bytes = new Uint8Array(await readFile(new URL('../assets/soundfonts/base.sf2', import.meta.url)));
const sf2 = parseSF2(sf2Bytes);
assert.ok(sf2.presets.size >= 100, `Expected GM presets in base.sf2, got ${sf2.presets.size}`);
assert.ok(sf2.shdrs.length > 0 && sf2.samples.length > 0);
const pianoZones = resolveSF2Zones(sf2, 0, 0, 60, 100);
assert.ok(pianoZones.length >= 1, 'Preset 0:0 (Piano) key 60 should resolve at least one SF2 zone.');
assert.ok(pianoZones[0].playbackRate > 0);
const stringsZones = resolveSF2Zones(sf2, 0, 48, 60, 100, cfg.attenuationScale);
const drumZones = resolveSF2Zones(sf2, 128, 0, 36, 100, cfg.attenuationScale);
assert.ok(stringsZones[0].gain > 0.25, `Expected balanced Strings gain >= 0.25 with 0.4 attenuationScale, got ${stringsZones[0].gain}`);
assert.ok(drumZones[0].gain / stringsZones[0].gain < 3.5, 'Drums vs Strings gain ratio should stay balanced (< 3.5x)');

// 3. Parse SMF Format 1 MIDI with tempo change (120 BPM -> 60 BPM) and running status
const smfBytes = Uint8Array.from([
  0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x01, 0x00, 0x02, 0x01, 0xe0, // MThd: fmt 1, 2 tracks, 480 PPQN
  // Track 0: tempo 500000 us (120 BPM) at tick 0, then 1000000 us (60 BPM) at tick 480
  0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x13,
  0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
  0x83, 0x60, 0xff, 0x51, 0x03, 0x0f, 0x42, 0x40, // delta 480 (0x83 0x60)
  0x00, 0xff, 0x2f, 0x00,
  // Track 1: NoteOn C4 at tick 0, running status NoteOn E4 at tick 480 (0.5s), NoteOff at tick 960 (1.5s)
  0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x0f,
  0x00, 0x90, 0x3c, 0x64,
  0x83, 0x60, 0x40, 0x64, // running status 0x90
  0x83, 0x60, 0x3c, 0x00, // note off via vel 0
  0x00, 0xff, 0x2f, 0x00
]);
const song = parseMIDI(smfBytes);
assert.equal(song.events.length, 3);
assert.ok(Math.abs(song.events[0].timeSec - 0) < 1e-6);
assert.ok(Math.abs(song.events[1].timeSec - 0.5) < 1e-6);
assert.ok(Math.abs(song.events[2].timeSec - 1.5) < 1e-6);

// 4. Verify zero-drift lookahead scheduling with mock AudioContext
function makeMockAudioContext() {
  let t = 10.0;
  const makeParam = (val = 0) => ({ value: val, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  return class MockAudioContext {
    constructor() { this.sampleRate = 44100; this.state = 'running'; this.destination = {}; }
    get currentTime() { return t; }
    setTime(v) { t = v; }
    resume() { return Promise.resolve(); }
    createGain() { return { gain: makeParam(1), connect() {} }; }
    createBiquadFilter() { return { type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1), connect() {} }; }
    createStereoPanner() { return { pan: makeParam(0), connect() {} }; }
    createConvolver() { return { buffer: null, connect() {} }; }
    createBuffer(ch, len, sr) { return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return { buffer: null, playbackRate: makeParam(1), loop: false, loopStart: 0, loopEnd: 0, connect() {}, start() {}, stop() {}, onended: null }; }
    createOscillator() { return { type: 'sine', frequency: makeParam(440), connect() {}, start() {}, stop() {} }; }
  };
}
const soundtrip = new JaBAISoundtrip(rawSettings, { audioContextFactory: makeMockAudioContext() });
soundtrip.sf2 = sf2;
const playRes = await soundtrip.playMidiBytes('test', smfBytes);
assert.equal(playRes.ok, true);
assert.equal(soundtrip.getSyncMetrics().withinSyncTolerance, true);
assert.ok(soundtrip.getSyncMetrics().maxDriftMs <= cfg.syncToleranceMs);
soundtrip.stopPlayer('test');

// 5. ToneControl sequence decode
const toneSeq = parseToneSequence(Int8Array.from([-3, 30, -4, 64, 60, 16, 64, 16]));
assert.equal(toneSeq.events.length, 4);

// 6. MIDP UI hierarchy navigation: >2 commands opens in-system Menu + List.IMPLICIT SELECT_COMMAND
const jar = await parseJar(new Uint8Array(await readFile(new URL('../test-jars/JBenchmark2.jar', import.meta.url))), 'JBenchmark2.jar');
const vm = new CLDCVM(jar, { width: () => 240, height: () => 320 });
await vm.launch(jar.midlets[0].className);
const list = vm.makeNativeObject('javax/microedition/lcdui/List');
await vm.nativeCall('javax/microedition/lcdui/List', '<init>', '(Ljava/lang/String;I[Ljava/lang/String;[Ljavax/microedition/lcdui/Image;)V', list, ['Menu', 3, ['First', 'Second', 'Third'], null]);
const cmd1 = vm.makeNativeObject('javax/microedition/lcdui/Command'); cmd1.native.label = 'Open';
const cmd2 = vm.makeNativeObject('javax/microedition/lcdui/Command'); cmd2.native.label = 'Details';
const cmd3 = vm.makeNativeObject('javax/microedition/lcdui/Command'); cmd3.native.label = 'Exit';
await vm.nativeCall('javax/microedition/lcdui/Displayable', 'addCommand', '(Ljavax/microedition/lcdui/Command;)V', list, [cmd1]);
await vm.nativeCall('javax/microedition/lcdui/Displayable', 'addCommand', '(Ljavax/microedition/lcdui/Command;)V', list, [cmd2]);
await vm.nativeCall('javax/microedition/lcdui/Displayable', 'addCommand', '(Ljavax/microedition/lcdui/Command;)V', list, [cmd3]);
vm.currentDisplayable = list;
await vm.dispatchKey('DOWN', true);
assert.equal(list.native.selectedIndex, 1);
await vm.dispatchKey('SOFT2', true);
assert.equal(list.native.menuOpen, true, 'SOFT2 with >2 commands should open in-system command menu');
await vm.dispatchKey('DOWN', true);
assert.equal(list.native.menuIndex, 1);
await vm.dispatchKey('SOFT2', true);
assert.equal(list.native.menuOpen, false, 'SOFT2 should close open command menu');

console.log(`PASS JaBAI Soundtrip + settings.json + MIDP UI menu: base.sf2 (${sf2.presets.size} presets, ${sf2.shdrs.length} samples), maxDriftMs=${soundtrip.getSyncMetrics().maxDriftMs.toFixed(3)}ms.`);
