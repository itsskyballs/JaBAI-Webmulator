import { m3gIndices, m3gVertices } from './m3g.js';

const mat4 = {
  identity: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return out;
  },
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan((fovy * Math.PI / 180) / 2), nf = 1 / (near - far), out = new Float32Array(16);
    out[0] = f / (aspect || 1); out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
    return out;
  },
  orthographic(height, aspect, near, far) {
    const halfHeight = Math.max(Math.abs(height) * 0.5, 1e-6);
    const halfWidth = halfHeight * Math.max(Math.abs(aspect) || 1, 1e-6);
    const left = -halfWidth, right = halfWidth, bottom = -halfHeight, top = halfHeight;
    const lr = 1 / (left - right), bt = 1 / (bottom - top), nf = 1 / (near - far);
    const out = mat4.identity();
    out[0] = -2 * lr; out[5] = -2 * bt; out[10] = 2 * nf;
    out[12] = (left + right) * lr; out[13] = (top + bottom) * bt; out[14] = (far + near) * nf;
    return out;
  },
  invert(a) {
    const out = new Float32Array(16);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return mat4.identity(); det = 1 / det;
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; out[11] = (a21 * b02 - a20 * b04 + a22 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  },
  local(node) {
    if (node?.matrix?.length === 16) return new Float32Array(node.matrix);
    const t = node?.translation || [0, 0, 0], s = node?.scale || [1, 1, 1], axis = node?.orientationAxis || [0, 0, 1];
    const a = (node?.orientationAngle || 0) * Math.PI / 180, len = Math.hypot(...axis) || 1;
    const x = axis[0] / len, y = axis[1] / len, z = axis[2] / len, c = Math.cos(a), q = Math.sin(a), d = 1 - c;
    const rotation = new Float32Array([
      x*x*d+c, y*x*d+z*q, z*x*d-y*q, 0,
      x*y*d-z*q, y*y*d+c, z*y*d+x*q, 0,
      x*z*d+y*q, y*z*d-x*q, z*z*d+c, 0,
      0, 0, 0, 1
    ]);
    const scaleTranslate = new Float32Array([s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, t[0], t[1], t[2], 1]);
    return mat4.multiply(scaleTranslate, rotation);
  },
  world(node) {
    const chain = []; let current = node; let guard = 0;
    while (current && guard++ < 64) { chain.push(current); current = current.parent || null; }
    let out = mat4.identity();
    for (let i = chain.length - 1; i >= 0; i--) out = mat4.multiply(out, mat4.local(chain[i]));
    return out;
  }
};

function compileShader(gl, type, source) {
  const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const error = gl.getShaderInfoLog(shader) || 'unknown shader error'; gl.deleteShader(shader);
    throw new Error(`JaBAI Iyot shader compilation failed: ${error}`);
  }
  return shader;
}
function makeProgram(gl) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, `
    attribute vec3 aPosition; attribute vec4 aColor; attribute vec2 aTexCoord;
    uniform mat4 uMvp; varying vec4 vColor; varying vec2 vTexCoord;
    void main(){gl_Position=uMvp*vec4(aPosition,1.0);vColor=aColor;vTexCoord=aTexCoord;}
  `);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, `
    precision mediump float; varying vec4 vColor; varying vec2 vTexCoord;
    uniform sampler2D uTexture; uniform float uUseTexture;
    void main(){vec4 texel=mix(vec4(1.0),texture2D(uTexture,vTexCoord),uUseTexture);gl_FragColor=vColor*texel;}
  `);
  const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`JaBAI Iyot program link failed: ${gl.getProgramInfoLog(p) || 'unknown link error'}`);
  return {
    program: p,
    position: gl.getAttribLocation(p, 'aPosition'), color: gl.getAttribLocation(p, 'aColor'), texCoord: gl.getAttribLocation(p, 'aTexCoord'),
    mvp: gl.getUniformLocation(p, 'uMvp'), useTexture: gl.getUniformLocation(p, 'uUseTexture'), texture: gl.getUniformLocation(p, 'uTexture')
  };
}
function colorFor(appearance, vertexBuffer) {
  const color = appearance?.materialObject?.diffuseColor || vertexBuffer?.defaultColor || [0.72, 0.78, 0.88, 1];
  return [color[0] ?? 0.72, color[1] ?? 0.78, color[2] ?? 0.88, color[3] ?? 1];
}
function makeVertexColors(vertexBuffer, count, base) {
  const array = vertexBuffer?.colorArray, out = new Float32Array(count * 4);
  const mask = array?.componentSize === 1 ? 0xff : 0xffff;
  for (let i = 0; i < count; i++) {
    const values = array?.vertices?.[i];
    if (!values) { out.set(base, i * 4); continue; }
    for (let c = 0; c < 4; c++) {
      const fallback = c === 3 ? mask : values[0] ?? mask;
      out[i * 4 + c] = ((values[c] ?? fallback) & mask) / mask;
    }
  }
  return out;
}
function makeUVs(vertexBuffer, count) {
  const tc = vertexBuffer?.texCoords?.[0], array = tc?.arrayObject, out = new Float32Array(count * 2);
  if (!array?.vertices) return out;
  for (let i = 0; i < count; i++) {
    const v = array.vertices[i] || [0, 0];
    out[i * 2] = (v[0] || 0) * (tc.scale || 1) + (tc.bias?.[0] || 0);
    out[i * 2 + 1] = 1 - ((v[1] || 0) * (tc.scale || 1) + (tc.bias?.[1] || 0));
  }
  return out;
}
function rgbaImageData(image) {
  if (!image?.pixels || !image.width || !image.height) return null;
  const count = image.width * image.height, src = image.pixels, out = new Uint8Array(count * 4);
  const components = ({ 96:1, 97:1, 98:2, 99:3, 100:4 })[image.format] || 4;
  const palette = image.palette?.length ? image.palette : null;
  const source = palette ? Array.from({ length: count }, (_, i) => {
    const start = (src[i] & 255) * components;
    return Array.from({ length: components }, (_, c) => palette[start + c] ?? (c === 3 ? 255 : 0));
  }) : null;
  for (let i = 0; i < count; i++) {
    const p = palette ? source[i] : Array.from({ length: components }, (_, c) => src[i * components + c] ?? (c === components - 1 ? 255 : 0));
    if (image.format === 96) out.set([255, 255, 255, p[0]], i * 4);
    else if (image.format === 97) out.set([p[0], p[0], p[0], 255], i * 4);
    else if (image.format === 98) out.set([p[0], p[0], p[0], p[1]], i * 4);
    else if (image.format === 99) out.set([p[0], p[1], p[2], 255], i * 4);
    else if (image.format === 100) out.set([p[0], p[1], p[2], p[3]], i * 4);
    else out.set([p[0] ?? 255, p[1] ?? 255, p[2] ?? 255, p[3] ?? 255], i * 4);
  }
  return out;
}

export class IyotGraphicsProMax {
  constructor({ width = 240, height = 320, onStatus = () => {} } = {}) {
    this.canvas = document.createElement('canvas'); this.canvas.width = width; this.canvas.height = height;
    this.gl = this.canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }) || this.canvas.getContext('experimental-webgl', { alpha: true, antialias: true, depth: true, preserveDrawingBuffer: false });
    if (!this.gl) throw new Error('WebGL is unavailable in this Chromium session.');
    this.glInfo = { version: this.gl.getParameter(this.gl.VERSION), renderer: this.gl.getParameter(this.gl.RENDERER), vendor: this.gl.getParameter(this.gl.VENDOR) };
    this.shader = makeProgram(this.gl); this.cache = new WeakMap(); this.textureCache = new WeakMap(); this.onStatus = onStatus;
    this.gl.useProgram(this.shader.program);
    this.whiteTexture = this.gl.createTexture(); this.gl.activeTexture(this.gl.TEXTURE0); this.gl.bindTexture(this.gl.TEXTURE_2D, this.whiteTexture); this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, 1, 1, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array([255,255,255,255])); this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_MIN_FILTER,this.gl.NEAREST); this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_MAG_FILTER,this.gl.NEAREST); this.gl.uniform1i(this.shader.texture,0);
    this.renderCount = 0; this.drawCalls = 0; this.triangleCount = 0; this.textureCount = 0; this.lastScene = '';
    this.gl.enable(this.gl.DEPTH_TEST); this.gl.depthFunc(this.gl.LEQUAL); this.gl.disable(this.gl.CULL_FACE);
    this.onStatus({ state: 'ready', ...this.glInfo });
  }
  resize(width, height) {
    const w = Math.max(1, width | 0), h = Math.max(1, height | 0);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  getMeshBuffers(mesh, submesh) {
    let meshCache = this.cache.get(mesh); if (!meshCache) { meshCache = new Map(); this.cache.set(mesh, meshCache); }
    const key = submesh || mesh.submeshes?.[0] || mesh;
    const old = meshCache.get(key); if (old) return old;
    const vb = mesh.vertexBufferObject, vertices = m3gVertices(vb), indices = m3gIndices(submesh?.indexBufferObject, vertices.length);
    if (!vertices.length || !indices.length) return null;
    const positions = new Float32Array(vertices.flat()), colors = makeVertexColors(vb, vertices.length, colorFor(submesh?.appearanceObject, vb)), uvs = makeUVs(vb, vertices.length);
    const gl = this.gl;
    const positionBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer); gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    const colorBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer); gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
    const uvBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer); gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    const indexBuffer = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const record = { positionBuffer, colorBuffer, uvBuffer, indexBuffer, indexCount: indices.length };
    meshCache.set(key, record); return record;
  }
  getTexture(textureObject) {
    if (!textureObject?.imageObject) return null;
    const old = this.textureCache.get(textureObject); if (old) return old;
    const rgba = rgbaImageData(textureObject.imageObject); if (!rgba) return null;
    const gl = this.gl, texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const width=textureObject.imageObject.width|0,height=textureObject.imageObject.height|0;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    const isPowerOfTwo=n=>n>0&&(n&(n-1))===0;
    const npot=!isPowerOfTwo(width)||!isPowerOfTwo(height);
    const wrapS = !npot && textureObject.wrappingS === 241 ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    const wrapT = !npot && textureObject.wrappingT === 241 ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, textureObject.imageFilter === 210 ? gl.NEAREST : gl.LINEAR);
    const usesMipmaps=textureObject.levelFilter===209||textureObject.levelFilter===210;
    if (!npot && usesMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    const imageLinear=textureObject.imageFilter===209;
    let minFilter=imageLinear?gl.LINEAR:gl.NEAREST;
    if(!npot&&usesMipmaps){
      if(textureObject.levelFilter===209)minFilter=imageLinear?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST_MIPMAP_LINEAR;
      else minFilter=imageLinear?gl.LINEAR_MIPMAP_NEAREST:gl.NEAREST_MIPMAP_NEAREST;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
    this.textureCache.set(textureObject, texture); this.textureCount++; return texture;
  }
  makeCamera(world, width, height) {
    const camera = world?.cameraObject || world?.runtimeCameraObject || null;
    const aspect=camera?.aspectRatio || width / height;
    const near=Number.isFinite(camera?.near)?camera.near:0.1,far=Number.isFinite(camera?.far)?camera.far:1000;
    let projection = camera?.projectionType===49
      ? mat4.orthographic(camera?.fovy || 2,aspect,near,far)
      : mat4.perspective(camera?.fovy || 50,aspect,near,far);
    if (camera?.projectionType === 48 && camera.projectionMatrix?.length === 16) projection = new Float32Array(camera.projectionMatrix);
    const cameraWorld = camera ? mat4.world(camera) : mat4.identity();
    if (!camera) cameraWorld[14] = 18;
    return mat4.multiply(projection, mat4.invert(cameraWorld));
  }
  render(world, { targetContext = null, viewport = null, width = this.canvas.width, height = this.canvas.height, rootTransform = null } = {}) {
    this.resize(width, height); const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const background = world?.backgroundObject?.backgroundColor || world?.runtimeBackgroundColor || [0.025, 0.045, 0.08, 1];
    gl.clearColor(background[0] ?? 0.025, background[1] ?? 0.045, background[2] ?? 0.08, background[3] ?? 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shader.program);
    const vp = viewport || { x: 0, y: 0, width: this.canvas.width, height: this.canvas.height };
    gl.viewport(vp.x || 0, vp.y || 0, Math.max(1, vp.width || this.canvas.width), Math.max(1, vp.height || this.canvas.height));
    const camera = this.makeCamera(world, vp.width || this.canvas.width, vp.height || this.canvas.height);
    this.drawCalls = 0; this.triangleCount = 0;
    const visit = (node, parentMatrix, depth) => {
      if (!node || depth > 64 || node.enableRendering === false) return;
      const model = mat4.multiply(parentMatrix, mat4.local(node));
      let renderNode = node;
      if(node.type===18 && node.imageObject?.pixels) {
        const iw=node.imageObject.width||1,ih=node.imageObject.height||1,w=Math.abs(node.cropWidth||iw),h=Math.abs(node.cropHeight||ih);
        node._iyotSpriteMesh ||= {id:-(node.id||1),type:14,nativeType:'Mesh',enableRendering:true,translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],vertexBufferObject:{positionArray:{vertices:[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],vertexCount:4,componentCount:3,componentSize:4},positionScale:1,positionBias:[0,0,0],defaultColor:[1,1,1,1],texCoords:[{arrayObject:{vertices:[[0,0],[1,0],[1,1],[0,1]]},scale:1,bias:[0,0,0]}]},submeshes:[{indexBufferObject:{indices:[0,1,2,0,2,3],stripLengths:[]},appearanceObject:node.appearanceObject||{textureObjects:[{imageObject:node.imageObject}]}}],children:[]};
        renderNode=node._iyotSpriteMesh;
      }
      if (renderNode.type === 14 || renderNode.type === 16) {
        const submeshes = renderNode.submeshes?.length ? renderNode.submeshes : [null];
        for (const submesh of submeshes) {
          const buffers = this.getMeshBuffers(renderNode, submesh); if (!buffers) continue;
          const mvp = mat4.multiply(camera, model); gl.uniformMatrix4fv(this.shader.mvp, false, mvp);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers.positionBuffer); gl.enableVertexAttribArray(this.shader.position); gl.vertexAttribPointer(this.shader.position, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers.colorBuffer); gl.enableVertexAttribArray(this.shader.color); gl.vertexAttribPointer(this.shader.color, 4, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uvBuffer); gl.enableVertexAttribArray(this.shader.texCoord); gl.vertexAttribPointer(this.shader.texCoord, 2, gl.FLOAT, false, 0, 0);
          const appearance=submesh?.appearanceObject,comp=appearance?.compositingModeObject,poly=appearance?.polygonModeObject;
          if(comp?.blending && comp.blending!==68){gl.enable(gl.BLEND);if(comp.blending===65)gl.blendFunc(gl.SRC_ALPHA,gl.ONE);else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}else gl.disable(gl.BLEND);
          if(comp?.depthTestEnabled===false)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);gl.depthMask(comp?.depthWriteEnabled===false?false:true);
          if(poly?.culling===162)gl.disable(gl.CULL_FACE);else {gl.enable(gl.CULL_FACE);gl.cullFace(poly?.culling===161?gl.FRONT:gl.BACK);}if(poly?.winding===169)gl.frontFace(gl.CW);else gl.frontFace(gl.CCW);
          const textureObject = appearance?.textureObjects?.[0] || null, texture = this.getTexture(textureObject);
          gl.uniform1f(this.shader.useTexture, texture ? 1 : 0);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture || this.whiteTexture); gl.uniform1i(this.shader.texture, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indexBuffer); gl.drawElements(gl.TRIANGLES, buffers.indexCount, gl.UNSIGNED_SHORT, 0);
          this.drawCalls++; this.triangleCount += buffers.indexCount / 3;
        }
      }
      for (const child of node.children || []) visit(child, model, depth + 1);
    };
    visit(world, rootTransform ? new Float32Array(rootTransform) : mat4.identity(), 0); gl.flush(); this.renderCount++; this.lastScene = world?.fileName || world?.nativeType || 'M3G World';
    if (targetContext) { targetContext.save(); targetContext.setTransform(1, 0, 0, 1, 0, 0); targetContext.drawImage(this.canvas, 0, 0, this.canvas.width, this.canvas.height); targetContext.restore(); }
    const stats = { renderCount: this.renderCount, drawCalls: this.drawCalls, triangles: this.triangleCount, textures: this.textureCount, objects: world?.scene?.objectCount || 0, gl: this.glInfo };
    this.onStatus({ state: 'rendered', ...stats }); return stats;
  }
  renderSelfTest({ targetContext = null, width = this.canvas.width, height = this.canvas.height, time = 0 } = {}) {
    this.resize(width, height); const gl = this.gl; gl.viewport(0, 0, width, height); gl.clearColor(0.035, 0.09, 0.16, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.shader.program);
    const positions = new Float32Array([
      -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1,
      -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1, -1
    ]);
    const faceColors = [[1, .25, .32, 1], [.22, .8, .92, 1], [.98, .72, .19, 1], [.42, .88, .54, 1], [.7, .48, .98, 1], [.98, .48, .75, 1]];
    const colors = new Float32Array(8 * 4); for (let i = 0; i < 8; i++) colors.set(faceColors[Math.floor(i / 2) % faceColors.length], i * 4);
    const indices = new Uint16Array([0,1,2,0,2,3,4,5,6,4,6,7,0,4,7,0,7,1,3,2,6,3,6,5,1,7,6,1,6,2,0,3,5,0,5,4]);
    const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STREAM_DRAW); gl.enableVertexAttribArray(this.shader.position); gl.vertexAttribPointer(this.shader.position, 3, gl.FLOAT, false, 0, 0);
    const cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STREAM_DRAW); gl.enableVertexAttribArray(this.shader.color); gl.vertexAttribPointer(this.shader.color, 4, gl.FLOAT, false, 0, 0);
    const ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(8 * 2), gl.STREAM_DRAW); gl.enableVertexAttribArray(this.shader.texCoord); gl.vertexAttribPointer(this.shader.texCoord, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.whiteTexture); gl.uniform1i(this.shader.texture,0); gl.uniform1f(this.shader.useTexture, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STREAM_DRAW);
    const model = mat4.identity(), angle = time * .0008, cs = Math.cos(angle), sn = Math.sin(angle);
    model[0] = cs; model[2] = -sn; model[8] = sn; model[10] = cs; model[12] = 0; model[13] = 0; model[14] = -4;
    const projection = mat4.perspective(48, width / height, .1, 100); gl.uniformMatrix4fv(this.shader.mvp, false, mat4.multiply(projection, model));
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0); gl.flush();
    gl.disableVertexAttribArray(this.shader.position); gl.disableVertexAttribArray(this.shader.color); gl.disableVertexAttribArray(this.shader.texCoord);
    gl.bindBuffer(gl.ARRAY_BUFFER,null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
    gl.deleteBuffer(pb); gl.deleteBuffer(cb); gl.deleteBuffer(ub); gl.deleteBuffer(ib);
    if (targetContext) { targetContext.save(); targetContext.setTransform(1, 0, 0, 1, 0, 0); targetContext.drawImage(this.canvas, 0, 0, width, height); targetContext.restore(); }
    this.renderCount++; this.drawCalls = 1; this.triangleCount = 12;
    return { ok: gl.getError() === gl.NO_ERROR, renderCount: this.renderCount, drawCalls: 1, triangles: 12, textures: this.textureCount, gl: this.glInfo };
  }
}

export function createIyotGraphicsProMax(options) { return new IyotGraphicsProMax(options); }
