/* SPDX-License-Identifier: MIT */
import { parseM3G } from './m3g.js';
import { T9InputEngine } from './t9.js';
import { TUBOL_CONSTANTS, handleTubOLApi } from './tubol-engine.js';
import { defaultRecordStoreManager, installTubolDownloadGuard } from './rms.js';
installTubolDownloadGuard();
class VMObject {
  constructor(id, className, fields, native) {
    this.__jvmObject = true;
    this.id = id;
    this.className = className;
    this.fields = fields;
    this.native = native;
  }
}
const TOP = Symbol('wide-slot');
const SYNC_MISS = Symbol('SYNC_MISS');
const NO_RETURN = Symbol('void');
function multiply4(a,b) { const out=new Array(16).fill(0); for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return out; }

const _descriptorCache = new Map();
function parseDescriptor(descriptor) {
  const cached = _descriptorCache.get(descriptor);
  if (cached) return cached;
  let i = descriptor.indexOf('(') + 1; const args = [];
  while (i > 0 && descriptor[i] !== ')') {
    const start = i;
    while (descriptor[i] === '[') i++;
    if (descriptor[i] === 'L') i = descriptor.indexOf(';', i) + 1;
    else i++;
    const type = descriptor.slice(start, i);
    args.push({ type, slots: (type === 'J' || type === 'D') ? 2 : 1 });
  }
  const close = descriptor.indexOf(')', i);
  const out = { args, returns: descriptor.slice(close + 1) || 'V' };
  _descriptorCache.set(descriptor, out);
  return out;
}
const defaultValue = type => type === 'J' || type === 'D' ? 0 : type === 'F' ? 0 : type === 'I' || type === 'S' || type === 'B' || type === 'C' || type === 'Z' ? 0 : null;
const keyOf = (owner, name, desc) => `${owner}.${name}${desc}`;
const MIDP_CONSTANTS = {
  ...TUBOL_CONSTANTS,
  'javax/microedition/lcdui/List': { IMPLICIT:3, EXCLUSIVE:1, MULTIPLE:2 },
  'javax/microedition/lcdui/Graphics': {
    HCENTER:1, VCENTER:2, LEFT:4, RIGHT:8, TOP:16, BOTTOM:32, BASELINE:64, SOLID:0, DOTTED:1
  },
  'javax/microedition/lcdui/Canvas': {
    UP:-1, DOWN:-2, LEFT:-3, RIGHT:-4, FIRE:-5,
    GAME_A:9, GAME_B:10, GAME_C:11, GAME_D:12,
    KEY_NUM0:48, KEY_NUM1:49, KEY_NUM2:50, KEY_NUM3:51, KEY_NUM4:52,
    KEY_NUM5:53, KEY_NUM6:54, KEY_NUM7:55, KEY_NUM8:56, KEY_NUM9:57, KEY_STAR:42, KEY_POUND:35
  },
  'javax/microedition/lcdui/game/GameCanvas': {
    UP_PRESSED:0x0002, LEFT_PRESSED:0x0004, RIGHT_PRESSED:0x0020, DOWN_PRESSED:0x0040,
    FIRE_PRESSED:0x0100, GAME_A_PRESSED:0x0200, GAME_B_PRESSED:0x0400,
    GAME_C_PRESSED:0x0800, GAME_D_PRESSED:0x1000
  },
  'javax/microedition/lcdui/game/Sprite': {
    TRANS_NONE:0, TRANS_MIRROR_ROT180:1, TRANS_MIRROR:2, TRANS_ROT180:3,
    TRANS_MIRROR_ROT270:4, TRANS_ROT90:5, TRANS_ROT270:6, TRANS_MIRROR_ROT90:7
  },
  'javax/microedition/lcdui/Font': {
    FACE_SYSTEM:0, FACE_MONOSPACE:32, FACE_PROPORTIONAL:64,
    STYLE_PLAIN:0, STYLE_BOLD:1, STYLE_ITALIC:2, STYLE_UNDERLINED:4,
    SIZE_MEDIUM:0, SIZE_SMALL:8, SIZE_LARGE:16
  },
  'javax/microedition/lcdui/Command': {
    SCREEN:1, BACK:2, CANCEL:3, OK:4, HELP:5, STOP:6, EXIT:7, ITEM:8
  },
  'javax/microedition/lcdui/Item': {
    LAYOUT_DEFAULT:0, LAYOUT_LEFT:1, LAYOUT_RIGHT:2, LAYOUT_CENTER:3,
    LAYOUT_TOP:0x10, LAYOUT_BOTTOM:0x20, LAYOUT_VCENTER:0x30,
    LAYOUT_NEWLINE_BEFORE:0x100, LAYOUT_NEWLINE_AFTER:0x200,
    LAYOUT_SHRINK:0x400, LAYOUT_EXPAND:0x800, LAYOUT_VSHRINK:0x1000, LAYOUT_VEXPAND:0x2000
  },
  'javax/microedition/lcdui/ChoiceGroup': { EXCLUSIVE:1, MULTIPLE:2, POPUP:4 },
  'javax/microedition/lcdui/List': { IMPLICIT:3, EXCLUSIVE:1, MULTIPLE:2 },
  'javax/microedition/lcdui/Gauge': { INDEFINITE:-1, CONTINUOUS_IDLE:0, INCREMENTAL_IDLE:1, CONTINUOUS_RUNNING:2, INCREMENTAL_UPDATING:3 },
  'javax/microedition/lcdui/TextField': {
    ANY:0, EMAILADDR:1, NUMERIC:2, PHONENUMBER:3, URL:4, DECIMAL:5,
    PASSWORD:0x10000, UNEDITABLE:0x20000, SENSITIVE:0x40000, NON_PREDICTIVE:0x80000,
    INITIAL_CAPS_WORD:0x100000, INITIAL_CAPS_SENTENCE:0x200000, CONSTRAINT_MASK:0xffff
  },
  'javax/microedition/lcdui/Alert': { FOREVER:-2 },
  'javax/microedition/io/Connector': { READ:1, WRITE:2, READ_WRITE:3 },
  'javax/microedition/rms/RecordStore': { AUTHMODE_PRIVATE:0, AUTHMODE_ANY:1 },
  'javax/microedition/m3g/Camera': { GENERIC:48, PARALLEL:49, PERSPECTIVE:50 },
  'javax/microedition/m3g/Background': { BORDER:32, REPEAT:33 },
  'javax/microedition/m3g/CompositingMode': { ALPHA:64, ALPHA_ADD:65, MODULATE:66, MODULATE_X2:67, REPLACE:68 },
  'javax/microedition/m3g/PolygonMode': { CULL_BACK:160, CULL_FRONT:161, CULL_NONE:162, SHADE_FLAT:164, SHADE_SMOOTH:165, WINDING_CCW:168, WINDING_CW:169 },
  'javax/microedition/m3g/Texture2D': { FILTER_BASE_LEVEL:208, FILTER_LINEAR:209, FILTER_NEAREST:210, FILTER_TRILINEAR:211, WRAP_CLAMP:240, WRAP_REPEAT:241, FUNC_ADD:224, FUNC_BLEND:225, FUNC_DECAL:226, FUNC_MODULATE:227, FUNC_REPLACE:228 },
  'javax/microedition/m3g/Material': { AMBIENT:1024, DIFFUSE:2048, EMISSIVE:4096, SPECULAR:8192 }
};
function midpConstant(owner, name) {
  return Object.prototype.hasOwnProperty.call(MIDP_CONSTANTS[owner] || {}, name)
    ? MIDP_CONSTANTS[owner][name] : undefined;
}
function javaToString(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return Array.from(value).join(',');
  const native = value.native || {};
  if (value.className === 'java/lang/String' || value.className?.endsWith('/String')) {
    if (Object.prototype.hasOwnProperty.call(native, 'string')) return String(native.string ?? '');
    if (Object.prototype.hasOwnProperty.call(native, 'text')) return String(native.text ?? '');
    if (Object.prototype.hasOwnProperty.call(native, 'value')) return String(native.value ?? '');
  }
  if (Object.prototype.hasOwnProperty.call(native, 'text')) return String(native.text ?? '');
  if (Object.prototype.hasOwnProperty.call(native, 'value')) return String(native.value ?? '0');
  return `${value.className || 'java/lang/Object'}@${value.id || 0}`;
}

export function unwrapJavaString(value) { return javaToString(value); }
function javaObjectEquals(left, right) {
  if (left === right) return true;
  if (left == null || right == null) return false;
  if (typeof left !== 'object' || typeof right !== 'object') return left === right;
  if (left.className === 'java/lang/String' || right.className === 'java/lang/String') return javaToString(left) === javaToString(right);
  const wrappers = new Set(['java/lang/Integer','java/lang/Long','java/lang/Float','java/lang/Double','java/lang/Boolean','java/lang/Character']);
  if (left.className === right.className && wrappers.has(left.className)) return Object.is(left.native?.value, right.native?.value) || Number(left.native?.value) === Number(right.native?.value);
  return false;
}

function byteView(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value, v => Number(v) & 255);
  return new Uint8Array(0);
}
function streamState(stream) {
  let current = stream;
  const seen = new Set();
  while (current?.native?.input && !seen.has(current)) {
    seen.add(current);
    current = current.native.input;
  }
  return current?.native || null;
}
function streamReadByte(stream) {
  const state = streamState(stream);
  if (!state) return -1;
  const bytes = byteView(state.bytes || state.buffer || []);
  const position = Math.max(0, Number(state.position || 0) | 0);
  if (position >= bytes.length) return -1;
  state.position = position + 1;
  return bytes[position] & 255;
}
function streamReadInto(stream, target, offset = 0, length = target?.length || 0) {
  if (!target || !Number.isFinite(length) || length < 0) return -1;
  if (length === 0) return 0;
  let count = 0;
  while (count < length) {
    const value = streamReadByte(stream);
    if (value < 0) break;
    target[offset + count] = value;
    count++;
  }
  return count || -1;
}
function streamAvailable(stream) {
  const state = streamState(stream);
  if (!state) return 0;
  const bytes = byteView(state.bytes || state.buffer || []);
  return Math.max(0, bytes.length - Math.max(0, Number(state.position || 0) | 0));
}
function streamSkip(stream, amount) {
  const state = streamState(stream);
  if (!state) return 0;
  const skipped = Math.max(0, Math.min(streamAvailable(stream), Number(amount) || 0));
  state.position = Math.max(0, Number(state.position || 0) | 0) + Math.floor(skipped);
  return Math.floor(skipped);
}
function outputState(stream) {
  let current = stream;
  const seen = new Set();
  while (current?.native?.output && !seen.has(current)) {
    seen.add(current);
    current = current.native.output;
  }
  return current?.native || null;
}
function streamWriteBytes(stream, bytes) {
  const state = outputState(stream);
  if (!state) return;
  state.buffer ||= [];
  for (const value of byteView(bytes)) state.buffer.push(value & 255);
}
function decodeJavaBytes(bytes, offset = 0, length = undefined) {
  const view = byteView(bytes);
  const start = Math.max(0, offset | 0);
  const end = Math.min(view.length, length == null ? view.length : start + Math.max(0, length | 0));
  // CLDC's default platform encoding is ISO-8859-1 for this runtime profile.
  return new TextDecoder('iso-8859-1').decode(view.subarray(start, end));
}
function decodeModifiedUtf8(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length;) {
    const a = bytes[i++] & 255;
    if (a < 0x80) out.push(a);
    else if ((a & 0xe0) === 0xc0 && i < bytes.length) {
      const b = bytes[i++] & 0x3f;
      out.push(((a & 0x1f) << 6) | b);
    } else if ((a & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b = bytes[i++] & 0x3f, c = bytes[i++] & 0x3f;
      out.push(((a & 0x0f) << 12) | (b << 6) | c);
    } else out.push(0xfffd);
  }
  let result = '';
  for (let i = 0; i < out.length; i++) {
    const c = out[i];
    if (c >= 0xd800 && c <= 0xdbff && out[i + 1] >= 0xdc00 && out[i + 1] <= 0xdfff) {
      result += String.fromCharCode(c, out[++i]);
    } else result += String.fromCharCode(c);
  }
  return result;
}

export class VMFault extends Error {
  constructor(message, detail = {}) { super(message); this.name = 'VMFault'; Object.assign(this, detail); }
}

export class CLDCVM {
  constructor(jar, hooks = {}) {
    this.jar = jar;
    this.hooks = hooks;
    this.classes = new Map(jar.classes.filter(c => !c.parseError).map(c => [c.name, c]));
    this.staticFields = new Map();
    this.objectId = 1;
    this.instructionCount = 0;
    this.instructionLimit = 18000000;
    this.yieldEvery = 6000;
    this.stopRequested = false;
    this.methodCount = 0;
    this.apiHits = new Map();
    this.unimplemented = new Set();
    this.opcodeCounts = new Uint32Array(256);
    this.opcodeHits = new Map();
    this.caughtExceptionNotices = new Set();
    this.caughtExceptionCounts = new Map();
    this.currentDisplay = null;
    this.currentDisplayable = null;
    this.currentMidlet = null;
    this.keyStates = new Set();
    this.keyLatch = new Set();
    this.t9 = new T9InputEngine('T9');
    this.rmsStores = new Map();
    this.startedAt = 0;
    this.lifecycle = 'READY';
    this.stoppedReason = '';
    this.initialized = new Set();
    // MIDP display callbacks are serialized by the platform event thread. Keep
    // paint() calls from guest worker/key callbacks from racing over static
    // Graphics references that some commercial games retain for one frame.
    this.paintInProgress = false;
    this.pendingCanvasPaint = null;
    this.knownApiPrefixes = [
      'java/lang/', 'java/io/', 'java/util/', 'javax/microedition/midlet/',
      'javax/microedition/lcdui/', 'javax/microedition/lcdui/game/',
      'javax/microedition/rms/', 'javax/microedition/io/', 'javax/microedition/media/', 'javax/microedition/m3g/', 'com/nokia/mid/ui/', 'com/nokia/mid/sound/', 'com/mascotcapsule/micro3d/v3/', 'com/siemens/mp/'
    ];
  }
  emit(type, message, extra = {}) { this.hooks.onEvent?.({ type, message, time: performance.now(), ...extra }); }
  hitOpcode(name) { this.opcodeHits.set(name, (this.opcodeHits.get(name) || 0) + 1); }
  apiHit(owner, name, descriptor) {
    const key = `${owner}.${name}${descriptor}`;
    this.apiHits.set(key, (this.apiHits.get(key) || 0) + 1);
    if (!this.isKnownApi(owner, name)) this.unimplemented.add(key);
  }
  isKnownApi(owner, name) {
    if (!this.knownApiPrefixes.some(prefix => owner.startsWith(prefix))) return false;
    if (owner.startsWith('javax/microedition/m3g/')) return true;
    if (owner.startsWith('javax/microedition/lcdui/')) return true;
    if (owner.startsWith('javax/microedition/midlet/')) return true;
    if (owner.startsWith('javax/microedition/rms/')) return true;
    if (owner.startsWith('javax/microedition/media/')) return ['Manager','Player','Controllable','control/VolumeControl','control/ToneControl'].includes(owner.slice('javax/microedition/media/'.length));
    if (owner.startsWith('com/nokia/mid/ui/')) return ['FullCanvas','DirectGraphics','DirectUtils','DeviceControl'].includes(owner.slice('com/nokia/mid/ui/'.length));
    if (owner.startsWith('com/nokia/mid/sound/')) return ['Sound'].includes(owner.slice('com/nokia/mid/sound/'.length));
    if (owner.startsWith('com/siemens/mp/')) return true;
    if (owner.startsWith('com/mascotcapsule/micro3d/v3/')) return ['Graphics3D','Figure','Texture','ActionTable','Effect3D','FigureLayout','AffineTrans','Vector3D','Util3D','Light'].includes(owner.slice('com/mascotcapsule/micro3d/v3/'.length));
    if (owner.startsWith('javax/microedition/io/')) return true;
    if (owner.startsWith('java/io/')) return ['InputStream','ByteArrayInputStream','OutputStream','ByteArrayOutputStream','DataInputStream','DataOutputStream','DataInput','InputStreamReader','PrintStream','IOException','EOFException','ByteArrayOutputStream'].includes(owner.slice('java/io/'.length));
    if (owner.startsWith('java/lang/')) return ['Object','String','StringBuffer','StringBuilder','Math','System','Thread','Runnable','Throwable','Exception','RuntimeException','ArithmeticException','IllegalStateException','IllegalArgumentException','IndexOutOfBoundsException','StringIndexOutOfBoundsException','NullPointerException','ArrayIndexOutOfBoundsException','ClassCastException','SecurityException','UnsupportedOperationException','Integer','Long','Short','Byte','Boolean','Float','Double','Character','Number','Class','Runtime'].includes(owner.slice('java/lang/'.length));
    if (owner.startsWith('java/util/')) return ['Random','Vector','Hashtable','Date','Enumeration','Stack','Timer','TimerTask','Calendar','TimeZone'].includes(owner.slice('java/util/'.length));
    return false;
  }
  javaException(className, message, extra = {}) {
    const exceptionObject = this.makeNativeObject(className);
    exceptionObject.native.message = String(message || '');
    return new VMFault(`${className.replaceAll('/', '.')}: ${message || ''}`.trim(), {
      kind: 'java-exception', className, exceptionObject, ...extra
    });
  }
  isJavaAssignable(actualClass, expectedClass) {
    if (!actualClass || !expectedClass) return false;
    if (actualClass === expectedClass || expectedClass === 'java/lang/Object') return true;
    const parent = {
      'java/lang/Throwable': 'java/lang/Object',
      'java/lang/Exception': 'java/lang/Throwable',
      'java/lang/RuntimeException': 'java/lang/Exception',
      'java/lang/NullPointerException': 'java/lang/RuntimeException',
      'java/lang/ArithmeticException': 'java/lang/RuntimeException',
      'java/lang/IllegalArgumentException': 'java/lang/RuntimeException',
      'java/lang/IllegalStateException': 'java/lang/RuntimeException',
      'java/lang/SecurityException': 'java/lang/RuntimeException',
      'java/lang/UnsupportedOperationException': 'java/lang/RuntimeException',
      'java/lang/NegativeArraySizeException': 'java/lang/RuntimeException',
      'java/lang/ClassCastException': 'java/lang/RuntimeException',
      'java/lang/IndexOutOfBoundsException': 'java/lang/RuntimeException',
      'java/lang/ArrayIndexOutOfBoundsException': 'java/lang/IndexOutOfBoundsException',
      'java/lang/StringIndexOutOfBoundsException': 'java/lang/IndexOutOfBoundsException',
      'java/lang/ClassNotFoundException': 'java/lang/Exception',
      'java/lang/InterruptedException': 'java/lang/Exception',
      'java/io/IOException': 'java/lang/Exception',
      'java/io/EOFException': 'java/io/IOException',
      'java/util/NoSuchElementException': 'java/lang/RuntimeException',
      'javax/microedition/rms/RecordStoreException': 'java/lang/Exception',
      'javax/microedition/rms/RecordStoreNotFoundException': 'javax/microedition/rms/RecordStoreException',
      'javax/microedition/rms/RecordStoreFullException': 'javax/microedition/rms/RecordStoreException',
      'javax/microedition/rms/InvalidRecordIDException': 'javax/microedition/rms/RecordStoreException',
      'javax/microedition/rms/RecordStoreNotOpenException': 'javax/microedition/rms/RecordStoreException'
    };
    const seen = new Set();
    let current = actualClass;
    while (current && !seen.has(current)) {
      if (current === expectedClass) return true;
      seen.add(current);
      current = this.classes.get(current)?.superName || parent[current] || null;
    }
    return false;
  }
  resolveField(owner, name, descriptor) {
    const cacheKey = `${owner}.${name}${descriptor}`;
    this._fieldKeyCache ||= new Map();
    const cached = this._fieldKeyCache.get(cacheKey);
    if (cached) return cached;
    let current = this.classes.get(owner), safety = 0;
    while (current && safety++ < 40) {
      if (current.fields?.some(f => f.name === name && f.descriptor === descriptor)) {
        const res = { key: keyOf(current.name, name, descriptor), declaringClass: current };
        this._fieldKeyCache.set(cacheKey, res);
        return res;
      }
      current = current.superName ? this.classes.get(current.superName) : null;
    }
    const res = { key: cacheKey, declaringClass: this.classes.get(owner) || null };
    this._fieldKeyCache.set(cacheKey, res);
    return res;
  }
  instantiate(className) {
    const info = this.classes.get(className);
    const fields = Object.create(null);
    let current = info; let safety = 0;
    while (current && safety++ < 40) {
      for (const field of current.fields || []) {
        if (!(field.flags & 0x0008)) fields[keyOf(current.name, field.name, field.descriptor)] = defaultValue(field.descriptor[0]);
      }
      current = this.classes.get(current.superName);
    }
    const object = new VMObject(this.objectId++, className, fields, Object.create(null));
    this.initializeNativeObject(object);
    return object;
  }
  initializeNativeObject(object) {
    const n = object.native ||= Object.create(null);
    if (object.className.endsWith('/Form') || object.className.endsWith('/List') || object.className.endsWith('/TextBox')) { n.items ||= []; n.commands ||= []; }
    if (object.className.endsWith('/Displayable')) { n.commands ||= []; }
    if (object.className.endsWith('/Command')) { n.label ||= ''; n.type ||= 0; n.priority ||= 0; }
    if (object.className.endsWith('/Graphics')) { n.state ||= { color: 0, font: null, tx: 0, ty: 0, clip: null, stroke: 0 }; }
    if (object.className.endsWith('/LayerManager')) n.layers ||= [];
    if (object.className.endsWith('/Sprite')) { n.visible ??= true; n.x ??= 0; n.y ??= 0; }
    if (object.className.endsWith('/TiledLayer')) { n.cells ||= []; n.animatedTiles ||= new Map(); }
    return object;
  }
  getClass(name) { return this.classes.get(name); }
  findMethod(className, name, descriptor) {
    this._methodCache ||= new Map();
    const key = `${className}.${name}${descriptor}`;
    const cached = this._methodCache.get(key);
    if (cached !== undefined) return cached;
    let current = this.classes.get(className); let guard = 0;
    while (current && guard++ < 40) {
      const methods = current.methods;
      for (let i = 0; i < methods.length; i++) {
        const m = methods[i];
        if (m.name === name && m.descriptor === descriptor) {
          const res = { owner: current, method: m };
          this._methodCache.set(key, res);
          return res;
        }
      }
      current = this.classes.get(current.superName);
    }
    this._methodCache.set(key, null);
    return null;
  }
  isCanvasClass(className) {
    let current = this.classes.get(className); let guard = 0;
    while (current && guard++ < 40) {
      if (current.superName === 'javax/microedition/lcdui/Canvas' || current.superName === 'javax/microedition/lcdui/game/GameCanvas' || current.superName === 'com/nokia/mid/ui/FullCanvas' || current.name === 'javax/microedition/lcdui/Canvas' || current.name === 'javax/microedition/lcdui/game/GameCanvas' || current.name === 'com/nokia/mid/ui/FullCanvas') return true;
      current = this.classes.get(current.superName);
    }
    return className === 'javax/microedition/lcdui/Canvas' || className === 'javax/microedition/lcdui/game/GameCanvas';
  }
  isGameCanvasClass(className) {
    let current = this.classes.get(className); let guard = 0;
    while (current && guard++ < 40) {
      if (current.superName === 'javax/microedition/lcdui/game/GameCanvas' || current.name === 'javax/microedition/lcdui/game/GameCanvas') return true;
      current = this.classes.get(current.superName);
    }
    return className === 'javax/microedition/lcdui/game/GameCanvas';
  }
  async runGuestMethod(target, name, descriptor, args = []) {
    if (!target?.className) return false;
    const found = this.findMethod(target.className, name, descriptor);
    if (!found) return false;
    await this.execute(found.owner, found.method, target, args, 0);
    return true;
  }
  async renderDisplayable(displayable) {
    this.currentDisplayable = displayable || null;
    this.hooks.onDisplay?.(displayable || null);
    if (displayable && this.isCanvasClass(displayable.className)) await this.repaintCanvas(displayable);
    else if (displayable?.native?.items) await this.renderCustomItems(displayable);
    else this.hooks.onDisplayComplete?.(displayable);
  }
  async renderCustomItems(form) {
    if (!form?.native?.items) return;
    for (const item of form.native.items) {
      if (!item?.className) continue;
      const paint = this.findMethod(item.className, 'paint', '(Ljavax/microedition/lcdui/Graphics;II)V');
      if (!paint) continue;
      const width = Math.max(1, (this.hooks.width?.() || 240) - 20);
      let height = Number(item.native?.preferredHeight || 40);
      const pref = this.findMethod(item.className, 'getPrefContentHeight', '(I)I');
      if (pref) { try { const value = await this.execute(pref.owner, pref.method, item, [width], 0); if (Number(value) > 0) height = Number(value); } catch {} }
      const graphics = this.makeNativeObject('javax/microedition/lcdui/Graphics');
      graphics.native.canvas = form;
      graphics.native.state.ty = Number(item.native?.layoutY || 0);
      graphics.native.state.clip = { x: 0, y: 0, w: width, h: height };
      try { await this.execute(paint.owner, paint.method, item, [graphics, width, height], 0); }
      catch (error) { this.emit('warn', `CustomItem.paint() skipped: ${error.message}`); }
    }
    this.hooks.onDisplayComplete?.(form);
  }
  async repaintCanvas(canvas = this.currentDisplayable) {
    if (!canvas || canvas !== this.currentDisplayable || !this.isCanvasClass(canvas.className)) return false;
    // The Java ME display event thread never runs two Canvas.paint callbacks
    // concurrently. A simple coalescing queue mirrors that behavior while
    // allowing a repaint requested from inside paint() to return immediately.
    if (this.paintInProgress) {
      this.pendingCanvasPaint = canvas;
      return false;
    }
    this.paintInProgress = true;
    try {
      const fullCanvas = this.findMethod(canvas.className, 'paint', '(Lcom/nokia/mid/ui/DirectGraphics;)V');
      const found = fullCanvas || this.findMethod(canvas.className, 'paint', '(Ljavax/microedition/lcdui/Graphics;)V');
      if (!found) {
        if (this.isGameCanvasClass(canvas.className)) this.hooks.onFlushGraphics?.(canvas, []);
        else this.hooks.onCanvasFrame?.(canvas);
        return false;
      }
      const graphics = this.makeNativeObject('javax/microedition/lcdui/Graphics');
      graphics.native.canvas = canvas;
      // paint(Graphics) receives the display surface. Only GameCanvas.getGraphics()
      // returns the persistent off-screen buffer; marking this object as a
      // GameCanvas buffer sends paint() drawing to a hidden buffer with no flush.
      graphics.native.gameCanvas = false;
      graphics.native.displayTarget = true;
      this.hooks.onBeginFrame?.(canvas);
      const paintArg = fullCanvas ? this.makeNativeObject('com/nokia/mid/ui/DirectGraphics') : graphics;
      if (fullCanvas) paintArg.native.graphics = graphics;
      try { await this.execute(found.owner, found.method, canvas, [paintArg], 0); }
      catch (error) { this.emit('error', `Canvas.paint() failed: ${error.message}`); }
      finally { this.hooks.onEndFrame?.(canvas); }
      return true;
    } finally {
      this.paintInProgress = false;
      const pending = this.pendingCanvasPaint;
      this.pendingCanvasPaint = null;
      if (pending && pending === this.currentDisplayable) {
        const schedule = this.hooks.scheduleRunnable || (callback => setTimeout(callback, 0));
        schedule(() => this.repaintCanvas(pending));
      }
    }
  }
  getFocusedTextTarget(displayable = this.currentDisplayable) {
    if (!displayable) return null;
    if (displayable.className === 'javax/microedition/lcdui/TextBox') return displayable;
    const items = displayable.native?.items;
    if (!items?.length) return null;
    const item = items[Math.max(0, Math.min(items.length - 1, displayable.native?.selectedIndex || 0))];
    if (item?.className === 'javax/microedition/lcdui/TextField') return item;
    return null;
  }

  commitFocusedText(displayable = this.currentDisplayable) {
    const target = this.getFocusedTextTarget(displayable);
    if (!target?.native) return;
    target.native.text = this.t9.commit(target.native.text || '', target.native.maxSize || 0);
    target.native.t9Preview = target.native.text;
    target.native.t9Mode = this.t9.mode;
    target.native.t9Composing = '';
  }

  dispatchTextChar(ch) {
    const displayable = this.currentDisplayable;
    if (!displayable || this.isCanvasClass(displayable.className)) return false;
    const target = this.getFocusedTextTarget(displayable);
    if (!target) return false;
    const res = this.t9.insertChar(ch, target.native.text || '', target.native.maxSize || 0);
    target.native.text = res.text;
    target.native.t9Preview = this.t9.getDisplayText(res.text);
    target.native.t9Mode = res.mode;
    target.native.t9Composing = this.t9.getComposingWord();
    this.hooks.onDisplayUpdate?.(displayable);
    return true;
  }

  async dispatchKey(key, pressed = true) {
    const code = typeof key === 'number' ? key : ({ UP:-1, DOWN:-2, LEFT:-3, RIGHT:-4, FIRE:-5, SOFT1:-6, SOFT2:-7 }[key] ?? (String(key).length === 1 ? String(key).charCodeAt(0) : 0));
    if (pressed) { this.keyStates.add(code); this.keyLatch.add(code); } else this.keyStates.delete(code);
    const displayable = this.currentDisplayable;
    if (!displayable) return false;
    if (this.isCanvasClass(displayable.className)) {
      if(this.isGameCanvasClass(displayable.className) && displayable.native?.suppressKeyEvents && [ -1,-2,-3,-4,-5 ].includes(code)) return true;
      const name = pressed ? 'keyPressed' : 'keyReleased';
      const called = await this.runGuestMethod(displayable, name, '(I)V', [code]);
      await this.repaintCanvas(displayable);
      return called;
    }
    const native=displayable.native||{};
    if (!pressed) return false;
    const cmds = native.commands || [];
    // In-system MIDP Command Menu (when Displayable has > 2 commands)
    if (native.menuOpen) {
      if (key === 'UP' || key === 'DOWN') {
        const delta = key === 'UP' ? -1 : 1;
        const len = Math.max(1, cmds.length);
        native.menuIndex = ((native.menuIndex || 0) + delta + len) % len;
        this.hooks.onDisplayUpdate?.(displayable);
        return true;
      }
      if (key === 'FIRE' || key === 'SOFT1') {
        const idx = Math.max(0, Math.min(cmds.length - 1, native.menuIndex || 0));
        native.menuOpen = false;
        this.hooks.onDisplayUpdate?.(displayable);
        this.commitFocusedText(displayable); return await this.dispatchCommand(idx);
      }
      if (key === 'SOFT2') {
        native.menuOpen = false;
        this.hooks.onDisplayUpdate?.(displayable);
        return true;
      }
    }
    if (key === 'SOFT1') { this.commitFocusedText(displayable); return await this.dispatchCommand(0); }
    if (key === 'SOFT2') {
      if (cmds.length > 2) {
        native.menuOpen = true;
        native.menuIndex = 0;
        this.hooks.onDisplayUpdate?.(displayable);
        return true;
      }
      this.commitFocusedText(displayable); return await this.dispatchCommand(1);
    }
    const textTarget = this.getFocusedTextTarget(displayable);
    if (textTarget && (/^[0-9*#]$/.test(String(key)) || key === 'BACKSPACE' || key === 'CLEAR' || key === 'LEFT')) {
      const k = key === 'LEFT' ? 'BACKSPACE' : String(key);
      const res = this.t9.handleKey(k, textTarget.native.text || '', textTarget.native.maxSize || 0);
      if (res.changed) {
        textTarget.native.text = res.text;
        textTarget.native.t9Preview = this.t9.getDisplayText(res.text);
        textTarget.native.t9Mode = res.mode;
        textTarget.native.t9Composing = this.t9.getComposingWord();
        this.hooks.onDisplayUpdate?.(displayable);
        return true;
      }
    }
    if (native.items?.length && (key === 'UP' || key === 'DOWN')) {
      this.commitFocusedText(displayable);
      const delta=key==='UP'?-1:1;
      const cur = (native.selectedIndex == null || native.selectedIndex < 0) ? 0 : native.selectedIndex;
      native.selectedIndex=Math.max(0,Math.min(native.items.length-1,cur+delta));
      this.hooks.onDisplayUpdate?.(displayable);
      this.emit('info',`MIDP focus moved to item ${native.selectedIndex+1}/${native.items.length}.`);
      return true;
    }
    if ((key === 'LEFT' || key === 'RIGHT') && native.items?.length) {
      const item=native.items[Math.max(0, native.selectedIndex||0)];
      if(item?.className==='javax/microedition/lcdui/Gauge' && item.native?.interactive){
        const step = key==='LEFT' ? -1 : 1;
        const maxV = Math.max(1, item.native.maxValue || 100);
        item.native.value = Math.max(0, Math.min(maxV, (item.native.value || 0) + step));
        this.hooks.onDisplayUpdate?.(displayable);
        return true;
      }
    }
    if (key === 'FIRE' && native.items?.length) {
      const idx = Math.max(0, Math.min(native.items.length - 1, native.selectedIndex || 0));
      if (displayable.className === 'javax/microedition/lcdui/List') {
        native.selectedFlags ||= native.items.map(() => false);
        if (native.type === 2) {
          native.selectedFlags[idx] = !native.selectedFlags[idx];
        } else {
          native.selectedFlags = native.items.map((_, i) => i === idx);
        }
        this.hooks.onDisplayUpdate?.(displayable);
        if (native.type === 3 || !native.type) {
          const selectCmd = native.selectCommand || this.makeNativeObject('javax/microedition/lcdui/Command');
          if (!native.selectCommand) { selectCmd.native.label = 'Select'; selectCmd.native.type = 1; selectCmd.native.priority = 0; }
          const listener = native.commandListener || this.currentMidlet;
          const method = listener && this.findMethod(listener.className, 'commandAction', '(Ljavax/microedition/lcdui/Command;Ljavax/microedition/lcdui/Displayable;)V');
          if (method) await this.execute(method.owner, method.method, listener, [selectCmd, displayable], 0);
        }
        return true;
      }
      const item=native.items[idx];
      if(item?.className==='javax/microedition/lcdui/ChoiceGroup' && item.native?.choices?.length){
        const n=item.native;
        if (n.type === 2) {
          n.selected[0] = !n.selected[0];
        } else {
          const current=Math.max(0,n.selected.findIndex(Boolean));const next=(current+1)%n.choices.length;n.selected=n.selected.map((_,i)=>i===next);
        }
        this.hooks.onDisplayUpdate?.(displayable);return true;
      }
    }
    return false;
  }
  async dispatchPointer(name, x, y) {
    const displayable=this.currentDisplayable;
    if(!displayable || !this.isCanvasClass(displayable.className)) return false;
    return await this.runGuestMethod(displayable,name,'(II)V',[x|0,y|0]);
  }
  async dispatchCommand(index = 0) {
    const displayable = this.currentDisplayable;
    const native = displayable?.native;
    if (!native) return false;
    const commands = native.commands || [];
    const command = commands[index] || commands[commands.length - 1];
    const listener = native.commandListener || this.currentMidlet;
    if (!command || !listener) return false;
    const method = this.findMethod(listener.className, 'commandAction', '(Ljavax/microedition/lcdui/Command;Ljavax/microedition/lcdui/Displayable;)V');
    if (!method) { this.emit('warn', 'No CommandListener.commandAction() implementation was found.'); return false; }
    await this.execute(method.owner, method.method, listener, [command, displayable], 0);
    return true;
  }
  aotPreload() {
    if (this._aotDone) return;
    this._aotDone = true;
    let preloaded = 0;
    for (const cls of this.classes.values()) {
      cls._cpCache ||= new Array(cls.cp?.length || 0);
      for (const m of cls.methods || []) {
        if (!m._sig) m._sig = parseDescriptor(m.descriptor);
        m._callCount = 0;
      }
      preloaded++;
    }
    this.emit('info', `AOT preloaded ${preloaded} classes (500 MHz · JIT/AOT active).`);
  }

  tryInvokeSync(ref, target, args, opcode, depth = 0) {
    const ownerName = ref.owner, methodName = ref.name, descriptor = ref.descriptor;
    if (ownerName === 'java/lang/Math') {
      if (methodName === 'abs') return Math.abs(args[0]);
      if (methodName === 'min') return Math.min(args[0], args[1]);
      if (methodName === 'max') return Math.max(args[0], args[1]);
      if (methodName === 'sin') return Math.sin(args[0]);
      if (methodName === 'cos') return Math.cos(args[0]);
      if (methodName === 'sqrt') return Math.sqrt(args[0]);
      if (methodName === 'floor') return Math.floor(args[0]);
      if (methodName === 'ceil') return Math.ceil(args[0]);
    }
    if (ownerName === 'javax/microedition/lcdui/Graphics') {
      const native = target?.native;
      if (!native) return SYNC_MISS;
      native.state ||= { color: 0, font: null, tx: 0, ty: 0, clip: null, stroke: 0 };
      const state = native.state;
      if (methodName === 'setColor') { state.color = args.length >= 3 ? (((args[0] & 255) << 16) | ((args[1] & 255) << 8) | (args[2] & 255)) : (args[0] >>> 0) & 0xffffff; delete state.argbColor; return NO_RETURN; }
      if (methodName === 'getColor') return state.color | 0;
      if (methodName === 'setGrayScale') { const c = Math.max(0, Math.min(255, args[0] | 0)); state.color = (c << 16) | (c << 8) | c; delete state.argbColor; return NO_RETURN; }
      if (methodName === 'setFont') { state.font = args[0]; return NO_RETURN; }
      if (methodName === 'getFont') return state.font || this.makeNativeObject('javax/microedition/lcdui/Font');
      if (methodName === 'setStrokeStyle') { state.stroke = args[0] | 0; return NO_RETURN; }
      if (methodName === 'getStrokeStyle') return state.stroke | 0;
      if (methodName === 'translate') { state.tx += (args[0] | 0); state.ty += (args[1] | 0); return NO_RETURN; }
      if (methodName === 'setClip') { state.clip = { x: (args[0] | 0) + (state.tx || 0), y: (args[1] | 0) + (state.ty || 0), w: args[2] | 0, h: args[3] | 0 }; this.hooks.onGraphics?.({ operation: methodName, args, state, receiver: target, gameCanvas: !!native.gameCanvas }); return NO_RETURN; }
      if (methodName === 'clipRect') { const c = state.clip; const r = { x: (args[0] | 0) + (state.tx || 0), y: (args[1] | 0) + (state.ty || 0), w: args[2] | 0, h: args[3] | 0 }; if (c) { const x = Math.max(c.x, r.x), y = Math.max(c.y, r.y); state.clip = { x, y, w: Math.max(0, Math.min(c.x + c.w, r.x + r.w) - x), h: Math.max(0, Math.min(c.y + c.h, r.y + r.h) - y) }; } else state.clip = r; this.hooks.onGraphics?.({ operation: methodName, args, state, receiver: target, gameCanvas: !!native.gameCanvas }); return NO_RETURN; }
      if (methodName === 'getClipX') return (state.clip?.x ?? 0) - (state.tx || 0);
      if (methodName === 'getClipY') return (state.clip?.y ?? 0) - (state.ty || 0);
      if (methodName === 'getClipWidth') return state.clip?.w ?? (this.hooks.width?.() || 240);
      if (methodName === 'getClipHeight') return state.clip?.h ?? (this.hooks.height?.() || 320);
      if (['drawLine','drawRect','fillRect','drawRoundRect','fillRoundRect','drawArc','fillArc','drawString','drawSubstring','drawChar','drawChars','drawImage','drawRegion','drawRGB','fillTriangle','drawTriangle'].includes(methodName)) {
        this.hooks.onGraphics?.({ operation: methodName, args, state, receiver: target, gameCanvas: !!native.gameCanvas });
        return NO_RETURN;
      }
    }
    const dispatchClass = opcode === 0xb7 || opcode === 0xb8 ? ownerName : (target?.className || ownerName);
    const ic = this._invokeIC || (this._invokeIC = new Map());
    const key = `${dispatchClass}|${ownerName}.${methodName}${descriptor}`;
    let cached = ic.get(key);
    if (!cached || cached.kind !== 'internal' || !cached.owner.clinitRan) return SYNC_MISS;
    const m = cached.method;
    m._callCount = (m._callCount || 0) + 1;
    const jitFn = m._jitFn || (m._callCount >= 4 && !m._jitTried ? this.tryJitCompile(cached.owner, m) : null);
    if (jitFn) {
      const jl = new Array(m.code.maxLocals).fill(null);
      let js = 0;
      if (!(m.flags & 0x0008)) jl[js++] = target;
      for (let i = 0; i < args.length; i++) jl[js++] = args[i];
      const jres = jitFn(jl, this);
      if (!jres || !jres.trap) return jres === undefined ? NO_RETURN : jres;
    }
    if (depth < 24 && !m._hasAsync) {
      return this.executeSync(cached.owner, m, target, args, depth);
    }
    return SYNC_MISS;
  }

  executeSync(owner, method, receiver, args, depth) {
    if (!method.code?.code || method.code.exceptionTable?.length || depth > 24) return SYNC_MISS;
    const code = method.code.code;
    const codeLen = code.length;
    const signature = method._sig || (method._sig = parseDescriptor(method.descriptor));
    const locals = new Array(method.code.maxLocals).fill(null);
    let slot = 0;
    if (!(method.flags & 0x0008)) locals[slot++] = receiver;
    for (let i = 0; i < args.length; i++) {
      locals[slot++] = args[i];
      if (signature.args[i]?.slots === 2 && slot < locals.length) locals[slot++] = TOP;
    }
    const stack = [];
    let pc = 0, steps = 0;
    const u1 = p => code[p] ?? 0;
    const s1 = p => ((code[p] ?? 0) << 24) >> 24;
    const u2 = p => ((code[p] << 8) | code[p + 1]) >>> 0;
    const s2 = p => (((code[p] << 8) | code[p + 1]) << 16) >> 16;
    const s4 = p => (code[p] << 24) | (code[p + 1] << 16) | (code[p + 2] << 8) | code[p + 3];

    while (pc < codeLen) {
      if (++steps > 8000 || this.stopRequested) return SYNC_MISS;
      this.instructionCount++;
      const start = pc;
      const op = code[pc++];
      if (op === 0x00) continue;
      if (op === 0x01) { stack.push(null); continue; }
      if (op >= 0x02 && op <= 0x08) { stack.push(op - 3); continue; }
      if (op === 0x09 || op === 0x0a) { stack.push(op - 0x09); continue; }
      if (op >= 0x0b && op <= 0x0d) { stack.push(op - 0x0b); continue; }
      if (op === 0x0e || op === 0x0f) { stack.push(op - 0x0e); continue; }
      if (op === 0x10) { stack.push(s1(pc++)); continue; }
      if (op === 0x11) { stack.push(s2(pc)); pc += 2; continue; }
      if (op === 0x12 || op === 0x13 || op === 0x14) {
        const ix = op === 0x12 ? u1(pc) : u2(pc); pc += op === 0x12 ? 1 : 2;
        stack.push(this.resolveCp(owner, ix).value); continue;
      }
      if (op >= 0x15 && op <= 0x19) { stack.push(locals[u1(pc++)]); continue; }
      if (op >= 0x1a && op <= 0x2d) { stack.push(locals[(op - 0x1a) & 3]); continue; }
      if (op >= 0x2e && op <= 0x35) {
        const ix = stack.pop(), a = stack.pop();
        if (a == null || ix < 0 || ix >= a.length) return SYNC_MISS;
        const raw = a[ix];
        stack.push(op === 0x33 ? (typeof raw === 'boolean' ? (raw ? 1 : 0) : ((raw << 24) >> 24)) : op === 0x34 ? (typeof raw === 'string' ? raw.charCodeAt(0) : (raw & 0xffff)) : op === 0x35 ? ((raw << 16) >> 16) : raw);
        continue;
      }
      if (op >= 0x36 && op <= 0x3a) { locals[u1(pc++)] = stack.pop(); continue; }
      if (op >= 0x3b && op <= 0x4e) { locals[(op - 0x3b) & 3] = stack.pop(); continue; }
      if (op >= 0x4f && op <= 0x56) {
        const b = stack.pop(), ix = stack.pop(), a = stack.pop();
        if (a == null || ix < 0 || ix >= a.length) return SYNC_MISS;
        a[ix] = b; continue;
      }
      if (op === 0x57) { stack.pop(); continue; }
      if (op === 0x59) { stack.push(stack[stack.length - 1]); continue; }
      if (op >= 0x60 && op <= 0x83) {
        if (op === 0x74 || op === 0x76) { stack.push(-stack.pop()); continue; }
        const b = stack.pop(), a = stack.pop();
        if (op === 0x60) stack.push((a + b) | 0);
        else if (op === 0x61) stack.push(BigInt.asIntN(64, BigInt(a) + BigInt(b)));
        else if (op === 0x62 || op === 0x63) stack.push(a + b);
        else if (op === 0x64) stack.push((a - b) | 0);
        else if (op === 0x65) stack.push(BigInt.asIntN(64, BigInt(a) - BigInt(b)));
        else if (op === 0x66 || op === 0x67) stack.push(a - b);
        else if (op === 0x68) stack.push(Math.imul(a, b));
        else if (op === 0x69) stack.push(BigInt.asIntN(64, BigInt(a) * BigInt(b)));
        else if (op === 0x6a || op === 0x6b) stack.push(a * b);
        else if (op === 0x6c) { if (!b) return SYNC_MISS; stack.push((a / b) | 0); }
        else if (op === 0x6e || op === 0x6f) stack.push(a / b);
        else if (op === 0x70) { if (!b) return SYNC_MISS; stack.push((a % b) | 0); }
        else if (op === 0x78) stack.push(a << (b & 31));
        else if (op === 0x7a) stack.push(a >> (b & 31));
        else if (op === 0x7c) stack.push(a >>> (b & 31));
        else if (op === 0x7e) stack.push(a & b);
        else if (op === 0x80) stack.push(a | b);
        else if (op === 0x82) stack.push(a ^ b);
        else return SYNC_MISS;
        continue;
      }
      if (op === 0x84) { const ix = u1(pc++), c = s1(pc++); locals[ix] = (locals[ix] + c) | 0; continue; }
      if (op === 0x85) { stack.push(BigInt(stack.pop() | 0)); continue; }
      if (op === 0x86 || op === 0x87 || op === 0x8a || op === 0x8d) { stack.push(Number(stack.pop())); continue; }
      if (op === 0x8b || op === 0x8e) { stack.push(Math.trunc(Number(stack.pop()))); continue; }
      if (op === 0x91) { stack.push((stack.pop() << 24) >> 24); continue; }
      if (op === 0x92) { stack.push(stack.pop() & 0xffff); continue; }
      if (op === 0x93) { stack.push((stack.pop() << 16) >> 16); continue; }
      if (op >= 0x94 && op <= 0x98) { const b = stack.pop(), a = stack.pop(); stack.push(a > b ? 1 : (a < b ? -1 : 0)); continue; }
      if (op >= 0x99 && op <= 0x9e) { const off = s2(pc); pc += 2; const v = stack.pop() | 0; if ([v===0,v!==0,v<0,v>=0,v>0,v<=0][op-0x99]) pc = start + off; continue; }
      if (op >= 0x9f && op <= 0xa4) { const off = s2(pc); pc += 2; const b = stack.pop() | 0, a = stack.pop() | 0; if ([a===b,a!==b,a<b,a>=b,a>b,a<=b][op-0x9f]) pc = start + off; continue; }
      if (op === 0xa5 || op === 0xa6) { const off = s2(pc); pc += 2; const b = stack.pop(), a = stack.pop(); if (op===0xa5 ? a===b : a!==b) pc = start + off; continue; }
      if (op === 0xa7) { pc = start + s2(pc); continue; }
      if (op === 0xaa) {
        const pad = (4 - (pc & 3)) & 3; pc += pad;
        const def = s4(pc); pc += 4; const low = s4(pc); pc += 4; const high = s4(pc); pc += 4;
        const key = stack.pop() | 0;
        pc = (key >= low && key <= high) ? start + s4(pc + (key - low) * 4) : start + def;
        continue;
      }
      if (op === 0xab) {
        const pad = (4 - (pc & 3)) & 3; pc += pad;
        const def = s4(pc); pc += 4; const npairs = s4(pc); pc += 4;
        const key = stack.pop() | 0; let jumped = false;
        for (let i = 0; i < npairs; i++) { if (s4(pc + i * 8) === key) { pc = start + s4(pc + i * 8 + 4); jumped = true; break; } }
        if (!jumped) pc = start + def;
        continue;
      }
      if (op >= 0xac && op <= 0xb0) return stack.pop();
      if (op === 0xb1) return NO_RETURN;
      if (op >= 0xb2 && op <= 0xb5) {
        const ix = u2(pc); pc += 2;
        const ref = this.resolveCp(owner, ix);
        const rf = ref._resolvedField || (ref._resolvedField = this.resolveField(ref.owner, ref.name, ref.descriptor));
        if ((op === 0xb2 || op === 0xb3) && rf.declaringClass && !rf.declaringClass.clinitRan) return SYNC_MISS;
        const key = rf.key;
        if (op === 0xb2) { const c = midpConstant(ref.owner, ref.name); stack.push(this.staticFields.has(key) ? this.staticFields.get(key) : (c !== undefined ? c : defaultValue(ref.descriptor[0]))); }
        else if (op === 0xb3) this.staticFields.set(key, stack.pop());
        else if (op === 0xb4) { const a = stack.pop(); stack.push(a?.fields?.[key] ?? defaultValue(ref.descriptor[0])); }
        else { const b = stack.pop(), a = stack.pop(); if (!a) return SYNC_MISS; a.fields[key] = b; }
        continue;
      }
      if (op >= 0xb6 && op <= 0xb9) {
        const ix = u2(pc); pc += 2;
        const ref = this.resolveCp(owner, ix); if (op === 0xb9) pc += 2;
        const params = ref._sig || (ref._sig = parseDescriptor(ref.descriptor));
        const argc = params.args.length;
        const callArgs = new Array(argc); for (let i = argc - 1; i >= 0; i--) callArgs[i] = stack.pop();
        const target = op === 0xb8 ? null : stack.pop();
        const r = this.tryInvokeSync(ref, target, callArgs, op, depth + 1);
        if (r === SYNC_MISS) { method._hasAsync = true; return SYNC_MISS; }
        if (params.returns !== 'V' && r !== NO_RETURN) stack.push(r);
        continue;
      }
      if (op === 0xbb) {
        const ix = u2(pc); pc += 2;
        const ref = this.resolveCp(owner, ix);
        const cls = ref._cls || (ref._cls = this.classes.get(ref.name));
        if (cls && !cls.clinitRan) return SYNC_MISS;
        stack.push(this.instantiate(ref.name)); continue;
      }
      if (op === 0xbc) { pc++; const len = Number(stack.pop()); if (len < 0) return SYNC_MISS; stack.push(new Array(Math.min(len, 100000)).fill(0)); continue; }
      if (op === 0xbd) { pc += 2; const len = Number(stack.pop()); if (len < 0) return SYNC_MISS; stack.push(new Array(Math.min(len, 100000)).fill(null)); continue; }
      if (op === 0xbe) { const a = stack.pop(); if (a == null) return SYNC_MISS; stack.push(a.length); continue; }
      if (op === 0xc0) { pc += 2; continue; }
      if (op === 0xc1) { const ix = u2(pc); pc += 2; const ref = this.resolveCp(owner, ix); const a = stack.pop(); stack.push(a != null && this.isJavaAssignable(a.className, ref.name) ? 1 : 0); continue; }
      if (op === 0xc6 || op === 0xc7) { const off = s2(pc); pc += 2; const a = stack.pop(); if (op === 0xc6 ? a == null : a != null) pc = start + off; continue; }
      return SYNC_MISS;
    }
    return NO_RETURN;
  }

  tryJitCompile(owner, method) {
    if (method._jitTried) return method._jitFn || null;
    method._jitTried = true;
    const code = method.code?.code;
    if (!code || code.length > 320 || method.code?.exceptionTable?.length) return null;
    const u1 = p => code[p] ?? 0;
    const s1 = p => ((code[p] ?? 0) << 24) >> 24;
    const u2 = p => ((code[p] << 8) | code[p + 1]) >>> 0;
    const s2 = p => (((code[p] << 8) | code[p + 1]) << 16) >> 16;

    // Decode into basic-block-friendly PC cases so loops and branches work at native V8 speed
    const cases = [];
    const fieldRefs = [];
    let pc = 0;
    while (pc < code.length) {
      const start = pc;
      const op = code[pc++];
      let body = null;
      if (op === 0x00) body = '';
      else if (op === 0x01) body = 's.push(null);';
      else if (op >= 0x02 && op <= 0x08) body = `s.push(${op - 3});`;
      else if (op >= 0x0b && op <= 0x0d) body = `s.push(${op - 0x0b});`;
      else if (op === 0x10) { body = `s.push(${s1(pc++)});`; }
      else if (op === 0x11) { body = `s.push(${s2(pc)});`; pc += 2; }
      else if (op >= 0x15 && op <= 0x19 && op !== 0x16 && op !== 0x18) { body = `s.push(l[${u1(pc++)}]);`; }
      else if (op >= 0x1a && op <= 0x1d) body = `s.push(l[${op - 0x1a}]);`;
      else if (op >= 0x2a && op <= 0x2d) body = `s.push(l[${op - 0x2a}]);`;
      else if (op === 0x2e) body = 'i=s.pop();a=s.pop();if(!a||i<0||i>=a.length)return TRAP;s.push(a[i]);';
      else if (op === 0x33) body = 'i=s.pop();a=s.pop();if(!a||i<0||i>=a.length)return TRAP;v=a[i];s.push(typeof v==="boolean"?(v?1:0):((v<<24)>>24));';
      else if (op === 0x34) body = 'i=s.pop();a=s.pop();if(!a||i<0||i>=a.length)return TRAP;v=a[i];s.push(typeof v==="string"?v.charCodeAt(0):(v&0xffff));';
      else if (op === 0x35) body = 'i=s.pop();a=s.pop();if(!a||i<0||i>=a.length)return TRAP;s.push((a[i]<<16)>>16);';
      else if (op >= 0x36 && op <= 0x3a && op !== 0x37 && op !== 0x39) { body = `l[${u1(pc++)}]=s.pop();`; }
      else if (op >= 0x3b && op <= 0x3e) body = `l[${op - 0x3b}]=s.pop();`;
      else if (op === 0x4f || op === 0x54 || op === 0x55 || op === 0x56) body = 'b=s.pop();i=s.pop();a=s.pop();if(!a||i<0||i>=a.length)return TRAP;a[i]=b;';
      else if (op === 0x57) body = 's.pop();';
      else if (op === 0x59) body = 'v=s[s.length-1];s.push(v);';
      else if (op === 0x60) body = 'b=s.pop();a=s.pop();s.push((a+b)|0);';
      else if (op === 0x64) body = 'b=s.pop();a=s.pop();s.push((a-b)|0);';
      else if (op === 0x68) body = 'b=s.pop();a=s.pop();s.push(Math.imul(a,b));';
      else if (op === 0x6c) body = 'b=s.pop();a=s.pop();if(!b)return TRAP;s.push((a/b)|0);';
      else if (op === 0x70) body = 'b=s.pop();a=s.pop();if(!b)return TRAP;s.push((a%b)|0);';
      else if (op === 0x74) body = 's.push((-s.pop())|0);';
      else if (op === 0x78) body = 'b=s.pop();a=s.pop();s.push(a<<(b&31));';
      else if (op === 0x7a) body = 'b=s.pop();a=s.pop();s.push(a>>(b&31));';
      else if (op === 0x7c) body = 'b=s.pop();a=s.pop();s.push(a>>>(b&31));';
      else if (op === 0x7e) body = 'b=s.pop();a=s.pop();s.push(a&b);';
      else if (op === 0x80) body = 'b=s.pop();a=s.pop();s.push(a|b);';
      else if (op === 0x82) body = 'b=s.pop();a=s.pop();s.push(a^b);';
      else if (op === 0x84) { const ix = u1(pc++), c = s1(pc++); body = `l[${ix}]=(l[${ix}]+${c})|0;`; }
      else if (op === 0x91) body = 's.push((s.pop()<<24)>>24);';
      else if (op === 0x92) body = 's.push(s.pop()&0xffff);';
      else if (op === 0x93) body = 's.push((s.pop()<<16)>>16);';
      else if (op >= 0x99 && op <= 0x9e) {
        const tgt = start + s2(pc); pc += 2;
        const cmp = ['===0','!==0','<0','>=0','>0','<=0'][op - 0x99];
        body = `if((s.pop()|0)${cmp}){pc=${tgt};continue;}`;
      } else if (op >= 0x9f && op <= 0xa4) {
        const tgt = start + s2(pc); pc += 2;
        const cmp = ['===','!==','<','>=','>','<='][op - 0x9f];
        body = `b=s.pop()|0;a=s.pop()|0;if(a${cmp}b){pc=${tgt};continue;}`;
      } else if (op === 0xa5 || op === 0xa6) {
        const tgt = start + s2(pc); pc += 2;
        body = `b=s.pop();a=s.pop();if(a${op===0xa5?'===':'!=='}b){pc=${tgt};continue;}`;
      } else if (op === 0xa7) {
        const tgt = start + s2(pc); pc += 2;
        body = `pc=${tgt};continue;`;
      } else if (op === 0xac || op === 0xb0) {
        body = 'return s.pop();';
      } else if (op === 0xb1) {
        body = 'return undefined;';
      } else if (op === 0xb4 || op === 0xb5) {
        const ix = u2(pc); pc += 2;
        const ref = this.resolveCp(owner, ix);
        if (ref.descriptor === 'J' || ref.descriptor === 'D') return null;
        const rf = ref._resolvedField || (ref._resolvedField = this.resolveField(ref.owner, ref.name, ref.descriptor));
        const fidx = fieldRefs.length;
        fieldRefs.push(rf.key);
        if (op === 0xb4) body = `a=s.pop();s.push(a?.fields?.[fk[${fidx}]]??0);`;
        else body = `b=s.pop();a=s.pop();if(!a)return TRAP;a.fields[fk[${fidx}]]=b;`;
      } else if (op === 0xbe) {
        body = 'a=s.pop();if(!a)return TRAP;s.push(a.length);';
      } else if (op === 0xc6 || op === 0xc7) {
        const tgt = start + s2(pc); pc += 2;
        body = `a=s.pop();if(${op===0xc6?'a==null':'a!=null'}){pc=${tgt};continue;}`;
      } else {
        return null;
      }
      cases.push(`case ${start}:${body}`);
    }
    try {
      const fn = new Function('l', 'vm', 'fk', 'TRAP',
        `const s=[];let a=0,b=0,i=0,v=0,pc=0,g=0;while(true){if(++g>100000)return TRAP;switch(pc){${cases.join('')}default:return undefined;}}`
      );
      const TRAP = { trap: 1 };
      const bound = (l, vm) => fn(l, vm, fieldRefs, TRAP);
      method._jitFn = bound;
      this.jitCompiledCount = (this.jitCompiledCount || 0) + 1;
      return bound;
    } catch {
      return null;
    }
  }

  async launch(className) {
    this.aotPreload();
    this.startedAt = performance.now();
    const info = this.classes.get(className);
    if (!info) throw new VMFault(`MIDlet entry class ${className} is not present in this JAR.`, { kind: 'class-not-found' });
    this.lifecycle = 'STARTING';
    this.emit('info', `Attempting MIDlet lifecycle for ${className}.`);
    try {
      await this.runClinit(info);
      const instance = this.instantiate(className);
      this.currentMidlet = instance;
      const ctor = this.findMethod(className, '<init>', '()V');
      if (ctor) await this.execute(ctor.owner, ctor.method, instance, [], 0);
      const start = this.findMethod(className, 'startApp', '()V');
      if (!start) throw new VMFault(`MIDlet does not expose startApp()V: ${className}`, { kind: 'lifecycle' });
      this.lifecycle = 'RUNNING';
      await this.execute(start.owner, start.method, instance, [], 0);
      this.emit('ok', `startApp()V returned. ${this.instructionCount.toLocaleString()} bytecode instructions executed.`);
      return { ok: true, state: this.lifecycle, instructions: this.instructionCount, elapsed: performance.now() - this.startedAt };
    } catch (error) {
      this.lifecycle = 'STALLED';
      this.stoppedReason = error.message;
      this.emit('error', `${error.name || 'Error'}: ${error.message}`);
      return { ok: false, state: this.lifecycle, error, instructions: this.instructionCount, elapsed: performance.now() - this.startedAt };
    }
  }
  async runClinit(info) {
    if (info.clinitRan || this.initialized.has(info.name)) { info.clinitRan = true; return; }
    info.clinitRan = true;
    this.initialized.add(info.name);
    const m = info.methods.find(x => x.name === '<clinit>' && x.descriptor === '()V');
    if (m) await this.execute(info, m, null, [], 0);
  }
  constValue(index) {
    const e = this.jarConstantPoolClass?.cp?.[index];
    return e?.value ?? null;
  }
  resolveCp(owner, index) {
    if (owner._cpCache && owner._cpCache[index] !== undefined) return owner._cpCache[index];
    let cache = owner._cpResolved;
    if (cache && cache[index] !== undefined) return cache[index];
    const cp = owner.cp; const entry = cp?.[index];
    if (!entry) throw new VMFault(`Invalid constant-pool index #${index} in ${owner.name}.`);
    let out;
    if (entry.tag === 7) out = { kind: 'class', name: owner.cpUtf8(entry.index) };
    else if (entry.tag === 8) out = { kind: 'string', value: owner.cpUtf8(entry.index) };
    else if (entry.tag === 9 || entry.tag === 10 || entry.tag === 11) {
      const target = owner.cp[entry.a]; const nat = owner.cp[entry.b];
      out = { kind: entry.tag === 9 ? 'field' : 'method', owner: owner.cpUtf8(target.index), name: owner.cpUtf8(nat.a), descriptor: owner.cpUtf8(nat.b), interface: entry.tag === 11 };
    } else if (entry.tag === 3 || entry.tag === 4 || entry.tag === 5 || entry.tag === 6) {
      out = { kind: 'literal', value: entry.value };
    } else {
      throw new VMFault(`Unsupported constant-pool reference #${index} (tag ${entry.tag}) in ${owner.name}.`);
    }
    if (!cache) owner._cpResolved = cache = [];
    cache[index] = out;
    return out;
  }
  _yieldSlice() {
    if (typeof window !== 'undefined' && typeof MessageChannel !== 'undefined') {
      if (!this._yieldChannel) {
        this._yieldChannel = new MessageChannel();
        this._yieldResolvers = [];
        this._yieldChannel.port1.onmessage = () => {
          const resolvers = this._yieldResolvers.splice(0);
          for (let i = 0; i < resolvers.length; i++) resolvers[i]();
        };
      }
      return new Promise(resolve => {
        this._yieldResolvers.push(resolve);
        if (this._yieldResolvers.length === 1) this._yieldChannel.port2.postMessage(null);
      });
    }
    if (typeof setImmediate === 'function') return new Promise(resolve => setImmediate(resolve));
    return new Promise(resolve => setTimeout(resolve, 0));
  }
  async execute(owner, method, receiver, args, depth) {
    if (depth > 80) throw new VMFault(`Call depth limit reached at ${owner.name}.${method.name}${method.descriptor}.`);
    this.methodCount++;
    const methodInstructionStart=this.instructionCount;
    if (!method.code?.code) {
      if (method.flags & 0x0100) return await this.nativeCall(owner.name, method.name, method.descriptor, receiver, args);
      return defaultValue(parseDescriptor(method.descriptor).returns[0]);
    }
    method._callCount = (method._callCount || 0) + 1;
    if (method._jitFn || (method._callCount >= 4 && !method._jitTried)) {
      const jitFn = method._jitFn || this.tryJitCompile(owner, method);
      if (jitFn) {
        const sig = method._sig || (method._sig = parseDescriptor(method.descriptor));
        const jl = new Array(method.code.maxLocals).fill(null);
        let js = 0;
        if (!(method.flags & 0x0008)) jl[js++] = receiver;
        for (let i = 0; i < args.length; i++) jl[js++] = args[i];
        const jres = jitFn(jl, this);
        if (!jres || !jres.trap) return jres;
      }
    }
    const signature = method._sig || (method._sig = parseDescriptor(method.descriptor));
    const locals = new Array(method.code.maxLocals).fill(null);
    let slot = 0;
    if (!(method.flags & 0x0008)) locals[slot++] = receiver;
    for (let i = 0; i < args.length; i++) {
      locals[slot++] = args[i];
      if (signature.args[i]?.slots === 2 && slot < locals.length) locals[slot++] = TOP;
    }
    const stack = []; const stackWidths = []; const code = method.code.code; const codeLen = code.length;
    const push1 = value => { stackWidths[stack.length] = 1; stack.push(value); return value; };
    const pushWide = value => { stackWidths[stack.length] = 2; stack.push(value); return value; };
    const pushEntry = entry => { stackWidths[stack.length] = entry.width; stack.push(entry.value); };
    let pc = 0;
    const popEntry = () => { if (!stack.length) throw new VMFault(`Operand stack underflow in ${owner.name}.${method.name} at ${pc}.`); const width = stackWidths.pop() || 1; return { value: stack.pop(), width }; };
    const pop = () => { if (!stack.length) throw new VMFault(`Operand stack underflow in ${owner.name}.${method.name} at ${pc}.`); stackWidths.pop(); return stack.pop(); };
    const requireCategory1 = entry => { if (entry.width !== 1) throw new VMFault(`Invalid category-2 value for stack opcode in ${owner.name}.${method.name} at ${pc}.`); return entry; };
    const u1 = p => code[p] ?? 0;
    const s1 = p => ((code[p] ?? 0) << 24) >> 24;
    const u2 = p => ((code[p] << 8) | code[p + 1]) >>> 0;
    const s2 = p => (((code[p] << 8) | code[p + 1]) << 16) >> 16;
    const s4 = p => (code[p] << 24) | (code[p + 1] << 16) | (code[p + 2] << 8) | code[p + 3];
    const arrayAt = (arr, ix) => { if (arr == null) throw this.javaException('java/lang/NullPointerException', `Null array access in ${owner.name}.${method.name}${method.descriptor} at ${pc}.`, { pc }); if (!Number.isInteger(ix) || ix < 0 || ix >= arr.length) throw this.javaException('java/lang/ArrayIndexOutOfBoundsException', `Array index ${ix} outside length ${arr.length} in ${owner.name}.${method.name}${method.descriptor} at ${pc}.`, { pc }); return arr[ix]; };
    while (pc < codeLen) {
      this.instructionCount++;
      if (!(depth === 0 && this._inBackgroundThread) && this.instructionCount-methodInstructionStart > this.instructionLimit) throw new VMFault(`Method instruction budget (${this.instructionLimit}) exhausted in ${owner.name}.${method.name}; yielding to the inspector.`, { kind: 'instruction-budget' });
      if (this.stopRequested) { if (this.lifecycle === 'DESTROYED') return undefined; throw new VMFault('MIDlet execution was stopped because another JAR was selected.', { kind: 'cancelled' }); }
      if ((this.instructionCount & 16383) === 0) { const now = performance.now(); const budget = this.paintInProgress ? 40 : (this.sliceBudgetMs || 14); if (!this._sliceStart || now - this._sliceStart >= budget) { await this._yieldSlice(); this._sliceStart = performance.now(); } }
      const start = pc;
      try {
      const op = code[pc++]; this.opcodeCounts[op]++;
      let a,b,ix,ref,desc,params,result;
      const branch = offset => { pc = start + offset; };
      if (op === 0x00) continue;
      if (op === 0x01) { push1(null); continue; }
      if (op >= 0x02 && op <= 0x08) { push1(op - 3); continue; }
      if (op === 0x09 || op === 0x0a) { pushWide(op - 0x09); continue; }
      if (op >= 0x0b && op <= 0x0d) { push1(op - 0x0b); continue; }
      if (op === 0x0e || op === 0x0f) { pushWide(op - 0x0e); continue; }
      if (op === 0x10) { push1(s1(pc)); pc++; continue; }
      if (op === 0x11) { push1(s2(pc)); pc += 2; continue; }
      if (op === 0x12 || op === 0x13 || op === 0x14) { ix = op === 0x12 ? u1(pc) : u2(pc); pc += op === 0x12 ? 1 : 2; ref = this.resolveCp(owner, ix); if (owner.cp?.[ix]?.tag === 5 || owner.cp?.[ix]?.tag === 6) pushWide(ref.value); else push1(ref.value); continue; }
      if (op >= 0x15 && op <= 0x19) { ix = u1(pc++); if (op === 0x16 || op === 0x18) pushWide(locals[ix]); else push1(locals[ix]); continue; }
      if (op >= 0x1a && op <= 0x2d) { const value = locals[(op - 0x1a) & 3]; if ((op >= 0x1e && op <= 0x21) || (op >= 0x26 && op <= 0x29)) pushWide(value); else push1(value); continue; }
      if (op >= 0x2e && op <= 0x35) { ix = pop(); a = pop(); const raw = arrayAt(a, ix); const value = op === 0x33 ? (typeof raw === 'boolean' ? (raw ? 1 : 0) : ((raw << 24) >> 24)) : op === 0x34 ? (typeof raw === 'string' ? raw.charCodeAt(0) : (raw & 0xffff)) : op === 0x35 ? ((raw << 16) >> 16) : raw; if (op === 0x2f || op === 0x31) pushWide(value); else push1(value); continue; }
      if (op >= 0x36 && op <= 0x3a) { ix = u1(pc++); locals[ix] = pop(); continue; }
      if (op >= 0x3b && op <= 0x4e) { locals[(op - 0x3b) & 3] = pop(); continue; }
      if (op >= 0x4f && op <= 0x56) { b = pop(); ix = pop(); a = pop(); if (a == null) throw this.javaException('java/lang/NullPointerException', 'Null array store.'); if (!Number.isInteger(ix) || ix < 0 || ix >= a.length) throw this.javaException('java/lang/ArrayIndexOutOfBoundsException', `Array store index ${ix} outside length ${a.length}.`); a[ix] = b; continue; }
      if (op === 0x57) { requireCategory1(popEntry()); continue; }
      if (op === 0x58) { const top = popEntry(); if (top.width === 1) requireCategory1(popEntry()); continue; }
      if (op === 0x59) { const v1 = requireCategory1(popEntry()); pushEntry(v1); pushEntry(v1); continue; }
      if (op === 0x5a) { const v1 = requireCategory1(popEntry()), v2 = requireCategory1(popEntry()); pushEntry(v1); pushEntry(v2); pushEntry(v1); continue; }
      if (op === 0x5b) {
        const v1 = requireCategory1(popEntry()), v2 = popEntry();
        if (v2.width === 2) { pushEntry(v1); pushEntry(v2); pushEntry(v1); }
        else { const v3 = requireCategory1(popEntry()); pushEntry(v1); pushEntry(v3); pushEntry(v2); pushEntry(v1); }
        continue;
      }
      if (op === 0x5c) {
        const v1 = popEntry();
        if (v1.width === 2) { pushEntry(v1); pushEntry(v1); }
        else { const v2 = requireCategory1(popEntry()); pushEntry(v2); pushEntry(v1); pushEntry(v2); pushEntry(v1); }
        continue;
      }
      if (op === 0x5d) {
        const v1 = popEntry();
        if (v1.width === 2) { const v2 = requireCategory1(popEntry()); pushEntry(v1); pushEntry(v2); pushEntry(v1); }
        else { const v2 = requireCategory1(popEntry()), v3 = requireCategory1(popEntry()); pushEntry(v2); pushEntry(v1); pushEntry(v3); pushEntry(v2); pushEntry(v1); }
        continue;
      }
      if (op === 0x5e) {
        const v1 = popEntry(), v2 = v1.width === 2 ? null : requireCategory1(popEntry());
        const v3 = popEntry();
        if (v3.width === 2) {
          if (v1.width === 2) { pushEntry(v1); pushEntry(v3); pushEntry(v1); }
          else { pushEntry(v2); pushEntry(v1); pushEntry(v3); pushEntry(v2); pushEntry(v1); }
        } else {
          const v4 = popEntry();
          if (v1.width === 2) { requireCategory1(v3); requireCategory1(v4); pushEntry(v1); pushEntry(v4); pushEntry(v3); pushEntry(v1); }
          else { requireCategory1(v3); requireCategory1(v4); pushEntry(v2); pushEntry(v1); pushEntry(v4); pushEntry(v3); pushEntry(v2); pushEntry(v1); }
        }
        continue;
      }
      if (op === 0x5f) { const v1 = requireCategory1(popEntry()), v2 = requireCategory1(popEntry()); pushEntry(v1); pushEntry(v2); continue; }
      if (op >= 0x60 && op <= 0x73) {
        const kind = Math.floor((op - 0x60) / 4);
        const type = (op - 0x60) & 3;
        b=pop(); a=pop();
        const x=Number(a), y=Number(b);
        let res;
        if (kind === 0) res = x + y;
        else if (kind === 1) res = x - y;
        else if (kind === 2) res = x * y;
        else if (kind === 3) res = type >= 2 ? (x / y) : (y === 0 ? 0 : Math.trunc(x / y));
        else res = y === 0 ? (type >= 2 ? NaN : 0) : (x % y);
        if (type === 0) res = res | 0;
        else if (type === 2) res = Math.fround(res);
        if (type === 1 || type === 3) pushWide(res); else push1(res); continue;
      }
      if (op >= 0x74 && op <= 0x77) { a=pop(); if(op===0x75||op===0x77)pushWide(-Number(a));else push1(-Number(a)); continue; }
      if (op >= 0x78 && op <= 0x7d) {
        b=pop(); a=pop(); const shift=Number(b)&(op%2?63:31);
        const v=op===0x78?(Number(a)<<shift):op===0x79?(Number(a)*Math.pow(2,shift)):
          op===0x7a?(Number(a)>>shift):op===0x7b?Math.floor(Number(a)/Math.pow(2,shift)):
          op===0x7c?(Number(a)>>>shift):(Math.floor(Number(a)/Math.pow(2,shift))>>>0);
        if(op===0x79||op===0x7b||op===0x7d)pushWide(v);else push1(v); continue;
      }
      if (op >= 0x7e && op <= 0x83) {
        b=pop(); a=pop();
        const v=(op===0x7e||op===0x7f)?(Number(a)&Number(b)):
          (op===0x80||op===0x81)?(Number(a)|Number(b)):(Number(a)^Number(b));
        if(op===0x7f||op===0x81||op===0x83)pushWide(v);else push1(v); continue;
      }
      if (op === 0x84) { ix=u1(pc++); locals[ix]=(locals[ix]||0)+s1(pc++); continue; }
      if (op >= 0x85 && op <= 0x93) { a=pop(); const n=Number(a); const converted = op===0x88||op===0x8b||op===0x8e ? (Number.isNaN(n)?0:Math.trunc(n)) : op===0x91?((n<<24)>>24):op===0x92?(n&0xffff):op===0x93?((n<<16)>>16):n; if([0x85,0x87,0x8a,0x8c,0x8d,0x8f].includes(op))pushWide(converted);else push1(converted); continue; }
      if (op >= 0x94 && op <= 0x98) { b=pop(); a=pop(); if(op===0x95||op===0x96||op===0x97||op===0x98){const nan=Number.isNaN(Number(a))||Number.isNaN(Number(b));push1(nan?((op===0x96||op===0x98)?1:-1):(a===b?0:a>b?1:-1));}else push1(a===b?0:a>b?1:-1); continue; }
      if (op >= 0x99 && op <= 0x9e) { a=Number(pop()); const yes=[a===0,a!==0,a<0,a>=0,a>0,a<=0][op-0x99]; const off=s2(pc); pc+=2; if (yes) branch(off); continue; }
      if (op >= 0x9f && op <= 0xa4) { b=Number(pop()); a=Number(pop()); const yes=[a===b,a!==b,a<b,a>=b,a>b,a<=b][op-0x9f]; const off=s2(pc); pc+=2; if (yes) branch(off); continue; }
      if (op === 0xa5 || op === 0xa6) { b=pop(); a=pop(); const off=s2(pc); pc+=2; if ((op===0xa5)===(a===b)) branch(off); continue; }
      if (op === 0xa7) { branch(s2(pc)); continue; }
      if (op === 0xaa || op === 0xab) {
        while (pc % 4) pc++; const def=s4(pc); pc+=4; const key=Number(pop()); let off=def;
        if (op===0xaa) { const low=s4(pc), high=s4(pc+4); pc+=8; for(let i=low;i<=high;i++){const v=s4(pc);pc+=4;if(i===key)off=v;} }
        else { const n=s4(pc);pc+=4;for(let i=0;i<n;i++){const match=s4(pc),v=s4(pc+4);pc+=8;if(match===key)off=v;} }
        branch(off); continue;
      }
      if (op >= 0xac && op <= 0xb0) return pop();
      if (op === 0xb1) return NO_RETURN;
      if (op >= 0xb2 && op <= 0xb5) {
        ix=u2(pc);pc+=2;ref=this.resolveCp(owner,ix);
        const resolvedField=ref._resolvedField || (ref._resolvedField = this.resolveField(ref.owner,ref.name,ref.descriptor));
        if ((op===0xb2 || op===0xb3) && resolvedField.declaringClass && !resolvedField.declaringClass.clinitRan) {
          await this.runClinit(resolvedField.declaringClass);
        }
        const key=resolvedField.key;
        if (op===0xb2) { const constant=midpConstant(ref.owner,ref.name), fieldValue=this.staticFields.has(key)?this.staticFields.get(key):(constant!==undefined?constant:defaultValue(ref.descriptor[0])); if(ref.descriptor==='J'||ref.descriptor==='D')pushWide(fieldValue);else push1(fieldValue); }
        else if (op===0xb3) this.staticFields.set(key,pop());
        else if (op===0xb4) { a=pop(); const fieldValue=a?.fields?.[key] ?? defaultValue(ref.descriptor[0]); if(ref.descriptor==='J'||ref.descriptor==='D')pushWide(fieldValue);else push1(fieldValue); }
        else { b=pop(); a=pop(); if (!a) throw this.javaException('java/lang/NullPointerException', `Null putfield ${key}.`); a.fields[key]=b; }
        continue;
      }
      if (op >= 0xb6 && op <= 0xb9) {
        ix=u2(pc);pc+=2;ref=this.resolveCp(owner,ix); if (op===0xb9) pc+=2;
        params=ref._sig || (ref._sig = parseDescriptor(ref.descriptor));
        const argc = params.args.length;
        const callArgs=new Array(argc); for(let i=argc-1;i>=0;i--) callArgs[i]=pop();
        const target=(op===0xb8)?null:pop();
        const syncRes = this.tryInvokeSync(ref, target, callArgs, op, depth + 1);
        result = syncRes !== SYNC_MISS ? syncRes : await this.invoke(ref, target, callArgs, depth+1, op);
        if (params.returns !== 'V' && result !== NO_RETURN) { if(params.returns==='J'||params.returns==='D')pushWide(result);else push1(result); }
        continue;
      }
      if (op === 0xbb) {
        ix=u2(pc);pc+=2;ref=this.resolveCp(owner,ix);
        const createdClass=ref._cls || (ref._cls = this.classes.get(ref.name));
        if (createdClass && !createdClass.clinitRan) await this.runClinit(createdClass);
        const obj=this.instantiate(ref.name); push1(obj); continue;
      }
      if (op === 0xbc) { const atype=u1(pc++); const len=Number(pop()); if (len < 0) throw this.javaException('java/lang/NegativeArraySizeException', `Negative array length ${len}.`); push1(new Array(Math.min(len,100000)).fill(0)); continue; }
      if (op === 0xbd) { ix=u2(pc);pc+=2;ref=this.resolveCp(owner,ix); const len=Number(pop()); if (len < 0) throw this.javaException('java/lang/NegativeArraySizeException', `Negative array length ${len}.`); push1(new Array(Math.min(len,100000)).fill(null)); continue; }
      if (op === 0xbe) { a=pop(); if(a==null) throw this.javaException('java/lang/NullPointerException','arraylength on null.'); push1(a.length); continue; }
      if (op === 0xbf) { a=pop(); if (a == null) throw this.javaException('java/lang/NullPointerException', 'athrow null'); throw this.javaException(a.className || 'java/lang/Exception', a.native?.message || javaToString(a), { exceptionObject: a }); }
      if (op === 0xc0) { pc+=2; continue; }
      if (op === 0xc1) { ix=u2(pc); pc+=2; ref=this.resolveCp(owner,ix); a=pop(); push1(a!=null && this.isJavaAssignable(a.className,ref.name) ? 1 : 0); continue; }
      if (op === 0xc2 || op === 0xc3) { pop(); continue; }
      if (op === 0xc4) { const wideOp=u1(pc++); ix=u2(pc);pc+=2; if(wideOp===0x84){const inc=s2(pc);pc+=2;locals[ix]=(locals[ix]||0)+inc;} else if(wideOp>=0x15&&wideOp<=0x19){if(wideOp===0x16||wideOp===0x18)pushWide(locals[ix]);else push1(locals[ix]);} else if(wideOp>=0x36&&wideOp<=0x3a) locals[ix]=pop(); else throw new VMFault(`Unsupported wide opcode 0x${wideOp.toString(16)}.`); continue; }
      if (op === 0xc5) { ix=u2(pc); const dims=u1(pc+2);pc+=3; const lengths=[];for(let i=0;i<dims;i++)lengths.unshift(Number(pop()));if(lengths.some(n=>n<0))throw new VMFault('NegativeArraySizeException from multianewarray.',{kind:'java-exception'});const build=depth=>{const out=new Array(Math.min(lengths[depth]||0,100000));if(depth<lengths.length-1)for(let i=0;i<out.length;i++)out[i]=build(depth+1);return out;};push1(build(0));continue; }
      if (op === 0xc6 || op === 0xc7) { const off=s2(pc);pc+=2;a=pop();if((op===0xc6)===(a==null))branch(off);continue; }
      if (op === 0xc8) { branch(s4(pc)); continue; }
      throw new VMFault(`Unimplemented opcode ${OP_NAMES[op] || `0x${op.toString(16)}`} at ${owner.name}.${method.name}${method.descriptor} +${start}.`, { kind: 'opcode', opcode: op, className: owner.name, method: `${method.name}${method.descriptor}`, pc: start });
      } catch (error) {
        if (error?.kind === 'java-exception') {
          const exceptionClass = error.className || error.exceptionObject?.className || 'java/lang/Exception';
          const handler = (method.code.exceptionTable || []).find(entry =>
            start >= entry.start && start < entry.end &&
            (!entry.catchType || this.isJavaAssignable(exceptionClass, entry.catchType))
          );
          if (!handler) {
            // Keep the original bytecode location as the exception bubbles up
            // through guest methods. This makes a later catch event actionable.
            error.origin ||= { className: owner.name, method: `${method.name}${method.descriptor}`, pc: start };
          }
          if (handler) {
            stack.length = 0;
            stackWidths.length = 0;
            const exceptionObject = error.exceptionObject || this.makeNativeObject(exceptionClass);
            push1(exceptionObject);
            pc = handler.handler;
            const origin = error.origin ? `${error.origin.className}.${error.origin.method} +${error.origin.pc}` : 'native/host call';
            const notice = `${exceptionClass}|${origin}|${owner.name}.${method.name}${method.descriptor}|${handler.handler}`;
            this.caughtExceptionCounts.set(notice, (this.caughtExceptionCounts.get(notice) || 0) + 1);
            if (!this.caughtExceptionNotices.has(notice)) {
              this.caughtExceptionNotices.add(notice);
              this.emit('info', `Caught ${exceptionClass.replaceAll('/', '.')} from ${origin} in ${owner.name}.${method.name}${method.descriptor} (handler ${handler.handler}).`);
            }
            continue;
          }
        }
        throw error;
      }
    }
    return NO_RETURN;
  }
  async invoke(ref, target, args, depth, opcode) {
    const ownerName = ref.owner; const methodName = ref.name; const descriptor = ref.descriptor;
    const dispatchClass = opcode === 0xb7 || opcode === 0xb8 ? ownerName : (target?.className || ownerName);
    const ic = this._invokeIC || (this._invokeIC = new Map());
    const key = `${dispatchClass}|${ownerName}.${methodName}${descriptor}`;
    let cached = ic.get(key);
    if (!cached) {
      const internal = this.findMethod(dispatchClass, methodName, descriptor);
      if (internal) {
        cached = { kind: 'internal', owner: internal.owner, method: internal.method };
      } else {
        let resolvedApi = null;
        let ancestor = this.classes.get(dispatchClass || ownerName);
        let guard = 0;
        while (ancestor && guard++ < 48) {
          const parentName = ancestor.superName;
          if (!parentName) break;
          if (this.isKnownApi(parentName, methodName)) { resolvedApi = parentName; break; }
          ancestor = this.classes.get(parentName);
        }
        if (!resolvedApi && this.isKnownApi(ownerName, methodName)) resolvedApi = ownerName;
        if (!resolvedApi) {
          this.apiHit(ownerName, methodName, descriptor);
          throw new VMFault(`Unimplemented API ${ownerName}.${methodName}${descriptor}.`, { kind: 'api', api: `${ownerName}.${methodName}${descriptor}` });
        }
        cached = { kind: 'native', owner: resolvedApi };
      }
      ic.set(key, cached);
    }
    if (cached.kind === 'internal') {
      if (!cached.owner.clinitRan) await this.runClinit(cached.owner);
      return await this.execute(cached.owner, cached.method, target, args, depth);
    }
    this.apiHit(cached.owner, methodName, descriptor);
    return await this.nativeCall(cached.owner, methodName, descriptor, target, args);
  }
  async nativeCall(owner, name, descriptor, receiver, args) {
    const ret = parseDescriptor(descriptor).returns;
    const value = v => v === undefined ? defaultValue(ret[0]) : v;
    const native = receiver && (typeof receiver === 'object' || typeof receiver === 'function')
      ? (receiver.native || (receiver.native = Object.create(null)))
      : null;
    const arg = i => args[i];
    const noReturn = NO_RETURN;
    const make = className => this.makeNativeObject(className);
    const emitGraphics = () => this.hooks.onGraphics?.({ operation: name, args, state: native?.state || {}, receiver, gameCanvas: !!native?.gameCanvas });

    if (!owner.startsWith('java/') && owner !== 'javax/microedition/lcdui/Graphics') {
      const tubolResult = await handleTubOLApi(this, owner, name, descriptor, receiver, args, noReturn);
      if (tubolResult.handled) return tubolResult.value;
    }

    if (owner !== 'java/lang/Object' && ['getClass','toString','hashCode','equals','wait','notify','notifyAll'].includes(name)
      && (owner.startsWith('javax/microedition/') || owner.startsWith('com/nokia/'))) {
      return await this.nativeCall('java/lang/Object', name, descriptor, receiver, args);
    }
    if (owner === 'java/lang/Object') {
      if (name === 'getClass') { const type = this.makeNativeObject('java/lang/Class'); type.native.representedClass = typeof receiver === 'string' ? 'java/lang/String' : (receiver?.className || 'java/lang/Object'); return type; }
      if (name === 'toString') {
        // ldc string constants are represented as native JS strings in the
        // compact VM heap model. A virtual call can still resolve to
        // Object.toString(), so preserve the Java String value here instead
        // of formatting the primitive as java/lang/Object@0.
        if (typeof receiver === 'string') return receiver;
        if (receiver?.className === 'java/lang/String' || receiver?.className?.endsWith('/String')) return javaToString(receiver);
        return `${receiver?.className || 'java/lang/Object'}@${receiver?.id || 0}`;
      }
      if (name === 'hashCode') return receiver?.id || 0;
      if (name === 'equals') return javaObjectEquals(receiver, arg(0)) ? 1 : 0;
      if (name === 'wait') {
        if (!receiver) throw this.javaException('java/lang/NullPointerException', 'Object.wait() called on null.');
        // MIDlets use wait/notify to hand work between their game and asset
        // loader threads. A no-op wait makes those loops spin and starves the
        // cooperative browser scheduler, so keep a per-object waiter queue and
        // resume on notify/notifyAll (or the supplied timeout).
        const state = receiver.native || (receiver.native = Object.create(null));
        const waiters = state.__monitorWaiters ||= [];
        const timeout = args.length ? Math.max(0, Number(arg(0)) || 0) : 0;
        await new Promise(resolve => {
          let settled = false;
          let timer = null;
          const finish = () => {
            if (settled) return;
            settled = true;
            if (timer !== null) clearTimeout(timer);
            const index = waiters.indexOf(wake);
            if (index >= 0) waiters.splice(index, 1);
            resolve();
          };
          const wake = () => finish();
          waiters.push(wake);
          if (timeout > 0) timer = setTimeout(finish, Math.min(timeout, 0x7fffffff));
        });
        return noReturn;
      }
      if (name === 'notify' || name === 'notifyAll') {
        const waiters = receiver?.native?.__monitorWaiters;
        if (waiters?.length) {
          const ready = name === 'notifyAll' ? waiters.splice(0) : [waiters.shift()];
          for (const wake of ready) wake?.();
        }
        return noReturn;
      }
      return noReturn;
    }
    if (owner === 'java/lang/String' || receiver === '' || typeof receiver === 'string') {
      const str = typeof receiver === 'string' ? receiver : (receiver?.className === 'java/lang/String' ? javaToString(receiver) : javaToString(arg(0) ?? receiver ?? ''));
      if (name === '<init>') { if(receiver?.native) { const text = descriptor === '([BII)V' ? decodeJavaBytes(arg(0), arg(1), arg(2)) : descriptor === '([B)V' ? decodeJavaBytes(arg(0)) : javaToString(arg(0) ?? ''); receiver.native.string=text; receiver.native.text=text; } return noReturn; }
      const methods = {
        length:()=>str.length, isEmpty:()=>str.length===0, charAt:()=>str.charCodeAt(arg(0)||0),
        substring:()=>str.slice(arg(0)||0,args.length>1?arg(1):undefined),
        equals:()=>str===javaToString(arg(0)), equalsIgnoreCase:()=>str.toLowerCase()===javaToString(arg(0)).toLowerCase(),
        compareTo:()=>str===javaToString(arg(0))?0:(str<javaToString(arg(0))?-1:1), indexOf:()=>str.indexOf(javaToString(arg(0))),
        lastIndexOf:()=>str.lastIndexOf(javaToString(arg(0))), startsWith:()=>str.startsWith(javaToString(arg(0))),
        endsWith:()=>str.endsWith(javaToString(arg(0))), toLowerCase:()=>str.toLowerCase(), toUpperCase:()=>str.toUpperCase(),
        trim:()=>str.trim(), concat:()=>str+javaToString(arg(0)), toString:()=>str,
        hashCode:()=>[...str].reduce((h,c)=>(31*h+c.charCodeAt(0))|0,0),
        getBytes:()=>new TextEncoder().encode(str), regionMatches:()=>str.slice(arg(1),arg(1)+String(arg(3)).length).toLowerCase()===String(arg(3)).toLowerCase()
      };
      // Only dispatch methods explicitly implemented above. A plain object
      // inherits Object.prototype.valueOf/constructor, which previously made
      // String.valueOf(long) return the method table object itself.
      if (Object.prototype.hasOwnProperty.call(methods, name)) return methods[name]();
      if (name === 'valueOf') return javaToString(arg(0));
      return value();
    }
    if (owner === 'java/lang/StringBuffer' || owner === 'java/lang/StringBuilder') {
      if (name === '<init>') { native.text = args.length ? javaToString(arg(0)) : ''; return noReturn; }
      if (name === 'append') {
        const valueText = descriptor === '(C)Ljava/lang/StringBuffer;' ? String.fromCharCode(Number(arg(0)) & 0xffff)
          : descriptor === '(Z)Ljava/lang/StringBuffer;' ? (arg(0) ? 'true' : 'false')
          : descriptor === '([C)Ljava/lang/StringBuffer;' ? String.fromCharCode(...Array.from(arg(0) || []))
          : javaToString(arg(0));
        native.text = (native.text || '') + valueText;
        return receiver;
      }
      if (name === 'toString') return native.text || '';
      if (name === 'length') return (native.text || '').length;
      if (name === 'setLength') { native.text = (native.text||'').slice(0,arg(0)); return noReturn; }
      if (name === 'charAt') return (native.text||'').charCodeAt(arg(0)||0);
      if (name === 'delete') { native.text = (native.text||'').slice(0,arg(0))+(native.text||'').slice(arg(1)); return receiver; }
      if (name === 'insert') { native.text = (native.text||'').slice(0,arg(0))+javaToString(arg(1))+(native.text||'').slice(arg(0)); return receiver; }
      return value();
    }
    if (owner === 'java/lang/Class') {
      if (name === 'forName') {
        const className = javaToString(arg(0)).replaceAll('.', '/');
        if (!this.classes.has(className) && !this.isKnownApi(className, '<clinit>')) {
          throw this.javaException('java/lang/ClassNotFoundException', className.replaceAll('/', '.'));
        }
        const type = make(owner); type.native.representedClass = className; type.native.available = true; return type;
      }
      if (name === 'getName') return String(native?.representedClass || 'java/lang/Object').replaceAll('/', '.');
      if (name === 'getResourceAsStream') {
        const path = javaToString(arg(0));
        const represented = native?.representedClass || 'java/lang/Object';
        const packagePath = represented.includes('/') ? represented.slice(0, represented.lastIndexOf('/') + 1) : '';
        const normalized = path.startsWith('/') ? path.slice(1) : `${packagePath}${path}`;
        const bytes = this.hooks.loadResourceBytes?.(normalized) || this.hooks.loadResourceBytes?.(path.replace(/^\/+/, ''));
        if (!bytes) return null;
        const input = make('java/io/ByteArrayInputStream'); input.native.bytes = byteView(bytes); input.native.position = 0; input.native.mark = 0; return input;
      }
      if (name === 'toString') return String(native?.representedClass || 'java/lang/Object').replaceAll('/', '.');
      return value();
    }
    if (owner.startsWith('java/io/')) {
      const bytes = value => byteView(value);
      const readUnsigned = (stream, count) => {
        let result = 0n;
        for (let i = 0; i < count; i++) { const next = streamReadByte(stream); if (next < 0) return null; result = (result << 8n) | BigInt(next); }
        return result;
      };
      const readByte = () => streamReadByte(receiver);
      const readMany = (target, offset = 0, length = target?.length || 0) => streamReadInto(receiver, target, offset, length);
      if (owner === 'java/io/ByteArrayInputStream') {
        if (name === '<init>') { native.bytes = bytes(arg(0)); native.position = 0; native.mark = 0; return noReturn; }
        if (name === 'read') return args.length ? readMany(arg(0), arg(1) || 0, args.length > 2 ? arg(2) : (arg(0)?.length || 0)) : readByte();
        if (name === 'available') return streamAvailable(receiver);
        if (name === 'skip') return streamSkip(receiver, arg(0));
        if (name === 'mark') { native.mark = native.position || 0; return noReturn; }
        if (name === 'reset') { native.position = native.mark || 0; return noReturn; }
        if (name === 'markSupported') return 1;
        if (name === 'close') return noReturn;
      }
      if (owner === 'java/io/DataInputStream') {
        if (name === '<init>') { native.input = arg(0) || null; return noReturn; }
        if (name === 'read') return args.length ? readMany(arg(0), arg(1) || 0, args.length > 2 ? arg(2) : (arg(0)?.length || 0)) : readByte();
        if (name === 'available') return streamAvailable(receiver);
        if (name === 'skip') return streamSkip(receiver, arg(0));
        if (name === 'skipBytes') return streamSkip(receiver, arg(0));
        if (name === 'mark') { const state = streamState(receiver); if (state) state.mark = state.position || 0; return noReturn; }
        if (name === 'reset') { const state = streamState(receiver); if (state) state.position = state.mark || 0; return noReturn; }
        if (name === 'markSupported') return 1;
        if (name === 'readBoolean') { const v = readByte(); if (v < 0) throw this.javaException('java/io/EOFException', 'End of stream while reading boolean.'); return v ? 1 : 0; }
        if (name === 'readByte') { const v = readByte(); if (v < 0) throw this.javaException('java/io/EOFException', 'End of stream while reading byte.'); return (v << 24) >> 24; }
        if (name === 'readUnsignedByte') { const v = readByte(); if (v < 0) throw this.javaException('java/io/EOFException', 'End of stream while reading unsigned byte.'); return v; }
        if (name === 'readShort') { const v = readUnsigned(receiver, 2); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading short.'); return ((Number(v) << 16) >> 16); }
        if (name === 'readUnsignedShort') { const v = readUnsigned(receiver, 2); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading unsigned short.'); return Number(v); }
        if (name === 'readChar') { const v = readUnsigned(receiver, 2); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading char.'); return Number(v); }
        if (name === 'readInt') { const v = readUnsigned(receiver, 4); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading int.'); return Number(BigInt.asIntN(32, v)); }
        if (name === 'readLong') { const v = readUnsigned(receiver, 8); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading long.'); return BigInt.asIntN(64, v); }
        if (name === 'readFloat') { const v = readUnsigned(receiver, 4); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading float.'); const b = new ArrayBuffer(4); new DataView(b).setUint32(0, Number(v)); return new DataView(b).getFloat32(0); }
        if (name === 'readDouble') { const v = readUnsigned(receiver, 8); if (v == null) throw this.javaException('java/io/EOFException', 'End of stream while reading double.'); const b = new ArrayBuffer(8); new DataView(b).setBigUint64(0, v); return new DataView(b).getFloat64(0); }
        if (name === 'readUTF') { const size = readUnsigned(receiver, 2); if (size == null) throw this.javaException('java/io/EOFException', 'End of stream while reading UTF length.'); const payload = new Uint8Array(Number(size)); const count = streamReadInto(receiver, payload, 0, payload.length); if (count < 0 || count !== payload.length) throw this.javaException('java/io/EOFException', 'Truncated modified UTF-8 string.'); return decodeModifiedUtf8(payload); }
      }
      if (owner === 'java/io/ByteArrayOutputStream') {
        if (name === '<init>') { native.buffer = []; return noReturn; }
        if (name === 'write') {
          if (args.length === 1) streamWriteBytes(receiver, Uint8Array.of(arg(0) & 255));
          else streamWriteBytes(receiver, bytes(arg(0)).subarray(Math.max(0,arg(1)|0), Math.max(0,(arg(1)|0)+(arg(2)|0))));
          return noReturn;
        }
        if (name === 'toByteArray') return Uint8Array.from(native.buffer || []);
        if (name === 'size') return native.buffer?.length || 0;
        if (name === 'reset') { native.buffer = []; return noReturn; }
        if (name === 'close' || name === 'flush') return noReturn;
      }
      if (owner === 'java/io/DataOutputStream') {
        if (name === '<init>') { native.output = arg(0) || null; return noReturn; }
        if (name === 'write') {
          if (args.length === 1) streamWriteBytes(receiver, Uint8Array.of(arg(0) & 255));
          else streamWriteBytes(receiver, bytes(arg(0)).subarray(Math.max(0,arg(1)|0), Math.max(0,(arg(1)|0)+(arg(2)|0))));
          return noReturn;
        }
        if (name === 'writeByte') { streamWriteBytes(receiver, Uint8Array.of(arg(0) & 255)); return noReturn; }
        if (name === 'writeShort') { const v=arg(0)|0; streamWriteBytes(receiver, Uint8Array.of((v>>>8)&255,v&255)); return noReturn; }
        if (name === 'writeInt') { const v=arg(0)|0; streamWriteBytes(receiver, Uint8Array.of(v>>>24,(v>>>16)&255,(v>>>8)&255,v&255)); return noReturn; }
        if (name === 'writeUTF') { const str=javaToString(arg(0)); const enc=[]; for(const ch of str){const c=ch.charCodeAt(0);if(c===0)enc.push(0xc0,0x80);else if(c<=0x7f)enc.push(c);else if(c<=0x7ff)enc.push(0xc0|(c>>6),0x80|(c&63));else enc.push(0xe0|(c>>12),0x80|((c>>6)&63),0x80|(c&63));} streamWriteBytes(receiver,Uint8Array.of((enc.length>>>8)&255,enc.length&255,...enc)); return noReturn; }
        if (name === 'flush' || name === 'close') return noReturn;
      }
      if (owner === 'java/io/InputStream') {
        if (name === 'read') return args.length ? readMany(arg(0), arg(1) || 0, args.length > 2 ? arg(2) : (arg(0)?.length || 0)) : readByte();
        if (name === 'available') return streamAvailable(receiver);
        if (name === 'skip') return streamSkip(receiver, arg(0));
        if (name === 'mark') { const state=streamState(receiver); if(state)state.mark=state.position||0; return noReturn; }
        if (name === 'reset') { const state=streamState(receiver); if(state)state.position=state.mark||0; return noReturn; }
        if (name === 'markSupported') return 1;
        if (name === 'close') return noReturn;
      }
      if (owner === 'java/io/OutputStream') {
        if (name === 'write') { if(args.length===1)streamWriteBytes(receiver,Uint8Array.of(arg(0)&255));else streamWriteBytes(receiver,bytes(arg(0)).subarray(Math.max(0,arg(1)|0),Math.max(0,(arg(1)|0)+(arg(2)|0))));return noReturn; }
        if (name === 'flush' || name === 'close') return noReturn;
      }
      if (owner === 'java/io/PrintStream') {
        if (name === 'println' || name === 'print') { this.emit('info', javaToString(arg(0))); return noReturn; }
      }
      if (name === 'close' || name === 'flush') return noReturn;
      return value();
    }
    if (owner === 'java/lang/Throwable' || owner === 'java/lang/Exception' || owner === 'java/lang/RuntimeException') {
      if (name === 'getMessage' || name === 'getLocalizedMessage') return native?.message || '';
      if (name === 'toString') return `${receiver?.className?.replaceAll('/', '.') || 'java.lang.Throwable'}${native?.message ? `: ${native.message}` : ''}`;
      if (name === 'fillInStackTrace') return receiver;
      if (name === 'printStackTrace') { this.emit('warn', `${receiver?.className || 'java/lang/Throwable'}: ${native?.message || ''}`); return noReturn; }
    }
    if (owner === 'java/lang/Runtime') {
      if (name === 'getRuntime') { this.runtimeSingleton ||= this.makeNativeObject('java/lang/Runtime'); return this.runtimeSingleton; }
      if (name === 'freeMemory') return 8 * 1024 * 1024;
      if (name === 'totalMemory') return 16 * 1024 * 1024;
      if (name === 'maxMemory') return 32 * 1024 * 1024;
      if (name === 'gc' || name === 'runFinalization' || name === 'exit') return noReturn;
      return value();
    }
    if (owner === 'java/lang/System') {
      if(name==='currentTimeMillis') return Date.now();
      if(name==='nanoTime') return Math.floor(performance.now()*1e6);
      if(name==='identityHashCode') return arg(0)?.id||0;
      if(name==='getProperty') {
        // System.getProperty has a reference return type. Returning NO_RETURN
        // here leaves the caller's operand stack one item short (JBenchmark 2
        // reaches this in stopbenchmark while constructing its results Form).
        // Keep the profile properties consistent with the imported MIDlet JAD.
        const key=javaToString(arg(0));
        const properties={
          'microedition.configuration':this.jar?.manifest?.['microedition-configuration']||'CLDC-1.0',
          'microedition.profiles':this.jar?.manifest?.['microedition-profile']||'MIDP-2.0',
          'microedition.platform':this.hooks.platformProperties?.['microedition.platform'] || 'JaBAI Webmulator',
          'com.nokia.mid.ui.version':'1.1',
          'microedition.encoding':'ISO8859_1',
          'microedition.locale':'en-US'
        };
        const property=Object.prototype.hasOwnProperty.call(properties,key)?properties[key]:null;
        return property;
      }
      if(name==='arraycopy') { const src=arg(0),si=arg(1)|0,dst=arg(2),di=arg(3)|0,len=arg(4)|0; if(src&&dst) for(let i=0;i<len;i++)dst[di+i]=src[si+i]; return noReturn; }
      if(name==='gc'||name==='runFinalization') return noReturn;
      return value();
    }
    if (owner === 'java/lang/Math') {
      const m={abs:Math.abs,min:Math.min,max:Math.max,sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,atan2:Math.atan2,floor:Math.floor,ceil:Math.ceil,round:Math.round,pow:Math.pow,random:Math.random,log:Math.log,exp:Math.exp,asin:Math.asin,acos:Math.acos,atan:Math.atan,toDegrees:x=>x*180/Math.PI,toRadians:x=>x*Math.PI/180};
      return m[name]?.(...args) ?? value();
    }
    if (['java/lang/Integer','java/lang/Long','java/lang/Float','java/lang/Double','java/lang/Boolean','java/lang/Character','java/lang/Number'].includes(owner)) {
      if (owner === 'java/lang/Float' && name === 'intBitsToFloat') { const bits = Number(arg(0)) >>> 0; const b = new ArrayBuffer(4); new DataView(b).setUint32(0, bits); return new DataView(b).getFloat32(0); }
      if (owner === 'java/lang/Float' && name === 'floatToIntBits') { const b = new ArrayBuffer(4); new DataView(b).setFloat32(0, Number(arg(0))); return new DataView(b).getUint32(0); }
      if(name==='parseInt'||name==='parseLong') return parseInt(arg(0),arg(1)||10);
      if(name==='parseFloat'||name==='parseDouble') return parseFloat(arg(0));
      if(name==='toString' && args.length===1 && !receiver) return javaToString(arg(0));
      if(name==='valueOf' && !receiver) { const wrapped=this.makeNativeObject(owner); wrapped.native.value=arg(0); return wrapped; }
      if(name==='<init>') { native.value=arg(0); return noReturn; }
      if(name==='toString') return String(native?.value ?? '0');
      if(name==='intValue'||name==='longValue'||name==='floatValue'||name==='doubleValue') return Number(native?.value ?? receiver ?? 0);
      if(name==='booleanValue') return native?.value ? 1 : 0;
      if(name==='charValue') return Number(native?.value ?? 0);
      if(name==='bitCount') return (arg(0)>>>0).toString(2).replace(/0/g,'').length;
      if(name==='compare') return arg(0)===arg(1)?0:(arg(0)<arg(1)?-1:1);
      if(name==='hashCode') return Number(native?.value ?? 0)|0;
      if(name==='equals') return javaObjectEquals(receiver, arg(0)) ? 1 : 0;
      return value();
    }
    if (owner === 'java/util/Random') {
      const seedRandom = seed => { native.seed = (BigInt(Math.trunc(Number(seed) || 0)) ^ 0x5deece66dn) & ((1n << 48n) - 1n); };
      const nextBits = bits => { native.seed = (native.seed * 0x5deece66dn + 0xbn) & ((1n << 48n) - 1n); return Number(native.seed >> BigInt(48 - bits)); };
      if(name==='<init>' || name==='setSeed') { seedRandom(arg(0) ?? Date.now()); return noReturn; }
      if(native.seed === undefined) seedRandom(Date.now());
      if(name==='nextInt') {
        if (!args.length) return nextBits(32) | 0;
        const bound = Number(arg(0)) | 0;
        if (bound <= 0) throw new VMFault('IllegalArgumentException: bound must be positive.', {kind:'java-exception'});
        if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(nextBits(31))) >> 31n);
        let bits, result; do { bits = nextBits(31); result = bits % bound; } while ((bits - result + (bound - 1)) > 0x7fffffff);
        return result;
      }
      if(name==='nextBoolean')return nextBits(1);
      if(name==='nextFloat')return nextBits(24) / 0x1000000;
      if(name==='nextDouble')return (nextBits(26) * 0x8000000 + nextBits(27)) / 0x20000000000000;
      if(name==='nextLong')return (BigInt(nextBits(32) | 0) << 32n) + BigInt(nextBits(32) | 0);
      return value();
    }
    if (owner === 'java/lang/Thread') {
      if(name==='<init>') { native.runnable = arg(0) || null; native.started = false; return noReturn; }
      if(name==='currentThread') return receiver || this.makeNativeObject(owner);
      if(name==='sleep') {const ms=Math.max(0,Math.min(2000,Number(arg(0)||0)));if(ms>0||(performance.now()-(this._sliceStart||0)>=12)){await new Promise(resolve=>setTimeout(resolve,ms));this._sliceStart=performance.now();}return noReturn;}
      if(name==='yield') {if(performance.now()-(this._sliceStart||0)>=12){await new Promise(resolve=>setTimeout(resolve,0));this._sliceStart=performance.now();}return noReturn;}
      if(name==='join'||name==='interrupt') return noReturn;
      if(name==='start') {
        if (native.started) return noReturn;
        native.started = true; native.alive = true;
        const runnable = native.runnable || receiver;
        const schedule = this.hooks.scheduleRunnable;
        if (typeof schedule === 'function') {
          this.emit('info','Thread.start() queued a cooperative MIDlet task.');
          schedule(async () => {
            try {
              this._inBackgroundThread = (this._inBackgroundThread || 0) + 1; const ran = await this.runGuestMethod(runnable,'run','()V'); this._inBackgroundThread = Math.max(0, this._inBackgroundThread - 1); if (!ran) this.emit('warn',`No run() method found for ${runnable?.className || 'thread'}.`);
              else this.emit('info',`Thread task completed for ${runnable?.className || 'Runnable'}.`);
            } catch (error) { this.emit('error',`Background task stopped: ${error.message}`); }
            finally { native.alive=false; }
          });
        } else this.emit('warn','Thread.start() is not scheduled in this non-browser test harness.');
        return noReturn;
      }
      if(name==='isAlive') return native.alive ? 1 : 0;
      if(name==='setPriority'||name==='setDaemon') return noReturn;
      if(name==='getPriority') return 5;
      return value();
    }
    if (owner === 'java/util/Vector' || owner === 'java/util/Stack') {
      native.items ||= [];
      if(name==='<init>') return noReturn;
      if(name==='addElement'||name==='push') { native.items.push(arg(0)); return noReturn; }
      if(name==='elementAt'||name==='peek') return native.items[arg(0)|0] ?? null;
      if(name==='firstElement') return native.items[0] ?? null;
      if(name==='lastElement') return native.items.at(-1) ?? null;
      if(name==='size') return native.items.length;
      if(name==='isEmpty') return native.items.length ? 0 : 1;
      if(name==='removeElement') { const i=native.items.findIndex(item=>javaObjectEquals(item,arg(0))); if(i>=0)native.items.splice(i,1); return i>=0?1:0; }
      if(name==='removeElementAt'||name==='pop') return native.items.splice(name==='pop'?native.items.length-1:(arg(0)|0),1)[0] ?? null;
      if(name==='setElementAt') { native.items[arg(1)|0]=arg(0); return noReturn; }
      if(name==='insertElementAt') { native.items.splice(arg(1)|0,0,arg(0)); return noReturn; }
      if(name==='removeAllElements'||name==='clear') { native.items.length=0; return noReturn; }
      if(name==='contains') return native.items.some(item=>javaObjectEquals(item,arg(0)))?1:0;
      if(name==='indexOf') return native.items.findIndex(item=>javaObjectEquals(item,arg(0)));
      if(name==='elements') { const e=make('java/util/Enumeration'); e.native.items=native.items; e.native.index=0; return e; }
      return value();
    }
    if (owner === 'java/util/Enumeration') {
      if(name==='hasMoreElements') return (native.index||0)<(native.items||[]).length?1:0;
      if(name==='nextElement') return native.items?.[native.index++] ?? null;
      return value();
    }
    if (owner === 'java/util/Hashtable') {
      native.map ||= new Map();
      if(name==='put') { const old=native.map.get(arg(0))??null; native.map.set(arg(0),arg(1)); return old; }
      if(name==='get') return native.map.get(arg(0))??null;
      if(name==='remove') { const old=native.map.get(arg(0))??null; native.map.delete(arg(0)); return old; }
      if(name==='containsKey') return native.map.has(arg(0))?1:0;
      if(name==='contains') return [...native.map.values()].includes(arg(0))?1:0;
      if(name==='size') return native.map.size;
      if(name==='isEmpty') return native.map.size?0:1;
      if(name==='clear') { native.map.clear(); return noReturn; }
      if(name==='keys'||name==='elements') { const e=make('java/util/Enumeration'); e.native.items=[...(name==='keys'?native.map.keys():native.map.values())]; e.native.index=0; return e; }
      return value();
    }
    if (owner === 'java/lang/Short' || owner === 'java/lang/Byte') {
      if (name === '<init>') { native.value = owner.endsWith('/Short') ? ((arg(0) << 16) >> 16) : ((arg(0) << 24) >> 24); return noReturn; }
      if (name === 'shortValue') return (native?.value || 0) << 16 >> 16;
      if (name === 'byteValue') return (native?.value || 0) << 24 >> 24;
      if (name === 'intValue' || name === 'longValue' || name === 'floatValue' || name === 'doubleValue') return Number(native?.value || 0);
      if (name === 'toString') return String(args.length ? arg(0) : (native?.value || 0));
      if (name === 'parseShort' || name === 'parseByte') { const v = parseInt(javaToString(arg(0)), arg(1) || 10); if (Number.isNaN(v)) throw this.javaException('java/lang/NumberFormatException', javaToString(arg(0))); return v; }
      if (name === 'valueOf') { const o = make(owner); o.native.value = typeof arg(0) === 'string' ? parseInt(arg(0), arg(1) || 10) : (arg(0) | 0); return o; }
      return value();
    }
    if (owner === 'java/io/InputStreamReader') {
      if (name === '<init>') { native.stream = arg(0); return noReturn; }
      if (name === 'read') {
        const s = native.stream;
        if (!s) return -1;
        if (args.length === 0) return await this.nativeCall(s.className || 'java/io/InputStream', 'read', '()I', s, []);
        const buf = arg(0), off = arg(1) | 0, len = arg(2) | 0;
        let readCount = 0;
        for (let i = 0; i < len; i++) {
          const b = await this.nativeCall(s.className || 'java/io/InputStream', 'read', '()I', s, []);
          if (b < 0) break;
          if (buf) buf[off + i] = b & 0xff;
          readCount++;
        }
        return readCount === 0 && len > 0 ? -1 : readCount;
      }
      if (name === 'ready') return 1;
      if (name === 'close') { if (native.stream) await this.nativeCall(native.stream.className || 'java/io/InputStream', 'close', '()V', native.stream, []); return noReturn; }
      return value();
    }
    if (owner === 'java/io/DataInput') {
      return await this.nativeCall('java/io/DataInputStream', name, descriptor, receiver, args);
    }
    if (owner === 'java/util/TimerTask') {
      if (name === '<init>') { native.cancelled = false; native.lastRun = 0; return noReturn; }
      if (name === 'cancel') { const was = !native.cancelled; native.cancelled = true; if (native._tid) { clearTimeout(native._tid); clearInterval(native._tid); native._tid = 0; } return was ? 1 : 0; }
      if (name === 'scheduledExecutionTime') return native.lastRun || Date.now();
      return value();
    }
    if (owner === 'java/util/Timer') {
      if (name === '<init>') { native.cancelled = false; native.tasks = []; return noReturn; }
      if (name === 'cancel') {
        native.cancelled = true;
        for (const t of native.tasks || []) {
          if (t?.native) { t.native.cancelled = true; if (t.native._tid) { clearTimeout(t.native._tid); clearInterval(t.native._tid); t.native._tid = 0; } }
        }
        return noReturn;
      }
      if (name === 'purge') return 0;
      if (name === 'schedule' || name === 'scheduleAtFixedRate') {
        const task = arg(0);
        if (!task || native.cancelled) return noReturn;
        const delayArg = arg(1);
        const delayMs = Math.max(0, typeof delayArg === 'object' ? ((delayArg?.native?.time ?? Date.now()) - Date.now()) : Number(delayArg || 0));
        const periodMs = args.length >= 3 ? Math.max(10, Number(arg(2) || 0)) : 0;
        native.tasks ||= [];
        native.tasks.push(task);
        const runTask = () => {
          if (this.stopRequested || native.cancelled || task.native?.cancelled) {
            if (task.native?._tid) { clearTimeout(task.native._tid); clearInterval(task.native._tid); task.native._tid = 0; }
            return;
          }
          task.native.lastRun = Date.now();
          const schedule = this.hooks.scheduleRunnable || (cb => setTimeout(cb, 0));
          schedule(async () => {
            if (this.stopRequested || native.cancelled || task.native?.cancelled) return;
            await this.runGuestMethod(task, 'run', '()V', []);
          });
        };
        if (periodMs > 0) {
          task.native._tid = setInterval(runTask, Math.max(16, periodMs));
          if (delayMs <= 16) runTask();
        } else if (delayMs <= 4) {
          runTask();
        } else {
          task.native._tid = setTimeout(runTask, Math.min(delayMs, 5000));
        }
        return noReturn;
      }
      return value();
    }
    if (owner === 'java/util/TimeZone') {
      if (name === 'getDefault' || name === 'getTimeZone') { const tz = make('java/util/TimeZone'); tz.native.id = typeof arg(0) === 'string' ? arg(0) : 'UTC'; tz.native.offset = -new Date().getTimezoneOffset() * 60000; return tz; }
      if (name === 'getID') return native.id || 'UTC';
      if (name === 'getRawOffset') return native.offset || 0;
      return value();
    }
    if (owner === 'java/util/Calendar') {
      const getDate = () => new Date(native.time ?? Date.now());
      if (name === 'getInstance') { const c = make('java/util/Calendar'); c.native.time = Date.now(); return c; }
      if (name === 'getTime') { const d = make('java/util/Date'); d.native.time = native.time ?? Date.now(); return d; }
      if (name === 'setTime') { native.time = arg(0)?.native?.time ?? Date.now(); return noReturn; }
      if (name === 'getTimeInMillis') return native.time ?? Date.now();
      if (name === 'setTimeInMillis') { native.time = Number(arg(0) || 0); return noReturn; }
      if (name === 'get') {
        const d = getDate(), f = arg(0) | 0;
        if (f === 1) return d.getFullYear();
        if (f === 2) return d.getMonth();
        if (f === 5) return d.getDate();
        if (f === 7) return d.getDay() + 1;
        if (f === 9) return d.getHours() >= 12 ? 1 : 0;
        if (f === 10) return d.getHours() % 12;
        if (f === 11) return d.getHours();
        if (f === 12) return d.getMinutes();
        if (f === 13) return d.getSeconds();
        if (f === 14) return d.getMilliseconds();
        return 0;
      }
      if (name === 'set') {
        const d = getDate();
        if (args.length === 2) {
          const f = arg(0) | 0, v = arg(1) | 0;
          if (f === 1) d.setFullYear(v); else if (f === 2) d.setMonth(v); else if (f === 5) d.setDate(v);
          else if (f === 11) d.setHours(v); else if (f === 12) d.setMinutes(v); else if (f === 13) d.setSeconds(v); else if (f === 14) d.setMilliseconds(v);
        } else if (args.length >= 3) {
          d.setFullYear(arg(0) | 0, arg(1) | 0, arg(2) | 0);
          if (args.length >= 6) d.setHours(arg(3) | 0, arg(4) | 0, arg(5) | 0);
        }
        native.time = d.getTime();
        return noReturn;
      }
      return value();
    }
    if (owner === 'java/util/Date') {
      if(name==='<init>') { native.time = arg(0) ?? Date.now(); return noReturn; }
      if(name==='getTime') return native.time ?? Date.now();
      if(name==='toString') return new Date(native.time??Date.now()).toString();
      return value();
    }
    if (owner.startsWith('javax/microedition/m3g/')) {
      const typeName = owner.slice('javax/microedition/m3g/'.length);
      const sceneObject = receiver?.native?.sceneObject || null;
      const sceneMap = receiver?.native?.sceneMap || null;
      const sceneVmObject = raw => raw ? (sceneMap?.get(raw.id) || null) : null;
      const copyToArray = (destination, source) => { if(destination && source) for(let i=0;i<Math.min(destination.length,source.length);i++) destination[i]=source[i]; };
      const m3gSuper = {
        World: 'Group', Group: 'Node', Camera: 'Node', Mesh: 'Node', SkinnedMesh: 'Mesh', MorphingMesh: 'Mesh',
        Sprite3D: 'Node', Light: 'Node', Node: 'Transformable', Texture2D: 'Transformable',
        Transformable: 'Object3D', Appearance: 'Object3D', Background: 'Object3D', CompositingMode: 'Object3D',
        PolygonMode: 'Object3D', Material: 'Object3D', Image2D: 'Object3D', VertexBuffer: 'Object3D',
        VertexArray: 'Object3D', TriangleStripArray: 'IndexBuffer', IndexBuffer: 'Object3D', Fog: 'Object3D',
        AnimationController: 'Object3D', AnimationTrack: 'Object3D', KeyframeSequence: 'Object3D'
      };
      const isM3GKind = (actual, base) => {
        let cur = actual; let g = 0;
        while (cur && g++ < 10) { if (cur === base) return true; cur = m3gSuper[cur]; }
        return false;
      };
      if (typeName === 'Loader') {
        if (name === 'load') {
          const path=String(arg(0)||'');
          const bytes=await this.hooks.loadResourceBytes?.(path);
          if(!bytes) throw new VMFault(`M3G resource not found in JAR: ${path}`,{kind:'resource'});
          const scene=await parseM3G(bytes,path);
          const map=new Map();
          for(const raw of scene.objects.slice(1)) {
            if(!raw)continue;
            const obj=this.makeNativeObject(`javax/microedition/m3g/${raw.nativeType}`);
            obj.native.sceneObject=raw;obj.native.scene=scene;obj.native.sceneMap=map;map.set(raw.id,obj);
          }
          for(const raw of scene.objects.slice(1)) {
            if(!raw)continue;const obj=map.get(raw.id);const n=obj.native;
            n.children=(raw.children||[]).map(child=>map.get(child.id)).filter(Boolean);
            n.parent=raw.parent?map.get(raw.parent.id)||null:null;
            n.vertexBuffer=map.get(raw.vertexBuffer||0)||null;
            n.submeshes=(raw.submeshes||[]).map(sub=>({indexBuffer:map.get(sub.indexBuffer)||null,appearance:map.get(sub.appearance)||null}));
            n.appearance=map.get(raw.appearance||0)||null;
            n.material=map.get(raw.material||0)||null;
            n.textures=(raw.textureObjects||[]).map(t=>map.get(t.id)||null);
            n.camera=map.get(raw.activeCamera||0)||null;
            n.background=map.get(raw.background||0)||null;
            n.image=map.get(raw.image||0)||null;
            n.texCoords=(raw.texCoords||[]).map(t=>({...t,arrayObject:map.get(t.array)||null}));
            n.positionArray=map.get(raw.positions||0)||null;
            n.normalArray=map.get(raw.normals||0)||null;
            n.colorArray=map.get(raw.colors||0)||null;
            n.indexData=raw.indices||null;
          }
          const roots=scene.world?[map.get(scene.world.id)]:scene.roots.map(raw=>map.get(raw.id)).filter(Boolean);
          for(const root of roots) if(root?.native)root.native.scene=scene;
          this.emit('ok',`JaBAI Iyot Graphics Pro Max loaded ${path}: ${scene.objectCount} M3G objects, ${scene.sections.length} verified sections.`);
          return roots;
        }
        return value();
      }
      if (typeName === 'Graphics3D') {
        if(name==='getInstance') { this.m3gGraphicsSingleton ||= this.makeNativeObject(owner); return this.m3gGraphicsSingleton; }
        if(name==='getProperties') { const props=this.makeNativeObject('java/util/Hashtable');props.native.map=new Map(Object.entries({supportAntialiasing:'true',supportTrueColor:'true',supportDithering:'true',supportMipmapping:'true',supportPerspectiveCorrection:'true',supportLocalCameraLighting:'true',supportGouraudShading:'true',supportPhongShading:'false',supportTextureMapping:'true',maxLights:'8',maxTextureDimension:'2048',maxViewportWidth:String(this.hooks.width?.()||240),maxViewportHeight:String(this.hooks.height?.()||320)}));return props; }
        if(name==='bindTarget') { if(native?.target)throw this.javaException('java/lang/IllegalStateException','Graphics3D already has a bound target.');native.target=arg(0);native.cleared=false;native.targetHints={depthBuffer:args.length>=2?!!arg(1):true,hints:args.length>=3?(arg(2)|0):0};await this.hooks.onM3GBindTarget?.(native.target,native.viewport||null);return noReturn; }
        if(name==='releaseTarget') { await this.hooks.onM3GRelease?.(native.target,native.viewport||null);native.target=null;native.cleared=false;return noReturn; }
        if(name==='getTarget') return native.target||null;
        if(name==='isDepthBufferEnabled') return native.targetHints?.depthBuffer===false?0:1;
        if(name==='setViewport') { native.viewport={x:arg(0)|0,y:arg(1)|0,width:Math.max(1,arg(2)|0),height:Math.max(1,arg(3)|0)};return noReturn; }
        if(name==='getViewport') { const out=arg(0)||[];const v=native.viewport||{x:0,y:0,width:this.hooks.width?.()||240,height:this.hooks.height?.()||320};copyToArray(out,[v.x,v.y,v.width,v.height]);return noReturn; }
        if(name==='setDepthRange') { native.depthRange=[Number(arg(0)||0),Number(arg(1)??1)];return noReturn; }
        if(name==='clear') { const bg=arg(0)?.native?.sceneObject||arg(0)?.native||null; native.clearColor=bg?.backgroundColor||[0,0,0,1]; native.cleared=true; await this.hooks.onM3GClear?.(native.target,bg,native.viewport||null); return noReturn; }
        if(name==='setCamera') { native.camera=arg(0)||null; native.cameraTransform=arg(1)?.native?.matrix||null; return noReturn; }
        if(name==='getCamera') { if(arg(0)?.native && native.cameraTransform) arg(0).native.matrix=[...native.cameraTransform]; return native.camera||null; }
        if(name==='resetLights') { native.lights=[]; return noReturn; }
        if(name==='addLight') { native.lights ||= []; native.lights.push({ light: arg(0), transform: arg(1)?.native?.matrix||null }); return native.lights.length-1; }
        if(name==='render') {
          if(!native?.target)throw this.javaException('java/lang/IllegalStateException','Graphics3D.render() called without bindTarget().');
          let raw=null,transform=null;
          if(args.length>=3 && arg(0)?.className?.endsWith('/VertexBuffer')) {
            const vb=arg(0)?.native?.sceneObject||arg(0)?.native; const ib=arg(1)?.native?.sceneObject||arg(1)?.native; const appearance=arg(2)?.native?.sceneObject||arg(2)?.native||null;
            raw={id:0,type:14,nativeType:'Mesh',enableRendering:true,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],vertexBufferObject:vb,submeshes:[{indexBufferObject:ib,appearanceObject:appearance}],children:[]};
            transform=arg(3)?.native?.matrix||null;
          } else { raw=arg(0)?.native?.sceneObject||null; transform=arg(1)?.native?.matrix||null; }
          if(!raw)throw this.javaException('java/lang/IllegalArgumentException','Graphics3D.render() requires a Node or VertexBuffer/IndexBuffer/Appearance geometry.');
          const sourceCamera=native.camera?.native?.sceneObject||null;const cameraRaw=sourceCamera?{...sourceCamera,matrix:native.cameraTransform?[...native.cameraTransform]:sourceCamera.matrix}:null;
          let world=raw;
          if(raw.type===22 && (native.camera || native.clearColor)) world={...raw,cameraObject:cameraRaw||raw.cameraObject,runtimeBackgroundColor:native.clearColor||raw.runtimeBackgroundColor};
          else if(raw.type!==22 && (native.camera || native.clearColor)) world={id:-1,type:22,nativeType:'World',enableRendering:true,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],children:[raw],cameraObject:cameraRaw,backgroundObject:null,runtimeBackgroundColor:native.clearColor||[0,0,0,1]};
          const shouldClear=!native.cleared && raw.type===22; native.cleared=true; await this.hooks.onM3GRender?.(native.target,world,native.viewport||null,transform,{clear:shouldClear,composite:false});
          return noReturn;
        }
        if(name==='getHints')return native.targetHints?.hints||0;
        return value();
      }
      if (typeName === 'World') {
        if(name==='<init>'){receiver.native.children ||= [];receiver.native.sceneObject ||= {id:receiver.id,type:22,nativeType:'World',enableRendering:true,children:[],cameraObject:null,backgroundObject:null,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1]};return noReturn;}
        if(name==='setActiveCamera'){const cam=arg(0)||null;receiver.native.camera=cam;if(sceneObject)sceneObject.cameraObject=cam?.native?.sceneObject||null;return noReturn;}
        if(name==='getActiveCamera')return sceneVmObject(sceneObject?.cameraObject)||receiver?.native?.camera||null;
        if(name==='getBackground')return sceneVmObject(sceneObject?.backgroundObject)||receiver?.native?.background||null;
        if(name==='setBackground'){const background=arg(0)||null;receiver.native.background=background;if(sceneObject){sceneObject.backgroundObject=background?.native?.sceneObject||null;sceneObject.runtimeBackgroundColor=background?.native?.backgroundColor||background?.native?.sceneObject?.backgroundColor||[0.025,0.045,0.08,1];}return noReturn;}
      }
      if (isM3GKind(typeName, 'Group')) {
        if(name==='<init>'){receiver.native.children ||= [];receiver.native.sceneObject ||= {id:receiver.id,type:9,nativeType:'Group',enableRendering:true,children:[],translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1]};return noReturn;}
        if(name==='getChildCount')return (receiver.native.children||[]).length;
        if(name==='getChild')return receiver.native.children?.[arg(0)|0]||null;
        if(name==='addChild'){
          const child=arg(0); if(!child)return noReturn;
          receiver.native.children||=[]; receiver.native.children.push(child);
          if(child.native)child.native.parent=receiver;
          if(sceneObject){sceneObject.children||=[];if(child.native?.sceneObject){sceneObject.children.push(child.native.sceneObject);child.native.sceneObject.parent=sceneObject;}}
          return noReturn;
        }
        if(name==='removeChild'){
          const child=arg(0);
          receiver.native.children=(receiver.native.children||[]).filter(x=>x!==child);
          if(child?.native)child.native.parent=null;
          if(sceneObject?.children&&child?.native?.sceneObject){sceneObject.children=sceneObject.children.filter(x=>x!==child.native.sceneObject);child.native.sceneObject.parent=null;}
          return noReturn;
        }
      }
      if (isM3GKind(typeName, 'Mesh')) {
        if(name==='<init>'){
          const vbObj=arg(0), vb=vbObj?.native?.sceneObject||vbObj?.native;
          const ibArg=arg(1), apArg=arg(2);
          const ibList=Array.isArray(ibArg)?ibArg:[ibArg];
          const apList=Array.isArray(apArg)?apArg:[apArg];
          receiver.native.vertexBuffer=vbObj;
          receiver.native.submeshes=ibList.map((ib,i)=>({indexBuffer:ib||null,appearance:apList[i]||null}));
          receiver.native.sceneObject={id:receiver.id,type:14,nativeType:'Mesh',enableRendering:true,vertexBufferObject:vb,submeshes:receiver.native.submeshes.map(s=>({indexBufferObject:s.indexBuffer?.native?.sceneObject||s.indexBuffer?.native||null,appearanceObject:s.appearance?.native?.sceneObject||s.appearance?.native||null})),children:[],translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1]};
          return noReturn;
        }
        if(name==='getAppearance')return receiver.native.submeshes?.[arg(0)|0]?.appearance||null;
        if(name==='setAppearance'){const idx=arg(0)|0,ap=arg(1)||null;if(receiver.native.submeshes?.[idx]){receiver.native.submeshes[idx].appearance=ap;if(sceneObject?.submeshes?.[idx])sceneObject.submeshes[idx].appearanceObject=ap?.native?.sceneObject||ap?.native||null;}return noReturn;}
        if(name==='getIndexBuffer')return receiver.native.submeshes?.[arg(0)|0]?.indexBuffer||null;
        if(name==='getSubmeshCount')return receiver.native.submeshes?.length||0;
        if(name==='getVertexBuffer')return receiver.native.vertexBuffer||null;
      }
      if (typeName === 'VertexBuffer') {
        receiver.native.sceneObject ||= {id:receiver.id,type:21,nativeType:'VertexBuffer',defaultColor:[1,1,1,1],positionScale:1,positionBias:[0,0,0],texCoords:[]};
        if(name==='setPositions'){const arr=arg(0)?.native?.sceneObject||arg(0)?.native;receiver.native.positionArray=arr;receiver.native.sceneObject.positionArray=arr;receiver.native.positionScale=Number(arg(1)??1);receiver.native.positionBias=Array.from(arg(2)||[0,0,0]).slice(0,3);receiver.native.sceneObject.positionScale=receiver.native.positionScale;receiver.native.sceneObject.positionBias=receiver.native.positionBias;receiver.native.sceneObject._version=(receiver.native.sceneObject._version||0)+1;return noReturn;}
        if(name==='setNormals'){receiver.native.normalArray=arg(0)?.native?.sceneObject||arg(0)?.native;receiver.native.sceneObject.normalArray=receiver.native.normalArray;return noReturn;}
        if(name==='setColors'){receiver.native.colorArray=arg(0)?.native?.sceneObject||arg(0)?.native;receiver.native.sceneObject.colorArray=receiver.native.colorArray;receiver.native.sceneObject._version=(receiver.native.sceneObject._version||0)+1;return noReturn;}
        if(name==='setDefaultColor'){const c=arg(0)>>>0;receiver.native.defaultColor=[(c>>>16&255)/255,(c>>>8&255)/255,(c&255)/255,(c>>>24&255)/255];receiver.native.sceneObject.defaultColor=receiver.native.defaultColor;receiver.native.sceneObject._version=(receiver.native.sceneObject._version||0)+1;return noReturn;}
        if(name==='setTexCoords'){const idx=arg(0)|0,arr=arg(1)?.native?.sceneObject||arg(1)?.native;receiver.native.texCoords ||= [];receiver.native.texCoords[idx]={arrayObject:arr,scale:Number(arg(2)??1),bias:Array.from(arg(3)||[0,0,0]).slice(0,3)};receiver.native.sceneObject.texCoords=receiver.native.texCoords;receiver.native.sceneObject._version=(receiver.native.sceneObject._version||0)+1;return noReturn;}
        if(name==='getPositions'){const out=arg(0)||[];const raw=sceneObject;copyToArray(out,[...(raw?.positionBias||[0,0,0]),raw?.positionScale||1]);return receiver.native.positionArray||null;}
        if(name==='getNormals')return receiver.native.normalArray||null;
        if(name==='getColors')return receiver.native.colorArray||null;
        if(name==='getTexCoords')return receiver.native.texCoords?.[arg(0)|0]?.arrayObject||null;
        if(name==='getDefaultColor'){const c=sceneObject?.defaultColor||[1,1,1,1];return (((Math.round(c[3]*255)<<24)|(Math.round(c[0]*255)<<16)|(Math.round(c[1]*255)<<8)|Math.round(c[2]*255))>>>0)|0;}
      }
      if (typeName === 'VertexArray') {
        if(name==='<init>'){const count=Math.max(0,Math.min(65535,arg(0)|0)),components=Math.max(2,Math.min(4,arg(1)|0)),size=arg(2)|0;receiver.native.sceneObject={id:receiver.id,type:20,nativeType:'VertexArray',vertexCount:count,componentCount:components,componentSize:size,vertices:Array.from({length:count},()=>new Array(components).fill(0))};return noReturn;}
        if(name==='set'){const first=arg(0)|0,count=arg(1)|0,values=Array.from(arg(2)||[]),o=receiver.native.sceneObject||(receiver.native.sceneObject={vertices:[],vertexCount:0,componentCount:2,componentSize:1});for(let i=0;i<count;i++){const row=[];for(let c=0;c<o.componentCount;c++)row.push(Number(values[i*o.componentCount+c]??0));o.vertices[first+i]=row;}o.vertexCount=Math.max(o.vertexCount,first+count);o._version=(o._version||0)+1;return noReturn;}
        if(name==='getVertexCount')return sceneObject?.vertexCount||0;
        if(name==='getComponentCount')return sceneObject?.componentCount||0;
        if(name==='get') { const first=arg(0)|0,count=arg(1)|0,out=arg(2)||[];const vals=sceneObject?.vertices||[];let k=0;for(let i=first;i<Math.min(first+count,vals.length);i++)for(const v of vals[i])out[k++]=v;return noReturn; }
      }
      if (typeName === 'TriangleStripArray' || typeName === 'IndexBuffer') {
        if(name==='<init>'){const a0=arg(0),lens=Array.from(arg(1)||[]).map(Number);let indices;if(Array.isArray(a0)||ArrayBuffer.isView(a0))indices=Array.from(a0).map(Number);else{const first=a0|0;indices=Array.from({length:lens.reduce((x,y)=>x+y,0)},(_,i)=>first+i);}receiver.native.sceneObject={id:receiver.id,type:11,nativeType:'TriangleStripArray',indices,stripLengths:lens};return noReturn;}
        if(name==='getStripCount')return sceneObject?.stripLengths?.length||0;
        if(name==='getIndexCount')return sceneObject?.indices?.length||sceneObject?.stripLengths?.reduce((a,b)=>a+b,0)||0;
      }
      if (typeName === 'Camera') {
        if(name==='<init>'){receiver.native.sceneObject ||= {id:receiver.id,type:5,nativeType:'Camera',enableRendering:true,projectionType:50,fovy:45,aspectRatio:1,near:.1,far:1000,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],children:[]};return noReturn;}
        if(name==='setPerspective'){const raw=receiver.native.sceneObject||{};Object.assign(raw,{fovy:Number(arg(0)),aspectRatio:Number(arg(1)),near:Number(arg(2)),far:Number(arg(3)),projectionType:50});receiver.native.sceneObject=raw;return noReturn;}
        if(name==='setParallel'){const raw=receiver.native.sceneObject||{};Object.assign(raw,{fovy:Number(arg(0)),aspectRatio:Number(arg(1)),near:Number(arg(2)),far:Number(arg(3)),projectionType:49});receiver.native.sceneObject=raw;return noReturn;}
        if(name==='setGeneric'){const raw=receiver.native.sceneObject||{};raw.projectionType=48;raw.projectionMatrix=[...(arg(0)?.native?.matrix||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])];receiver.native.sceneObject=raw;return noReturn;}
        if(name==='getProjection'){const out=arg(0)||[];const values=sceneObject?.projectionType===48?(sceneObject.projectionMatrix||[]):[sceneObject?.fovy||45,sceneObject?.aspectRatio||1,sceneObject?.near||0.1,sceneObject?.far||1000];copyToArray(out,values);return sceneObject?.projectionType||50;}
      }
      if (typeName === 'Background') {
        if(name==='<init>') { receiver.native.backgroundColor=[0,0,0,1];receiver.native.sceneObject={id:receiver.id,type:4,nativeType:'Background',backgroundColor:[0,0,0,1],colorClearEnabled:true,depthClearEnabled:true};return noReturn; }
        if(name==='setColor'){const c=arg(0)>>>0;receiver.native.backgroundColor=[((c>>>16)&255)/255,((c>>>8)&255)/255,(c&255)/255,1];if(sceneObject)sceneObject.backgroundColor=receiver.native.backgroundColor;return noReturn;}
        if(name==='setColorClearEnable'){receiver.native.colorClearEnable=!!arg(0);if(sceneObject)sceneObject.colorClearEnabled=!!arg(0);return noReturn;}
        if(name==='setDepthClearEnable'){receiver.native.depthClearEnable=!!arg(0);if(sceneObject)sceneObject.depthClearEnabled=!!arg(0);return noReturn;}
        if(name==='setImage'){receiver.native.backgroundImage=arg(0)||null;if(sceneObject)sceneObject.backgroundImageObject=arg(0)?.native?.sceneObject||null;return noReturn;}
        if(name==='setImageMode'){if(sceneObject){sceneObject.backgroundImageModeX=arg(0)|0;sceneObject.backgroundImageModeY=arg(1)|0;}return noReturn;}
        if(name==='setCrop'){if(sceneObject){sceneObject.cropX=arg(0)|0;sceneObject.cropY=arg(1)|0;sceneObject.cropWidth=arg(2)|0;sceneObject.cropHeight=arg(3)|0;}return noReturn;}
        if(name==='getColor'){const c=sceneObject?.backgroundColor||receiver.native.backgroundColor||[0,0,0,1];return ((Math.round(c[0]*255)<<16)|(Math.round(c[1]*255)<<8)|Math.round(c[2]*255))>>>0;}
      }
      if (typeName === 'Transform') {
        if(name==='<init>') { const src=arg(0)?.native?.matrix; receiver.native.matrix=src?[...src]:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return noReturn; }
        receiver.native.matrix ||= [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
        if(name==='get'){const m=receiver.native.matrix;copyToArray(arg(0),[m[0],m[4],m[8],m[12],m[1],m[5],m[9],m[13],m[2],m[6],m[10],m[14],m[3],m[7],m[11],m[15]]);return noReturn;}
        if(name==='setIdentity'){receiver.native.matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return noReturn;}
        if(name==='set'){const v=arg(0);if(v?.native?.matrix)receiver.native.matrix=[...v.native.matrix];else{const m=Array.from(v||[]);if(m.length>=16)receiver.native.matrix=[m[0],m[4],m[8],m[12],m[1],m[5],m[9],m[13],m[2],m[6],m[10],m[14],m[3],m[7],m[11],m[15]];}return noReturn;}
        if(name==='postMultiply'){const m=arg(0)?.native?.matrix||Array.from(arg(0)||[]);receiver.native.matrix=multiply4(receiver.native.matrix,m);return noReturn;}
        if(name==='postTranslate'){const m=receiver.native.matrix,x=Number(arg(0)||0),y=Number(arg(1)||0),z=Number(arg(2)||0);for(let r=0;r<4;r++)m[12+r]+=m[r]*x+m[4+r]*y+m[8+r]*z;return noReturn;}
        if(name==='postScale'){const m=receiver.native.matrix,sx=Number(arg(0)??1),sy=Number(arg(1)??1),sz=Number(arg(2)??1);for(let r=0;r<4;r++){m[r]*=sx;m[4+r]*=sy;m[8+r]*=sz;}return noReturn;}
        if(name==='postRotate'){const a=Number(arg(0))*Math.PI/180,x=Number(arg(1)||0),y=Number(arg(2)||0),z=Number(arg(3)||0),len=Math.hypot(x,y,z)||1,xx=x/len,yy=y/len,zz=z/len,c=Math.cos(a),sn=Math.sin(a),d=1-c;const r=[xx*xx*d+c,yy*xx*d+zz*sn,zz*xx*d-yy*sn,0,xx*yy*d-zz*sn,yy*yy*d+c,zz*yy*d+xx*sn,0,xx*zz*d+yy*sn,yy*zz*d-xx*sn,zz*zz*d+c,0,0,0,0,1];receiver.native.matrix=multiply4(receiver.native.matrix,r);return noReturn;}
        if(name==='transpose'){const m=receiver.native.matrix;receiver.native.matrix=[m[0],m[4],m[8],m[12],m[1],m[5],m[9],m[13],m[2],m[6],m[10],m[14],m[3],m[7],m[11],m[15]];return noReturn;}
        if(name==='transform'){const vec=arg(0);if(Array.isArray(vec)||ArrayBuffer.isView(vec)){const m=receiver.native.matrix;for(let i=0;i+3<vec.length;i+=4){const x=vec[i],y=vec[i+1],z=vec[i+2],w=vec[i+3];vec[i]=m[0]*x+m[4]*y+m[8]*z+m[12]*w;vec[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13]*w;vec[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]*w;vec[i+3]=m[3]*x+m[7]*y+m[11]*z+m[15]*w;}}return noReturn;}
      }
      if (typeName === 'Texture2D') {
        if(name==='<init>'){receiver.native.image=arg(0)||null;receiver.native.sceneObject={id:receiver.id,type:17,nativeType:'Texture2D',imageObject:arg(0)?.native?.sceneObject||arg(0)?.native,wrappingS:240,wrappingT:240,imageFilter:209,levelFilter:208,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1]};return noReturn;}
        if(name==='setImage'){receiver.native.image=arg(0);receiver.native.sceneObject ||= {id:receiver.id,type:17,nativeType:'Texture2D'};receiver.native.sceneObject.imageObject=arg(0)?.native?.sceneObject||arg(0)?.native;return noReturn;}
        if(name==='setBlending'){receiver.native.blending=arg(0)|0;receiver.native.sceneObject.blending=receiver.native.blending;return noReturn;}
        if(name==='setBlendColor'){receiver.native.blendColor=arg(0)>>>0;receiver.native.sceneObject.blendColor=receiver.native.blendColor;return noReturn;}
        if(name==='setFiltering'){receiver.native.levelFilter=arg(0)|0;receiver.native.imageFilter=arg(1)|0;receiver.native.sceneObject.levelFilter=receiver.native.levelFilter;receiver.native.sceneObject.imageFilter=receiver.native.imageFilter;return noReturn;}
        if(name==='setWrapping'){receiver.native.wrappingS=arg(0)|0;receiver.native.wrappingT=arg(1)|0;receiver.native.sceneObject.wrappingS=receiver.native.wrappingS;receiver.native.sceneObject.wrappingT=receiver.native.wrappingT;return noReturn;}
        if(name==='getImage')return receiver.native.image||null;
      }
      if (typeName === 'Appearance') {
        if(name==='<init>'){receiver.native.sceneObject={id:receiver.id,type:3,nativeType:'Appearance',textureObjects:[]};return noReturn;}
        if(name==='setTexture'){receiver.native.textures ||= [];receiver.native.textures[arg(0)|0]=arg(1);receiver.native.sceneObject ||= {id:receiver.id,type:3,nativeType:'Appearance',textureObjects:[]};receiver.native.sceneObject.textureObjects[arg(0)|0]=arg(1)?.native?.sceneObject||arg(1)?.native||null;return noReturn;}
        if(name==='getTexture')return receiver.native.textures?.[arg(0)|0]||null;
        if(name==='setMaterial'){receiver.native.material=arg(0);receiver.native.sceneObject ||= {id:receiver.id,type:3,nativeType:'Appearance',textureObjects:[]};receiver.native.sceneObject.materialObject=arg(0)?.native?.sceneObject||arg(0)?.native;return noReturn;}
        if(name==='setCompositingMode'){receiver.native.compositingMode=arg(0);receiver.native.sceneObject ||= {id:receiver.id,type:3,nativeType:'Appearance',textureObjects:[]};receiver.native.sceneObject.compositingModeObject=arg(0)?.native?.sceneObject||arg(0)?.native;return noReturn;}
        if(name==='setPolygonMode'){receiver.native.polygonMode=arg(0);receiver.native.sceneObject ||= {id:receiver.id,type:3,nativeType:'Appearance',textureObjects:[]};receiver.native.sceneObject.polygonModeObject=arg(0)?.native?.sceneObject||arg(0)?.native;return noReturn;}
        if(name==='getCompositingMode')return receiver.native.compositingMode||null;
        if(name==='getPolygonMode')return receiver.native.polygonMode||null;
        if(name==='setFog'){receiver.native.fog=arg(0);if(receiver.native.sceneObject)receiver.native.sceneObject.fogObject=arg(0)?.native?.sceneObject||arg(0)?.native||null;return noReturn;}
        if(name==='setLayer'){receiver.native.layer=arg(0)|0;return noReturn;}
      }
      if (typeName === 'Image2D') {
        if(name==='<init>'){receiver.native.format=arg(0)|0;receiver.native.sourceImage=arg(1)||null;const src=arg(1)?.native?.image||arg(1)?.native?.canvas;receiver.native.sceneObject={id:receiver.id,type:10,nativeType:'Image2D',format:arg(0)|0,mutable:false,width:0,height:0,pixels:[],palette:[]};if(src){receiver.native.width=src.naturalWidth||src.width;receiver.native.height=src.naturalHeight||src.height;receiver.native.sceneObject.width=receiver.native.width;receiver.native.sceneObject.height=receiver.native.height;try{const pixels=this.hooks.readRawImage?.(arg(1),receiver.native.width,receiver.native.height);if(pixels){receiver.native.sceneObject.pixels=Array.from(pixels);receiver.native.sceneObject.format=100;}}catch{}}else{receiver.native.width=Number(arg(1)||0);receiver.native.height=Number(arg(2)||0);receiver.native.sceneObject.mutable=true;receiver.native.sceneObject.width=receiver.native.width;receiver.native.sceneObject.height=receiver.native.height;}return noReturn;}
        if(name==='set'){const x=arg(0)|0,y=arg(1)|0,w=arg(2)|0,h=arg(3)|0,data=Array.from(arg(4)||[]);receiver.native.sceneObject ||= {id:receiver.id,type:10,nativeType:'Image2D',format:receiver.native.format||100,mutable:true,width:receiver.native.width||w,height:receiver.native.height||h,pixels:[]};const raw=receiver.native.sceneObject,components=({96:1,97:1,98:2,99:3,100:4})[raw.format]||4;raw.pixels ||= new Array(raw.width*raw.height*components).fill(0);for(let row=0;row<h;row++)for(let col=0;col<w;col++)for(let c=0;c<components;c++)raw.pixels[((y+row)*raw.width+(x+col))*components+c]=(data[(row*w+col)*components+c]??0)&0xff;raw._version=(raw._version||0)+1;return noReturn;}
        if(name==='getFormat')return sceneObject?.format||receiver.native.format||100;
        if(name==='getWidth')return sceneObject?.width||receiver.native.width||0;
        if(name==='getHeight')return sceneObject?.height||receiver.native.height||0;
        if(name==='isMutable')return sceneObject?.mutable?1:0;
      }
      if(typeName==='CompositingMode') {
        receiver.native.sceneObject ||= {id:receiver.id,type:6,nativeType:'CompositingMode',blending:68,depthTestEnabled:true,depthWriteEnabled:true};
        if(name==='<init>')return noReturn;
        if(name==='setDepthOffset'){receiver.native.depthOffsetFactor=Number(arg(0));receiver.native.depthOffsetUnits=Number(arg(1));receiver.native.sceneObject.depthOffsetFactor=receiver.native.depthOffsetFactor;receiver.native.sceneObject.depthOffsetUnits=receiver.native.depthOffsetUnits;return noReturn;}
        const fields={setBlending:'blending',setAlphaThreshold:'alphaThreshold',setDepthTestEnable:'depthTestEnabled',setDepthWriteEnable:'depthWriteEnabled',setDepthOffsetFactor:'depthOffsetFactor',setDepthOffsetUnits:'depthOffsetUnits',setColorWriteEnable:'colorWriteEnabled',setAlphaWriteEnable:'alphaWriteEnabled'};
        if(fields[name]){const v=args.length>1?args.map(Number):(name.endsWith('Enable')?!!arg(0):Number(arg(0)));receiver.native[fields[name]]=v;receiver.native.sceneObject[fields[name]]=v;return noReturn;}
        if(name==='getBlending')return receiver.native.blending??68;
        if(name==='isDepthTestEnabled')return receiver.native.depthTestEnabled===false?0:1;
        if(name==='isDepthWriteEnabled')return receiver.native.depthWriteEnabled===false?0:1;
      }
      if(typeName==='PolygonMode') {
        receiver.native.sceneObject ||= {id:receiver.id,type:8,nativeType:'PolygonMode',culling:160,shading:165,winding:168};
        if(name==='<init>')return noReturn;
        const fields={setCulling:'culling',setShading:'shading',setWinding:'winding',setPerspectiveCorrectionEnable:'perspectiveCorrectionEnabled',setTwoSidedLightingEnable:'twoSidedLightingEnabled',setLocalCameraLightingEnable:'localCameraLightingEnabled'};
        if(fields[name]){const v=name.endsWith('Enable')?!!arg(0):Number(arg(0));receiver.native[fields[name]]=v;receiver.native.sceneObject[fields[name]]=v;return noReturn;}
        if(name==='getCulling')return receiver.native.culling??160;
        if(name==='getShading')return receiver.native.shading??165;
        if(name==='getWinding')return receiver.native.winding??168;
        if(name==='isPerspectiveCorrectionEnabled')return receiver.native.perspectiveCorrectionEnabled===false?0:1;
      }
      if(typeName==='Sprite3D'){if(name==='<init>'){receiver.native.sceneObject={id:receiver.id,type:18,nativeType:'Sprite3D',enableRendering:true,scaled:!!arg(0),imageObject:arg(1)?.native?.sceneObject||arg(1)?.native,appearanceObject:arg(2)?.native?.sceneObject||arg(2)?.native,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],children:[]};receiver.native.image=arg(1);receiver.native.appearance=arg(2);return noReturn;}if(name==='setAppearance'){receiver.native.appearance=arg(0);receiver.native.sceneObject.appearanceObject=arg(0)?.native?.sceneObject||arg(0)?.native;return noReturn;}if(name==='setCrop'){receiver.native.crop=[arg(0)|0,arg(1)|0,arg(2)|0,arg(3)|0];receiver.native.sceneObject.cropX=arg(0)|0;receiver.native.sceneObject.cropY=arg(1)|0;receiver.native.sceneObject.cropWidth=arg(2)|0;receiver.native.sceneObject.cropHeight=arg(3)|0;return noReturn;}}
      if (typeName === 'Material') {
        receiver.native.sceneObject ||= {id:receiver.id,type:13,nativeType:'Material',diffuseColor:[1,1,1,1]};
        if(name==='<init>')return noReturn;
        if(name==='setColor'){const target=arg(0)|0,color=arg(1)>>>0;receiver.native.colors ||= {};receiver.native.colors[target]=color;const rgba=[((color>>>16)&255)/255,((color>>>8)&255)/255,(color&255)/255,1];if(sceneObject){if(target===1024)sceneObject.ambientColor=rgba.slice(0,3);else if(target===2048||target===0)sceneObject.diffuseColor=rgba;else if(target===4096)sceneObject.emissiveColor=rgba.slice(0,3);else if(target===8192)sceneObject.specularColor=rgba.slice(0,3);}return noReturn;}
        if(name==='getColor'){return receiver.native.colors?.[arg(0)|0]||0;}
        if(name==='setShininess'){if(sceneObject)sceneObject.shininess=Number(arg(0));return noReturn;}
        if(name==='getShininess')return sceneObject?.shininess||0;
      }
      // Inherited Node, Transformable, and Object3D methods for all M3G subclasses
      if (isM3GKind(typeName, 'Node')) {
        if(name==='getParent')return receiver.native.parent||null;
        if(name==='setScope'){if(sceneObject)sceneObject.scope=arg(0)>>>0;return noReturn;}
        if(name==='getScope')return sceneObject?.scope||0;
        if(name==='setRenderingEnable'){if(sceneObject)sceneObject.enableRendering=!!arg(0);return noReturn;}
        if(name==='isRenderingEnabled')return sceneObject?.enableRendering===false?0:1;
        if(name==='setPickingEnable'){if(sceneObject)sceneObject.enablePicking=!!arg(0);return noReturn;}
        if(name==='isPickingEnabled')return sceneObject?.enablePicking===false?0:1;
        if(name==='setAlphaFactor'){if(sceneObject)sceneObject.alphaFactor=Number(arg(0)??1);return noReturn;}
        if(name==='getAlphaFactor')return sceneObject?.alphaFactor??1;
        if(name==='getTransformTo'){const dest=arg(1);if(dest?.native)dest.native.matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return 1;}
      }
      if (isM3GKind(typeName, 'Transformable')) {
        if(name==='setTransform'){if(sceneObject)sceneObject.matrix=[...(arg(0)?.native?.matrix||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])];return noReturn;}
        if(name==='getTransform'){if(arg(0)?.native)arg(0).native.matrix=sceneObject?.matrix?[...sceneObject.matrix]:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return noReturn;}
        if(name==='getCompositeTransform'){if(arg(0)?.native)arg(0).native.matrix=sceneObject?.matrix?[...sceneObject.matrix]:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return noReturn;}
        if(name==='setTranslation'){if(sceneObject)sceneObject.translation=[Number(arg(0)||0),Number(arg(1)||0),Number(arg(2)||0)];return noReturn;}
        if(name==='translate'){if(sceneObject){const t=sceneObject.translation||[0,0,0];sceneObject.translation=[t[0]+Number(arg(0)||0),t[1]+Number(arg(1)||0),t[2]+Number(arg(2)||0)];}return noReturn;}
        if(name==='setScale'){if(sceneObject)sceneObject.scale=[Number(arg(0)??1),Number(arg(1)??1),Number(arg(2)??1)];return noReturn;}
        if(name==='scale'){if(sceneObject){const s=sceneObject.scale||[1,1,1];sceneObject.scale=[s[0]*Number(arg(0)??1),s[1]*Number(arg(1)??1),s[2]*Number(arg(2)??1)];}return noReturn;}
        if(name==='getScale'){copyToArray(arg(0),sceneObject?.scale||[1,1,1]);return noReturn;}
        if(name==='setOrientation'){if(sceneObject){sceneObject.orientationAngle=Number(arg(0)||0);sceneObject.orientationAxis=[Number(arg(1)||0),Number(arg(2)||0),Number(arg(3)||1)];}return noReturn;}
        if(name==='postRotate'||name==='preRotate'){if(sceneObject){sceneObject.orientationAngle=(sceneObject.orientationAngle||0)+Number(arg(0)||0);sceneObject.orientationAxis=[Number(arg(1)||0),Number(arg(2)||0),Number(arg(3)||1)];}return noReturn;}
        if(name==='getOrientation'){copyToArray(arg(0),[sceneObject?.orientationAngle||0,...(sceneObject?.orientationAxis||[0,0,1])]);return noReturn;}
        if(name==='getTranslation'){copyToArray(arg(0),sceneObject?.translation||[0,0,0]);return noReturn;}
      }
      if (isM3GKind(typeName, 'Object3D')) {
        if(name==='getUserID')return sceneObject?.userID||0;
        if(name==='setUserID'){if(sceneObject)sceneObject.userID=arg(0)|0;return noReturn;}
        if(name==='find') { const id=arg(0)|0;const found=receiver?.native?.scene?.objects?.find(o=>o?.userID===id);return found?sceneVmObject(found):null; }
        if(name==='animate')return sceneObject?.animationTracks?.length?sceneObject.animationTracks.length:0;
        if(name==='getReferences'){const refs=arg(0)||[];const list=receiver?.native?.scene?.objects?.filter(o=>o&&Object.values(o).includes(sceneObject))||[];copyToArray(refs,list.map(o=>o.id));return list.length;}
      }
      return value();
    }
    if (owner === 'javax/microedition/midlet/MIDlet') {
      if (name === '<init>') return noReturn;
      if (name === 'getAppProperty') { const k=String(arg(0)||'').toLowerCase(); return this.jar.manifest[k] || this.jar.jad?.[k] || null; }
      if (name === 'notifyDestroyed') { this.lifecycle='DESTROYED'; this.stopRequested=true; this.emit('info','MIDlet notified the runtime that it was destroyed.'); this.hooks.onDestroyed?.(); }
      if (name === 'notifyPaused') this.lifecycle='PAUSED';
      if (name === 'resumeRequest') this.lifecycle='RUNNING';
      if (name === 'platformRequest') { this.emit('warn', `MIDlet platformRequest is unavailable in the browser sandbox: ${javaToString(arg(0))}`); return 0; }
      return noReturn;
    }
    if (owner === 'javax/microedition/lcdui/Display' && name === 'getDisplay') { this.currentDisplay=this.makeNativeObject(owner); return this.currentDisplay; }
    if (owner === 'javax/microedition/lcdui/Display' && name === 'setCurrent') {
      const next = arg(0) || receiver;
      await this.renderDisplayable(next);
      return noReturn;
    }
    if (owner === 'javax/microedition/lcdui/Display' && name === 'getCurrent') return this.currentDisplayable;
    if (owner === 'javax/microedition/lcdui/Display') {
      if(name==='isColor')return 1;
      if(name==='numColors')return 16777216;
      if(name==='numAlphaLevels')return 256;
      if(name==='vibrate')return 1;
      if(name==='flashBacklight')return 1;
      if(name==='callSerially') { const runnable=arg(0); const schedule=this.hooks.scheduleRunnable; if(schedule)schedule(()=>this.runGuestMethod(runnable,'run','()V')); else await this.runGuestMethod(runnable,'run','()V'); return noReturn; }
      if(name==='getBestImageHeight'||name==='getBestImageWidth') return Number(arg(0)||0);
    }
    if (owner === 'javax/microedition/lcdui/Command') {
      if(name==='<init>') { native.label=javaToString(arg(0)||''); native.type=Number(arg(1)||0); native.priority=Number(arg(2)||0); return noReturn; }
      if(name==='getLabel') return native.label||'';
      if(name==='getCommandType') return native.type||0;
      if(name==='getPriority') return native.priority||0;
      return value();
    }
    if (owner === 'javax/microedition/lcdui/Displayable') {
      if(name==='addCommand') { native.commands ||= []; if(!native.commands.includes(arg(0)))native.commands.push(arg(0)); native.commands.sort((a,b)=>(a.native?.priority||0)-(b.native?.priority||0)); return noReturn; }
      if(name==='removeCommand') { native.commands=(native.commands||[]).filter(c=>c!==arg(0)); return noReturn; }
      if(name==='setCommandListener') { native.commandListener=arg(0); return noReturn; }
      if(name==='setTitle') { native.title=javaToString(arg(0)||''); this.hooks.onDisplayUpdate?.(receiver); return noReturn; }
      if(name==='getTitle') return native.title||'';
      if(name==='isShown') return receiver===this.currentDisplayable?1:0;
      if(name==='getWidth') return this.hooks.width?.()||240;
      if(name==='getHeight') return this.hooks.height?.()||320;
      return value();
    }
    if (owner === 'javax/microedition/lcdui/Form') {
      native.items ||= [];
      if(name==='<init>') { native.title=javaToString(arg(0)||''); return noReturn; }
      if(name==='append') {
        let item=arg(0);
        if(item?.className==='javax/microedition/lcdui/Image'){const wrapper=make('javax/microedition/lcdui/ImageItem');wrapper.native.image=item;wrapper.native.altText='';item=wrapper;}
        native.items.push(item); this.hooks.onDisplayUpdate?.(receiver);
        if(receiver===this.currentDisplayable) await this.renderCustomItems(receiver);
        return native.items.length-1;
      }
      if(name==='insert') { native.items.splice(arg(0)|0,0,arg(1)); this.hooks.onDisplayUpdate?.(receiver); if(receiver===this.currentDisplayable)await this.renderCustomItems(receiver); return noReturn; }
      if(name==='set') { native.items[arg(0)|0]=arg(1); this.hooks.onDisplayUpdate?.(receiver); if(receiver===this.currentDisplayable)await this.renderCustomItems(receiver); return noReturn; }
      if(name==='get') return native.items[arg(0)|0]??null;
      if(name==='size') return native.items.length;
      if(name==='delete') { native.items.splice(arg(0)|0,1); this.hooks.onDisplayUpdate?.(receiver); return noReturn; }
      if(name==='deleteAll') { native.items.length=0; this.hooks.onDisplayUpdate?.(receiver); return noReturn; }
      if(name==='setTitle') { native.title=javaToString(arg(0)||''); this.hooks.onDisplayUpdate?.(receiver); return noReturn; }
      return value();
    }
    if (owner === 'javax/microedition/lcdui/List') {
      native.items ||= []; native.selectedFlags ||= [];
      const makeListItem = (text, image) => ({ __jvmObject:true, id:this.objectId++, className:'javax/microedition/lcdui/StringItem', fields:Object.create(null), native:{ text:javaToString(text ?? ''), image:image || null } });
      if(name==='<init>') {
        native.title=javaToString(arg(0)||''); native.type=arg(1)|0;
        const labels=arg(2), images=arg(3);
        if(Array.isArray(labels)) { native.items=labels.map((label,i)=>makeListItem(label,images?.[i]||null)); native.selectedFlags=native.items.map((_,i)=>native.type===3&&i===0); }
        native.selectedIndex=native.selectedFlags.findIndex(Boolean); return noReturn;
      }
      if(name==='append') { native.items.push(makeListItem(arg(0),arg(1))); native.selectedFlags.push(native.type===3&&native.items.length===1); if(native.selectedIndex==null||native.selectedIndex<0)native.selectedIndex=native.selectedFlags.findIndex(Boolean); this.hooks.onDisplayUpdate?.(receiver); return native.items.length-1; }
      if(name==='insert') { const index=Math.max(0,Math.min(native.items.length,arg(0)|0)); native.items.splice(index,0,makeListItem(arg(1),arg(2)));native.selectedFlags.splice(index,0,false);if(native.selectedIndex>=index)native.selectedIndex++;this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='set') { const index=arg(0)|0;if(index>=0&&index<native.items.length)native.items[index]=makeListItem(arg(1),arg(2));this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='delete') { const index=arg(0)|0;if(index>=0&&index<native.items.length){native.items.splice(index,1);native.selectedFlags.splice(index,1);if(native.selectedIndex===index)native.selectedIndex=native.selectedFlags.findIndex(Boolean);else if(native.selectedIndex>index)native.selectedIndex--;}this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='deleteAll') { native.items.length=0;native.selectedFlags.length=0;native.selectedIndex=-1;this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='size') return native.items.length;
      if(name==='getString') return native.items[arg(0)|0]?.native?.text||'';
      if(name==='getImage') return native.items[arg(0)|0]?.native?.image||null;
      if(name==='getSelectedIndex') return native.selectedFlags.findIndex(Boolean);
      if(name==='setSelectedIndex') { const index=arg(0)|0,selected=!!arg(1); if(native.type===2){if(index>=0&&index<native.selectedFlags.length)native.selectedFlags[index]=selected;native.selectedIndex=selected?index:native.selectedFlags.findIndex(Boolean);}else{native.selectedFlags=native.selectedFlags.map((_,i)=>selected&&i===index);native.selectedIndex=selected?index:-1;}this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='getSelectedFlags') { const out=arg(0)||[];let count=0;for(let i=0;i<Math.min(out.length,native.selectedFlags.length);i++){out[i]=!!native.selectedFlags[i];if(native.selectedFlags[i])count++;}return count; }
      if(name==='setSelectedFlags') { const flags=arg(0)||[];let kept=false;native.selectedFlags=native.selectedFlags.map((_,i)=>{const selected=!!flags[i];if(native.type===2)return selected;if(selected&&!kept){kept=true;return true;}return false;});native.selectedIndex=native.selectedFlags.findIndex(Boolean);this.hooks.onDisplayUpdate?.(receiver);return noReturn; }
      if(name==='setSelectCommand') { native.selectCommand=arg(0)||null;return noReturn; }
      if(name==='getFitPolicy') return native.fitPolicy||0;
      if(name==='setFitPolicy') {native.fitPolicy=arg(0)|0;return noReturn;}
      return value();
    }
    if (owner === 'javax/microedition/lcdui/StringItem') {
      if(name==='<init>') { native.label=javaToString(arg(0)||''); native.text=javaToString(arg(1)||''); return noReturn; }
      if(name==='setText') { native.text=javaToString(arg(0)||''); this.hooks.onDisplayUpdate?.(this.currentDisplayable); if(this.currentDisplayable?.native?.items)await this.renderCustomItems(this.currentDisplayable); return noReturn; }
      if(name==='getText') return native.text||'';
      if(name==='getLabel') return native.label||'';
      return value();
    }
    if (owner === 'javax/microedition/lcdui/TextField' || owner === 'javax/microedition/lcdui/TextBox') {
      if(name==='<init>') { native.label=javaToString(arg(0)||''); native.text=javaToString(arg(1)||''); native.maxSize=Number(arg(2)||0); native.constraints=Number(arg(3)||0); return noReturn; }
      if(name==='getString') return native.t9Preview ?? (native.text||'');
      if(name==='setString') { native.text=javaToString(arg(0)||''); return noReturn; }
      if(name==='setConstraints') { native.constraints=arg(0)|0; return noReturn; }
      if(name==='getConstraints') return native.constraints||0;
      if(name==='getMaxSize') return native.maxSize||0;
      if(name==='setMaxSize') { native.maxSize=arg(0)|0; return native.maxSize; }
      if(name==='getChars') { const chars=[...(native.text||'')].map(c=>c.charCodeAt(0)); const out=arg(0); if(out)for(let i=0;i<Math.min(chars.length,out.length);i++)out[i]=chars[i]; return chars.length; }
      return value();
    }
    if (owner === 'javax/microedition/lcdui/ChoiceGroup') {
      native.choices ||= []; native.selected ||= [];
      if(name==='<init>') { native.label=javaToString(arg(0)||''); native.choiceType=arg(1)|0; const labels=arg(2);const images=arg(3);native.choices=Array.isArray(labels)?labels.map(v=>v==null?'':String(v)):[];native.images=Array.isArray(images)?[...images]:[];const count=Math.max(native.choices.length,native.images.length);while(native.choices.length<count)native.choices.push('');native.selected=native.choices.map(()=>false);if(native.selected.length)native.selected[0]=true;return noReturn; }
      if(name==='size') return native.choices.length;
      if(name==='getString') return native.choices[arg(0)|0]??'';
      if(name==='getSelectedIndex') return Math.max(0,native.selected.findIndex(Boolean));
      if(name==='isSelected') return native.selected[arg(0)|0]?1:0;
      if(name==='setSelectedIndex') { native.selected=native.selected.map((_,i)=>!!arg(1)&&i===(arg(0)|0)); return noReturn; }
      if(name==='getSelectedFlags') { const out=arg(0)||[]; for(let i=0;i<out.length;i++)out[i]=native.selected[i]?1:0; return native.selected.length; }
      if(name==='setSelectedFlags') { const flags=arg(0)||[]; native.selected=native.choices.map((_,i)=>!!flags[i]); return noReturn; }
      if(name==='append') {native.choices.push(arg(0)==null?'':String(arg(0)));native.images.push(arg(1)||null);native.selected.push(false);return native.choices.length-1;}
      if(name==='delete') {native.choices.splice(arg(0)|0,1);native.selected.splice(arg(0)|0,1);return noReturn;}
      return value();
    }
    if (owner === 'javax/microedition/lcdui/Gauge') {
      if(name==='<init>') {native.label=javaToString(arg(0)||'');native.interactive=!!arg(1);native.maxValue=arg(2)|0;native.value=arg(3)|0;return noReturn;}
      if(name==='setValue') {native.value=arg(0)|0;this.hooks.onDisplayUpdate?.(this.currentDisplayable);if(this.currentDisplayable?.native?.items)await this.renderCustomItems(this.currentDisplayable);return noReturn;}
      if(name==='getValue') return native.value||0;
      if(name==='setMaxValue') {native.maxValue=arg(0)|0;return noReturn;}
      if(name==='getMaxValue') return native.maxValue||0;
      if(name==='isInteractive') return native.interactive?1:0;
      return value();
    }
    if (owner === 'javax/microedition/lcdui/CustomItem') {
      if(name==='<init>') {native.label=javaToString(arg(0)||'');return noReturn;}
      if(name==='getLabel') return native.label||'';
      if(name==='getGameAction') return 0;
      if(name==='invalidate') {this.hooks.onDisplayUpdate?.(this.currentDisplayable);if(this.currentDisplayable?.native?.items)await this.renderCustomItems(this.currentDisplayable);return noReturn;}
      return value();
    }
    if (owner === 'javax/microedition/lcdui/ImageItem') {
      if(name==='<init>') { native.label=javaToString(arg(0)||''); native.image=arg(1)||null; native.layout=arg(2)||0; native.altText=String(arg(3)||''); return noReturn; }
      if(name==='getImage') return native.image||null;
      if(name==='setImage') { native.image=arg(0)||null; return noReturn; }
      return value();
    }
    if (owner === 'javax/microedition/lcdui/Item') {
      if(name==='setLayout') { native.layout=arg(0)|0; return noReturn; }
      if(name==='getLayout') return native.layout||0;
      if(name==='setLabel') { native.label=javaToString(arg(0)||''); return noReturn; }
      if(name==='getLabel') return native.label||'';
      if(name==='setPreferredSize') { native.preferredWidth=arg(0)|0; native.preferredHeight=arg(1)|0; return noReturn; }
      return value();
    }
    if (owner === 'javax/microedition/lcdui/Canvas' || owner === 'javax/microedition/lcdui/game/GameCanvas' || owner.endsWith('/Canvas') || owner.endsWith('/GameCanvas')) {
      if(name==='<init>') { if(owner.endsWith('/GameCanvas'))native.suppressKeyEvents=!!arg(0); return noReturn; }
      if(name==='getWidth') return this.hooks.width?.()||240;
      if(name==='getHeight') return this.hooks.height?.()||320;
      if(name==='getGraphics') {
        const graphics=this.makeNativeObject('javax/microedition/lcdui/Graphics');
        graphics.native.canvas=receiver;
        graphics.native.gameCanvas=this.isGameCanvasClass(receiver.className);
        if(graphics.native.gameCanvas)this.hooks.onGameCanvasGraphics?.(receiver);
        return graphics;
      }
      if(name==='getKeyStates') {
        if(receiver!==this.currentDisplayable)return 0;
        let bits=0;
        const mapping={ '-1':0x0002, '-2':0x0040, '-3':0x0004, '-4':0x0020, '-5':0x0100,
          49:0x0200, 51:0x0400, 55:0x0800, 57:0x1000, 48:0x0200, 42:0x0400, 35:0x0800 };
        for(const code of this.keyStates) bits |= mapping[code] || 0;
        for(const code of this.keyLatch) bits |= mapping[code] || 0;
        this.keyLatch.clear();
        return bits;
      }
      if(name==='getGameAction') { const map={'-1':1,'-2':6,'-3':2,'-4':5,'-5':8,49:9,51:10,55:11,57:12}; return map[arg(0)]||0; }
      if(name==='getKeyCode') { const map={1:-1,2:-3,5:-4,6:-2,8:-5,9:49,10:51,11:55,12:57}; return map[arg(0)]||0; }
      if(name==='repaint'||name==='serviceRepaints') { await this.repaintCanvas(receiver); return noReturn; }
      if(name==='flushGraphics') { this.hooks.onFlushGraphics?.(receiver,args); return noReturn; }
      if(name==='setFullScreenMode') { native.fullScreen=!!arg(0); return noReturn; }
      if(name==='hasPointerEvents'||name==='hasPointerMotionEvents') return 1;
      if(name==='isDoubleBuffered') return 1;
      return ret==='V'?noReturn:value();
    }
    if (owner === 'javax/microedition/lcdui/Graphics') {
      // invokevirtual/invokeinterface on a null Graphics reference is a Java
      // NullPointerException, not a host TypeError while reading native.state.
      if (!native) throw this.javaException('java/lang/NullPointerException', `${name}${descriptor} called with a null Graphics receiver.`);
      native.state ||= { color:0, font:null, tx:0, ty:0, clip:null, stroke:0 };
      const state=native.state;
      if(name==='setColor') { state.color=args.length>=3?(((arg(0)&255)<<16)|((arg(1)&255)<<8)|(arg(2)&255)):(arg(0)>>>0)&0xffffff; delete state.argbColor; return noReturn; }
      if(name==='getColor') return state.color|0;
      if(name==='setGrayScale') { const c=Math.max(0,Math.min(255,arg(0)|0)); state.color=(c<<16)|(c<<8)|c; delete state.argbColor; return noReturn; }
      if(name==='setFont') { state.font=arg(0); return noReturn; }
      if(name==='getFont') return state.font||this.makeNativeObject('javax/microedition/lcdui/Font');
      if(name==='setStrokeStyle') { state.stroke=arg(0)|0; return noReturn; }
      if(name==='getStrokeStyle') return state.stroke||0;
      if(name==='translate') { state.tx+=(arg(0)|0); state.ty+=(arg(1)|0); return noReturn; }
      if(name==='setClip') { state.clip={x:(arg(0)|0)+(state.tx||0),y:(arg(1)|0)+(state.ty||0),w:arg(2)|0,h:arg(3)|0}; emitGraphics(); return noReturn; }
      if(name==='clipRect') { const c=state.clip; const r={x:(arg(0)|0)+(state.tx||0),y:(arg(1)|0)+(state.ty||0),w:arg(2)|0,h:arg(3)|0}; if(c){const x=Math.max(c.x,r.x),y=Math.max(c.y,r.y);state.clip={x,y,w:Math.max(0,Math.min(c.x+c.w,r.x+r.w)-x),h:Math.max(0,Math.min(c.y+c.h,r.y+r.h)-y)};}else state.clip=r; emitGraphics(); return noReturn; }
      if(name==='getClipX') return (state.clip?.x??0)-(state.tx||0);
      if(name==='getClipY') return (state.clip?.y??0)-(state.ty||0);
      if(name==='getClipWidth') return state.clip?.w??(this.hooks.width?.()||240);
      if(name==='getClipHeight') return state.clip?.h??(this.hooks.height?.()||320);
      if(['drawLine','drawRect','fillRect','drawRoundRect','fillRoundRect','drawArc','fillArc','drawString','drawSubstring','drawChar','drawChars','drawImage','drawRegion','drawRGB','fillTriangle','drawTriangle'].includes(name)) { emitGraphics(); return noReturn; }
      return ret==='V'?noReturn:value();
    }
    if (owner === 'javax/microedition/lcdui/Image') {
      if (name === 'createImage' || name === 'createRGBImage' || name === 'createImageFromRGB') {
        const image=make(owner);
        if(name==='createRGBImage') { image.native.rgb=arg(0); image.native.width=arg(1)|0; image.native.height=arg(2)|0; image.native.mutable=!!arg(3); this.hooks.createRGBImage?.(image,arg(0),arg(1)|0,arg(2)|0,!!arg(3)); }
        else if(args.length>=2 && Number.isFinite(arg(0)) && Number.isFinite(arg(1))) { image.native.width=Math.max(1,arg(0)|0); image.native.height=Math.max(1,arg(1)|0); image.native.mutable=true; this.hooks.createMutableImage?.(image,image.native.width,image.native.height); }
        else if(arg(0)?.className==='javax/microedition/lcdui/Image') { image.native.width=arg(0).native.width; image.native.height=arg(0).native.height; image.native.image=arg(0).native.image; image.native.canvas=arg(0).native.canvas; image.native.mutable=false; }
        else if(typeof arg(0)==='string') { image.native.path=arg(0); await this.hooks.loadImage?.(arg(0),image); }
        else if(arg(0) instanceof Uint8Array || Array.isArray(arg(0))) { image.native.bytes=arg(0); await this.hooks.loadImageBytes?.(arg(0),image,arg(1)|0,arg(2)|0); }
        return image;
      }
      if (name === 'getWidth') return receiver?.native?.image?.naturalWidth||native?.width||receiver?.native?.canvas?.width||1;
      if (name === 'getHeight') return receiver?.native?.image?.naturalHeight||native?.height||receiver?.native?.canvas?.height||1;
      if (name === 'isMutable') return native.mutable?1:0;
      if (name === 'getGraphics') { native.graphics ||= make('javax/microedition/lcdui/Graphics'); native.graphics.native.imageTarget=receiver; return native.graphics; }
      if (name === 'getRGB') {
        const target=arg(0),off=arg(1)|0,scan=arg(2)|0,x=arg(3)|0,y=arg(4)|0,w=arg(5)|0,h=arg(6)|0;
        const pixels=this.hooks.readImageRGB?.(receiver,x,y,w,h) || [];
        if(target && w>0 && h>0) for(let row=0;row<h;row++)for(let col=0;col<w;col++)target[off+row*scan+col]=pixels[row*w+col]??0;
        return noReturn;
      }
      return ret==='V'?noReturn:value();
    }
    if (owner === 'javax/microedition/lcdui/Font') {
      if(name==='getDefaultFont') { const f=make(owner); f.native.height=12; f.native.size=8; f.native.face=0; f.native.style=0; return f; }
      if(name==='getFont') { const f=make(owner); f.native.face=arg(0)|0; f.native.style=arg(1)|0; f.native.size=arg(2)|0; f.native.height=({8:9,0:12,16:16}[f.native.size]||12); return f; }
      if(name==='getHeight') return native.height||12;
      if(name==='stringWidth') { const str=javaToString(arg(0)||''); const measured=this.hooks.measureText?.(native,str); return Math.ceil(Number.isFinite(measured)?measured:str.length*(native.height||12)*0.55); }
      if(name==='substringWidth') { const str=javaToString(arg(0)||'').slice(arg(1)|0,(arg(1)|0)+(arg(2)|0)); const measured=this.hooks.measureText?.(native,str); return Math.ceil(Number.isFinite(measured)?measured:str.length*(native.height||12)*0.55); }
      if(name==='getFace') return native.face||0;
      if(name==='getStyle') return native.style||0;
      if(name==='getSize') return native.size||0;
      return value();
    }
    if (owner === 'javax/microedition/media/Manager') {
      if(name==='createPlayer'){
        const player=make('javax/microedition/media/Player');
        player.native.state=200; player.native.loops=1; player.native.level=100; player.native.muted=false;
        const src=arg(0);
        if (typeof src === 'string' || src?.className === 'java/lang/String') {
          const loc = javaToString(src).replace(/^resource:\/\//i,'').replace(/^\/+/, '');
          player.native.locator = loc;
          player.native.bytes = this.hooks.loadResourceBytes?.(loc) || this.jar?.entries?.get(loc) || null;
          player.native.contentType = loc.endsWith('.mid') || loc.endsWith('.midi') ? 'audio/midi' : (loc.endsWith('.wav') ? 'audio/x-wav' : 'application/octet-stream');
        } else {
          player.native.source = src || null;
          player.native.bytes = src?.native?.bytes ? new Uint8Array(src.native.bytes) : null;
          player.native.contentType = String(javaToString(arg(1) || '') || 'application/octet-stream');
        }
        return player;
      }
      if(name==='playTone'){
        const note=arg(0)|0, dur=arg(1)|0, vol=arg(2)|0;
        const freq = 440 * Math.pow(2, (note - 69) / 12);
        this.hooks.onMediaPlayer?.({ type: 'tone', frequency: freq, duration: dur, level: vol });
        return noReturn;
      }
      if(name==='getSupportedContentTypes') return ['audio/midi','audio/x-wav','audio/x-tone-seq'];
      if(name==='getSupportedProtocols') return ['resource','device'];
    }
    if (owner === 'javax/microedition/media/Controllable') { return await this.nativeCall('javax/microedition/media/Player', name, descriptor, receiver, args); }
    if (owner === 'javax/microedition/media/Player') {
      if(name==='prefetch'){native.state=300;this.hooks.onMediaPlayer?.({type:'prefetch',player:receiver,bytes:native.bytes,contentType:native.contentType});return noReturn;}
      if(name==='realize'){native.state=200;return noReturn;}
      if(name==='start'){native.state=400;this.hooks.onMediaPlayer?.({type:'start',player:receiver,bytes:native.bytes,contentType:native.contentType,loops:native.loops??1,level:native.level??100,muted:!!native.muted});return noReturn;}
      if(name==='stop'){native.state=300;this.hooks.onMediaPlayer?.({type:'stop',player:receiver});return noReturn;}
      if(name==='close'){this.hooks.onMediaPlayer?.({type:'stop',player:receiver});native.state=0;return noReturn;}
      if(name==='deallocate'){this.hooks.onMediaPlayer?.({type:'stop',player:receiver});native.state=200;return noReturn;}
      if(name==='setLoopCount'){native.loops=arg(0)|0;return noReturn;}
      if(name==='getState')return native.state??200;
      if(name==='getControl'){
        const ctrlName=String(javaToString(arg(0)||''));
        const c=make(ctrlName.includes('Tone')?'javax/microedition/media/control/ToneControl':'javax/microedition/media/control/VolumeControl');
        c.native.player=receiver; return c;
      }
      if(name==='getDuration')return -1; if(name==='getMediaTime')return 0; if(name==='setMediaTime')return 0; return value();
    }
    if (owner === 'javax/microedition/media/control/VolumeControl' || owner === 'javax/microedition/media/VolumeControl') {
      const pNative = native?.player?.native || native;
      if(name==='setLevel'){pNative.level=Math.max(0,Math.min(100,arg(0)|0));this.hooks.onMediaPlayer?.({type:'volume',player:native?.player,level:pNative.level,muted:!!pNative.muted});return pNative.level;}
      if(name==='getLevel')return pNative.level??100;
      if(name==='isMuted')return pNative.muted?1:0;
      if(name==='setMute'){pNative.muted=!!arg(0);this.hooks.onMediaPlayer?.({type:'volume',player:native?.player,level:pNative.level??100,muted:!!pNative.muted});return noReturn;}
      return value();
    }
    if (owner === 'javax/microedition/media/control/ToneControl') {
      const pNative = native?.player?.native || native;
      if(name==='setSequence'){pNative.bytes=arg(0)?new Uint8Array(arg(0)):null;pNative.contentType='audio/x-tone-seq';return noReturn;}
    }
    if (owner === 'javax/microedition/rms/RecordStore') {
      if(name==='openRecordStore') {
        const key=javaToString(arg(0)||''); let store=this.rmsStores.get(key);
        if(!store) {
          const saved=this.hooks.loadRecordStore ? this.hooks.loadRecordStore(key) : defaultRecordStoreManager.load(key);
          if (saved) store={name:key,records:new Map(saved.records||[]),nextId:saved.nextId||1};
          else if (arg(1)===0) throw this.javaException('javax/microedition/rms/RecordStoreNotFoundException', `RecordStore '${key}' does not exist.`);
          else store={name:key,records:new Map(),nextId:1};
          this.rmsStores.set(key,store);
        }
        const rs=make(owner);rs.native.store=store;return rs;
      }
      const store=native?.store;
      if(name==='getName')return store?.name||'';
      if(name==='getNumRecords')return store?.records?.size||0;
      if(name==='getNextRecordID')return store?.nextId||1;
      if(name==='addRecord') { if(!store)throw new VMFault('RecordStore is not open.'); const bytes=arg(0)||[];const off=arg(1)|0,len=arg(2)|0;const id=store.nextId++;store.records.set(id,Array.from(bytes).slice(off,off+len));(this.hooks.saveRecordStore || ((k,v)=>defaultRecordStoreManager.save(k,v)))(store.name,{nextId:store.nextId,records:[...store.records]});return id; }
      if(name==='setRecord') { const bytes=arg(1)||[];native.store.records.set(arg(0)|0,Array.from(bytes).slice(arg(2)|0,(arg(2)|0)+(arg(3)|0)));(this.hooks.saveRecordStore || ((k,v)=>defaultRecordStoreManager.save(k,v)))(native.store.name,{nextId:native.store.nextId,records:[...native.store.records]});return noReturn; }
      if(name==='getRecord') { const bytes=store?.records?.get(arg(0)|0)||[]; if(args.length>=3&&arg(1)){for(let i=0;i<bytes.length;i++)arg(1)[(arg(2)|0)+i]=bytes[i];return bytes.length;} return Uint8Array.from(bytes); }
      if(name==='getRecordSize')return store?.records?.get(arg(0)|0)?.length||0;
      if(name==='deleteRecord') {store?.records?.delete(arg(0)|0);if(store)(this.hooks.saveRecordStore || ((k,v)=>defaultRecordStoreManager.save(k,v)))(store.name,{nextId:store.nextId,records:[...store.records]});return noReturn;}
      if(name==='enumerateRecords'){const e=make('javax/microedition/rms/RecordEnumeration');e.native.ids=[...(store?.records?.keys()||[])].sort((a,b)=>a-b);e.native.index=0;e.native.store=store;return e;}
      if(name==='closeRecordStore')return noReturn;
      if(name==='getVersion')return 1;
      if(name==='getLastModified')return Date.now();
      if(name==='listRecordStores')return [...this.rmsStores.keys()];
      if(name==='deleteRecordStore') {const key=javaToString(arg(0));this.rmsStores.delete(key);(this.hooks.deleteRecordStore || (k=>defaultRecordStoreManager.delete(k)))(key);return noReturn;}
      return value();
    }
    if (owner === 'javax/microedition/rms/RecordEnumeration') {
      native.ids ||= []; native.index ||= 0;
      if(name==='hasNextElement')return native.index<native.ids.length?1:0;
      if(name==='nextRecordId') { if(native.index>=native.ids.length)throw this.javaException('javax/microedition/rms/InvalidRecordIDException','RecordEnumeration has no next record ID.');return native.ids[native.index++]; }
      if(name==='nextRecord') { if(native.index>=native.ids.length)throw this.javaException('javax/microedition/rms/InvalidRecordIDException','RecordEnumeration has no next record.');const id=native.ids[native.index++];return Uint8Array.from(native.store?.records?.get(id)||[]); }
      if(name==='numRecords')return native.ids.length;
      if(name==='reset') { native.index=0;return noReturn; }
      if(name==='rebuild') { native.ids=[...(native.store?.records?.keys()||[])].sort((a,b)=>a-b);native.index=0;return noReturn; }
      if(name==='destroy') {native.ids=[];native.index=0;return noReturn;}
    }
    if (owner === 'javax/microedition/io/Connector') {
      this.emit('warn',`Connector.open(${String(arg(0)||'')}) has no network transport in this browser VM slice.`);
      const connection=make('javax/microedition/io/HttpConnection');connection.native.url=String(arg(0)||'');connection.native.responseCode=404;return connection;
    }
    if (owner.startsWith('javax/microedition/io/')) {
      if(name==='getResponseCode')return native?.responseCode||404;
      if(name==='getURL')return native?.url||'';
      if(name==='getLength')return -1;
      if(name==='getType')return 'application/octet-stream';
      if(name==='setRequestMethod'||name==='setRequestProperty'||name==='close')return noReturn;
      if(name==='openInputStream'||name==='openDataInputStream')return make('java/io/ByteArrayInputStream');
      return value();
    }
    if (owner === 'javax/microedition/lcdui/game/LayerManager') {
      native.layers ||= []; native.viewWindow ||= {x:0,y:0,w:this.hooks.width?.()||240,h:this.hooks.height?.()||320};
      if(name==='<init>') return noReturn;
      if(name==='append') {native.layers.push(arg(0));return noReturn;}
      if(name==='insert') {native.layers.splice(Math.max(0,arg(1)|0),0,arg(0));return noReturn;}
      if(name==='remove') {native.layers=native.layers.filter(x=>x!==arg(0));return noReturn;}
      if(name==='getLayerAt') return native.layers[arg(0)|0]||null;
      if(name==='getSize') return native.layers.length;
      if(name==='setViewWindow') {native.viewWindow={x:arg(0)|0,y:arg(1)|0,w:Math.max(1,arg(2)|0),h:Math.max(1,arg(3)|0)};return noReturn;}
      if(name==='getViewWindowX') return native.viewWindow.x;
      if(name==='getViewWindowY') return native.viewWindow.y;
      if(name==='paint') {
        const graphics=arg(0),ox=arg(1)|0,oy=arg(2)|0,v=native.viewWindow;
        const emit=(layer,image,sx,sy,sw,sh,transform,x,y)=>{
          if(!image)return;
          const gx=(layer.native?.x||0)-v.x+ox,gy=(layer.native?.y||0)-v.y+oy;
          this.hooks.onGraphics?.({operation:'drawRegion',args:[image,sx,sy,sw,sh,transform||0,gx+x,gy+y,20],state:graphics?.native?.state||{},receiver:graphics,gameCanvas:!!graphics?.native?.gameCanvas});
        };
        for(const layer of native.layers){const ln=layer?.native||{};if(ln.visible===false)continue;
          if(layer.className?.endsWith('/Sprite')){const image=ln.image;if(!image)continue;const fw=ln.frameWidth||image.native?.width||1,fh=ln.frameHeight||image.native?.height||1,cols=Math.max(1,Math.floor((image.native?.width||fw)/fw)),frame=ln.frameSequence?.[ln.frameIndex||0]??ln.frame??0;emit(layer,image,(frame%cols)*fw,Math.floor(frame/cols)*fh,fw,fh,ln.transform||0,0,0);}
          else if(layer.className?.endsWith('/TiledLayer')){const rows=ln.rows||0,cols=ln.columns||0,tw=ln.tileWidth||1,th=ln.tileHeight||1,image=ln.image,srcCols=Math.max(1,Math.floor((image?.native?.width||tw)/tw));for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){let tile=ln.cells?.[row*cols+col]||0;if(tile<0)tile=ln.animatedTiles?.get(tile)??0;if(tile<=0)continue;const frame=tile-1;emit(layer,image,(frame%srcCols)*tw,Math.floor(frame/srcCols)*th,tw,th,0,col*tw,row*th);}}
        }
        return noReturn;
      }
      return value();
    }
    if (owner === 'javax/microedition/lcdui/game/Layer' || owner === 'javax/microedition/lcdui/game/Sprite' || owner === 'javax/microedition/lcdui/game/TiledLayer') {
      if(name==='<init>') {
        if(owner.endsWith('/Sprite')) {native.image=arg(0);native.frameWidth=arg(1)|0;native.frameHeight=arg(2)|0;native.frame=0;native.frameIndex=0;native.frameSequence=null;native.transform=0;native.x=0;native.y=0;native.visible=true;}
        else if(owner.endsWith('/TiledLayer')) {native.columns=arg(0)|0;native.rows=arg(1)|0;native.image=arg(2);native.tileWidth=arg(3)|0;native.tileHeight=arg(4)|0;native.cells=new Array(native.columns*native.rows).fill(0);native.animatedTiles=new Map();native.nextAnimated=-1;native.visible=true;native.x=0;native.y=0;}
        return noReturn;
      }
      if(name==='setPosition'){native.x=arg(0)|0;native.y=arg(1)|0;return noReturn;}
      if(name==='getX')return native.x||0;
      if(name==='getY')return native.y||0;
      if(name==='move'){native.x=(native.x||0)+(arg(0)|0);native.y=(native.y||0)+(arg(1)|0);return noReturn;}
      if(name==='setVisible'){native.visible=!!arg(0);return noReturn;}
      if(name==='isVisible')return native.visible===false?0:1;
      if(name==='getWidth')return native.frameWidth||((native.columns||1)*(native.tileWidth||1));
      if(name==='getHeight')return native.frameHeight||((native.rows||1)*(native.tileHeight||1));
      if(name==='getImage')return native.image||null;
      if(name==='setImage'){native.image=arg(0);native.frameWidth=arg(1)|0;native.frameHeight=arg(2)|0;return noReturn;}
      if(name==='setTransform'){native.transform=arg(0)|0;return noReturn;}
      if(name==='getTransform')return native.transform||0;
      if(name==='defineReferencePixel'){native.refX=arg(0)|0;native.refY=arg(1)|0;return noReturn;}
      if(name==='setRefPixelPosition'){native.x=(arg(0)|0)-(native.refX||0);native.y=(arg(1)|0)-(native.refY||0);return noReturn;}
      if(name==='setFrame'){native.frame=arg(0)|0;native.frameIndex=native.frameSequence?Math.max(0,native.frameSequence.indexOf(native.frame)):native.frame;return noReturn;}
      if(name==='getFrame')return native.frame||0;
      if(name==='getRawFrameCount'){const im=native.image,fw=native.frameWidth||1,fh=native.frameHeight||1;return Math.max(1,Math.floor((im?.native?.width||fw)/fw)*Math.floor((im?.native?.height||fh)/fh));}
      if(name==='getRefPixelX')return (native.x||0)+(native.refX||0);
      if(name==='getRefPixelY')return (native.y||0)+(native.refY||0);
      if(name==='defineCollisionRectangle'){native.collision={x:arg(0)|0,y:arg(1)|0,w:arg(2)|0,h:arg(3)|0};return noReturn;}
      if(name==='collidesWith') {const other=arg(0),a=native.collision||{x:0,y:0,w:native.frameWidth||1,h:native.frameHeight||1},b=other?.native?.collision||{x:0,y:0,w:other?.native?.frameWidth||other?.native?.tileWidth||1,h:other?.native?.frameHeight||other?.native?.tileHeight||1};const ax=(native.x||0)+a.x,ay=(native.y||0)+a.y,bx=(other?.native?.x||0)+b.x,by=(other?.native?.y||0)+b.y;return ax<bx+b.w&&ax+a.w>bx&&ay<by+b.h&&ay+a.h>by?1:0;}
      if(name==='setFrameSequence'){native.frameSequence=arg(0)?Array.from(arg(0)):null;native.frameIndex=0;native.frame=native.frameSequence?.[0]||0;return noReturn;}
      if(name==='getFrameSequenceLength')return native.frameSequence?.length||0;
      if(name==='nextFrame'){if(native.frameSequence?.length){native.frameIndex=((native.frameIndex||0)+1)%native.frameSequence.length;native.frame=native.frameSequence[native.frameIndex];}else{const total=Math.max(1,Math.floor((native.image?.native?.width||1)/(native.frameWidth||1))*Math.floor((native.image?.native?.height||1)/(native.frameHeight||1)));native.frame=((native.frame||0)+1)%total;}return noReturn;}
      if(name==='prevFrame'){if(native.frameSequence?.length){native.frameIndex=((native.frameIndex||0)-1+native.frameSequence.length)%native.frameSequence.length;native.frame=native.frameSequence[native.frameIndex];}return noReturn;}
      if(name==='setCell'){const col=arg(0)|0,row=arg(1)|0,tile=arg(2)|0;if(col>=0&&row>=0&&col<native.columns&&row<native.rows)native.cells[row*native.columns+col]=tile;return noReturn;}
      if(name==='getCell'){const col=arg(0)|0,row=arg(1)|0;return col>=0&&row>=0&&col<native.columns&&row<native.rows?native.cells[row*native.columns+col]:0;}
      if(name==='fillCells'){const x=arg(0)|0,y=arg(1)|0,w=arg(2)|0,h=arg(3)|0,t=arg(4)|0;for(let row=Math.max(0,y);row<Math.min(native.rows,y+h);row++)for(let col=Math.max(0,x);col<Math.min(native.columns,x+w);col++)native.cells[row*native.columns+col]=t;return noReturn;}
      if(name==='createAnimatedTile'){const id=native.nextAnimated--;native.animatedTiles.set(id,0);return id;}
      if(name==='setAnimatedTile'){native.animatedTiles.set(arg(0)|0,arg(1)|0);return noReturn;}
      if(name==='getAnimatedTile')return native.animatedTiles.get(arg(0)|0)??0;
      if(name==='getStaticTileSet')return native.image||null;
      if(name==='getColumns')return native.columns||0;
      if(name==='getRows')return native.rows||0;
      if(name==='setStaticTileSet'){native.image=arg(0);native.tileWidth=arg(1)|0;native.tileHeight=arg(2)|0;return noReturn;}
      if(name==='paint'){
        const g=arg(0),n=receiver.native;
        if(owner.endsWith('/Sprite')){const img=n.image,fw=n.frameWidth||img?.native?.width||1,fh=n.frameHeight||img?.native?.height||1,cols=Math.max(1,Math.floor((img?.native?.width||fw)/fw)),frame=n.frame||0;this.hooks.onGraphics?.({operation:'drawRegion',args:[img,(frame%cols)*fw,Math.floor(frame/cols)*fh,fw,fh,n.transform||0,n.x||0,n.y||0,20],state:g?.native?.state||{},receiver:g,gameCanvas:!!g?.native?.gameCanvas});}
        return noReturn;
      }
      return value();
    }
    if(owner==='com/nokia/mid/ui/FullCanvas') return await this.nativeCall('javax/microedition/lcdui/Canvas', name, descriptor, receiver, args);
    if (owner.startsWith('javax/microedition/lcdui/')) {
      if (name === 'getImage') return this.makeNativeObject('javax/microedition/lcdui/Image');
      if (name === 'getString' || name === 'getLabel') return '';
      if (name === 'getSelectedIndex') return 0;
      if (name === 'getSelectedFlags') return arg(0)||[];
      if (name === 'isSelected') return 0;
      if (name === 'getHeight') return 12;
      if (name === 'getWidth') return this.hooks.width?.()||240;
      if (name === 'setLayout'||name==='setConstraints'||name==='setCommandListener')return noReturn;
      return ret==='V'?noReturn:value();
    }
    if (owner.startsWith('java/io/')) {
      if(name==='close')return noReturn;
      if(name==='available')return 0;
      if(name==='read')return -1;
      return value();
    }
    if (owner.startsWith('java/util/')) return value();
    return value();
  }
  makeNativeObject(className) { const object = new VMObject(this.objectId++, className, Object.create(null), Object.create(null)); return this.initializeNativeObject(object); }
  summary() {
    for (let op = 0; op < 256; op++) {
      const c = this.opcodeCounts[op];
      if (c) this.opcodeHits.set(OP_NAMES[op] || `0x${op.toString(16)}`, c);
    }
    return { lifecycle: this.lifecycle, instructions: this.instructionCount, methods: this.methodCount, opcodes: Object.fromEntries(this.opcodeHits), apiHits: Object.fromEntries(this.apiHits), unimplemented: [...this.unimplemented], elapsed: this.startedAt ? performance.now() - this.startedAt : 0, stoppedReason: this.stoppedReason };
  }
}

const OP_NAMES = [
'nop','aconst_null','iconst_m1','iconst_0','iconst_1','iconst_2','iconst_3','iconst_4','iconst_5','lconst_0','lconst_1','fconst_0','fconst_1','fconst_2','dconst_0','dconst_1','bipush','sipush','ldc','ldc_w','ldc2_w','iload','lload','fload','dload','aload','iload_0','iload_1','iload_2','iload_3','lload_0','lload_1','lload_2','lload_3','fload_0','fload_1','fload_2','fload_3','dload_0','dload_1','dload_2','dload_3','aload_0','aload_1','aload_2','aload_3','iaload','laload','faload','daload','aaload','baload','caload','saload','istore','lstore','fstore','dstore','astore','istore_0','istore_1','istore_2','istore_3','lstore_0','lstore_1','lstore_2','lstore_3','fstore_0','fstore_1','fstore_2','fstore_3','dstore_0','dstore_1','dstore_2','dstore_3','astore_0','astore_1','astore_2','astore_3','iastore','lastore','fastore','dastore','aastore','bastore','castore','sastore','pop','pop2','dup','dup_x1','dup_x2','dup2','dup2_x1','dup2_x2','swap','iadd','ladd','fadd','dadd','isub','lsub','fsub','dsub','imul','lmul','fmul','dmul','idiv','ldiv','fdiv','ddiv','irem','lrem','frem','drem','ineg','lneg','fneg','dneg','ishl','lshl','ishr','lshr','iushr','lushr','iand','land','ior','lor','ixor','lxor','iinc','i2l','i2f','i2d','l2i','l2f','l2d','f2i','f2l','f2d','d2i','d2l','d2f','i2b','i2c','i2s','lcmp','fcmpl','fcmpg','dcmpl','dcmpg','ifeq','ifne','iflt','ifge','ifgt','ifle','if_icmpeq','if_icmpne','if_icmplt','if_icmpge','if_icmpgt','if_icmple','if_acmpeq','if_acmpne','goto','jsr','ret','tableswitch','lookupswitch','ireturn','lreturn','freturn','dreturn','areturn','return','getstatic','putstatic','getfield','putfield','invokevirtual','invokespecial','invokestatic','invokeinterface','invokedynamic','new','newarray','anewarray','arraylength','athrow','checkcast','instanceof','monitorenter','monitorexit','wide','multianewarray','ifnull','ifnonnull','goto_w','jsr_w'
];
