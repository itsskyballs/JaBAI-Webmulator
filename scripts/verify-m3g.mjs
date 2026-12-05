/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseJar } from '../src/core/archive.js';
import { parseM3G, m3gIndices, m3gVertices } from '../src/core/m3g.js';
import { CLDCVM } from '../src/core/vm.js';

const fileName = 'JBenchmark 3D.jar';
const jar = await parseJar(new Uint8Array(await readFile(new URL(`../test-jars/${encodeURIComponent(fileName)}`, import.meta.url))), fileName);
const scenes = [...jar.entries].filter(([path]) => String(path).toLowerCase().endsWith('.m3g'));
assert.equal(scenes.length, 4, 'The bundled JBenchmark 3D archive should contain four M3G scenes.');
const report = [];
for (const [path, bytes] of scenes) {
  const scene = await parseM3G(bytes, path);
  assert.ok(scene.sections.length >= 1, `${path} should contain at least one section.`);
  assert.ok(scene.sections.every(section => section.checksumValid), `${path} should pass all section checksums.`);
  assert.ok(scene.world?.type === 22, `${path} should expose a World root.`);
  const meshes = scene.objects.filter(object => object?.type === 14 || object?.type === 16);
  assert.ok(meshes.length > 0, `${path} should contain at least one mesh.`);
  let triangles = 0;
  for (const mesh of meshes) {
    const vertices = m3gVertices(mesh.vertexBufferObject);
    const indices = m3gIndices(mesh.submeshes?.[0]?.indexBufferObject, vertices.length);
    assert.ok(vertices.length > 0, `${path} mesh ${mesh.id} should decode vertices.`);
    assert.ok(indices.length >= 3, `${path} mesh ${mesh.id} should decode triangle indices.`);
    triangles += indices.length / 3;
  }
  const textures = scene.objects.filter(object => object?.type === 17);
  for (const texture of textures) assert.ok(texture.imageObject?.pixels?.length, `${path} texture ${texture.id} should have image pixels.`);
  report.push({ path, objects: scene.objectCount, meshes: meshes.length, triangles, textures: textures.length });
}

// Exercise the same Java-facing Loader and Graphics3D bridge used by the MIDlet.
let renderCalls = 0;
const vm = new CLDCVM(jar, {
  width: () => 240,
  height: () => 320,
  loadResourceBytes: path => jar.entries.get(String(path).replace(/^\/+/, '')) || null,
  onM3GRender: async (target, world) => {
    assert.ok(target?.className === 'javax/microedition/lcdui/Graphics', 'Graphics3D should receive the MIDP Graphics target.');
    assert.equal(world?.type, 22, 'Graphics3D should render an M3G World.');
    renderCalls++;
  }
});
const graphics = await vm.nativeCall('javax/microedition/m3g/Graphics3D', 'getInstance', '()Ljavax/microedition/m3g/Graphics3D;', null, []);
const target = vm.makeNativeObject('javax/microedition/lcdui/Graphics');
await vm.nativeCall('javax/microedition/m3g/Graphics3D', 'bindTarget', '(Ljava/lang/Object;)V', graphics, [target]);
for (const [path] of scenes) {
  const roots = await vm.nativeCall('javax/microedition/m3g/Loader', 'load', '(Ljava/lang/String;)[Ljavax/microedition/m3g/Object3D;', null, [`/${path}`]);
  assert.ok(Array.isArray(roots) && roots.length === 1, `${path} Loader.load() should return its World root.`);
  assert.equal(roots[0].className, 'javax/microedition/m3g/World');
  await vm.nativeCall('javax/microedition/m3g/Graphics3D', 'render', '(Ljavax/microedition/m3g/World;)V', graphics, [roots[0]]);
}
await vm.nativeCall('javax/microedition/m3g/Graphics3D', 'releaseTarget', '()V', graphics, []);
assert.equal(renderCalls, 4, 'Each parsed scene should be forwarded through Graphics3D.render().');
console.log(`PASS M3G parser + Java API bridge: ${report.map(x => `${x.path} (${x.objects} objects, ${x.meshes} meshes, ${x.triangles} triangles, ${x.textures} textures)`).join('; ')}.`);
console.log('PASS Graphics3D.getInstance/bindTarget/render/releaseTarget + Loader.load: 4 real benchmark scenes forwarded.');

// Procedural M3G scene graph, inheritance, Image2D dimensions, Transform.postTranslate, and IllegalStateException regressions.
const procWorld = vm.makeNativeObject('javax/microedition/m3g/World');
await vm.nativeCall('javax/microedition/m3g/World', '<init>', '()V', procWorld, []);
const procCam = vm.makeNativeObject('javax/microedition/m3g/Camera');
await vm.nativeCall('javax/microedition/m3g/Camera', '<init>', '()V', procCam, []);
await vm.nativeCall('javax/microedition/m3g/Camera', 'setPerspective', '(FFFF)V', procCam, [60, 0.75, 0.1, 500]);
await vm.nativeCall('javax/microedition/m3g/Camera', 'setTranslation', '(FFF)V', procCam, [1, 2, 10]);
assert.deepEqual(procCam.native.sceneObject.translation, [1, 2, 10], 'Camera should inherit Transformable.setTranslation');
await vm.nativeCall('javax/microedition/m3g/World', 'addChild', '(Ljavax/microedition/m3g/Node;)V', procWorld, [procCam]);
await vm.nativeCall('javax/microedition/m3g/World', 'setActiveCamera', '(Ljavax/microedition/m3g/Camera;)V', procWorld, [procCam]);
assert.equal(procWorld.native.sceneObject.children.length, 1, 'World.addChild should sync sceneObject.children');
assert.equal(procWorld.native.sceneObject.cameraObject, procCam.native.sceneObject, 'World.setActiveCamera should sync cameraObject');

const lcduiImg = vm.makeNativeObject('javax/microedition/lcdui/Image');
lcduiImg.native.image = { naturalWidth: 64, naturalHeight: 32 };
const m3gImg = vm.makeNativeObject('javax/microedition/m3g/Image2D');
await vm.nativeCall('javax/microedition/m3g/Image2D', '<init>', '(ILjava/lang/Object;)V', m3gImg, [100, lcduiImg]);
assert.equal(m3gImg.native.sceneObject.width, 64, 'Image2D(format, Image) must populate sceneObject.width');
assert.equal(m3gImg.native.sceneObject.height, 32, 'Image2D(format, Image) must populate sceneObject.height');

const tr = vm.makeNativeObject('javax/microedition/m3g/Transform');
await vm.nativeCall('javax/microedition/m3g/Transform', '<init>', '()V', tr, []);
await vm.nativeCall('javax/microedition/m3g/Transform', 'postRotate', '(FFFF)V', tr, [90, 0, 1, 0]);
await vm.nativeCall('javax/microedition/m3g/Transform', 'postTranslate', '(FFF)V', tr, [0, 0, 5]);
assert.ok(Math.abs(tr.native.matrix[12] - 5) < 1e-5 && Math.abs(tr.native.matrix[14]) < 1e-5, 'Transform.postTranslate must apply M * T');

await assert.rejects(
  () => vm.nativeCall('javax/microedition/m3g/Graphics3D', 'render', '(Ljavax/microedition/m3g/World;)V', graphics, [procWorld]),
  err => err.kind === 'java-exception' && err.className === 'java/lang/IllegalStateException',
  'Graphics3D.render() without bindTarget() should throw catchable IllegalStateException'
);
console.log('PASS M3G procedural scene graph, inheritance, Image2D dimensions, Transform, and Graphics3D exception regressions.');

// Graphics3D multi-draw immediate-mode lifecycle: clear() -> N * render() -> releaseTarget().
let g3dClears = 0, g3dRenders = 0, g3dReleases = 0;
const m3gLifecycleVm = new CLDCVM(jar, {
  width: () => 240,
  height: () => 320,
  onM3GClear: async () => { g3dClears++; },
  onM3GRender: async (_t, _w, _vp, _tr, opts) => {
    assert.equal(opts?.clear, false, 'Immediate-mode render() after clear() must not clear the WebGL buffer');
    assert.equal(opts?.composite, false, 'Intermediate render() must defer compositing until releaseTarget()');
    g3dRenders++;
  },
  onM3GRelease: async () => { g3dReleases++; }
});
const g3d = await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'getInstance', '()Ljavax/microedition/m3g/Graphics3D;', null, []);
const gTarget = m3gLifecycleVm.makeNativeObject('javax/microedition/lcdui/Graphics');
const bg = m3gLifecycleVm.makeNativeObject('javax/microedition/m3g/Background');
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Background', '<init>', '()V', bg, []);
const vb = m3gLifecycleVm.makeNativeObject('javax/microedition/m3g/VertexBuffer');
const ib = m3gLifecycleVm.makeNativeObject('javax/microedition/m3g/TriangleStripArray');
const ap = m3gLifecycleVm.makeNativeObject('javax/microedition/m3g/Appearance');
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'bindTarget', '(Ljava/lang/Object;ZI)V', g3d, [gTarget, true, 0]);
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'clear', '(Ljavax/microedition/m3g/Background;)V', g3d, [bg]);
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'render', '(Ljavax/microedition/m3g/VertexBuffer;Ljavax/microedition/m3g/IndexBuffer;Ljavax/microedition/m3g/Appearance;Ljavax/microedition/m3g/Transform;)V', g3d, [vb, ib, ap, null]);
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'render', '(Ljavax/microedition/m3g/VertexBuffer;Ljavax/microedition/m3g/IndexBuffer;Ljavax/microedition/m3g/Appearance;Ljavax/microedition/m3g/Transform;)V', g3d, [vb, ib, ap, null]);
await m3gLifecycleVm.nativeCall('javax/microedition/m3g/Graphics3D', 'releaseTarget', '()V', g3d, []);
assert.deepEqual([g3dClears, g3dRenders, g3dReleases], [1, 2, 1], 'Graphics3D should clear once, accumulate draws, and composite on releaseTarget');
console.log('PASS Graphics3D immediate-mode multi-draw clear/render/releaseTarget lifecycle.');
