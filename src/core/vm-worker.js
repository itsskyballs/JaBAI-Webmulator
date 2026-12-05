/* SPDX-License-Identifier: MIT */
import { parseJar } from './archive.js';
import { parseM3G } from './m3g.js';
import { parseMIDI, parseSF2 } from './soundtrip.js';

/**
 * JaBAI Multi-Core Worker — offloads JAR decompression, M3G scene parsing,
 * and SoundFont/MIDI decoding onto a dedicated CPU thread so the UI/render
 * thread stays responsive on low-core mobile SoCs (e.g. Helio P35 / Cortex-A53).
 */
self.onmessage = async (event) => {
  const { id, type, payload } = event.data || {};
  try {
    let result;
    if (type === 'parseJar') {
      const jar = await parseJar(new Uint8Array(payload.bytes), payload.fileName);
      result = {
        fileName: jar.fileName,
        manifest: jar.manifest,
        midlets: jar.midlets,
        entries: [...jar.entries.entries()]
      };
    } else if (type === 'parseM3G') {
      result = await parseM3G(new Uint8Array(payload.bytes), payload.fileName);
    } else if (type === 'parseSF2') {
      const sf2 = parseSF2(new Uint8Array(payload.bytes));
      result = { info: sf2.info, presetCount: sf2.presets.size, sampleCount: sf2.shdrs.length };
    } else if (type === 'parseMIDI') {
      result = parseMIDI(new Uint8Array(payload.bytes), payload.defaultTempoBpm || 120);
    } else if (type === 'ping') {
      result = { ok: true, workerThread: true };
    } else {
      throw new Error(`Unknown worker task type: ${type}`);
    }
    self.postMessage({ id, ok: true, result });
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || String(error) });
  }
};
