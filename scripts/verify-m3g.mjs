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
