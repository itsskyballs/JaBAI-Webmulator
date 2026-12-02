import { parseJar, parseJad } from './core/archive.js';
import { inspectBytecode } from './core/classfile.js';
import { CLDCVM, unwrapJavaString } from './core/vm.js';
import { createIyotGraphicsProMax } from './core/iyot-renderer.js';
import { parseM3G } from './core/m3g.js';
import { canvasFont, textAnchor, midpArcAngles, shouldClearCanvasFrame, createRGBPainter } from './core/rendering-primitives.js';

const $ = id => document.getElementById(id);
const els = {
  jarInput: $('jarInput'), addJarButton: $('addJarButton'), bootButton: $('bootButton'), dropZone: $('dropZone'),
  libraryList: $('libraryList'), libraryCount: $('libraryCount'), selectedTitle: $('selectedTitle'),
  screen: $('screen'), resolutionSelect: $('resolutionSelect'), scaleSelect: $('scaleSelect'),
  lifecycleState: $('lifecycleState'), stateLight: $('stateLight'), screenSize: $('screenSize'), fpsValue: $('fpsValue'), frameTime: $('frameTime'),
  classCount: $('classCount'), methodCount: $('methodCount'), opcodeCount: $('opcodeCount'), runtimeMs: $('runtimeMs'),
  tabContent: $('tabContent'), copyReportButton: $('copyReportButton'), clearLogButton: $('clearLogButton')
};
const screenCtx = els.screen.getContext('2d', { alpha: false });
const frameCanvas = document.createElement('canvas');
frameCanvas.width = els.screen.width;
frameCanvas.height = els.screen.height;
const ctx = frameCanvas.getContext('2d', { alpha: false });
let presentedFrameCount = 0;
function resizeFrameSurface(width = els.screen.width, height = els.screen.height) {
  const w = Math.max(1, width | 0), h = Math.max(1, height | 0);
  if (frameCanvas.width !== w) frameCanvas.width = w;
  if (frameCanvas.height !== h) frameCanvas.height = h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function presentFrame() {
  if (els.screen.width !== frameCanvas.width || els.screen.height !== frameCanvas.height) {
    resizeFrameSurface(els.screen.width, els.screen.height);
  }
  screenCtx.save();
  screenCtx.setTransform(1, 0, 0, 1, 0, 0);
  screenCtx.globalAlpha = 1;
  screenCtx.globalCompositeOperation = 'copy';
  screenCtx.drawImage(frameCanvas, 0, 0, els.screen.width, els.screen.height);
  screenCtx.restore();
  presentedFrameCount++;
}
const library = [];
let selected = null;
let selectedJar = null;
let activeVM = null;
let currentTab = 'events';
let events = [];
let lastFrame = performance.now();
let frameDurations = [];
let fpsFrames = 0;
let fpsMark = performance.now();
let fps = 0;
let midletFrameCount = 0;
let midletFlushCount = 0;
let lastBootSummary = null;
let pendingJad = null;
let iyotRenderer = null;
let iyotLastStats = null;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}
function addEvent(type, message) {
  events.unshift({ type, message, date: new Date() });
  if (events.length > 250) events.length = 250;
  if (currentTab === 'events') renderTelemetry();
}
function setLifecycle(label, style = '') {
  els.lifecycleState.textContent = label.toUpperCase();
  els.stateLight.className = `state-light ${style}`.trim();
}
function getApiReferences(jar) {
  const refs = new Map();
  for (const cls of jar.classes) {
    if (!cls.cp) continue;
    for (let i = 1; i < cls.cp.length; i++) {
      const entry = cls.cp[i];
      if (!entry || ![10, 11].includes(entry.tag)) continue;
      try {
        const ownerEntry = cls.cp[entry.a]; const nat = cls.cp[entry.b];
        const owner = cls.cpUtf8(ownerEntry.index);
        if (!owner.startsWith('javax/microedition/')) continue;
        const name = cls.cpUtf8(nat.a); const descriptor = cls.cpUtf8(nat.b);
        const key = `${owner}.${name}${descriptor}`;
        refs.set(key, { owner, name, descriptor });
      } catch {}
    }
  }
  return [...refs.values()].sort((a,b) => a.owner.localeCompare(b.owner) || a.name.localeCompare(b.name));
}
function analyzeJar(jar) {
  const errors = jar.classes.filter(c => c.parseError);
  const methods = jar.classes.reduce((n,c) => n + (c.methods?.length || 0), 0);
  const bytecodes = {};
  let codeBytes = 0;
  for (const cls of jar.classes) {
    for (const method of cls.methods || []) {
      if (!method.code?.code) continue;
      codeBytes += method.code.code.length;
      try {
        const report = inspectBytecode(method);
        for (const [op, count] of Object.entries(report.counts)) bytecodes[op] = (bytecodes[op] || 0) + count;
      } catch (e) { addEvent('warn', `Bytecode scan skipped ${cls.name}.${method.name}: ${e.message}`); }
    }
  }
  const apis = getApiReferences(jar);
  return { methods, classCount: jar.classes.length, codeBytes, bytecodes, opcodeTotal: Object.values(bytecodes).reduce((a,b)=>a+b,0), apis, parseErrors: errors };
}
function entryForJar(jar) {
  const metadata = jar.manifest;
  let midlets = jar.midlets;
  if (!midlets.length) {
    const candidate = jar.classes.find(c => c.superName === 'javax/microedition/midlet/MIDlet');
    if (candidate) midlets = [{ key: 'detected', name: candidate.name.split('/').pop(), className: candidate.name }];
  }
  if (!midlets.length) midlets = [{ key: 'unresolved', name: jar.fileName.replace(/\.jar$/i,''), className: '' }];
  const analysis = analyzeJar(jar);
  return midlets.map((midlet, i) => ({
    id: `${jar.id}:${i}`, jar, midlet, name: midlet.name || metadata['midlet-name'] || jar.fileName,
    version: metadata['midlet-version'] || '—', vendor: metadata['midlet-vendor'] || 'Unknown vendor',
    profile: metadata['microedition-profile'] || 'Profile not declared',
    config: metadata['microedition-configuration'] || 'Configuration not declared', analysis
  }));
}
function renderLibrary() {
  els.libraryCount.textContent = String(library.length);
  if (!library.length) {
    els.libraryList.innerHTML = '<div class="empty-library">No JARs loaded yet.</div>';
    return;
  }
  els.libraryList.innerHTML = library.map(item => `
    <button class="game-card ${selected?.id === item.id ? 'selected' : ''}" data-id="${escapeHtml(item.id)}" type="button">
      <div class="game-card-top"><span class="game-name">${escapeHtml(item.name)}</span><span class="game-version">${escapeHtml(item.version)}</span></div>
      <div class="game-vendor">${escapeHtml(item.vendor)}</div>
      <div class="game-tags"><span class="tag">${escapeHtml(item.profile)}</span><span class="tag">${escapeHtml(item.config)}</span>${item.analysis.parseErrors.length ? '<span class="tag warn">parse warning</span>' : ''}</div>
    </button>`).join('');
  els.libraryList.querySelectorAll('.game-card').forEach(button => button.addEventListener('click', () => selectItem(library.find(x => x.id === button.dataset.id))));
}
function selectItem(item) {
  if (!item) return;
  if(activeVM)activeVM.stopRequested=true;
  selected = item; selectedJar = item.jar; activeVM = null; lastBootSummary = null;
  els.bootButton.disabled = !item.midlet.className;
  els.selectedTitle.textContent = item.name;
  setLifecycle('Ready to boot', 'ready');
  renderLibrary(); renderTelemetry(); drawSplash();
  addEvent('info', `Selected ${item.name} · ${item.midlet.className || 'entry class unresolved'}.`);
}
async function acceptJarFile(file, source = 'user') {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jad')) {
    pendingJad = parseJad(await file.text());
    addEvent('ok', `Read JAD descriptor ${file.name}. Its attributes will be shown alongside the next JAR.`);
    return;
  }
  if (!lower.endsWith('.jar')) {
    addEvent('warn', `Ignored ${file.name}: expected a .jar or .jad file.`);
    return;
  }
  try {
    addEvent('info', `Reading ${file.name} (${formatBytes(file.size)})…`);
    const jar = await parseJar(file, file.name);
    if (pendingJad) {
      jar.jad = pendingJad;
      if (pendingJad['midlet-name']) jar.manifest['midlet-name'] = pendingJad['midlet-name'];
      if (pendingJad['midlet-version']) jar.manifest['midlet-version'] = pendingJad['midlet-version'];
      if (pendingJad['midlet-vendor']) jar.manifest['midlet-vendor'] = pendingJad['midlet-vendor'];
      if (pendingJad['midlet-1']) {
        const parts = pendingJad['midlet-1'].split(',').map(s=>s.trim());
        if (parts.length >= 3) jar.midlets = [{ key:'midlet-1', name:parts[0], icon:parts[1], className:parts.slice(2).join(',').replaceAll('.','/').replace(/^\//,'') }];
      }
      pendingJad = null;
    }
    const items = entryForJar(jar);
    library.push(...items);
    renderLibrary();
    addEvent('ok', `${file.name}: ${jar.entries.size} ZIP entries, ${jar.classes.length} classes, ${items.length} MIDlet entr${items.length === 1 ? 'y' : 'ies'}.`);
    if (!selected) selectItem(items[0]);
    else renderTelemetry();
  } catch (error) {
    addEvent('error', `Could not load ${file.name}: ${error.message}`);
  }
}
async function loadBundledTests() {
  const bundled = ['JBenchmark.jar', 'JBenchmark2.jar', 'JBenchmark 3D.jar'];
  for (const name of bundled) {
    try {
      const response = await fetch(`./test-jars/${encodeURIComponent(name)}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      await acceptJarFile(new File([blob], name, { type: 'application/java-archive' }), 'bundled');
    } catch (error) { addEvent('warn', `Included test ${name} could not be fetched: ${error.message}. Use the file picker to load it manually.`); }
  }
  const defaultEntry = library.find(item => item.jar.fileName === 'JBenchmark.jar') || library[0];
  if (defaultEntry) selectItem(defaultEntry);
}
function drawSplash(result = null) {
  const w = els.screen.width, h = els.screen.height;
  const gradient = ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0, '#d9f1ff'); gradient.addColorStop(1, '#effaff');
  ctx.fillStyle = gradient; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .72;
  ctx.beginPath(); ctx.arc(w*.86,h*.13,Math.min(w,h)*.2,0,Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#79bce3'; ctx.fillRect(0,h*.76,w,h*.24);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(12,w*.075)}px Lato, sans-serif`; ctx.fillText('JaBAI Webmulator', w*.08, h*.13);
  ctx.fillStyle = '#467c9c'; ctx.font = `${Math.max(9,w*.045)}px Lato, sans-serif`;
  const title = selected?.name || 'No MIDlet selected';
  ctx.fillText(title.slice(0,26), w*.08, h*.27);
  ctx.fillStyle = '#52778d'; ctx.font = `${Math.max(8,w*.034)}px Lato, sans-serif`;
  if (!selected) {
    ctx.fillText('Add a JAR or choose a test suite', w*.08, h*.36);
    ctx.fillText('to inspect its MIDlet and bytecode.', w*.08, h*.41);
  } else {
    ctx.fillText(`JAR: ${selected.jar.fileName.slice(0,27)}`, w*.08, h*.36);
    ctx.fillText(`${selected.profile} · ${selected.config}`, w*.08, h*.41);
    ctx.fillText(`${selected.analysis.classCount} classes · ${selected.analysis.methods} methods`, w*.08, h*.46);
    ctx.fillText('Press BOOT MIDLET to attempt startApp()', w*.08, h*.55);
  }
  if (result) {
    const boxY = h*.61;
    ctx.fillStyle = result.ok ? '#dff5e9' : '#fff0dc'; ctx.fillRect(w*.06,boxY,w*.88,h*.125);
    ctx.fillStyle = result.ok ? '#267e58' : '#9a672d'; ctx.font = `bold ${Math.max(9,w*.042)}px Lato, sans-serif`;
    ctx.fillText(result.ok ? 'Lifecycle call returned' : 'Execution stalled', w*.1, boxY+h*.045);
    ctx.font = `${Math.max(7,w*.03)}px Lato, sans-serif`;
    ctx.fillText((result.error?.message || 'startApp() returned normally').slice(0,40), w*.1, boxY+h*.085);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(8,w*.033)}px Lato, sans-serif`;
  ctx.fillText('CLDC / MIDP EXPERIMENTAL RUNTIME', w*.08, h*.82);
  ctx.font = `${Math.max(7,w*.03)}px Lato, sans-serif`;
  ctx.fillText('TigbasonKaKaronCompany', w*.08, h*.87);
  ctx.fillText('MIDP DISPLAY READY · BOOT A MIDLET', w*.08, h*.92);
  presentFrame();
}
function itemText(item) {
  if (item == null) return '';
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  const n = item.native || {};
  const label = n.label ? `${n.label}: ` : '';
  if (item.className?.endsWith('/CustomItem')) return '';
  if (item.className?.endsWith('/ChoiceGroup')) return label + (n.choices || []).map((v,i)=>`${n.selected?.[i]?'●':'○'} ${String(v ?? '').trim() || (n.images?.[i] ? `Image ${i+1}` : `Option ${i+1}`)}`).join('  ');
  if (item.className?.endsWith('/Gauge')) return label + `${n.value||0} / ${n.maxValue||100}`;
  if (item.className?.endsWith('/ImageItem')) {
    const image = n.image?.native?.image || n.image?.native?.canvas;
    return label + (image ? '' : (n.altText || ''));
  }
  return label + (n.text || n.altText || (n.image ? '' : item.className?.split('/').pop() || ''));
}
function drawForm(displayable) {
  const w=els.screen.width,h=els.screen.height,n=displayable?.native||{};
  ctx.save(); ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#f7fbff'; ctx.fillRect(0,0,w,h);
  const bar=Math.max(24,Math.round(h*.085));
  ctx.fillStyle='#2f83ae'; ctx.fillRect(0,0,w,bar);
  ctx.fillStyle='#fff'; ctx.font=`bold ${Math.max(10,Math.round(w*.055))}px Lato, Arial, sans-serif`;
  ctx.textBaseline='middle'; ctx.fillText(String(n.title||selected?.name||'MIDlet').slice(0,34),8,bar/2, w-16);
  let y=bar+10; const left=10, lineH=Math.max(13,Math.round(w*.055));
  const items=n.items||[];
  ctx.font=`${Math.max(9,Math.round(w*.045))}px Lato, Arial, sans-serif`;
  for(const [itemIndex,item] of items.entries()){
    if(!item)continue;
    if(itemIndex===(n.selectedIndex||0)){ctx.fillStyle='#eaf5fb';ctx.fillRect(4,y-4,w-8,Math.max(22,lineH+8));}
    const itemN=item.native||{};
    const isCustom=item.className?.endsWith('/CustomItem');
    const imageObject=itemN.image || (item.className==='javax/microedition/lcdui/Image'?item:null);
    const imageSource=imageObject?.native?.image || imageObject?.native?.canvas;
    if(isCustom){
      const customH=Math.max(38,Math.min(Number(itemN.preferredHeight)||64,Math.round(h*.25)));
      itemN.layoutY=y;
      ctx.fillStyle='#e9f4fa';ctx.fillRect(left,y,w-20,customH);
      ctx.strokeStyle='#bad5e4';ctx.strokeRect(left+.5,y+.5,w-21,customH-1);
      if(itemN.label){ctx.fillStyle='#31566c';ctx.fillText(itemN.label,left+5,y+lineH, w-30);}
      y+=customH+6;
      continue;
    }
    if(imageSource){
      const naturalW=imageSource.naturalWidth||imageSource.width||itemN.image?.native?.width||1;
      const naturalH=imageSource.naturalHeight||imageSource.height||itemN.image?.native?.height||1;
      const iw=Math.min(naturalW,w-20), ih=Math.max(1,naturalH*(iw/naturalW));
      ctx.drawImage(imageSource,left,y,iw,ih); y+=ih+6;
    }
    if(item.className?.endsWith('/ChoiceGroup')){
      if(itemN.label){ctx.fillStyle='#31566c';ctx.fillText(itemN.label,left,y,w-20);y+=lineH;}
      const labels=itemN.choices||[],images=itemN.images||[];
      for(let i=0;i<labels.length;i++){
        const rowY=y;ctx.fillStyle='#31566c';ctx.beginPath();ctx.arc(left+5,rowY+4,4,0,Math.PI*2);ctx.strokeStyle='#4b8eae';ctx.stroke();if(itemN.selected?.[i]){ctx.fillStyle='#4b9ac0';ctx.fill();}
        const src=images[i]?.native?.image||images[i]?.native?.canvas;
        if(src){const iw=Math.min(30,src.naturalWidth||src.width||30),ih=Math.min(24,src.naturalHeight||src.height||24);ctx.drawImage(src,left+16,rowY-7,iw,ih);}
        const txt=String(labels[i]??'').trim();if(txt){ctx.fillStyle='#31566c';ctx.fillText(txt,left+(src?54:17),rowY+lineH*.25,w-80);}
        else if(!src){ctx.fillStyle='#6b8799';ctx.fillText(`Option ${i+1}`,left+17,rowY+lineH*.25,w-40);}
        y+=Math.max(lineH,src?26:0)+3;
        if(y>h-30)break;
      }
      y+=3;continue;
    }
    if(item.className?.endsWith('/Gauge')){
      const gw=w-20,gh=10;ctx.fillStyle='#d7e8f1';ctx.fillRect(left,y,gw,gh);
      ctx.fillStyle='#4aa2cc';ctx.fillRect(left,y,gw*Math.max(0,Math.min(1,(itemN.value||0)/(itemN.maxValue||100))),gh);
      ctx.fillStyle='#31566c';ctx.fillText(`${itemN.label||'Progress'} ${itemN.value||0}/${itemN.maxValue||100}`,left,y+gh+lineH,gw);y+=gh+lineH+6;continue;
    }
    const value=itemText(item); if(!value)continue;
    ctx.fillStyle='#31566c';
    const words=value.split(/\s+/); let line='';
    for(const word of words){
      const test=line?`${line} ${word}`:word;
      if(ctx.measureText(test).width>w-20 && line){ctx.fillText(line,left,y); y+=lineH; line=word;} else line=test;
    }
    if(line){ctx.fillText(line,left,y);y+=lineH;}
    y+=4;
    if(y>h-30)break;
  }
  ctx.fillStyle='#deedf6'; ctx.fillRect(0,h-24,w,24);
  const commands=n.commands||[];
  ctx.fillStyle='#276f98'; ctx.font=`bold ${Math.max(8,Math.round(w*.035))}px Lato, Arial, sans-serif`;
  if(commands.length){ctx.textAlign='left';ctx.fillText(commands[0]?.native?.label||'',6,h-8, w*.45);ctx.textAlign='right';ctx.fillText(commands.at(-1)?.native?.label||'',w-6,h-8,w*.45);}
  ctx.textAlign='left'; ctx.restore();
}
function colorCss(color) { return `#${(Number(color)||0).toString(16).padStart(6,'0').slice(-6)}`; }
const gameCanvasBuffers = new Map();
function getGameCanvasBuffer(canvasObject) {
  const key = canvasObject?.id ?? 'default';
  let entry = gameCanvasBuffers.get(key);
  if (!entry || entry.canvas.width !== els.screen.width || entry.canvas.height !== els.screen.height) {
    const buffer = document.createElement('canvas');
    buffer.width = els.screen.width; buffer.height = els.screen.height;
    const bufferCtx = buffer.getContext('2d', { alpha: false });
    bufferCtx.fillStyle = '#000'; bufferCtx.fillRect(0, 0, buffer.width, buffer.height);
    entry = { canvas: buffer, ctx: bufferCtx };
    gameCanvasBuffers.set(key, entry);
  }
  return entry;
}
const drawRGBPixels = createRGBPainter(() => document.createElement('canvas'));
function drawGraphicsCommand(command) {
  const { operation:name, args, state={}, receiver, gameCanvas=false } = command;
  const a=i=>args[i]; const [tx,ty]=[state.tx||0,state.ty||0];
  const gameTarget = gameCanvas ? receiver?.native?.canvas : null;
  const imageTarget = receiver?.native?.imageTarget?.native?.canvas || null;
  const target = gameTarget ? getGameCanvasBuffer(gameTarget).ctx : (imageTarget ? imageTarget.getContext('2d') : ctx);
  const color=colorCss(state.color);
  target.save(); target.translate(tx,ty);
  if(state.clip){target.beginPath();target.rect(state.clip.x,state.clip.y,state.clip.w,state.clip.h);target.clip();}
  target.fillStyle=color; target.strokeStyle=color; target.lineWidth=1;
  const fontN=state.font?.native||{}; const size=fontN.height||12;
  target.font=canvasFont(fontN);
  switch(name){
    case 'setClip': case 'clipRect': break;
    case 'fillRect': target.fillRect(a(0),a(1),a(2),a(3)); break;
    case 'drawRect': target.strokeRect(a(0)+.5,a(1)+.5,a(2),a(3)); break;
    case 'drawLine': target.beginPath();target.moveTo(a(0),a(1));target.lineTo(a(2),a(3));target.stroke();break;
    case 'drawString': {const str=unwrapJavaString(a(0));const metrics=target.measureText(str);const [x,y]=textAnchor(a(1),a(2),metrics.width,metrics,size,a(3)|0);target.textBaseline='alphabetic';target.fillText(str,x,y);break;}
    case 'drawSubstring': {const str=unwrapJavaString(a(0)).substring(a(1)|0,(a(1)|0)+(a(2)|0));const metrics=target.measureText(str);const [x,y]=textAnchor(a(3),a(4),metrics.width,metrics,size,a(5)|0);target.textBaseline='alphabetic';target.fillText(str,x,y);break;}
    case 'drawChar': {const str=String.fromCharCode(a(0)|0);const metrics=target.measureText(str);const [x,y]=textAnchor(a(1),a(2),metrics.width,metrics,size,a(3)|0);target.textBaseline='alphabetic';target.fillText(str,x,y);break;}
    case 'drawChars': {const arr=a(0)||[];const str=Array.from(arr).slice(a(1)|0,(a(1)|0)+(a(2)|0)).map(c=>String.fromCharCode(c)).join('');const metrics=target.measureText(str);const [x,y]=textAnchor(a(3),a(4),metrics.width,metrics,size,a(5)|0);target.textBaseline='alphabetic';target.fillText(str,x,y);break;}
    case 'fillRoundRect': case 'drawRoundRect': {const x=a(0),y=a(1),w=a(2),h=a(3),r=Math.min(a(4)||5,a(5)||5,w/2,h/2);target.beginPath();target.roundRect(x,y,w,h,r);if(name==='fillRoundRect')target.fill();else target.stroke();break;}
    case 'fillArc': case 'drawArc': {const x=a(0),y=a(1),w=a(2),h=a(3),[start,end,isCCW]=midpArcAngles(a(4),a(5));target.beginPath();target.ellipse(x+w/2,y+h/2,Math.abs(w/2),Math.abs(h/2),0,start,end,isCCW);if(name==='fillArc'){target.lineTo(x+w/2,y+h/2);target.closePath();target.fill();}else target.stroke();break;}
    case 'fillTriangle': case 'drawTriangle': target.beginPath();target.moveTo(a(0),a(1));target.lineTo(a(2),a(3));target.lineTo(a(4),a(5));target.closePath();if(name==='fillTriangle')target.fill();else target.stroke();break;
    case 'drawImage': {const im=a(0)?.native?.image || a(0)?.native?.canvas;if(im && (im.complete || im.width)){const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;let x=a(1),y=a(2);const m=a(3)|0;if(m&1)x-=iw/2;else if(m&8)x-=iw;if(m&2)y-=ih/2;else if(m&32)y-=ih;target.drawImage(im,x,y);}break;}
    case 'drawRegion': {
      const im=a(0)?.native?.image || a(0)?.native?.canvas;
      if(im && (im.complete || im.width)){const sx=a(1)|0,sy=a(2)|0,sw=a(3)|0,sh=a(4)|0,tr=a(5)|0;let dx=a(6)|0,dy=a(7)|0;const anchorMask=a(8)|0;
        const rotated=tr===4||tr===5||tr===6||tr===7,dw=rotated?sh:sw,dh=rotated?sw:sh;
        if(anchorMask&1)dx-=dw/2;else if(anchorMask&8)dx-=dw;
        if(anchorMask&2)dy-=dh/2;else if(anchorMask&32)dy-=dh;
        const transforms=[
          [1,0,0,1,0,0], [1,0,0,-1,0,sh], [-1,0,0,1,sw,0], [-1,0,0,-1,sw,sh],
          [0,-1,-1,0,sh,sw], [0,1,-1,0,sh,0], [0,-1,1,0,0,sw], [0,1,1,0,0,0]
        ];
        const t=transforms[tr]||transforms[0];target.save();target.translate(dx,dy);target.transform(...t);target.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);target.restore();
      } break;
    }
    case 'drawRGB': drawRGBPixels(target,a(0),a(1)|0,a(2)|0,a(3)|0,a(4)|0,a(5)|0,a(6)|0,!!a(7)); break;
    default: break;
  }
  target.restore();
}
function flushGameCanvas(gameCanvas, args=[]) {
  const entry=gameCanvasBuffers.get(gameCanvas?.id ?? 'default');
  if(!entry)return;
  const [x,y,w,h]=args;
  if(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0) ctx.drawImage(entry.canvas,x,y,w,h,x,y,w,h);
  else ctx.drawImage(entry.canvas,0,0,els.screen.width,els.screen.height);
  presentFrame();
}
function drawDisplayable(displayable) {
  if(displayable?.className?.endsWith('/Form') || displayable?.className?.endsWith('/List') || displayable?.className?.endsWith('/TextBox') || displayable?.native?.items) drawForm(displayable);
  else { ctx.save();ctx.fillStyle='#fff';ctx.fillRect(0,0,els.screen.width,els.screen.height);ctx.restore(); }
  const commands=displayable?.native?.commands||[];
  const soft=document.querySelectorAll('.softkey');
  if(soft[0])soft[0].textContent=`◀ ${commands[0]?.native?.label||'Soft'}`;
  if(soft[1])soft[1].textContent=`${commands.at(-1)?.native?.label||'Soft'} ▶`;
  if(!activeVM?.isCanvasClass(displayable?.className||'')) presentFrame();
}
async function resizeScreen() {
  const [w,h] = els.resolutionSelect.value.split('x').map(Number);
  els.screen.width = w; els.screen.height = h;
  resizeFrameSurface(w, h);
  els.screenSize.textContent = `${w} × ${h}`;
  const scale = els.scaleSelect.value;
  const stage = $('deviceStage');
  const maxW = Math.min(stage.clientWidth - 54, 430);
  const maxH = Math.min(stage.clientHeight - 40, 530);
  const fit = Math.min(maxW / w, maxH / h, 1.6);
  const n = scale === 'fit' ? fit : Number(scale);
  els.screen.style.width = `${Math.round(w*n)}px`;
  els.screen.style.height = `${Math.round(h*n)}px`;
  if(activeVM?.currentDisplayable){
    drawDisplayable(activeVM.currentDisplayable);
    if(activeVM.isCanvasClass(activeVM.currentDisplayable.className)) await activeVM.repaintCanvas();
    else { await activeVM.renderCustomItems(activeVM.currentDisplayable); presentFrame(); }
  } else drawSplash(lastBootSummary);
}
function renderTelemetry() {
  if (!selected) {
    els.classCount.textContent = '0'; els.methodCount.textContent = '0'; els.opcodeCount.textContent = '0'; els.runtimeMs.textContent = '0';
    els.tabContent.innerHTML = '<div class="empty-state">Load a JAR to inspect its classes, bytecode and API references.</div>';
    return;
  }
  const a = selected.analysis;
  els.classCount.textContent = String(a.classCount);
  els.methodCount.textContent = String(a.methods);
  els.opcodeCount.textContent = String(activeVM?.instructionCount || a.opcodeTotal);
  els.runtimeMs.textContent = String(lastBootSummary ? Math.round(lastBootSummary.elapsed) : 0);
  if (currentTab === 'events') {
    els.tabContent.innerHTML = events.length ? events.map(e => `<div class="event-row ${e.type}"><span class="event-time">${e.date.toLocaleTimeString([], {hour12:false})}</span><span class="event-text">${escapeHtml(e.message)}</span></div>`).join('') : '<div class="empty-state">No runtime events yet. Select a JAR and boot its MIDlet.</div>';
  } else if (currentTab === 'classes') {
    els.tabContent.innerHTML = selected.jar.classes.map(c => `<div class="class-row"><code>${escapeHtml(c.name)}</code><span>${c.parseError ? 'parse error' : `${c.methods.length} methods`}</span></div>`).join('') || '<div class="empty-state">No class files were found.</div>';
  } else {
    const runtimeMissing = new Set(activeVM?.summary().unimplemented || []);
    const apis = a.apis;
    els.tabContent.innerHTML = apis.length ? apis.map(api => {
      const key = `${api.owner}.${api.name}${api.descriptor}`;
      const hardMissing = api.owner.startsWith('javax/microedition/m3g/') || runtimeMissing.has(key);
      return `<div class="api-row ${hardMissing ? 'missing' : ''}"><code>${escapeHtml(api.owner.replaceAll('/','.'))}.${escapeHtml(api.name)}${escapeHtml(api.descriptor)}</code><span>${hardMissing ? 'unimplemented' : 'shim candidate'}</span></div>`;
    }).join('') : '<div class="empty-state">No javax.microedition API method references were found in constant pools.</div>';
  }
}
function ensureIyotRenderer() {
  if (!iyotRenderer) {
    iyotRenderer = createIyotGraphicsProMax({ width: els.screen.width, height: els.screen.height, onStatus: status => {
      const label = $('iyotStatus');
      if (label) label.textContent = status.state === 'rendered' ? `LIVE · ${status.drawCalls} draw calls · ${status.triangles} triangles` : `${status.state.toUpperCase()} · ${status.renderer || status.version || 'WebGL'}`;
    }});
    addEvent('ok', `JaBAI Iyot Graphics Pro Max initialized (${iyotRenderer.glInfo.version}; ${iyotRenderer.glInfo.renderer}).`);
  }
  return iyotRenderer;
}
async function runIyotSelfTest() {
  const button=$('iyotTestButton'),label=$('iyotStatus');
  if(button){button.disabled=true;button.textContent='Testing WebGL + M3G…';}
  try {
    const renderer=ensureIyotRenderer();
    const cube=renderer.renderSelfTest({targetContext:ctx,width:els.screen.width,height:els.screen.height,time:performance.now()});
    if(!cube.ok)throw new Error('WebGL cube self-test returned a GL error.');
    addEvent('ok',`JaBAI Iyot Graphics Pro Max WebGL primitive test passed: ${cube.drawCalls} draw call, ${cube.triangles} triangles (${cube.gl.renderer}).`);
    const entries=[...(selected?.jar?.entries||[])].filter(([path])=>String(path).toLowerCase().endsWith('.m3g'));
    if(!entries.length){
      if(label)label.textContent='WEBGL PASS · select JBenchmark 3D for M3G';
      addEvent('warn','WebGL primitive self-test passed. Select the bundled JBenchmark 3D MIDlet to run the in-house JSR-184 scene tests.');
      return;
    }
    const immediateMesh={
      id:-9001,type:14,nativeType:'Mesh',enableRendering:true,
      translation:[0,0,0],scale:[1,1,1],orientationAngle:0,orientationAxis:[0,0,1],
      vertexBufferObject:{
        positionArray:{vertices:[[-1.0,-0.8,0],[1.0,-0.8,0],[0,1.0,0]],vertexCount:3,componentCount:3,componentSize:2},
        positionScale:1,positionBias:[0,0,0],defaultColor:[0.2,0.85,1,1],
      },
      submeshes:[{indexBufferObject:{indices:[0,1,2],stripLengths:[3]},appearanceObject:{textureObjects:[]}}],children:[]
    };
    const immediateStats=renderer.render(immediateMesh,{width:els.screen.width,height:els.screen.height});
    if(!immediateStats.drawCalls||immediateStats.triangles!==1)throw new Error('Immediate-mode M3G VertexBuffer/TriangleStripArray render failed.');
    addEvent('ok',`JaBAI Iyot immediate-mode M3G test passed: ${immediateStats.drawCalls} draw call, ${immediateStats.triangles} triangle; default white texture bound.`);
    const sceneStats=[];
    const ordered=entries.sort(([a],[b])=>String(a).localeCompare(String(b)));
    for(const [path,bytes] of ordered){
      const scene=await parseM3G(bytes,path);
      const root=scene.world||scene.roots.find(object=>object.type===22)||scene.roots[0];
      if(!root)throw new Error(`${path}: no renderable scene root found.`);
      const stats=renderer.render(root,{width:els.screen.width,height:els.screen.height});
      sceneStats.push({path,objects:scene.objectCount,drawCalls:stats.drawCalls,triangles:stats.triangles,textures:stats.textures});
      if(!stats.drawCalls||!stats.triangles)throw new Error(`${path}: parsed scene but renderer produced no triangles.`);
    }
    const preferred=ordered.find(([path])=>String(path).toLowerCase().includes('maphigh'))||ordered[0];
    const finalScene=await parseM3G(preferred[1],preferred[0]);
    const finalStats=renderer.render(finalScene.world||finalScene.roots[0],{targetContext:ctx,width:els.screen.width,height:els.screen.height});
    presentFrame();
    const totalDraws=sceneStats.reduce((n,item)=>n+item.drawCalls,0),totalTriangles=sceneStats.reduce((n,item)=>n+item.triangles,0);
    iyotLastStats={ok:true,drawCalls:totalDraws,triangles:totalTriangles,textures:finalStats.textures,scenes:sceneStats,gl:renderer.glInfo};
    if(label)label.textContent=`M3G PASS · ${sceneStats.length} scenes + immediate · ${totalDraws + immediateStats.drawCalls} draws · ${totalTriangles + immediateStats.triangles} triangles`;
    for(const item of sceneStats)addEvent('ok',`Iyot M3G scene passed: ${item.path} · ${item.objects} objects · ${item.drawCalls} draws · ${item.triangles} triangles.`);
    addEvent('ok',`JaBAI Iyot Graphics Pro Max M3G suite PASS: ${sceneStats.length} real JSR-184 scenes + immediate-mode geometry; ${totalDraws + immediateStats.drawCalls} draw calls; ${totalTriangles + immediateStats.triangles} triangles; ${finalStats.textures} WebGL textures uploaded.`);
    setLifecycle('3D backend self-test passed','running');
    renderTelemetry();
  } catch(error) {
    addEvent('error',`JaBAI Iyot Graphics Pro Max self-test failed: ${error.message}`);
    if(label)label.textContent=`ERROR · ${error.message}`;
  } finally {
    if(button){button.disabled=false;button.textContent='▶ Run 3D self-test';}
  }
}
function compositeIyotFrame(graphicsObject, world, viewport, transform) {
  const renderer=ensureIyotRenderer();
  const width=els.screen.width,height=els.screen.height;
  const gNative=graphicsObject?.native||{};
  let targetContext=ctx;
  if(gNative.imageTarget?.native?.canvas) targetContext=gNative.imageTarget.native.canvas.getContext('2d');
  else if(gNative.gameCanvas && gNative.canvas) targetContext=getGameCanvasBuffer(gNative.canvas).ctx;
  iyotLastStats=renderer.render(world,{targetContext,width,height,viewport:viewport||{x:0,y:0,width,height},rootTransform:transform});
}

async function refreshDisplayAfterResourceLoad(vmInstance) {
  if(activeVM!==vmInstance || !vmInstance.currentDisplayable)return;
  const displayable=vmInstance.currentDisplayable;
  if(vmInstance.isCanvasClass(displayable.className)) await vmInstance.repaintCanvas(displayable);
  else {drawDisplayable(displayable);await vmInstance.renderCustomItems(displayable);presentFrame();}
}
async function bootSelected() {
  if (!selected?.midlet.className) return;
  if(activeVM)activeVM.stopRequested=true;
  events = []; midletFrameCount = 0; midletFlushCount = 0; gameCanvasBuffers.clear();
  const bootJar=selected.jar;
  let vmInstance;
  activeVM = vmInstance = new CLDCVM(bootJar, {
    onEvent: event => addEvent(event.type, event.message),
    width: () => els.screen.width,
    height: () => els.screen.height,
    onRepaint: () => activeVM?.repaintCanvas(),
    onDisplay: displayable => { drawDisplayable(displayable); addEvent('info', `Display.setCurrent(${displayable?.className || 'displayable'}) made the MIDlet displayable current.`); },
    onDisplayUpdate: displayable => { if(displayable===activeVM?.currentDisplayable)drawDisplayable(displayable); },
    onDisplayComplete: () => presentFrame(),
    onBeginFrame: canvasObject => {
      if (!shouldClearCanvasFrame(activeVM?.isGameCanvasClass(canvasObject?.className))) return;
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='#fff';ctx.fillRect(0,0,els.screen.width,els.screen.height);ctx.restore();
    },
    onEndFrame: () => { midletFrameCount++; presentFrame(); },
    onCanvasFrame: canvasObject => {
      if(!activeVM?.isGameCanvasClass(canvasObject?.className)){ctx.fillStyle='#fff';ctx.fillRect(0,0,els.screen.width,els.screen.height);presentFrame();}
    },
    onGraphics: drawGraphicsCommand,
    onM3GRender: compositeIyotFrame,
    measureText: (font, text) => { ctx.save(); try { ctx.font=canvasFont(font?.native||font||{}); return ctx.measureText(String(text)).width; } finally { ctx.restore(); } },
    onGameCanvasGraphics: canvasObject => { getGameCanvasBuffer(canvasObject); },
    onFlushGraphics: (canvasObject,args) => { flushGameCanvas(canvasObject,args); midletFlushCount++; midletFrameCount++; },
    createMutableImage: (imageObject,width,height) => { const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const imageCtx=canvas.getContext('2d');imageCtx.clearRect(0,0,width,height);imageObject.native.canvas=canvas; },
    createRGBImage: (imageObject,pixels,width,height,processAlpha) => { const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const imageCtx=canvas.getContext('2d');const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){const value=Number(pixels?.[i]||0)>>>0,j=i*4;data[j]=(value>>>16)&255;data[j+1]=(value>>>8)&255;data[j+2]=value&255;data[j+3]=processAlpha?(value>>>24)&255:255;}imageCtx.putImageData(new ImageData(data,width,height),0,0);imageObject.native.canvas=canvas; },
    loadImageBytes: (bytes,imageObject,offset=0,length=bytes.length) => { const data=Array.from(bytes).slice(offset,offset+(length||bytes.length));const url=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:'image/png'}));const image=new Image();image.onload=()=>{imageObject.native.image=image;imageObject.native.width=image.naturalWidth;imageObject.native.height=image.naturalHeight;refreshDisplayAfterResourceLoad(vmInstance);URL.revokeObjectURL(url);};image.onerror=()=>URL.revokeObjectURL(url);image.src=url; },
    readRawImage: (imageObject,width,height) => { const source=imageObject?.native?.canvas||imageObject?.native?.image;if(!source)return null;const temp=document.createElement('canvas');temp.width=width;temp.height=height;const tc=temp.getContext('2d');try{tc.drawImage(source,0,0,width,height);return tc.getImageData(0,0,width,height).data;}catch{return null;} },
    readImageRGB: (imageObject,x,y,width,height) => { const source=imageObject?.native?.canvas||imageObject?.native?.image;if(!source||width<=0||height<=0)return[];const temp=document.createElement('canvas');temp.width=width;temp.height=height;const tc=temp.getContext('2d');try{tc.drawImage(source,x,y,width,height,0,0,width,height);const d=tc.getImageData(0,0,width,height).data;const out=new Uint32Array(width*height);for(let i=0;i<out.length;i++){const j=i*4;out[i]=((d[j+3]<<24)|(d[j]<<16)|(d[j+1]<<8)|d[j+2])>>>0;}return out;}catch{return[];} },
    loadRecordStore: key => { try {const raw=localStorage.getItem(`jabai-rms:${key}`);return raw?JSON.parse(raw):null;}catch{return null;} },
    saveRecordStore: (key,value) => { try {localStorage.setItem(`jabai-rms:${key}`,JSON.stringify(value));}catch(error){addEvent('warn',`RMS save failed: ${error.message}`);} },
    deleteRecordStore: key => { try {localStorage.removeItem(`jabai-rms:${key}`);}catch{} },
    scheduleRunnable: callback => window.setTimeout(() => { Promise.resolve(callback()).catch(error => addEvent('error', `Scheduled MIDlet task failed: ${error.message}`)); }, 0),
    loadResourceBytes: path => { const normalized=String(path).replace(/^\/+/, ''); return bootJar.entries.get(normalized) || bootJar.entries.get(normalized.split('/').slice(1).join('/')) || null; },
    loadImage: (path, imageObject) => {
      const normalized=String(path).replace(/^\/+/, '');
      const entry=bootJar.entries.get(normalized) || bootJar.entries.get(normalized.split('/').slice(1).join('/'));
      if(!entry){addEvent('warn',`JAR image resource not found: ${path}`);return;}
      const ext=normalized.split('.').pop().toLowerCase();const mime=({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif'})[ext]||'application/octet-stream';
      const url=URL.createObjectURL(new Blob([entry],{type:mime}));const image=new Image();
      image.onload=()=>{imageObject.native.image=image;imageObject.native.width=image.naturalWidth;imageObject.native.height=image.naturalHeight;refreshDisplayAfterResourceLoad(vmInstance);URL.revokeObjectURL(url);};
      image.onerror=()=>{addEvent('warn',`Could not decode JAR image resource: ${path}`);URL.revokeObjectURL(url);};image.src=url;
    }
  });
  setLifecycle('Starting…', 'ready');
  addEvent('info', `Booting ${selected.midlet.className} from ${selected.jar.fileName}.`);
  const result = await activeVM.launch(selected.midlet.className);
  lastBootSummary = { ...result, vm: activeVM.summary() };
  setLifecycle(result.state, result.ok ? 'running' : 'ready');
  renderTelemetry();
  if (!activeVM.currentDisplayable) drawSplash(result);
  if (result.ok) addEvent('ok', `MIDlet startApp() completed in ${result.elapsed.toFixed(1)} ms; current display: ${activeVM.currentDisplayable?.className || 'none'}.`);
}
function handleKey(key, pressed = true) {
  if (!activeVM) return;
  if (pressed) addEvent('info', `Key ${key} pressed.`);
  Promise.resolve(activeVM.dispatchKey(key,pressed)).catch(error => addEvent('error',`Key callback failed: ${error.message}`));
  if (currentTab === 'events') renderTelemetry();
}
const keyMap = { ArrowUp:'UP', ArrowDown:'DOWN', ArrowLeft:'LEFT', ArrowRight:'RIGHT', Enter:'FIRE', ' ':'FIRE', Backspace:'SOFT2', Escape:'SOFT1', '*':'*', '#':'#' };
const heldKeys = new Set();
document.addEventListener('keydown', e => {
  if (['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) return;
  const key = keyMap[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
  if (key) { e.preventDefault(); if(!heldKeys.has(key)){heldKeys.add(key);handleKey(key,true);} }
});
document.addEventListener('keyup', e => {
  const key = keyMap[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
  if (key) { e.preventDefault(); heldKeys.delete(key); handleKey(key,false); }
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture?.(e.pointerId); button.classList.add('pressed'); handleKey(button.dataset.key,true); });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event, e => { button.classList.remove('pressed'); handleKey(button.dataset.key,false); });
});
els.screen.addEventListener('pointerdown',e=>{if(!activeVM?.currentDisplayable)return;const r=els.screen.getBoundingClientRect();const x=Math.round((e.clientX-r.left)*els.screen.width/r.width),y=Math.round((e.clientY-r.top)*els.screen.height/r.height);Promise.resolve(activeVM.dispatchPointer?.('pointerPressed',x,y)).catch(error=>addEvent('error',`Pointer callback failed: ${error.message}`));});
els.screen.addEventListener('pointermove',e=>{if(e.buttons!==1||!activeVM?.currentDisplayable)return;const r=els.screen.getBoundingClientRect();const x=Math.round((e.clientX-r.left)*els.screen.width/r.width),y=Math.round((e.clientY-r.top)*els.screen.height/r.height);Promise.resolve(activeVM.dispatchPointer?.('pointerDragged',x,y)).catch(error=>addEvent('error',`Pointer callback failed: ${error.message}`));});
els.screen.addEventListener('pointerup',e=>{if(!activeVM?.currentDisplayable)return;const r=els.screen.getBoundingClientRect();const x=Math.round((e.clientX-r.left)*els.screen.width/r.width),y=Math.round((e.clientY-r.top)*els.screen.height/r.height);Promise.resolve(activeVM.dispatchPointer?.('pointerReleased',x,y)).catch(error=>addEvent('error',`Pointer callback failed: ${error.message}`));});
els.addJarButton.addEventListener('click', () => els.jarInput.click());
els.dropZone.addEventListener('click', () => els.jarInput.click());
els.dropZone.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){e.preventDefault();els.jarInput.click();} });
els.jarInput.addEventListener('change', async () => { for (const file of els.jarInput.files || []) await acceptJarFile(file); els.jarInput.value=''; });
for (const event of ['dragenter','dragover']) els.dropZone.addEventListener(event, e => { e.preventDefault(); els.dropZone.classList.add('dragover'); });
for (const event of ['dragleave','drop']) els.dropZone.addEventListener(event, e => { e.preventDefault(); els.dropZone.classList.remove('dragover'); });
els.dropZone.addEventListener('drop', async e => { for (const file of e.dataTransfer?.files || []) await acceptJarFile(file); });
els.bootButton.addEventListener('click', bootSelected);
$('iyotTestButton')?.addEventListener('click', runIyotSelfTest);
els.resolutionSelect.addEventListener('change', () => { void resizeScreen().catch(error => addEvent('error', `Resize failed: ${error.message}`)); });
els.scaleSelect.addEventListener('change', () => { void resizeScreen().catch(error => addEvent('error', `Scale update failed: ${error.message}`)); });
document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
  currentTab = button.dataset.tab;
  document.querySelectorAll('.tab').forEach(tab => { const active = tab === button; tab.classList.toggle('active',active); tab.setAttribute('aria-selected', String(active)); });
  renderTelemetry();
}));
els.clearLogButton.addEventListener('click', () => { events=[]; renderTelemetry(); });
els.copyReportButton.addEventListener('click', async () => {
  const report = {
    app:'JaBAI Webmulator 0.4.1 BETA', jar:selected?.jar.fileName, midlet:selected?.midlet,
    manifest:selected?.jar.manifest, classCount:selected?.analysis.classCount, methodCount:selected?.analysis.methods,
    staticOpcodeHistogram:selected?.analysis.bytecodes, apiReferences:selected?.analysis.apis,
    displayMetrics:{midletFrames:midletFrameCount,gameCanvasFlushes:midletFlushCount}, runtime:activeVM?.summary() || null, events:events.map(e=>({type:e.type,message:e.message,time:e.date.toISOString()}))
  };
  try { await navigator.clipboard.writeText(JSON.stringify(report,null,2)); addEvent('ok','Diagnostic report copied to clipboard.'); }
  catch { addEvent('warn','Clipboard access unavailable. Use the browser site settings to allow clipboard access.'); }
});
function animationLoop(now) {
  const delta = now - lastFrame; lastFrame = now;
  if (delta > 0 && delta < 1000) { frameDurations.push(delta); if(frameDurations.length>40)frameDurations.shift(); }
  fpsFrames++;
  if (now - fpsMark >= 500) {
    fps = Math.round(fpsFrames * 1000 / (now - fpsMark)); fpsFrames=0; fpsMark=now;
    const avg = frameDurations.length ? frameDurations.reduce((a,b)=>a+b,0)/frameDurations.length : 0;
    els.fpsValue.textContent = `${fps} UI FPS`;
    els.frameTime.textContent = `${midletFrameCount} frames / ${midletFlushCount} flushes`;
    if (activeVM) { const summary=activeVM.summary(); els.runtimeMs.textContent=String(Math.round(summary.elapsed)); els.opcodeCount.textContent=String(summary.instructions); }
  }
  requestAnimationFrame(animationLoop);
}
resizeScreen();
drawSplash();
requestAnimationFrame(animationLoop);
loadBundledTests();
