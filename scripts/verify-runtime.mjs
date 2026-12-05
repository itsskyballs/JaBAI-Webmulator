/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseJar } from '../src/core/archive.js';
import { CLDCVM } from '../src/core/vm.js';

async function load(name) {
  return parseJar(new Uint8Array(await readFile(new URL(`../test-jars/${encodeURIComponent(name)}`, import.meta.url))), name);
}

// JBenchmark 1: verify that Display.setCurrent chooses the MIDlet's Canvas
// and that its guest paint(Graphics) method emits actual Graphics operations.
{
  const jar = await load('JBenchmark.jar');
  const tasks = [], graphics = [], displays = [];
  const vm = new CLDCVM(jar, {
    width: () => 240, height: () => 320,
    scheduleRunnable: task => tasks.push(task),
    onDisplay: displayable => displays.push(displayable),
    onGraphics: command => graphics.push(command)
  });
  const result = await vm.launch(jar.midlets[0].className);
  assert.equal(result.ok, true, result.error?.message);
  assert.equal(vm.currentDisplayable?.className, 'b');
  assert.ok(displays.length > 0, 'Display.setCurrent should notify the UI');
  assert.ok(graphics.some(command => command.operation === 'fillRect'), 'Canvas.paint should draw a rectangle');
  assert.ok(graphics.some(command => command.operation === 'drawString'), 'Canvas.paint should draw text');
  assert.ok(tasks.length > 0, 'Thread.start should enqueue a cooperative task');
  for (const task of tasks.splice(0)) await task();
  console.log(`PASS JBenchmark.jar: ${vm.instructionCount} instructions; Canvas b.paint(Graphics) emitted ${graphics.length} drawing operations.`);
}

// JBenchmark 2: verify the real Form, its Start command, GameCanvas startup,
// and MIDP UI widgets used by its next screen.
{
  const jar = await load('JBenchmark2.jar');
  const tasks = [], graphics = [], flushes = [];
  const vm = new CLDCVM(jar, {
    width: () => 240, height: () => 320,
    scheduleRunnable: task => tasks.push(task),
    onGraphics: command => graphics.push(command),
    onFlushGraphics: (...args) => flushes.push(args)
  });
  const result = await vm.launch(jar.midlets[0].className);
  assert.equal(result.ok, true, result.error?.message);
  assert.equal(vm.currentDisplayable?.native?.title, 'Wellcome!');
  assert.ok(vm.currentDisplayable.native.items.some(item => item.className === 'javax/microedition/lcdui/ImageItem'));
  const startIndex = vm.currentDisplayable.native.commands.findIndex(command => command.native.label === 'Start');
  assert.ok(startIndex >= 0, 'JBenchmark2 should expose its Start command');
  await vm.dispatchCommand(startIndex);
  assert.equal(vm.currentDisplayable?.className, 'e', 'Start should select the guest GameCanvas subclass');
  for (const task of tasks.splice(0)) await task();
  assert.equal(vm.currentDisplayable?.className, 'c', 'the test setup thread should build its configuration Form');
  const itemClasses = vm.currentDisplayable.native.items.map(item => item?.className);
  assert.ok(itemClasses.includes('javax/microedition/lcdui/ChoiceGroup'));
  assert.ok(itemClasses.includes('javax/microedition/lcdui/Gauge'));
  assert.ok(itemClasses.includes('javax/microedition/lcdui/ImageItem'));
  assert.ok(itemClasses.includes('b'), 'CustomItem subclass should be present');
  assert.ok(graphics.some(command => command.operation === 'fillRect'));
  assert.deepEqual(vm.summary().unimplemented, []);
  await vm.dispatchKey('DOWN', true);
  assert.equal(vm.currentDisplayable.native.selectedIndex, 1);
  console.log(`PASS JBenchmark2.jar: Form/Start/GameCanvas path and ${itemClasses.filter(Boolean).length} MIDP items; ${graphics.length} Graphics operations.`);

  // Regression: stopbenchmark() appends the five standard microedition
  // properties to its Results Form. System.getProperty must push its declared
  // String return value; returning the VM's void sentinel underflows at the
  // POP following Form.append() (bytecode offset 742 in this JAR).
  const resultsVM = new CLDCVM(jar, { width: () => 240, height: () => 320 });
  const resultsBoot = await resultsVM.launch(jar.midlets[0].className);
  assert.equal(resultsBoot.ok, true, resultsBoot.error?.message);
  assert.equal(await resultsVM.nativeCall('java/lang/System', 'getProperty', '(Ljava/lang/String;)Ljava/lang/String;', null, ['microedition.configuration']), 'CLDC-1.0');
  assert.equal(await resultsVM.nativeCall('java/lang/System', 'getProperty', '(Ljava/lang/String;)Ljava/lang/String;', null, ['microedition.profiles']), 'MIDP-2.0');
  assert.equal(await resultsVM.nativeCall('java/lang/System', 'getProperty', '(Ljava/lang/String;)Ljava/lang/String;', null, ['microedition.encoding']), 'ISO8859_1');
  assert.equal(await resultsVM.nativeCall('java/lang/System', 'getProperty', '(Ljava/lang/String;)Ljava/lang/String;', null, ['unknown.property']), null);
  assert.equal(await resultsVM.runGuestMethod(resultsVM.currentMidlet, 'stopbenchmark', '()V'), true);
  assert.equal(resultsVM.currentDisplayable?.native?.title, 'Results');
  assert.ok(resultsVM.currentDisplayable?.native?.items?.length >= 30, 'Results Form should contain benchmark details and device properties.');
  assert.ok(resultsVM.currentDisplayable.native.items.some(item => String(item).includes('CLDC-1.0')));
  console.log(`PASS JBenchmark2 stopbenchmark(): Results Form rendered with ${resultsVM.currentDisplayable.native.items.length} items; ${resultsVM.instructionCount} instructions; no stack underflow.`);

  // Exercise the complete JVM category-1/category-2 stack forms, including
  // both previously missing dup2_x opcodes and pop2 on a category-2 value.
  const runSynthetic = (name, descriptor, bytecode) => resultsVM.execute(
    { name:'SyntheticStackOps', cp:[] },
    { name, descriptor, flags:0x0008, code:{ code:Uint8Array.from(bytecode), maxLocals:0 } },
    null, [], 0
  );
  assert.equal(await runSynthetic('dup2_x1_cat1','()I',[0x04,0x05,0x06,0x5d,0x57,0x57,0x57,0x57,0xac]),2);
  assert.equal(await runSynthetic('dup2_x2_cat1','()I',[0x04,0x05,0x06,0x07,0x5e,0x57,0x57,0x57,0x57,0x57,0xac]),3);
  assert.equal(await runSynthetic('dup2_x1_cat2','()J',[0x04,0x09,0x5d,0x58,0x57,0xad]),0);
  assert.equal(await runSynthetic('dup2_x2_cat2_top','()D',[0x04,0x05,0x0f,0x5e,0x58,0x57,0x57,0xaf]),1);
  assert.equal(await runSynthetic('dup2_x2_cat2_below','()I',[0x0a,0x05,0x06,0x5e,0x58,0x58,0xac]),3);
  assert.equal(await runSynthetic('dup2_x2_cat2_both','()D',[0x0a,0x0e,0x5e,0x58,0x58,0xaf]),0);
  assert.equal(await runSynthetic('dup2_cat2','()J',[0x0a,0x5c,0x58,0xad]),1);
  assert.equal(await runSynthetic('dup_x2_cat2','()I',[0x0a,0x05,0x5b,0x57,0x58,0xac]),2);
  assert.equal(typeof await runSynthetic('pop2_cat2','()V',[0x09,0x58,0xb1]),'symbol');
  assert.equal(await runSynthetic('isub_category1','()I',[0x06,0x04,0x64,0x57,0x04,0xac]),1);
  assert.equal(await runSynthetic('ladd_category2','()I',[0x0a,0x09,0x61,0x58,0x04,0xac]),1);
  assert.equal(await runSynthetic('fadd_category1','()I',[0x0c,0x0c,0x62,0x57,0x04,0xac]),1);
  assert.equal(await runSynthetic('dadd_category2','()I',[0x0f,0x0f,0x63,0x58,0x04,0xac]),1);
  console.log('PASS JVM stack forms: dup2_x1/dup2_x2 category forms, pop2, and category-width results from int/long/float/double arithmetic.');

  // MIDP List is distinct from ChoiceGroup: verify its standard item API and
  // image association instead of letting it fall through to the UI no-op.
  const list=resultsVM.makeNativeObject('javax/microedition/lcdui/List');
  await resultsVM.nativeCall('javax/microedition/lcdui/List','<init>','(Ljava/lang/String;I)V',list,['Benchmark items',1]);
  const listImage=resultsVM.makeNativeObject('javax/microedition/lcdui/Image');
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','append','(Ljava/lang/String;Ljavax/microedition/lcdui/Image;)I',list,['First',listImage]),0);
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','size','()I',list,[]),1);
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','getString','(I)Ljava/lang/String;',list,[0]),'First');
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','getImage','(I)Ljavax/microedition/lcdui/Image;',list,[0]),listImage);
  await resultsVM.nativeCall('javax/microedition/lcdui/List','setSelectedIndex','(IZ)V',list,[0,true]);
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','getSelectedIndex','()I',list,[]),0);
  const listFlags=[false];
  assert.equal(await resultsVM.nativeCall('javax/microedition/lcdui/List','getSelectedFlags','([Z)I',list,[listFlags]),1);
  assert.deepEqual(listFlags,[true]);
  console.log('PASS MIDP List: constructor, append(String,Image), size/getters, and selection state.');

  const fontVM=new CLDCVM(jar,{measureText:(font,text)=>text==='Wi'?17.25:0});
  const font=fontVM.makeNativeObject('javax/microedition/lcdui/Font');
  font.native.height=12;
  assert.equal(await fontVM.nativeCall('javax/microedition/lcdui/Font','stringWidth','(Ljava/lang/String;)I',font,['Wi']),18);
  console.log('PASS MIDP Font.stringWidth(): delegates to the host font metrics hook when available.');

  // Verify GameCanvas has its own Graphics context and flush hook.
  const gameCanvas = vm.makeNativeObject('javax/microedition/lcdui/game/GameCanvas');
  const gameGraphics = await vm.nativeCall('javax/microedition/lcdui/game/GameCanvas', 'getGraphics', '()Ljavax/microedition/lcdui/Graphics;', gameCanvas, []);
  assert.equal(gameGraphics.native.gameCanvas, true);
  await vm.nativeCall('javax/microedition/lcdui/Graphics', 'fillRect', '(IIII)V', gameGraphics, [0, 0, 20, 20]);
  const flushesBefore=flushes.length;
  await vm.nativeCall('javax/microedition/lcdui/game/GameCanvas', 'flushGraphics', '()V', gameCanvas, []);
  assert.ok(graphics.some(command => command.gameCanvas === true));
  assert.equal(flushes.length, flushesBefore+1);

  // Verify mutable Image.createImage(w,h) supplies a separate Graphics target.
  const image = await vm.nativeCall('javax/microedition/lcdui/Image', 'createImage', '(II)Ljavax/microedition/lcdui/Image;', null, [12, 16]);
  const imageGraphics = await vm.nativeCall('javax/microedition/lcdui/Image', 'getGraphics', '()Ljavax/microedition/lcdui/Graphics;', image, []);
  assert.equal(imageGraphics.native.imageTarget, image);
  console.log('PASS MIDP image/GameCanvas primitives: mutable image Graphics target, GameCanvas back-buffer marker, and flush callback.');


  // Regression: Image.createImage(byte[],off,len) must not return to guest code
  // before the browser-side decoder has populated the image dimensions.
  {
    const asyncImageVM = new CLDCVM(jar, {
      loadImageBytes: async (_bytes, imageObject, _offset, _length) => {
        await Promise.resolve();
        imageObject.native.width = 153;
        imageObject.native.height = 40;
      }
    });
    const decoded = await asyncImageVM.nativeCall(
      'javax/microedition/lcdui/Image', 'createImage', '([BII)Ljavax/microedition/lcdui/Image;',
      null, [Uint8Array.from([137,80,78,71]), 0, 4]
    );
    assert.equal(await asyncImageVM.nativeCall('javax/microedition/lcdui/Image', 'getWidth', '()I', decoded, []), 153);
    assert.equal(await asyncImageVM.nativeCall('javax/microedition/lcdui/Image', 'getHeight', '()I', decoded, []), 40);
    console.log('PASS MIDP encoded-image creation: guest getWidth/getHeight observe dimensions after async decode.');
  }

  // Regression: an empty RMS enumeration throws the MIDP InvalidRecordIDException
  // expected by games during first-run save initialization, not a Java collection exception.
  {
    const rmsVM = new CLDCVM(jar);
    const store = await rmsVM.nativeCall(
      'javax/microedition/rms/RecordStore', 'openRecordStore',
      '(Ljava/lang/String;Z)Ljavax/microedition/rms/RecordStore;', null, ['Asphalt3SaveRegression', 1]
    );
    const enumeration = await rmsVM.nativeCall(
      'javax/microedition/rms/RecordStore', 'enumerateRecords',
      '(Ljavax/microedition/rms/RecordFilter;Ljavax/microedition/rms/RecordComparator;Z)Ljavax/microedition/rms/RecordEnumeration;',
      store, [null, null, 0]
    );
    assert.equal(await rmsVM.nativeCall('javax/microedition/rms/RecordEnumeration', 'hasNextElement', '()Z', enumeration, []), 0);
    await assert.rejects(
      rmsVM.nativeCall('javax/microedition/rms/RecordEnumeration', 'nextRecordId', '()I', enumeration, []),
      error => error.className === 'javax/microedition/rms/InvalidRecordIDException'
    );
    await assert.rejects(
      rmsVM.nativeCall('javax/microedition/rms/RecordEnumeration', 'nextRecord', '()[B', enumeration, []),
      error => error.className === 'javax/microedition/rms/InvalidRecordIDException'
    );
    console.log('PASS MIDP RMS empty enumeration: nextRecordId/nextRecord throw InvalidRecordIDException.');
  }

  // Regression: JVM active use initializes a declaring class before getstatic.
  // The initializer writes 5; a read without <clinit> would incorrectly return 0.
  {
    const staticVM = new CLDCVM(jar);
    const cp = [
      null,
      { tag: 9, a: 2, b: 3 },
      { tag: 7, index: 4 },
      { tag: 12, a: 5, b: 6 },
      { tag: 1, value: 'SyntheticStaticHolder' },
      { tag: 1, value: 'value' },
      { tag: 1, value: 'I' }
    ];
    const syntheticClass = {
      name: 'SyntheticStaticHolder', superName: null, cp,
      cpUtf8: index => cp[index]?.tag === 1 ? cp[index].value : `<cp#${index}>`,
      fields: [{ name: 'value', descriptor: 'I', flags: 0x0008 }],
      methods: [
        { name: '<clinit>', descriptor: '()V', flags: 0x0008,
          code: { code: Uint8Array.from([0x08, 0xb3, 0x00, 0x01, 0xb1]), maxLocals: 0, exceptionTable: [] } }
      ]
    };
    staticVM.classes.set(syntheticClass.name, syntheticClass);
    const value = await staticVM.execute(syntheticClass,
      { name: 'readValue', descriptor: '()I', flags: 0x0008,
        code: { code: Uint8Array.from([0xb2, 0x00, 0x01, 0xac]), maxLocals: 0, exceptionTable: [] } },
      null, [], 0);
    assert.equal(value, 5);
    assert.ok(staticVM.initialized.has('SyntheticStaticHolder'));
    console.log('PASS JVM static initialization: getstatic triggers the declaring class <clinit>.');


  // Regression: the MIDP display event thread serializes paint callbacks.
  // Multiple simultaneous repaint requests are coalesced instead of racing
  // through game code that temporarily stores Graphics in a static field.
  {
    const scheduled = [];
    let active = 0, maximumActive = 0, paintCalls = 0;
    class SerializedPaintVM extends CLDCVM {
      async execute() {
        active++;
        maximumActive = Math.max(maximumActive, active);
        paintCalls++;
        await new Promise(resolve => setTimeout(resolve, 5));
        active--;
        return undefined;
      }
    }
    const paintVM = new SerializedPaintVM(jar, { scheduleRunnable: task => scheduled.push(task) });
    paintVM.classes.set('SyntheticCanvas', {
      name: 'SyntheticCanvas', superName: 'javax/microedition/lcdui/Canvas', fields: [],
      methods: [{ name: 'paint', descriptor: '(Ljavax/microedition/lcdui/Graphics;)V', flags: 0,
        code: { code: Uint8Array.from([0xb1]), maxLocals: 2, exceptionTable: [] } }]
    });
    const syntheticCanvas = paintVM.makeNativeObject('SyntheticCanvas');
    paintVM.currentDisplayable = syntheticCanvas;
    await Promise.all([paintVM.repaintCanvas(syntheticCanvas), paintVM.repaintCanvas(syntheticCanvas)]);
    assert.equal(paintCalls, 1, 'a concurrent repaint should be queued, not executed concurrently');
    assert.equal(scheduled.length, 1, 'coalesced follow-up paint should be scheduled once');
    await scheduled.shift()();
    assert.equal(paintCalls, 2);
    assert.equal(maximumActive, 1, 'paint callbacks must not overlap');
    console.log('PASS MIDP Canvas scheduling: overlapping repaint requests are serialized and coalesced.');
  }
  }
}

// JBenchmark 3D: verify that the real MIDlet starts its GameCanvas path and
// reaches the now-supported JSR-184 API. The timed benchmark worker is driven
// separately in the browser because the four published stages run for 90 s.
{
  const jar = await load('JBenchmark 3D.jar');
  const tasks = [], events = [];
  const vm = new CLDCVM(jar, {
    width: () => 240, height: () => 320,
    scheduleRunnable: task => tasks.push(task),
    onEvent: event => events.push(event),
    loadResourceBytes: path => jar.entries.get(String(path).replace(/^\/+/, '')) || null
  });
  const result = await vm.launch(jar.midlets[0].className);
  assert.equal(result.ok, true, result.error?.message);
  assert.equal(vm.currentDisplayable?.native?.title, 'Wellcome!');
  const startIndex = vm.currentDisplayable.native.commands.findIndex(command => command.native.label === 'Start');
  assert.ok(startIndex >= 0, 'JBenchmark 3D should expose its Start command.');
  await vm.dispatchCommand(startIndex);
  assert.equal(vm.currentDisplayable?.className, 'd', 'Start should select the 3D benchmark GameCanvas.');
  assert.ok(vm.isGameCanvasClass(vm.currentDisplayable.className), 'The active 3D display should use GameCanvas semantics.');
  assert.equal(tasks.length, 1, 'The timed 3D benchmark worker should be scheduled.');
  assert.ok(vm.summary().apiHits['javax/microedition/m3g/Graphics3D.getInstance()Ljavax/microedition/m3g/Graphics3D;']);
  assert.deepEqual(vm.summary().unimplemented, []);
  console.log(`PASS JBenchmark 3D.jar: welcome/Start/GameCanvas path and M3G API startup (${vm.instructionCount} instructions); timed 90-second worker queued.`);
}

// Regression: fdiv/ddiv must preserve fractional IEEE-754 quotients (never Math.trunc),
// and getfield/putfield must resolve inherited fields to the declaring superclass.
{
  const jar = await load('JBenchmark.jar');
  const vm = new CLDCVM(jar, { width: () => 240, height: () => 320 });
  const runSynth = (name, descriptor, bytecode) => vm.execute(
    { name: 'SyntheticFloatAndFieldOps', cp: [] },
    { name, descriptor, flags: 0x0008, code: { code: Uint8Array.from(bytecode), maxLocals: 2 } },
    null, [], 0
  );
  // fconst_1 (0x0c), fconst_2 (0x0d), fdiv (0x6e), freturn (0xae)
  assert.equal(await runSynth('fdiv_half', '()F', [0x0c, 0x0d, 0x6e, 0xae]), 0.5);
  // dconst_1 (0x0f), dconst_1 (0x0f), dadd (0x63), dconst_1 (0x0f), dswap? use dconst_1 / (1+1) = 0.5: dconst_1, dconst_1, dconst_1, dadd, ddiv, dreturn
  assert.equal(await runSynth('ddiv_half', '()D', [0x0f, 0x0f, 0x0f, 0x63, 0x6f, 0xaf]), 0.5);
  // idiv: iconst_3 (0x06), iconst_2 (0x05), idiv (0x6c), ireturn (0xac)
  assert.equal(await runSynth('idiv_trunc', '()I', [0x06, 0x05, 0x6c, 0xac]), 1);

  vm.classes.set('BaseFieldClass', { name: 'BaseFieldClass', superName: 'java/lang/Object', fields: [{ name: 'val', descriptor: 'I', flags: 0 }] });
  vm.classes.set('SubFieldClass', { name: 'SubFieldClass', superName: 'BaseFieldClass', fields: [] });
  const obj = vm.instantiate('SubFieldClass');
  const baseRes = vm.resolveField('BaseFieldClass', 'val', 'I');
  const subRes = vm.resolveField('SubFieldClass', 'val', 'I');
  assert.equal(subRes.key, baseRes.key, 'Subclass field ref must resolve to declaring superclass key');
  obj.fields[baseRes.key] = 42;
  assert.equal(obj.fields[subRes.key], 42);
  console.log('PASS VM regressions: fdiv/ddiv fractional precision and superclass field resolution.');
}
