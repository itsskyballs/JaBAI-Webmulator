/* SPDX-License-Identifier: MIT */
const decoder = new TextDecoder('utf-8');

function readU16(view, offset) { return view.getUint16(offset, true); }
function readU32(view, offset) { return view.getUint32(offset, true); }

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (error) {
      // Node 18 exposes DecompressionStream without 'deflate-raw' support; fall back to node:zlib there.
      if (typeof process !== 'undefined' && process.versions?.node) {
        try {
          const zlib = await import('node:zlib');
          return new Uint8Array(zlib.inflateRawSync(bytes));
        } catch (nodeError) {
          throw new Error(`Could not inflate ZIP entry: ${nodeError.message}`);
        }
      }
      throw new Error(`Could not inflate ZIP entry: ${error.message}`);
    }
  }
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const zlib = await import('node:zlib');
      return new Uint8Array(zlib.inflateRawSync(bytes));
    } catch (nodeError) {
      throw new Error(`Could not inflate ZIP entry: ${nodeError.message}`);
    }
  }
  throw new Error('This Chromium build does not expose DecompressionStream. Use a current Chromium release to unpack compressed JAR entries.');
}

export async function readZip(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const min = Math.max(0, bytes.length - 22 - 0xffff);
  let eocd = -1;
  for (let p = bytes.length - 22; p >= min; p--) {
    if (readU32(view, p) === 0x06054b50) { eocd = p; break; }
  }
  if (eocd < 0) throw new Error('Not a ZIP/JAR archive: end-of-central-directory record not found.');
  const disk = readU16(view, eocd + 4);
  const centralDisk = readU16(view, eocd + 6);
  const count = readU16(view, eocd + 10);
  const centralSize = readU32(view, eocd + 12);
  const centralOffset = readU32(view, eocd + 16);
  if (disk || centralDisk) throw new Error('Multi-disk ZIP archives are not supported.');
  if (count === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported by this prototype.');
  }
  const entries = new Map();
  let cursor = centralOffset;
  for (let i = 0; i < count; i++) {
    if (readU32(view, cursor) !== 0x02014b50) throw new Error(`Invalid ZIP central directory entry ${i}.`);
    const method = readU16(view, cursor + 10);
    const compressedSize = readU32(view, cursor + 20);
    const uncompressedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    if (readU32(view, localOffset) !== 0x04034b50) throw new Error(`Invalid local ZIP header for ${name}.`);
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    let data;
    if (method === 0) data = new Uint8Array(compressed);
    else if (method === 8) data = await inflateRaw(compressed);
    else throw new Error(`ZIP compression method ${method} for ${name} is not supported.`);
    if (data.length !== uncompressedSize) throw new Error(`ZIP size mismatch for ${name}: expected ${uncompressedSize}, got ${data.length}.`);
    entries.set(name, data);
  }
  return entries;
}

function unfoldManifest(text) {
  const physical = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const logical = [];
  for (const line of physical) {
    if (line.startsWith(' ') && logical.length) logical[logical.length - 1] += line.slice(1);
    else logical.push(line);
  }
  const attrs = new Map();
  for (const line of logical) {
    if (!line || line.startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (!attrs.has(key)) attrs.set(key, value);
  }
  return attrs;
}

function parseMidlets(attrs) {
  const results = [];
  for (const [key, value] of attrs) {
    if (!/^midlet-\d+$/.test(key)) continue;
    const parts = value.split(',').map(s => s.trim());
    if (parts.length >= 3) results.push({ key, name: parts[0], icon: parts[1] || '', className: parts.slice(2).join(',').replaceAll('.', '/').replace(/^\//, '') });
  }
  return results.sort((a, b) => Number(a.key.split('-')[1]) - Number(b.key.split('-')[1]));
}

export async function parseJar(fileOrBytes, fileName = 'uploaded.jar') {
  const buffer = fileOrBytes instanceof Uint8Array ? fileOrBytes : new Uint8Array(await fileOrBytes.arrayBuffer());
  const entries = await readZip(buffer);
  const manifestBytes = entries.get('META-INF/MANIFEST.MF');
  const manifestText = manifestBytes ? decoder.decode(manifestBytes) : '';
  const attrs = unfoldManifest(manifestText);
  const classEntries = [...entries.entries()].filter(([name]) => name.endsWith('.class'));
  const resourceEntries = [...entries.entries()].filter(([name]) => !name.endsWith('.class') && name !== 'META-INF/MANIFEST.MF');
  const classes = [];
  for (const [name, data] of classEntries) {
    try {
      const { parseClassFile } = await import('./classfile.js');
      classes.push(parseClassFile(data, name));
    } catch (error) {
      classes.push({ name: name.replace(/\.class$/, ''), path: name, parseError: error.message, methods: [], fields: [], constantPool: [] });
    }
  }
  const resolveEntryBytes = iconPath => {
    if (!iconPath) return null;
    const clean = String(iconPath).trim().replace(/^\/+/, '');
    if (!clean) return null;
    if (entries.has(clean)) return entries.get(clean);
    const lower = clean.toLowerCase();
    for (const [k, v] of entries) {
      if (k.toLowerCase() === lower) return v;
    }
    return null;
  };
  const midlets = parseMidlets(attrs).map(m => ({
    ...m,
    iconBytes: resolveEntryBytes(m.icon) || resolveEntryBytes(attrs.get('midlet-icon') || '')
  }));
  const suiteIconPath = attrs.get('midlet-icon') || midlets[0]?.icon || '';
  const iconBytes = resolveEntryBytes(suiteIconPath) || midlets[0]?.iconBytes || null;
  return {
    id: `${fileName}:${buffer.length}:${Math.random().toString(36).slice(2, 7)}`,
    fileName,
    size: buffer.length,
    entries,
    manifestText,
    manifest: Object.fromEntries(attrs),
    midlets,
    iconPath: suiteIconPath,
    iconBytes,
    classes,
    resources: resourceEntries.map(([name, data]) => ({ name, size: data.length, data })),
    loadedAt: Date.now()
  };
}

export function parseJad(text) {
  const attrs = unfoldManifest(text);
  return Object.fromEntries(attrs);
}
