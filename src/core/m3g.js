/* SPDX-License-Identifier: MIT */
const IDENTIFIER = [0xab,0x4a,0x53,0x52,0x31,0x38,0x34,0xbb,0x0d,0x0a,0x1a,0x0a];

function adler32(bytes) {
  let a = 1, b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return (((b << 16) | a) >>> 0);
}

async function inflateZlib(bytes) {
  if (typeof DecompressionStream === 'function') {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (error) {
      if (typeof process !== 'undefined' && process.versions?.node) {
        const zlib = await import('node:zlib');
        return new Uint8Array(zlib.inflateSync(bytes));
      }
      throw error;
    }
  }
  if (typeof process !== 'undefined' && process.versions?.node) {
    const zlib = await import('node:zlib');
    return new Uint8Array(zlib.inflateSync(bytes));
  }
  throw new Error('This browser does not provide the required zlib decompressor.');
}

class Reader {
  constructor(bytes, label='M3G data') { this.bytes = bytes; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); this.pos = 0; this.label = label; }
  need(n) { if (!Number.isInteger(n) || n < 0 || this.pos + n > this.bytes.length) throw new Error(`${this.label}: truncated data at ${this.pos} (need ${n}, have ${this.bytes.length-this.pos}).`); }
  u8() { this.need(1); return this.view.getUint8(this.pos++); }
  i8() { this.need(1); return this.view.getInt8(this.pos++); }
  u16() { this.need(2); const v=this.view.getUint16(this.pos,true);this.pos+=2;return v; }
  i16() { this.need(2); const v=this.view.getInt16(this.pos,true);this.pos+=2;return v; }
  u32() { this.need(4); const v=this.view.getUint32(this.pos,true);this.pos+=4;return v; }
  i32() { this.need(4); const v=this.view.getInt32(this.pos,true);this.pos+=4;return v; }
  f32() { this.need(4); const v=this.view.getFloat32(this.pos,true);this.pos+=4;return v; }
  bool() { const v=this.u8(); if(v>1) throw new Error(`${this.label}: invalid boolean ${v}.`); return !!v; }
  bytesN(n) { this.need(n); const out=this.bytes.slice(this.pos,this.pos+n);this.pos+=n;return out; }
  byteArray() { return this.bytesN(this.u32()); }
  string() { const start=this.pos; while(this.pos<this.bytes.length && this.bytes[this.pos]!==0)this.pos++;this.need(1);const value=new TextDecoder('utf-8').decode(this.bytes.subarray(start,this.pos));this.pos++;return value; }
  vec3() { return [this.f32(),this.f32(),this.f32()]; }
  matrix() { return Array.from({length:16},()=>this.f32()); }
  color3() { return [this.u8()/255,this.u8()/255,this.u8()/255]; }
  color4() { return [this.u8()/255,this.u8()/255,this.u8()/255,this.u8()/255]; }
  refs() { const n=this.u32(); if(n>100000)throw new Error(`${this.label}: unreasonable reference count ${n}.`); return Array.from({length:n},()=>this.u32()); }
  finish() { if(this.pos!==this.bytes.length) throw new Error(`${this.label}: ${this.bytes.length-this.pos} unconsumed bytes at ${this.pos}.`); }
}

function parseObject3D(r) {
  const base = { userID:r.u32(), animationTracks:r.refs(), userParameters:[] };
  const count=r.u32(); if(count>100000)throw new Error('M3G user parameter count is unreasonable.');
  for(let i=0;i<count;i++)base.userParameters.push({id:r.u32(),value:r.byteArray()});
  return base;
}
function parseTransformable(r) {
  const t={translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],matrix:null};
  if(r.bool()){t.translation=r.vec3();t.scale=r.vec3();t.orientationAngle=r.f32();t.orientationAxis=r.vec3();}
  if(r.bool())t.matrix=r.matrix();
  return t;
}
function parseNode(r) {
  const n={enableRendering:r.bool(),enablePicking:r.bool(),alphaFactor:r.u8()/255,scope:r.u32(),alignment:null};
  if(r.bool())n.alignment={zTarget:r.u8(),yTarget:r.u8(),zReference:r.u32(),yReference:r.u32()};
  return n;
}
function parseMeshData(r) { return {vertexBuffer:r.u32(),submeshes:Array.from({length:checkedCount(r.u32(),'submesh')},()=>({indexBuffer:r.u32(),appearance:r.u32()}))}; }
function checkedCount(n,what) { if(n>100000)throw new Error(`M3G ${what} count is unreasonable: ${n}.`);return n; }
function parseObject(type, data, index) {
  const r=new Reader(data,`M3G object #${index} type ${type}`);
  const o={id:index,type,userID:0,animationTracks:[],children:[],nativeType:({1:'AnimationController',2:'AnimationTrack',3:'Appearance',4:'Background',5:'Camera',6:'CompositingMode',7:'Fog',8:'PolygonMode',9:'Group',10:'Image2D',11:'TriangleStripArray',12:'Light',13:'Material',14:'Mesh',15:'MorphingMesh',16:'SkinnedMesh',17:'Texture2D',18:'Sprite3D',19:'KeyframeSequence',20:'VertexArray',21:'VertexBuffer',22:'World'})[type]||`ObjectType${type}`};
  if(type===0){o.version=[r.u8(),r.u8()];o.hasExternalReferences=r.bool();o.totalFileSize=r.u32();o.approximateContentSize=r.u32();o.authoringField=r.string();return o;}
  Object.assign(o,parseObject3D(r));
  let transformable=false,node=false;
  if([5,9,12,14,16,18,22].includes(type)){Object.assign(o,parseTransformable(r),parseNode(r));node=true;}
  else if(type===17){Object.assign(o,parseTransformable(r));transformable=true;}
  switch(type){
    case 1:
      Object.assign(o,{speed:r.f32(),weight:r.f32(),activeIntervalStart:r.i32(),activeIntervalEnd:r.i32(),referenceSequenceTime:r.f32(),referenceWorldTime:r.i32()});break;
    case 2:Object.assign(o,{keyframeSequence:r.u32(),animationController:r.u32(),propertyID:r.u32()});break;
    case 3:Object.assign(o,{layer:r.u8(),compositingMode:r.u32(),fog:r.u32(),polygonMode:r.u32(),material:r.u32(),textures:r.refs()});break;
    case 4:Object.assign(o,{backgroundColor:r.color4(),backgroundImage:r.u32(),backgroundImageModeX:r.u8(),backgroundImageModeY:r.u8(),cropX:r.i32(),cropY:r.i32(),cropWidth:r.i32(),cropHeight:r.i32(),depthClearEnabled:r.bool(),colorClearEnabled:r.bool()});break;
    case 6:Object.assign(o,{depthTestEnabled:r.bool(),depthWriteEnabled:r.bool(),colorWriteEnabled:r.bool(),alphaWriteEnabled:r.bool(),blending:r.u8(),alphaThreshold:r.u8()/255,depthOffsetFactor:r.f32(),depthOffsetUnits:r.f32()});break;
    case 7:Object.assign(o,{color:r.color3(),mode:r.u8(),density:r.f32(),near:r.f32(),far:r.f32()});break;
    case 5:{const projectionType=r.u8();o.projectionType=projectionType;if(projectionType===48)o.projectionMatrix=r.matrix();else{o.fovy=r.f32();o.aspectRatio=r.f32();o.near=r.f32();o.far=r.f32();}break;}
    case 8:Object.assign(o,{culling:r.u8(),shading:r.u8(),winding:r.u8(),twoSidedLightingEnabled:r.bool(),localCameraLightingEnabled:r.bool(),perspectiveCorrectionEnabled:r.bool()});break;
    case 9:o.childRefs=r.refs();break;
    case 10:{o.format=r.u8();o.mutable=r.bool();o.width=r.u32();o.height=r.u32();if(!o.mutable){o.palette=r.byteArray();o.pixels=r.byteArray();}break;}
    case 11:{const encoding=r.u8();o.encoding=encoding;if(encoding===0)o.startIndex=r.u32();else if(encoding===1)o.startIndex=r.u8();else if(encoding===2)o.startIndex=r.u16();else if(encoding===128)o.indices=Array.from({length:checkedCount(r.u32(),'index')},()=>r.u32());else if(encoding===129){const count=checkedCount(r.u32(),'index');o.indices=Array.from({length:count},()=>r.u8());}else if(encoding===130)o.indices=Array.from({length:checkedCount(r.u32(),'index')},()=>r.u16());else throw new Error(`M3G TriangleStripArray has unsupported encoding ${encoding}.`);o.stripLengths=Array.from({length:checkedCount(r.u32(),'strip')},()=>r.u32());break;}
    case 12:Object.assign(o,{attenuationConstant:r.f32(),attenuationLinear:r.f32(),attenuationQuadratic:r.f32(),color:r.color3(),mode:r.u8(),intensity:r.f32(),spotAngle:r.f32(),spotExponent:r.f32()});break;
    case 13:Object.assign(o,{ambientColor:r.color3(),diffuseColor:r.color4(),emissiveColor:r.color3(),specularColor:r.color3(),shininess:r.f32(),vertexColorTrackingEnabled:r.bool()});break;
    case 14:Object.assign(o,parseMeshData(r));break;
    case 15:Object.assign(o,parseMeshData(r));o.morphTargets=r.refs();o.initialWeights=Array.from({length:o.morphTargets.length},()=>r.f32());break;
    case 16:Object.assign(o,parseMeshData(r));o.skeleton=r.u32();o.bones=Array.from({length:checkedCount(r.u32(),'bone')},()=>({node:r.u32(),firstVertex:r.u32(),vertexCount:r.u32(),weight:r.i32()}));break;
    case 17:Object.assign(o,{image:r.u32(),blendColor:r.color3(),blending:r.u8(),wrappingS:r.u8(),wrappingT:r.u8(),levelFilter:r.u8(),imageFilter:r.u8()});break;
    case 19:{o.interpolation=r.u8();o.repeatMode=r.u8();o.encoding=r.u8();o.duration=r.u32();o.validRangeFirst=r.u32();o.validRangeLast=r.u32();o.componentCount=checkedCount(r.u32(),'keyframe component');o.keyframeCount=checkedCount(r.u32(),'keyframe');if(o.encoding===1||o.encoding===2){o.bias=Array.from({length:o.componentCount},()=>r.f32());o.scale=Array.from({length:o.componentCount},()=>r.f32());}o.keyframes=[];for(let i=0;i<o.keyframeCount;i++){const time=r.u32();let values=[];for(let c=0;c<o.componentCount;c++){let v=o.encoding===0?r.f32():o.encoding===1?r.u8():r.u16();if(o.encoding!==0)v=o.bias[c]+(v/(o.encoding===1?255:65535))*o.scale[c];values.push(v);}o.keyframes.push({time,values});}break;}
    case 20:{o.componentSize=r.u8();o.componentCount=r.u8();o.encoding=r.u8();o.vertexCount=r.u16();if(![1,2].includes(o.componentSize)||![2,3,4].includes(o.componentCount)||![0,1].includes(o.encoding))throw new Error(`M3G VertexArray #${index} has unsupported format.`);const acc=new Array(o.componentCount).fill(0);o.vertices=[];for(let i=0;i<o.vertexCount;i++){const v=[];for(let c=0;c<o.componentCount;c++){let x=o.componentSize===1?r.i8():r.i16();if(o.encoding===1){const modulus=o.componentSize===1?256:65536;acc[c]=(acc[c]+x+modulus)%modulus;if(o.componentSize===1&&acc[c]>127)acc[c]-=256;if(o.componentSize===2&&acc[c]>32767)acc[c]-=65536;x=acc[c];}v.push(x);}o.vertices.push(v);}break;}
    case 21:{o.defaultColor=r.color4();o.positions=r.u32();o.positionBias=r.vec3();o.positionScale=r.f32();o.normals=r.u32();o.colors=r.u32();o.texCoords=[];const tc=checkedCount(r.u32(),'texture coordinate array');for(let i=0;i<tc;i++)o.texCoords.push({array:r.u32(),bias:r.vec3(),scale:r.f32()});break;}
    case 22:o.childRefs=r.refs();o.activeCamera=r.u32();o.background=r.u32();break;
    case 18:Object.assign(o,{image:r.u32(),appearance:r.u32(),scaled:r.bool(),cropX:r.i32(),cropY:r.i32(),cropWidth:r.i32(),cropHeight:r.i32()});break;
    default:break;
  }
  o.transformable=transformable||node;
  r.finish();
  return o;
}

function linkObjects(objects) {
  const get=id=>id?objects[id]||null:null;
  for(const o of objects.slice(1)){
    if(!o)continue;
    if(o.childRefs)o.children=o.childRefs.map(get).filter(Boolean);
    for(const child of o.children||[]) child.parent=o;
    if(o.vertexBuffer)o.vertexBufferObject=get(o.vertexBuffer);
    if(o.submeshes)o.submeshes=o.submeshes.map(s=>({...s,indexBufferObject:get(s.indexBuffer),appearanceObject:get(s.appearance)}));
    if(o.positions)o.positionArray=get(o.positions);
    if(o.normals)o.normalArray=get(o.normals);
    if(o.colors)o.colorArray=get(o.colors);
    if(o.texCoords)o.texCoords=o.texCoords.map(t=>({...t,arrayObject:get(t.array)}));
    if(o.textures)o.textureObjects=o.textures.map(get);
    if(o.compositingMode)o.compositingModeObject=get(o.compositingMode);
    if(o.polygonMode)o.polygonModeObject=get(o.polygonMode);
    if(o.fog)o.fogObject=get(o.fog);
    if(o.material)o.materialObject=get(o.material);
    if(o.appearance)o.appearanceObject=get(o.appearance);
    if(o.image)o.imageObject=get(o.image);
    if(o.backgroundImage)o.backgroundImageObject=get(o.backgroundImage);
    if(o.skeleton)o.skeletonObject=get(o.skeleton);
    if(o.cameraRef)o.cameraObject=get(o.cameraRef);
    if(o.activeCamera)o.cameraObject=get(o.activeCamera);
    if(o.background)o.backgroundObject=get(o.background);
    if(o.keyframeSequence)o.keyframeObject=get(o.keyframeSequence);
    if(o.animationController)o.controllerObject=get(o.animationController);
  }
  return objects;
}

export async function parseM3G(input, fileName='scene.m3g') {
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
  if(bytes.length<12||!IDENTIFIER.every((v,i)=>bytes[i]===v))throw new Error(`${fileName}: invalid JSR-184 file identifier.`);
  const objects=[null],sections=[];let offset=12;
  while(offset<bytes.length){
    if(offset+13>bytes.length)throw new Error(`${fileName}: incomplete section header at ${offset}.`);
    const r=new Reader(bytes.subarray(offset),`${fileName} section`);const scheme=r.u8(),total=r.u32(),uncompressedLength=r.u32();
    if(total<13||offset+total>bytes.length)throw new Error(`${fileName}: invalid section length ${total} at ${offset}.`);
    if(scheme>1)throw new Error(`${fileName}: unsupported compression scheme ${scheme}.`);
    const section=bytes.subarray(offset,offset+total);const expected=new DataView(section.buffer,section.byteOffset+total-4,4).getUint32(0,true);const actual=adler32(section.subarray(0,total-4));
    if(actual!==expected)throw new Error(`${fileName}: Adler-32 mismatch in section ${sections.length} (expected ${expected.toString(16)}, got ${actual.toString(16)}).`);
    const packed=section.subarray(9,total-4);const decoded=scheme===1?await inflateZlib(packed):packed.slice();
    if(decoded.length!==uncompressedLength)throw new Error(`${fileName}: section ${sections.length} decompressed to ${decoded.length} bytes, expected ${uncompressedLength}.`);
    const objectsBefore=objects.length;let p=0;
    while(p<decoded.length){
      if(p+5>decoded.length)throw new Error(`${fileName}: partial object chunk in section ${sections.length}.`);
      const head=new Reader(decoded.subarray(p),`${fileName} object header`);const type=head.u8(),length=head.u32();
      if(p+5+length>decoded.length)throw new Error(`${fileName}: object type ${type} exceeds section ${sections.length}.`);
      const body=decoded.subarray(p+5,p+5+length);const obj=parseObject(type,body,objects.length);objects.push(obj);p+=5+length;
    }
    sections.push({scheme,totalLength:total,uncompressedLength,objectCount:objects.length-objectsBefore,checksumValid:true});offset+=total;
  }
  if(!objects[1]||objects[1].type!==0)throw new Error(`${fileName}: missing uncompressed header object.`);
  linkObjects(objects);
  const roots=objects.slice(1).filter(o=>!objects.slice(1).some(parent=>parent.children?.includes(o)));
  const worlds=objects.filter(o=>o?.type===22);
  const scene={fileName,objects,sections,roots,world:worlds.at(-1)||roots.find(o=>o.type===22)||null,objectCount:objects.length-1,typeCounts:objects.slice(1).reduce((m,o)=>(m[o.type]=(m[o.type]||0)+1,m),{}),header:objects[1]};
  for(const object of objects.slice(1)) if(object) object.scene=scene;
  return scene;
}

export function m3gVertices(vertexBuffer) {
  const array=vertexBuffer?.positionArray;if(!array?.vertices)return[];
  return array.vertices.map(v=>[
    (v[0]||0)*(vertexBuffer.positionScale||1)+(vertexBuffer.positionBias?.[0]||0),
    (v[1]||0)*(vertexBuffer.positionScale||1)+(vertexBuffer.positionBias?.[1]||0),
    (v[2]||0)*(vertexBuffer.positionScale||1)+(vertexBuffer.positionBias?.[2]||0)
  ]);
}

export function m3gIndices(indexBuffer, vertexCount=0) {
  if(!indexBuffer)return[];
  const indices=indexBuffer.indices||Array.from({length:indexBuffer.stripLengths?.reduce((a,b)=>a+b,0)||0},(_,i)=>(indexBuffer.startIndex||0)+i);
  const out=[];let cursor=0;
  for(const length of indexBuffer.stripLengths||[]){
    for(let i=0;i<length-2;i++){
      const a=indices[cursor+i],b=indices[cursor+i+1],c=indices[cursor+i+2];
      if(i&1)out.push(b,a,c);else out.push(a,b,c);
    }
    cursor+=length;
  }
  if(!out.length&&indices.length>=3){for(let i=0;i+2<indices.length;i+=3)out.push(indices[i],indices[i+1],indices[i+2]);}
  return out.map(i=>vertexCount?i%vertexCount:i);
}
