/* SPDX-License-Identifier: MIT */
const utf8 = new TextDecoder('utf-8');

class Reader {
  constructor(bytes) { this.bytes = bytes; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); this.pos = 0; }
  need(n) { if (this.pos + n > this.bytes.length) throw new Error(`Unexpected end of class file at byte ${this.pos}.`); }
  u1() { this.need(1); return this.view.getUint8(this.pos++); }
  s1() { this.need(1); return this.view.getInt8(this.pos++); }
  u2() { this.need(2); const v = this.view.getUint16(this.pos); this.pos += 2; return v; }
  s2() { this.need(2); const v = this.view.getInt16(this.pos); this.pos += 2; return v; }
  u4() { this.need(4); const v = this.view.getUint32(this.pos); this.pos += 4; return v; }
  s4() { this.need(4); const v = this.view.getInt32(this.pos); this.pos += 4; return v; }
  f4() { this.need(4); const v = this.view.getFloat32(this.pos); this.pos += 4; return v; }
  f8() { this.need(8); const v = this.view.getFloat64(this.pos); this.pos += 8; return v; }
  u8() { this.need(8); const hi = this.view.getUint32(this.pos); const lo = this.view.getUint32(this.pos + 4); this.pos += 8; return (BigInt(hi) << 32n) | BigInt(lo); }
  take(n) { this.need(n); const b = this.bytes.subarray(this.pos, this.pos + n); this.pos += n; return b; }
  skip(n) { this.need(n); this.pos += n; }
}

export const ACCESS = { 0x0001: 'public', 0x0002: 'private', 0x0004: 'protected', 0x0008: 'static', 0x0010: 'final', 0x0020: 'synchronized', 0x0040: 'volatile/bridge', 0x0080: 'transient/varargs', 0x0100: 'native', 0x0200: 'interface', 0x0400: 'abstract', 0x1000: 'synthetic', 0x2000: 'annotation', 0x4000: 'enum' };
export function accessNames(flags) { return Object.entries(ACCESS).filter(([bit]) => flags & Number(bit)).map(([, name]) => name); }

export function parseClassFile(input, path = '') {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const r = new Reader(bytes);
  const magic = r.u4();
  if (magic !== 0xcafebabe) throw new Error(`Bad class magic 0x${magic.toString(16)}.`);
  const minorVersion = r.u2();
  const majorVersion = r.u2();
  const cpCount = r.u2();
  const cp = new Array(cpCount);
  for (let i = 1; i < cpCount; i++) {
    const tag = r.u1();
    let entry;
    switch (tag) {
      case 1: { const len = r.u2(); entry = { tag, value: utf8.decode(r.take(len)) }; break; }
      case 3: entry = { tag, value: r.s4() }; break;
      case 4: entry = { tag, value: r.f4() }; break;
      case 5: entry = { tag, value: r.u8() }; cp[i] = entry; i++; continue;
      case 6: { const bits = r.u8(); const ab = new ArrayBuffer(8); const dv = new DataView(ab); dv.setUint32(0, Number((bits >> 32n) & 0xffffffffn)); dv.setUint32(4, Number(bits & 0xffffffffn)); entry = { tag, value: dv.getFloat64(0) }; cp[i] = entry; i++; continue; }
      case 7: case 8: case 16: case 19: case 20: entry = { tag, index: r.u2() }; break;
      case 9: case 10: case 11: case 12: case 17: case 18: entry = { tag, a: r.u2(), b: r.u2() }; break;
      case 15: entry = { tag, kind: r.u1(), index: r.u2() }; break;
      default: throw new Error(`Unknown constant-pool tag ${tag} at index ${i}.`);
    }
    cp[i] = entry;
  }
  const cpUtf8 = index => cp[index]?.tag === 1 ? cp[index].value : `<cp#${index}>`;
  const className = index => { const e = cp[index]; return e?.tag === 7 ? cpUtf8(e.index) : `<class#${index}>`; };
  const nameAndType = index => { const e = cp[index]; return e?.tag === 12 ? { name: cpUtf8(e.a), descriptor: cpUtf8(e.b) } : { name: `<nat#${index}>`, descriptor: '' }; };
  const cpDescription = index => {
    const e = cp[index]; if (!e) return `#${index} <invalid>`;
    if (e.tag === 7) return className(index);
    if (e.tag === 8) return JSON.stringify(cpUtf8(e.index));
    if (e.tag === 9 || e.tag === 10 || e.tag === 11) { const nat = nameAndType(e.b); return `${className(e.a)}.${nat.name}:${nat.descriptor}`; }
    if (e.tag === 12) { const nat = nameAndType(index); return `${nat.name}:${nat.descriptor}`; }
    return String(e.value ?? `tag-${e.tag}`);
  };
  const accessFlags = r.u2();
  const thisClassIndex = r.u2();
  const superClassIndex = r.u2();
  const interfaces = Array.from({ length: r.u2() }, () => className(r.u2()));
  const readAttributes = (owner) => {
    const count = r.u2(); const attrs = [];
    for (let i = 0; i < count; i++) {
      const name = cpUtf8(r.u2()); const length = r.u4(); const data = new Reader(r.take(length));
      const attr = { name, length };
      if (name === 'Code' && owner === 'method') {
        attr.maxStack = data.u2(); attr.maxLocals = data.u2();
        const codeLength = data.u4(); attr.code = data.take(codeLength);
        const exCount = data.u2(); attr.exceptionTable = [];
        for (let j = 0; j < exCount; j++) attr.exceptionTable.push({ start: data.u2(), end: data.u2(), handler: data.u2(), catchType: data.u2() ? className(data.view.getUint16(data.pos - 2)) : null });
        const nestedCount = data.u2(); attr.attributes = [];
        for (let j = 0; j < nestedCount; j++) {
          const nestedName = cpUtf8(data.u2()); const nestedLength = data.u4(); const nestedData = data.take(nestedLength);
          attr.attributes.push({ name: nestedName, length: nestedLength, raw: nestedData });
        }
      } else if (name === 'ConstantValue' && owner === 'field' && length === 2) attr.constantValueIndex = data.u2();
      else if ((name === 'SourceFile' || name === 'Signature') && length === 2) attr.index = data.u2();
      else if (name === 'Exceptions') { const n = data.u2(); attr.exceptions = Array.from({ length: n }, () => className(data.u2())); }
      else attr.raw = data.take(length);
      attrs.push(attr);
    }
    return attrs;
  };
  const fields = [];
  for (let i = 0, n = r.u2(); i < n; i++) {
    const flags = r.u2(); const name = cpUtf8(r.u2()); const descriptor = cpUtf8(r.u2());
    fields.push({ flags, access: accessNames(flags), name, descriptor, attributes: readAttributes('field') });
  }
  const methods = [];
  for (let i = 0, n = r.u2(); i < n; i++) {
    const flags = r.u2(); const name = cpUtf8(r.u2()); const descriptor = cpUtf8(r.u2());
    const attributes = readAttributes('method');
    methods.push({ flags, access: accessNames(flags), name, descriptor, attributes, code: attributes.find(a => a.name === 'Code') || null });
  }
  const attributes = readAttributes('class');
  const constantPool = cp.map((e, index) => e ? ({ index, tag: e.tag, description: cpDescription(index), ...((e.tag === 1 || e.tag === 3 || e.tag === 4) ? { value: e.value } : {}) }) : null).filter(Boolean);
  const refs = new Set();
  for (const e of cp) if (e?.tag === 7) refs.add(className(cp.indexOf(e)));
  return {
    path, name: className(thisClassIndex), superName: superClassIndex ? className(superClassIndex) : null,
    interfaces, minorVersion, majorVersion, accessFlags, access: accessNames(accessFlags),
    fields, methods, attributes, constantPool, cp, cpUtf8, className, nameAndType, cpDescription,
    byteLength: bytes.length, parseError: null
  };
}

const OPCODE_NAMES = [
'nop','aconst_null','iconst_m1','iconst_0','iconst_1','iconst_2','iconst_3','iconst_4','iconst_5','lconst_0','lconst_1','fconst_0','fconst_1','fconst_2','dconst_0','dconst_1','bipush','sipush','ldc','ldc_w','ldc2_w','iload','lload','fload','dload','aload','iload_0','iload_1','iload_2','iload_3','lload_0','lload_1','lload_2','lload_3','fload_0','fload_1','fload_2','fload_3','dload_0','dload_1','dload_2','dload_3','aload_0','aload_1','aload_2','aload_3','iaload','laload','faload','daload','aaload','baload','caload','saload','istore','lstore','fstore','dstore','astore','istore_0','istore_1','istore_2','istore_3','lstore_0','lstore_1','lstore_2','lstore_3','fstore_0','fstore_1','fstore_2','fstore_3','dstore_0','dstore_1','dstore_2','dstore_3','astore_0','astore_1','astore_2','astore_3','iastore','lastore','fastore','dastore','aastore','bastore','castore','sastore','pop','pop2','dup','dup_x1','dup_x2','dup2','dup2_x1','dup2_x2','swap','iadd','ladd','fadd','dadd','isub','lsub','fsub','dsub','imul','lmul','fmul','dmul','idiv','ldiv','fdiv','ddiv','irem','lrem','frem','drem','ineg','lneg','fneg','dneg','ishl','lshl','ishr','lshr','iushr','lushr','iand','land','ior','lor','ixor','lxor','iinc','i2l','i2f','i2d','l2i','l2f','l2d','f2i','f2l','f2d','d2i','d2l','d2f','i2b','i2c','i2s','lcmp','fcmpl','fcmpg','dcmpl','dcmpg','ifeq','ifne','iflt','ifge','ifgt','ifle','if_icmpeq','if_icmpne','if_icmplt','if_icmpge','if_icmpgt','if_icmple','if_acmpeq','if_acmpne','goto','jsr','ret','tableswitch','lookupswitch','ireturn','lreturn','freturn','dreturn','areturn','return','getstatic','putstatic','getfield','putfield','invokevirtual','invokespecial','invokestatic','invokeinterface','invokedynamic','new','newarray','anewarray','arraylength','athrow','checkcast','instanceof','monitorenter','monitorexit','wide','multianewarray','ifnull','ifnonnull','goto_w','jsr_w'
];
export function opcodeName(op) { return OPCODE_NAMES[op] || `opcode_0x${op.toString(16).padStart(2, '0')}`; }

export function inspectBytecode(method) {
  if (!method?.code?.code) return { instructions: [], counts: {}, unsupported: [] };
  const code = method.code.code; const view = new DataView(code.buffer, code.byteOffset, code.byteLength);
  const instructions = []; const counts = {}; let pc = 0;
  const u1 = p => code[p] ?? 0; const s1 = p => (u1(p) << 24) >> 24;
  const u2 = p => view.getUint16(p); const s2 = p => view.getInt16(p); const s4 = p => view.getInt32(p);
  while (pc < code.length) {
    const start = pc; const op = u1(pc++); const name = opcodeName(op); let operand = '';
    const take = n => { const p = pc; pc += n; return p; };
    if (op === 0x10) operand = String(s1(take(1)));
    else if (op === 0x11) operand = String(s2(take(2)));
    else if ([0x12,0x13,0x14,0xb2,0xb3,0xb4,0xb5,0xb6,0xb7,0xb8,0xbb,0xbd,0xc0,0xc1].includes(op)) {
      const ix = op === 0x12 ? u1(take(1)) : u2(take(2)); operand = `#${ix}`;
    } else if ((op >= 0x15 && op <= 0x19) || (op >= 0x36 && op <= 0x3a) || op === 0xa9) operand = String(u1(take(1)));
    else if (op === 0x84) { const ix = u1(take(1)); const inc = s1(take(1)); operand = `${ix}, ${inc}`; }
    else if ((op >= 0x99 && op <= 0xa8) || op === 0xc6 || op === 0xc7) { const off = s2(take(2)); operand = `${off} (→ ${start + off})`; }
    else if (op === 0xc8 || op === 0xc9) { const off = s4(take(4)); operand = `${off} (→ ${start + off})`; }
    else if (op === 0xb9) { const ix = u2(take(2)); const count = u1(take(1)); take(1); operand = `#${ix}, count ${count}`; }
    else if (op === 0xba) { operand = `#${u2(take(2))}`; take(2); }
    else if (op === 0xbc) operand = `atype ${u1(take(1))}`;
    else if (op === 0xc5) { operand = `#${u2(take(2))}, dims ${u1(take(1))}`; }
    else if (op === 0xaa || op === 0xab) {
      while (pc % 4 !== 0) pc++;
      const def = s4(take(4));
      if (op === 0xaa) { const low = s4(take(4)), high = s4(take(4)); const n = Math.max(0, Math.min(4096, high - low + 1)); const offsets = []; for (let i = 0; i < n; i++) offsets.push(s4(take(4))); operand = `default ${def}; ${low}..${high} (${offsets.length} cases)`; }
      else { const n = Math.max(0, Math.min(4096, s4(take(4)))); const pairs = []; for (let i=0;i<n;i++) pairs.push(`${s4(take(4))}:${s4(take(4))}`); operand = `default ${def}; ${pairs.join(', ')}`; }
    } else if (op === 0xc4) { const wideOp = u1(take(1)); const ix = u2(take(2)); operand = `${opcodeName(wideOp)} ${ix}`; if (wideOp === 0x84) operand += `, ${s2(take(2))}`; }
    else if (op >= 0x02 && op <= 0x08) operand = String(op - 3);
    else if (op === 0x01) operand = 'null';
    const item = { pc: start, opcode: op, name, operand };
    instructions.push(item); counts[name] = (counts[name] || 0) + 1;
    if (pc <= start) throw new Error(`Disassembler made no progress at ${start}.`);
  }
  return { instructions, counts, unsupported: [] };
}
