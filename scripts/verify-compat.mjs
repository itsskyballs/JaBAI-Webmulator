/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import { CLDCVM, unwrapJavaString } from '../src/core/vm.js';

const events=[];let rendered=null;
const fakeJar={classes:[],entries:new Map(),manifest:{},jad:null,fileName:'compat-test.jar'};
const vm=new CLDCVM(fakeJar,{onEvent:e=>events.push(e),width:()=>240,height:()=>320,onM3GRender:async(target,world,viewport,transform)=>{rendered={target,world,viewport,transform};}});

// GameCanvas repaint() must draw into its off-screen target and expose it to flushGraphics().
const repaintEvents=[];let paintGraphics=null;
const repaintVm=new CLDCVM(fakeJar,{onGameCanvasGraphics:canvas=>repaintEvents.push(canvas),onBeginFrame:canvas=>repaintEvents.push(`begin:${canvas.className}`),onEndFrame:canvas=>repaintEvents.push(`end:${canvas.className}`)});
const gameCanvas=repaintVm.makeNativeObject('javax/microedition/lcdui/game/GameCanvas');
repaintVm.currentDisplayable=gameCanvas;
repaintVm.isCanvasClass=()=>true;repaintVm.isGameCanvasClass=()=>true;
repaintVm.findMethod=(_className,_name,descriptor)=>descriptor==='(Ljavax/microedition/lcdui/Graphics;)V'?({owner:{name:'compat/GameCanvas'},method:{name:'paint',descriptor}}):null;
repaintVm.execute=async(_owner,_method,_receiver,args)=>{paintGraphics=args[0];};
await repaintVm.repaintCanvas(gameCanvas);
assert.equal(paintGraphics.native.gameCanvas,false,'GameCanvas paint(Graphics) targets the display surface, not the private back buffer');
assert.equal(paintGraphics.native.displayTarget,true,'GameCanvas paint(Graphics) is explicitly marked as a display target');
assert.equal(paintGraphics.native.canvas,gameCanvas,'GameCanvas paint Graphics targets its GameCanvas');
assert.ok(!repaintEvents.includes(gameCanvas),'GameCanvas repaint must not misroute its paint Graphics into the private back buffer');
const backBufferGraphics=await repaintVm.nativeCall('javax/microedition/lcdui/game/GameCanvas','getGraphics','()Ljavax/microedition/lcdui/Graphics;',gameCanvas,[]);
assert.equal(backBufferGraphics.native.gameCanvas,true,'GameCanvas.getGraphics() is the only API returning the private back buffer');
assert.ok(repaintEvents.includes(gameCanvas),'GameCanvas.getGraphics() creates its back buffer');

// Nokia FullCanvas subclasses can override paint(DirectGraphics), which must
// receive a DirectGraphics wrapper sharing the same underlying Graphics state.
const fullCanvasVm=new CLDCVM(fakeJar,{onBeginFrame:()=>{},onEndFrame:()=>{}});
const fullCanvas=fullCanvasVm.makeNativeObject('compat/NokiaFullCanvas');
fullCanvasVm.currentDisplayable=fullCanvas;
fullCanvasVm.isCanvasClass=()=>true;
fullCanvasVm.isGameCanvasClass=()=>false;
let fullCanvasPaintArg=null;
fullCanvasVm.findMethod=(_className,_name,descriptor)=>descriptor==='(Lcom/nokia/mid/ui/DirectGraphics;)V'?({owner:{name:'compat/NokiaFullCanvas'},method:{name:'paint',descriptor}}):null;
fullCanvasVm.execute=async(_owner,_method,_receiver,args)=>{fullCanvasPaintArg=args[0];};
await fullCanvasVm.repaintCanvas(fullCanvas);
assert.equal(fullCanvasPaintArg.className,'com/nokia/mid/ui/DirectGraphics');
assert.equal(fullCanvasPaintArg.native.graphics.className,'javax/microedition/lcdui/Graphics');
assert.equal(fullCanvasPaintArg.native.graphics.native.canvas,fullCanvas);

// Java String, StringBuffer and Object.toString must never surface as [object Object].
const jstr=vm.makeNativeObject('java/lang/String');
await vm.nativeCall('java/lang/String','<init>','(Ljava/lang/String;)V',jstr,['JaBAI string']);
assert.equal(unwrapJavaString(jstr),'JaBAI string');
assert.equal(await vm.nativeCall('java/lang/Object','toString','()Ljava/lang/String;',jstr,[]),'JaBAI string');
assert.equal(await vm.nativeCall('java/lang/Object','toString','()Ljava/lang/String;','JBenchmark',[]),'JBenchmark','Object.toString preserves ldc string constants represented as JS primitives');
assert.equal(await vm.nativeCall('java/lang/String','toString','()Ljava/lang/String;','MIDP string',[]),'MIDP string','String.toString preserves primitive-backed string values');
assert.equal(await vm.nativeCall('java/lang/String','valueOf','(J)Ljava/lang/String;',null,[200]),'200','String.valueOf(long) does not resolve inherited JavaScript Object.prototype.valueOf');
const sb=vm.makeNativeObject('java/lang/StringBuilder');
await vm.nativeCall('java/lang/StringBuilder','<init>','(Ljava/lang/String;)V',sb,[jstr]);
await vm.nativeCall('java/lang/StringBuilder','append','(Ljava/lang/String;)Ljava/lang/StringBuilder;',sb,[' / Iyot']);
assert.equal(await vm.nativeCall('java/lang/StringBuilder','toString','()Ljava/lang/String;',sb,[]),'JaBAI string / Iyot');

// Immediate-mode M3G data model, constructor overload and Graphics3D bridge.
const va=vm.makeNativeObject('javax/microedition/m3g/VertexArray');
await vm.nativeCall('javax/microedition/m3g/VertexArray','<init>','(III)V',va,[3,3,2]);
await vm.nativeCall('javax/microedition/m3g/VertexArray','set','(II[S)V',va,[0,3,new Int16Array([-100,-100,0,100,-100,0,0,100,0])]);
const vb=vm.makeNativeObject('javax/microedition/m3g/VertexBuffer');
await vm.nativeCall('javax/microedition/m3g/VertexBuffer','setPositions','(Ljavax/microedition/m3g/VertexArray;F[F)V',vb,[va,0.01,[0,0,0]]);
await vm.nativeCall('javax/microedition/m3g/VertexBuffer','setDefaultColor','(I)V',vb,[0xffffffff]);
const ib=vm.makeNativeObject('javax/microedition/m3g/TriangleStripArray');
await vm.nativeCall('javax/microedition/m3g/TriangleStripArray','<init>','(I[I)V',ib,[0,[3]]);
const app=vm.makeNativeObject('javax/microedition/m3g/Appearance');
await vm.nativeCall('javax/microedition/m3g/Appearance','<init>','()V',app,[]);
const g3d=await vm.nativeCall('javax/microedition/m3g/Graphics3D','getInstance','()Ljavax/microedition/m3g/Graphics3D;',null,[]);
const target=vm.makeNativeObject('javax/microedition/lcdui/Graphics');
await vm.nativeCall('javax/microedition/m3g/Graphics3D','bindTarget','(Ljava/lang/Object;ZI)V',g3d,[target,true,0]);
await vm.nativeCall('javax/microedition/m3g/Graphics3D','setViewport','(IIII)V',g3d,[0,0,240,320]);
await vm.nativeCall('javax/microedition/m3g/Graphics3D','render','(Ljavax/microedition/m3g/VertexBuffer;Ljavax/microedition/m3g/IndexBuffer;Ljavax/microedition/m3g/Appearance;Ljavax/microedition/m3g/Transform;)V',g3d,[vb,ib,app,null]);
assert.equal(rendered.target,target);
assert.equal(rendered.world.type,14);
assert.equal(rendered.world.vertexBufferObject.positionArray.vertices.length,3);
assert.equal(rendered.world.submeshes[0].indexBufferObject.stripLengths[0],3);
await vm.nativeCall('javax/microedition/m3g/Graphics3D','releaseTarget','()V',g3d,[]);

// M3G camera / transform / texture state API surface.
const transform=vm.makeNativeObject('javax/microedition/m3g/Transform');
await vm.nativeCall('javax/microedition/m3g/Transform','<init>','()V',transform,[]);
await vm.nativeCall('javax/microedition/m3g/Transform','postTranslate','(FFF)V',transform,[1,2,3]);
assert.deepEqual(transform.native.matrix.slice(12,15),[1,2,3]);
const camera=vm.makeNativeObject('javax/microedition/m3g/Camera');
await vm.nativeCall('javax/microedition/m3g/Camera','<init>','()V',camera,[]);
await vm.nativeCall('javax/microedition/m3g/Camera','setPerspective','(FFFF)V',camera,[60,1.5,0.1,200]);
assert.equal(camera.native.sceneObject.fovy,60);

// RMS persistence interface and enumeration.
const rs=await vm.nativeCall('javax/microedition/rms/RecordStore','openRecordStore','(Ljava/lang/String;Z)Ljavax/microedition/rms/RecordStore;',null,['save-slot',1]);
const id=await vm.nativeCall('javax/microedition/rms/RecordStore','addRecord','([BII)I',rs,[new Uint8Array([7,8,9]),0,3]);
assert.equal(id,1);
const en=await vm.nativeCall('javax/microedition/rms/RecordStore','enumerateRecords','(Ljavax/microedition/rms/RecordFilter;Ljavax/microedition/rms/RecordComparator;Z)Ljavax/microedition/rms/RecordEnumeration;',rs,[null,null,false]);
assert.equal(await vm.nativeCall('javax/microedition/rms/RecordEnumeration','hasNextElement','()Z',en,[]),1);
assert.equal(await vm.nativeCall('javax/microedition/rms/RecordEnumeration','nextRecordId','()I',en,[]),1);

// MMAPI safe no-op player and volume control.
const player=await vm.nativeCall('javax/microedition/media/Manager','createPlayer','(Ljava/io/InputStream;Ljava/lang/String;)Ljavax/microedition/media/Player;',null,[null,'audio/midi']);
await vm.nativeCall('javax/microedition/media/Player','prefetch','()V',player,[]);
await vm.nativeCall('javax/microedition/media/Player','start','()V',player,[]);
assert.equal(await vm.nativeCall('javax/microedition/media/Player','getState','()I',player,[]),400);
const volume=await vm.nativeCall('javax/microedition/media/Player','getControl','(Ljava/lang/String;)Ljavax/microedition/media/Control;',player,['VolumeControl']);
await vm.nativeCall('javax/microedition/media/control/VolumeControl','setLevel','(I)I',volume,[55]);
assert.equal(await vm.nativeCall('javax/microedition/media/control/VolumeControl','getLevel','()I',volume,[]),55);

// Execute selected hard opcodes with hand-built methods from the exact JVM bytecode format.
const owner={name:'compat/Opcodes',cp:[null,{tag:7,index:2},{tag:4,value:NaN}],cpUtf8:i=>i===2?'[[I':''};
const run=code=>vm.execute(owner,{name:'test',descriptor:'()I',flags:0x0008,code:{maxLocals:0,code:Uint8Array.from(code)}},null,[],0);
assert.equal(await run([0x10,42,0x86,0x8b,0xac]),42,'i2f/f2i');
assert.equal(await run([0x0a,0x09,0x94,0xac]),1,'lcmp');
assert.equal(await run([0x12,2,0x12,2,0x96,0xac]),1,'fcmpg NaN');
assert.equal(await run([0x12,2,0x12,2,0x95,0xac]),-1,'fcmpl NaN');
assert.equal(await run([0x04,0xaa,0,0,0,0,0,21,0,0,0,1,0,0,0,1,0,0,0,19,0x08,0xac,0x03,0xac]),5,'tableswitch');
assert.equal(await run([0x10,7,0xab,0,0,0,0,21,0,0,0,1,0,0,0,7,0,0,0,18,0x06,0xac,0x03,0xac]),3,'lookupswitch');
const multi=await vm.execute(owner,{name:'multi',descriptor:'()[[I',flags:0x0008,code:{maxLocals:0,code:Uint8Array.from([0x05,0x06,0xc5,0,1,2,0xb0])}},null,[],0);
assert.equal(multi.length,2);assert.equal(multi[0].length,3);assert.equal(multi[1].length,3,'multianewarray');
let thrown=false;try{await vm.execute(owner,{name:'throwing',descriptor:'()V',flags:0x0008,code:{maxLocals:0,code:Uint8Array.from([0x01,0xbf])}},null,[],0);}catch(e){thrown=e.kind==='java-exception';}assert.ok(thrown,'athrow');

console.log('PASS 0.4.1 compatibility: Java String unwrapping including Object.toString and String.valueOf(long), GameCanvas display-paint versus getGraphics back-buffer routing, immediate M3G geometry, transform/camera, RMS enumeration, MMAPI stubs and target JVM opcodes.');
