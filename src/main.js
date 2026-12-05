/* SPDX-License-Identifier: MIT */
import { parseJar, parseJad } from './core/archive.js';
import { inspectBytecode } from './core/classfile.js';
import { CLDCVM, unwrapJavaString } from './core/vm.js';
import { createIyotGraphicsProMax } from './core/iyot-renderer.js';
import { defaultRecordStoreManager, installTubolDownloadGuard } from './core/rms.js';
installTubolDownloadGuard();
import { parseM3G } from './core/m3g.js';
import { canvasFont, textAnchor, midpArcAngles, shouldClearCanvasFrame, createRGBPainter } from './core/rendering-primitives.js';
import { JaBAISoundtrip } from './core/soundtrip.js';

let appSettings = { MobileShell: true, emi: { keyBeep: true }, soundtrip: {}, display: {}, ui: { softkeyMenuLabel: 'Menu', scrollStepPx: 24 }, performance: { workerEnabled: true, workerThreads: 2, targetFps: 30, telemetryIntervalMs: 500, webglAntialias: false, webglPowerPreference: 'low-power' } };
let vmWorkerPool = [];
function initWorkerPool() {
  if (typeof Worker === 'undefined' || !appSettings.performance?.workerEnabled || vmWorkerPool.length) return;
  const count = Math.max(1, Math.min(4, Number(appSettings.performance?.workerThreads) || Math.min(2, navigator.hardwareConcurrency || 2)));
  for (let i = 0; i < count; i++) {
    try {
      const w = new Worker('./src/core/vm-worker.js', { type: 'module' });
      w.postMessage({ id: 0, type: 'ping' });
      vmWorkerPool.push(w);
    } catch {}
  }
  if (vmWorkerPool.length) addEvent('info', `Multi-core worker pool initialized (${vmWorkerPool.length} worker thread${vmWorkerPool.length > 1 ? 's' : ''}).`);
}
const soundtrip = new JaBAISoundtrip({}, { onLog: msg => addEvent('info', msg) });
async function loadAppSettings() {
  try {
    const r = await fetch('./settings.json');
    if (r.ok) {
      const cfg = await r.json();
      if (cfg) {
        appSettings = { ...appSettings, ...cfg, performance: { ...appSettings.performance, ...(cfg.performance || {}) } };
        if (cfg.soundtrip) soundtrip.configure(cfg.soundtrip);
        addEvent('info', `Loaded settings.json (${soundtrip.config.name}, ${soundtrip.config.soundfontUrl}, MobileShell=${Boolean(appSettings.MobileShell)}).`);
      }
    }
  } catch {}
  try {
    const savedShell = localStorage.getItem('jabai-mobile-shell');
    if (savedShell === 'true' || savedShell === 'false') {
      appSettings.MobileShell = savedShell === 'true';
    }
  } catch {}
  initWorkerPool();
}

const $ = id => document.getElementById(id);
const els = {
  jarInput: $('jarInput'), addJarButton: $('addJarButton'), bootButton: $('bootButton'), dropZone: $('dropZone'),
  mobileShellToggle: $('mobileShellToggle'), exitToEmiButton: $('exitToEmiButton'), emulatorViewButton: $('emulatorViewButton'), debugSettingsButton: $('debugSettingsButton'), emulatorPopup: $('emulatorPopup'), debugPopup: $('debugPopup'), closeEmulatorPopup: $('closeEmulatorPopup'), closeDebugPopup: $('closeDebugPopup'),
  libraryList: $('libraryList'), libraryCount: $('libraryCount'), selectedTitle: $('selectedTitle'),
  screen: $('screen'), resolutionSelect: $('resolutionSelect'), scaleSelect: $('scaleSelect'),
  lifecycleState: $('lifecycleState'), stateLight: $('stateLight'), screenSize: $('screenSize'), vmFpsValue: $('vmFpsValue'), fpsValue: $('fpsValue'), frameTime: $('frameTime'),
  classCount: $('classCount'), methodCount: $('methodCount'), opcodeCount: $('opcodeCount'), runtimeMs: $('runtimeMs'),
  tabContent: $('tabContent'), copyReportButton: $('copyReportButton'), clearLogButton: $('clearLogButton')
};
// MIDP content is drawn into an application-owned frame surface. The visible
// canvas is updated only by presentFrame(), so an async Canvas.paint() or M3G
// pass cannot expose a cleared/partially rendered intermediate frame.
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
let emiSession = null;
let lubotloaderFailed = false;
let currentTab = 'events';
let events = [];
let lastFrame = performance.now();
let frameDurations = [];
let fpsFrames = 0;
let fpsMark = performance.now();
let fps = 0;
let midletFrameCount = 0;
let midletFlushCount = 0;
let lastVmFpsFrames = 0;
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
let telemetryRaf = 0;
function scheduleTelemetryRender() {
  if (telemetryRaf) return;
  telemetryRaf = requestAnimationFrame(() => { telemetryRaf = 0; renderTelemetry(); });
}
function addEvent(type, message) {
  events.unshift({ type, message, date: new Date() });
  if (events.length > 150) events.length = 150;
  if (currentTab === 'events') scheduleTelemetryRender();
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
function selectItem(item, options = {}) {
  if (!item) return;
  if(activeVM)activeVM.stopRequested=true;
  selected = item; selectedJar = item.jar; activeVM = null; lastBootSummary = null;
  els.bootButton.disabled = !item.midlet.className;
  if ((!appSettings.MobileShell && !lubotloaderFailed) || options.fromEmi) {
    els.selectedTitle.textContent = item.name;
    setLifecycle('Ready to boot', 'ready');
  }
  renderLibrary(); renderTelemetry();
  if (!appSettings.MobileShell && !lubotloaderFailed && !options.fromEmi) drawSplash();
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
async function loadBundledTests({ autoSelect = true } = {}) {
  const bundled = ['JBenchmark.jar', 'JBenchmark2.jar', 'JBenchmark 3D.jar', 'BounceTales.jar', 'Asphalt3StreetRules3D.jar'];
  for (const name of bundled) {
    try {
      const response = await fetch(`./test-jars/${encodeURIComponent(name)}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      await acceptJarFile(new File([blob], name, { type: 'application/java-archive' }), 'bundled');
    } catch (error) { addEvent('warn', `Included test ${name} could not be fetched: ${error.message}. Use the file picker to load it manually.`); }
  }
  const defaultEntry = library.find(item => item.jar.fileName === 'JBenchmark.jar') || library[0];
  if (defaultEntry && autoSelect) selectItem(defaultEntry);
  if (emiSession?.kernel.state === 'SHELL') emiSession.shell.render();
}
function drawSplash(result = null) {
  const w = els.screen.width, h = els.screen.height;
  const gradient = ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0, '#d9f1ff'); gradient.addColorStop(1, '#effaff');
  ctx.fillStyle = gradient; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .72;
  ctx.beginPath(); ctx.arc(w*.86,h*.13,Math.min(w,h)*.2,0,Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#79bce3'; ctx.fillRect(0,h*.76,w,h*.24);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(12,w*.075)}px DynaPuff, Lato, Arial, sans-serif`; ctx.fillText('JaBAI Webmulator', w*.08, h*.13);
  ctx.fillStyle = '#467c9c'; ctx.font = `${Math.max(9,w*.045)}px DynaPuff, Lato, Arial, sans-serif`;
  const title = selected?.name || 'No MIDlet selected';
  ctx.fillText(title.slice(0,26), w*.08, h*.27);
  ctx.fillStyle = '#52778d'; ctx.font = `${Math.max(8,w*.034)}px DynaPuff, Lato, Arial, sans-serif`;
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
    ctx.fillStyle = result.ok ? '#267e58' : '#9a672d'; ctx.font = `bold ${Math.max(9,w*.042)}px DynaPuff, Lato, Arial, sans-serif`;
    ctx.fillText(result.ok ? 'Lifecycle call returned' : 'Execution stalled', w*.1, boxY+h*.045);
    ctx.font = `${Math.max(7,w*.03)}px DynaPuff, Lato, Arial, sans-serif`;
    ctx.fillText((result.error?.message || 'startApp() returned normally').slice(0,40), w*.1, boxY+h*.085);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(8,w*.033)}px DynaPuff, Lato, Arial, sans-serif`;
  ctx.fillText('CLDC / MIDP EXPERIMENTAL RUNTIME', w*.08, h*.82);
  ctx.font = `${Math.max(7,w*.03)}px DynaPuff, Lato, Arial, sans-serif`;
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
  const shownText = n.t9Preview !== undefined ? n.t9Preview : n.text;
  return label + (shownText || n.altText || (n.image ? '' : item.className?.split('/').pop() || ''));
}
function drawForm(displayable) {
  const w=els.screen.width,h=els.screen.height,n=displayable?.native||{};
  ctx.save(); ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#f7fbff'; ctx.fillRect(0,0,w,h);
  const bar=Math.max(24,Math.round(h*.085));
  const softBarH=24;
  const viewTop=bar+4, viewBottom=h-softBarH-2, viewH=Math.max(20,viewBottom-viewTop);
  ctx.fillStyle='#2f83ae'; ctx.fillRect(0,0,w,bar);
  ctx.fillStyle='#fff'; ctx.font=`bold ${Math.max(10,Math.round(w*.055))}px DynaPuff, Lato, Arial, sans-serif`;
  ctx.textBaseline='middle'; ctx.fillText(String(n.title||selected?.name||'MIDlet').slice(0,34),8,bar/2, w-16);
  const left=10, lineH=Math.max(13,Math.round(w*.055));
  const items=n.items||[];
  const itemFont=`${Math.max(9,Math.round(w*.045))}px DynaPuff, Lato, Arial, sans-serif`;
  ctx.font=itemFont;
  // First pass: measure item heights & positions so selectedIndex always scrolls into view
  let cursorY=0;
  const layout=[];
  for(const [itemIndex,item] of items.entries()){
    if(!item){layout.push(null);continue;}
    const startY=cursorY;
    const itemN=item.native||{};
    const isCustom=item.className?.endsWith('/CustomItem');
    const imageObject=itemN.image || (item.className==='javax/microedition/lcdui/Image'?item:null);
    const imageSource=imageObject?.native?.image || imageObject?.native?.canvas;
    if(isCustom){
      const customH=Math.max(38,Math.min(Number(itemN.preferredHeight)||64,Math.round(h*.25)));
      cursorY+=customH+6;
      layout.push({startY,endY:cursorY,kind:'custom',customH});
      continue;
    }
    let imgW=0,imgH=0;
    if(imageSource){
      const naturalW=imageSource.naturalWidth||imageSource.width||itemN.image?.native?.width||1;
      const naturalH=imageSource.naturalHeight||imageSource.height||itemN.image?.native?.height||1;
      imgW=Math.min(naturalW,w-24); imgH=Math.max(1,naturalH*(imgW/naturalW));
      cursorY+=imgH+6;
    }
    if(item.className?.endsWith('/ChoiceGroup')){
      if(itemN.label) cursorY+=lineH;
      const labels=itemN.choices||[],images=itemN.images||[];
      for(let i=0;i<labels.length;i++){
        const src=images[i]?.native?.image||images[i]?.native?.canvas;
        cursorY+=Math.max(lineH,src?26:0)+3;
      }
      cursorY+=3;
      layout.push({startY,endY:cursorY,kind:'choice',imgW,imgH,imageSource});
      continue;
    }
    if(item.className?.endsWith('/Gauge')){
      cursorY+=10+lineH+6;
      layout.push({startY,endY:cursorY,kind:'gauge',imgW,imgH,imageSource});
      continue;
    }
    const value=itemText(item);
    let lines;
    if(value){
      if(itemN._wrapW===w && itemN._wrapText===value && itemN._wrapLines){
        lines=itemN._wrapLines;
      } else {
        lines=[];
        const words=value.split(/\s+/); let line='';
        for(const word of words){
          const test=line?`${line} ${word}`:word;
          if(ctx.measureText(test).width>w-24 && line){lines.push(line);line=word;} else line=test;
        }
        if(line)lines.push(line);
        itemN._wrapW=w; itemN._wrapText=value; itemN._wrapLines=lines;
      }
      cursorY+=lines.length*lineH+4;
    } else {
      lines=[];
      if(!imageSource) cursorY+=lineH+4;
    }
    layout.push({startY,endY:cursorY,kind:'text',lines,imgW,imgH,imageSource});
  }
  const totalH=cursorY;
  const maxScroll=Math.max(0,totalH-viewH);
  const selIdx=Math.max(0,Math.min(items.length-1,n.selectedIndex??0));
  const selBox=layout[selIdx];
  let scrollY=Math.max(0,Math.min(maxScroll,n.scrollY||0));
  if(selBox){
    if(selBox.startY < scrollY) scrollY=selBox.startY;
    else if(selBox.endY > scrollY+viewH) scrollY=Math.min(maxScroll,selBox.endY-viewH);
  }
  n.scrollY=scrollY;

  // Clipped viewport draw pass
  ctx.save();
  ctx.beginPath(); ctx.rect(0,bar,w,h-bar-softBarH); ctx.clip();
  ctx.font=itemFont;
  for(const [itemIndex,item] of items.entries()){
    const box=layout[itemIndex]; if(!item||!box)continue;
    let y=viewTop+4+box.startY-scrollY;
    const itemH=Math.max(22,box.endY-box.startY);
    if(y+itemH<bar || y>viewBottom) continue;
    const itemN=item.native||{};
    if(itemIndex===selIdx){
      ctx.fillStyle='#d9eef9'; ctx.fillRect(4,y-4,w-12,itemH);
      ctx.fillStyle='#2f83ae'; ctx.fillRect(4,y-4,3,itemH);
      if (item.className === 'javax/microedition/lcdui/TextField' || item.className === 'javax/microedition/lcdui/TextBox') {
        const modeTag = `[${itemN.t9Mode || 'T9'}]`;
        ctx.fillStyle='#2f83ae'; ctx.font='bold 8px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(modeTag, w - 34, y + 2);
        ctx.font=itemFont;
      }
    }
    if(box.kind==='custom'){
      itemN.layoutY=y;
      ctx.fillStyle='#e9f4fa';ctx.fillRect(left,y,w-24,box.customH);
      ctx.strokeStyle='#bad5e4';ctx.strokeRect(left+.5,y+.5,w-25,box.customH-1);
      if(itemN.label){ctx.fillStyle='#31566c';ctx.fillText(itemN.label,left+5,y+lineH, w-34);}
      continue;
    }
    if(box.imageSource){ ctx.drawImage(box.imageSource,left,y,box.imgW,box.imgH); y+=box.imgH+6; }
    if(box.kind==='choice'){
      if(itemN.label){ctx.fillStyle='#31566c';ctx.fillText(itemN.label,left,y,w-24);y+=lineH;}
      const labels=itemN.choices||[],images=itemN.images||[];
      for(let i=0;i<labels.length;i++){
        const rowY=y;ctx.fillStyle='#31566c';ctx.beginPath();ctx.arc(left+5,rowY+4,4,0,Math.PI*2);ctx.strokeStyle='#4b8eae';ctx.stroke();if(itemN.selected?.[i]){ctx.fillStyle='#4b9ac0';ctx.fill();}
        const src=images[i]?.native?.image||images[i]?.native?.canvas;
        if(src){const iw=Math.min(30,src.naturalWidth||src.width||30),ih=Math.min(24,src.naturalHeight||src.height||24);ctx.drawImage(src,left+16,rowY-7,iw,ih);}
        const txt=String(labels[i]??'').trim();if(txt){ctx.fillStyle='#31566c';ctx.fillText(txt,left+(src?54:17),rowY+lineH*.25,w-84);}
        else if(!src){ctx.fillStyle='#6b8799';ctx.fillText(`Option ${i+1}`,left+17,rowY+lineH*.25,w-44);}
        y+=Math.max(lineH,src?26:0)+3;
      }
      continue;
    }
    if(box.kind==='gauge'){
      const gw=w-24,gh=10;ctx.fillStyle='#d7e8f1';ctx.fillRect(left,y,gw,gh);
      ctx.fillStyle='#4aa2cc';ctx.fillRect(left,y,gw*Math.max(0,Math.min(1,(itemN.value||0)/(itemN.maxValue||100))),gh);
      ctx.fillStyle='#31566c';ctx.fillText(`${itemN.label||'Progress'} ${itemN.value||0}/${itemN.maxValue||100}`,left,y+gh+lineH,gw);
      continue;
    }
    ctx.fillStyle='#31566c';
    for(const ln of box.lines||[]){ ctx.fillText(ln,left,y,w-24); y+=lineH; }
  }
  if(maxScroll>0){
    const trackH=Math.max(20,viewH-8), thumbH=Math.max(16,Math.round(trackH*(viewH/totalH)));
    const thumbY=viewTop+4+Math.round((trackH-thumbH)*(scrollY/maxScroll));
    ctx.fillStyle='#d7e8f1'; ctx.fillRect(w-6,viewTop+4,4,trackH);
    ctx.fillStyle='#4b8eae'; ctx.fillRect(w-6,thumbY,4,thumbH);
  }
  ctx.restore();

  // Softkey bar + in-system Command Menu popup
  const commands=n.commands||[];
  if(n.menuOpen && commands.length>0){
    const rowH=22, menuW=Math.min(w-24,160), menuH=commands.length*rowH+8;
    const mx=w-menuW-6, my=h-softBarH-menuH-4;
    ctx.fillStyle='#ffffff'; ctx.fillRect(mx,my,menuW,menuH);
    ctx.strokeStyle='#2f83ae'; ctx.lineWidth=1.5; ctx.strokeRect(mx,my,menuW,menuH);
    ctx.font=`${Math.max(9,Math.round(w*.042))}px DynaPuff, Lato, Arial, sans-serif`;
    for(let i=0;i<commands.length;i++){
      const ry=my+4+i*rowH;
      if(i===(n.menuIndex||0)){ ctx.fillStyle='#2f83ae'; ctx.fillRect(mx+2,ry,menuW-4,rowH); ctx.fillStyle='#fff'; }
      else { ctx.fillStyle='#1f4a63'; }
      ctx.fillText(String(commands[i]?.native?.label||`Command ${i+1}`),mx+8,ry+rowH/2,menuW-16);
    }
  }
  ctx.fillStyle='#deedf6'; ctx.fillRect(0,h-softBarH,w,softBarH);
  ctx.fillStyle='#276f98'; ctx.font=`bold ${Math.max(8,Math.round(w*.035))}px DynaPuff, Lato, Arial, sans-serif`;
  if(n.menuOpen){
    ctx.textAlign='left'; ctx.fillText('Select',6,h-8,w*.45);
    ctx.textAlign='right'; ctx.fillText('Cancel',w-6,h-8,w*.45);
  } else if(commands.length){
    ctx.textAlign='left'; ctx.fillText(commands[0]?.native?.label||'',6,h-8, w*.45);
    const rightLabel = commands.length > 2 ? (appSettings.ui?.softkeyMenuLabel || 'Menu') : (commands.length === 2 ? (commands[1]?.native?.label||'') : '');
    ctx.textAlign='right'; ctx.fillText(rightLabel,w-6,h-8,w*.45);
  }
  ctx.textAlign='left'; ctx.restore();
}
function colorCss(color) { return `#${(Number(color)||0).toString(16).padStart(6,'0').slice(-6)}`; }
function colorRgba(color) { const value=Number(color)>>>0; return `rgba(${(value>>>16)&255},${(value>>>8)&255},${value&255},${((value>>>24)&255)/255})`; }

function handleMediaPlayerAction(action) {
  const pid = `mmapi:${action.player?.id ?? 'tone'}`;
  if (action.type === 'stop') { soundtrip.stopPlayer(pid); return; }
  if (action.type === 'volume') {
    const vol = action.muted ? 0 : Math.max(0, Math.min(1, (action.level ?? 100) / 100));
    soundtrip.configure({ masterGain: vol * (appSettings.soundtrip?.masterGain ?? 0.85) });
    return;
  }
  if (action.type === 'tone') {
    void soundtrip.playTone(pid, action.frequency || 440, action.duration || 200, (action.level ?? 100) / 100);
    return;
  }
  if (action.type === 'start' && action.bytes?.length) {
    const bytes = action.bytes instanceof Uint8Array ? action.bytes : new Uint8Array(action.bytes);
    const isMidi = bytes.length >= 4 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
    const isToneSeq = String(action.contentType || '').includes('tone-seq');
    if (isMidi || isToneSeq) {
      void soundtrip.playMidiBytes(pid, bytes, { loops: action.loops ?? 1, volume: (action.level ?? 100) / 100, isToneSeq });
    }
  }
}
function playTubOLSound(action) {
  const soundId = `tubol:${action.sound?.id ?? 'default'}`;
  if (action.type === 'stop') { soundtrip.stopPlayer(soundId); return; }
  if (action.type === 'gain') { soundtrip.configure({ masterGain: Math.max(0, Math.min(1, (action.gain ?? 255) / 255)) * (appSettings.soundtrip?.masterGain ?? 0.85) }); return; }
  if (action.type !== 'play' && action.type !== 'resume') return;
  const bytes = action.data instanceof Uint8Array ? action.data : (action.data ? new Uint8Array(action.data) : null);
  if (bytes && bytes.length >= 4 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64) {
    void soundtrip.playMidiBytes(soundId, bytes, { loops: action.loops ?? 1, volume: (action.gain ?? 255) / 255 });
    return;
  }
  const frequency = Number(action.frequency) || 0, duration = Math.max(0, Number(action.duration) || 0);
  if (action.format === 1 && frequency > 0 && duration > 0) {
    void soundtrip.playTone(soundId, frequency, duration * Math.max(1, action.loops || 1), (action.gain ?? 255) / 255);
  }
}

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
  if (name === 'setClip' || name === 'clipRect') return;
  const a=i=>args[i]; const tx=state.tx||0, ty=state.ty||0;
  const gameTarget = gameCanvas ? receiver?.native?.canvas : null;
  const imageTarget = receiver?.native?.imageTarget?.native?.canvas || null;
  const target = gameTarget ? getGameCanvasBuffer(gameTarget).ctx : (imageTarget ? imageTarget.getContext('2d') : ctx);
  const color=state.argbColor===undefined?colorCss(state.color):colorRgba(state.argbColor);
  const hasClip = Boolean(state.clip && (state.clip.x>0 || state.clip.y>0 || state.clip.w<target.canvas.width || state.clip.h<target.canvas.height));
  const needsStateSave = hasClip || tx !== 0 || ty !== 0 || name === 'fillTriangle' || name === 'fillPolygon';
  if (needsStateSave) {
    target._lastColor = null; target._lastLineWidth = null;
    target.save();
    if(hasClip){ target.beginPath();target.rect(state.clip.x,state.clip.y,state.clip.w,state.clip.h);target.clip(); }
    if(tx || ty) target.translate(tx,ty);
  }
  if (needsStateSave || target._lastColor !== color) {
    target.fillStyle=color; target.strokeStyle=color;
    if (!needsStateSave) target._lastColor = color;
  }
  if (needsStateSave || target._lastLineWidth !== 1) {
    target.lineWidth=1;
    if (!needsStateSave) target._lastLineWidth = 1;
  }
  let size=12;
  if(name==='drawString'||name==='drawSubstring'||name==='drawChar'||name==='drawChars'){
    const fontN=state.font?.native||{}; size=fontN.height||12; target.font=canvasFont(fontN);
  }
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
    case 'fillTriangle': case 'drawTriangle': target.beginPath();target.moveTo(a(0),a(1));target.lineTo(a(2),a(3));target.lineTo(a(4),a(5));target.closePath();if(name==='fillTriangle'){target.fill();target.lineWidth=0.75;target.lineJoin='round';target.stroke();}else target.stroke();break;
    case 'drawPolygon': case 'fillPolygon': { const xs=a(0)||[], xo=a(1)|0, ys=a(2)||[], yo=a(3)|0, count=Math.max(0,Math.min(a(4)|0,xs.length-xo,ys.length-yo)); if(count>1){target.beginPath();target.moveTo(Number(xs[xo])||0,Number(ys[yo])||0);for(let i=1;i<count;i++)target.lineTo(Number(xs[xo+i])||0,Number(ys[yo+i])||0);target.closePath();if(name==='fillPolygon'){target.fill('evenodd');target.lineWidth=0.75;target.lineJoin='round';target.stroke();}else target.stroke();} break; }
    case 'drawImage': {const im=a(0)?.native?.image || a(0)?.native?.canvas;if(im && (im.complete || im.width)){const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;let x=a(1),y=a(2);const m=a(3)|0;if(m&1)x-=iw/2;else if(m&8)x-=iw;if(m&2)y-=ih/2;else if(m&32)y-=ih;target.drawImage(im,x,y);}break;}
    case 'drawRegion': {
      const im=a(0)?.native?.image || a(0)?.native?.canvas;
      if(im && (im.complete || im.width)){const sx=a(1)|0,sy=a(2)|0,sw=a(3)|0,sh=a(4)|0,tr=a(5)|0;let dx=a(6)|0,dy=a(7)|0;const anchorMask=a(8)|0;
        const rotated=tr===4||tr===5||tr===6||tr===7,dw=rotated?sh:sw,dh=rotated?sw:sh;
        if(anchorMask&1)dx-=dw/2;else if(anchorMask&8)dx-=dw;
        if(anchorMask&2)dy-=dh/2;else if(anchorMask&32)dy-=dh;
        // MIDP Sprite transform constants: mirror is around the vertical center;
        // mirror+rotation is applied in that order before the clockwise rotation.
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
  if (needsStateSave) target.restore();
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
  // Canvas paint is asynchronous; its completed frame is committed by
  // onEndFrame. Forms and other static Displayables can publish immediately.
  if(!activeVM?.isCanvasClass(displayable?.className||'')) presentFrame();
}
async function resizeScreen() {
  const [w,h] = els.resolutionSelect.value.split('x').map(Number);
  els.screen.width = w; els.screen.height = h;
  resizeFrameSurface(w, h);
  els.screenSize.textContent = `${w} × ${h}`;
  const scale = els.scaleSelect.value;
  const stage = $('deviceStage');
  const maxW = Math.max(160, Math.min(window.innerWidth - 36, 400));
  const maxH = Math.max(180, Math.min(window.innerHeight * 0.48, 480));
  const fit = Math.min(maxW / w, maxH / h, 1.5);
  const n = scale === 'fit' ? fit : Number(scale);
  els.screen.style.width = `${Math.round(w*n)}px`;
  els.screen.style.height = `${Math.round(h*n)}px`;
  if(activeVM?.currentDisplayable){
    drawDisplayable(activeVM.currentDisplayable);
    if(activeVM.isCanvasClass(activeVM.currentDisplayable.className)) await activeVM.repaintCanvas();
    else { await activeVM.renderCustomItems(activeVM.currentDisplayable); presentFrame(); }
  } else if (emiSession?.kernel.state === 'SHELL') {
    emiSession.shell.render();
  } else if (!emiSession) {
    drawSplash(lastBootSummary);
  }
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
    els.tabContent.innerHTML = events.length ? events.slice(0, 80).map(e => `<div class="event-row ${e.type}"><span class="event-time">${e.date.toLocaleTimeString([], {hour12:false})}</span><span class="event-text">${escapeHtml(e.message)}</span></div>`).join('') : '<div class="empty-state">No runtime events yet. Select a JAR and boot its MIDlet.</div>';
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
    addEvent('ok', `jabai 3d renderer initialized (${iyotRenderer.glInfo.version}; ${iyotRenderer.glInfo.renderer}).`);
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
    addEvent('ok',`jabai 3d renderer WebGL primitive test passed: ${cube.drawCalls} draw call, ${cube.triangles} triangles (${cube.gl.renderer}).`);
    const entries=[...(selected?.jar?.entries||[])].filter(([path])=>String(path).toLowerCase().endsWith('.m3g'));
    if(!entries.length){
      if(label)label.textContent='WEBGL PASS · select JBenchmark 3D for M3G';
      addEvent('warn','WebGL primitive self-test passed. Select the bundled JBenchmark 3D MIDlet to run the in-house JSR-184 scene tests.');
      return;
    }
    // Exercise the immediate-mode M3G route used by Gameloft games independently
    // from Loader.load(): VertexBuffer + TriangleStripArray + Appearance.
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
    for(const item of sceneStats)addEvent('ok',`m3g scene passed: ${item.path} · ${item.objects} objects · ${item.drawCalls} draws · ${item.triangles} triangles.`);
    addEvent('ok',`jabai 3d renderer M3G suite PASS: ${sceneStats.length} real JSR-184 scenes + immediate-mode geometry; ${totalDraws + immediateStats.drawCalls} draw calls; ${totalTriangles + immediateStats.triangles} triangles; ${finalStats.textures} WebGL textures uploaded.`);
    setLifecycle('3D backend self-test passed','running');
    renderTelemetry();
  } catch(error) {
    addEvent('error',`jabai 3d renderer self-test failed: ${error.message}`);
    if(label)label.textContent=`ERROR · ${error.message}`;
  } finally {
    if(button){button.disabled=false;button.textContent='▶ Run 3D self-test';}
  }
}
function resolveIyotTargetContext(graphicsObject) {
  const gNative=graphicsObject?.native||{};
  if(gNative.imageTarget?.native?.canvas) return gNative.imageTarget.native.canvas.getContext('2d');
  if(gNative.gameCanvas && gNative.canvas) return getGameCanvasBuffer(gNative.canvas).ctx;
  return ctx;
}
function bindTargetIyotFrame(graphicsObject, viewport) {
  const renderer = ensureIyotRenderer();
  renderer.bindTarget({ width: els.screen.width, height: els.screen.height, viewport: viewport || null });
}
function clearIyotFrame(graphicsObject, background, viewport) {
  const renderer=ensureIyotRenderer();
  const width=els.screen.width,height=els.screen.height;
  renderer.clear(background,{viewport:viewport||{x:0,y:0,width,height},width,height});
}
function compositeIyotFrame(graphicsObject, world, viewport, transform, options={}) {
  const renderer=ensureIyotRenderer();
  const width=els.screen.width,height=els.screen.height;
  const targetContext=resolveIyotTargetContext(graphicsObject);
  if(world && appSettings.performance?.streamBufferRadius!==undefined)world.streamBufferRadius=appSettings.performance.streamBufferRadius;
  iyotLastStats=renderer.render(world,{targetContext,width,height,viewport:viewport||{x:0,y:0,width,height},rootTransform:transform,clear:options.clear!==false,composite:options.composite!==false});
}
function releaseIyotFrame(graphicsObject, viewport) {
  if(!iyotRenderer) return;
  const targetContext=resolveIyotTargetContext(graphicsObject);
  iyotRenderer.compositeTo(targetContext, viewport||null);
}

async function decodeImageBytesInMemory(bytes, mime) {
  if (!mime || mime === 'application/octet-stream') return null;
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(new Blob([bytes], { type: mime }));
      return bmp;
    } catch {}
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const dataUrl = `data:${mime};base64,${btoa(binary)}`;
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Browser could not decode the image byte array.'));
    image.src = dataUrl;
  });
  return image;
}
async function refreshDisplayAfterResourceLoad(vmInstance) {
  if(activeVM!==vmInstance || !vmInstance.currentDisplayable)return;
  const displayable=vmInstance.currentDisplayable;
  if(vmInstance.isCanvasClass(displayable.className)) await vmInstance.repaintCanvas(displayable);
  else {drawDisplayable(displayable);await vmInstance.renderCustomItems(displayable);presentFrame();}
}
async function bootSelected(options = {}) {
  if (!selected?.midlet.className) return;
  if (!options.fromEmi && appSettings.MobileShell && emiSession) {
    await emiSession.kernel.spawnMidlet(selected);
    return;
  }
  if(activeVM)activeVM.stopRequested=true;
  events = []; midletFrameCount = 0; midletFlushCount = 0; lastVmFpsFrames = 0; gameCanvasBuffers.clear();
  const bootJar=selected.jar;
  let vmInstance;
  activeVM = vmInstance = new CLDCVM(bootJar, {
    onEvent: event => addEvent(event.type, event.message),
    onDestroyed: () => {
      if (appSettings.MobileShell && emiSession && emiSession.kernel.state === 'GAME') {
        emiSession.kernel.exitGameToShell();
        emiSession.openGames();
        syncMobileShellUI();
      }
    },
    width: () => els.screen.width,
    height: () => els.screen.height,
    onRepaint: () => activeVM?.repaintCanvas(),
    onDisplay: displayable => { drawDisplayable(displayable); addEvent('info', `Display.setCurrent(${displayable?.className || 'displayable'}) made the MIDlet displayable current.`); },
    onDisplayUpdate: displayable => { if(displayable===activeVM?.currentDisplayable)drawDisplayable(displayable); },
    onDisplayComplete: () => presentFrame(),
    onBeginFrame: canvasObject => {
      // Preserve previous Canvas pixels across repaints (matching J2ME Loader / MIDP devices)
      // so incremental drawing like JBenchmark 1 text flooding accumulates; only clear on first paint of a Canvas.
      if (!shouldClearCanvasFrame(activeVM?.isGameCanvasClass(canvasObject?.className))) return;
      if (vmInstance._lastClearedCanvas === canvasObject) return;
      vmInstance._lastClearedCanvas = canvasObject;
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='#fff';ctx.fillRect(0,0,els.screen.width,els.screen.height);ctx.restore();
    },
    onEndFrame: () => { midletFrameCount++; presentFrame(); },
    onCanvasFrame: canvasObject => {
      if(!activeVM?.isGameCanvasClass(canvasObject?.className)){ctx.fillStyle='#fff';ctx.fillRect(0,0,els.screen.width,els.screen.height);presentFrame();}
    },
    onGraphics: drawGraphicsCommand,
    onM3GBindTarget: bindTargetIyotFrame,
    onM3GClear: clearIyotFrame,
    onM3GRender: compositeIyotFrame,
    onM3GRelease: releaseIyotFrame,
    onDeviceControl: action => {
      if(action.type==='vibration'){const supported=typeof navigator!=='undefined'&&typeof navigator.vibrate==='function';let result=false;try{result=supported?!!navigator.vibrate(Math.max(0,Math.min(10000,action.duration|0))):false;}catch{}addEvent('info',`TubOL Nokia vibration request: ${action.frequency}/100 for ${action.duration} ms (${result?'sent to browser':'unavailable or blocked'}).`);}
      else if(action.type==='stop-vibration'){try{navigator.vibrate?.(0);}catch{}addEvent('info','TubOL Nokia vibration stop requested.');}
      else if(action.type==='backlight'){ if(vmInstance._lastBacklightLog!==action.level){ vmInstance._lastBacklightLog=action.level; addEvent('info',`TubOL Nokia backlight level requested: ${action.level}/100 (browser cannot directly control physical backlight).`); } }
      else if(action.type==='flash')addEvent('info',`TubOL Nokia light flash requested for ${action.duration} ms (physical light control unavailable in browser).`);
    },
    onNokiaSound: action => playTubOLSound(action),
    onMediaPlayer: action => handleMediaPlayerAction(action),
    measureText: (font, text) => { ctx.save(); try { ctx.font=canvasFont(font?.native||font||{}); return ctx.measureText(String(text)).width; } finally { ctx.restore(); } },
    onGameCanvasGraphics: canvasObject => { getGameCanvasBuffer(canvasObject); },
    onFlushGraphics: (canvasObject,args) => { flushGameCanvas(canvasObject,args); midletFlushCount++; midletFrameCount++; },
    createMutableImage: (imageObject,width,height) => { const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const imageCtx=canvas.getContext('2d');imageCtx.clearRect(0,0,width,height);imageObject.native.canvas=canvas; },
    fillMutableImage: (imageObject,argb) => { const canvas=imageObject?.native?.canvas;if(!canvas)return;const c=Number(argb)>>>0,a=(c>>>24)&255,r=(c>>>16)&255,g=(c>>>8)&255,b=c&255,ic=canvas.getContext('2d');ic.save();ic.fillStyle=`rgba(${r},${g},${b},${a/255})`;ic.fillRect(0,0,canvas.width,canvas.height);ic.restore(); },
    createRGBImage: (imageObject,pixels,width,height,processAlpha) => { const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const imageCtx=canvas.getContext('2d');const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){const value=Number(pixels?.[i]||0)>>>0,j=i*4;data[j]=(value>>>16)&255;data[j+1]=(value>>>8)&255;data[j+2]=value&255;data[j+3]=processAlpha?(value>>>24)&255:255;}imageCtx.putImageData(new ImageData(data,width,height),0,0);imageObject.native.canvas=canvas; },
    loadImageBytes: async (bytes,imageObject,offset=0,length=bytes.length,options={}) => {
      const source=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):Uint8Array.from(bytes||[]);
      const start=Math.max(0,offset|0),end=Math.min(source.length,start+Math.max(0,(length||source.length)|0));
      const data=source.slice(start,end);
      const mime=data[0]===137&&data[1]===80&&data[2]===78&&data[3]===71?'image/png':
        data[0]===255&&data[1]===216?'image/jpeg':data[0]===71&&data[1]===73&&data[2]===70?'image/gif':
        data[0]===82&&data[1]===73&&data[2]===70&&data[3]===70?'image/webp':null;
      if (!mime) return false;
      try {
        const decoded=await decodeImageBytesInMemory(data,mime);
        if(!decoded) return false;
        const iw=decoded.naturalWidth||decoded.width||1, ih=decoded.naturalHeight||decoded.height||1;
        imageObject.native.image=decoded;imageObject.native.width=iw;imageObject.native.height=ih;
        if(options.mutable){const canvas=document.createElement('canvas');canvas.width=iw;canvas.height=ih;canvas.getContext('2d').drawImage(decoded,0,0);imageObject.native.canvas=canvas;imageObject.native.mutable=true;}
        await refreshDisplayAfterResourceLoad(vmInstance);
        return true;
      } catch(error) {
        addEvent('warn',`MIDP Image.createImage(byte[]) decode failed: ${error.message}`);
        return false;
      }
    },
    readRawImage: (() => { let tmp=null,tc=null; return (imageObject,width,height) => { const source=imageObject?.native?.canvas||imageObject?.native?.image;if(!source)return null;if(!tmp){tmp=document.createElement('canvas');tc=tmp.getContext('2d',{willReadFrequently:true});}if(tmp.width!==width)tmp.width=width;if(tmp.height!==height)tmp.height=height;try{tc.clearRect(0,0,width,height);tc.drawImage(source,0,0,width,height);return tc.getImageData(0,0,width,height).data;}catch{return null;} }; })(),
    readImageRGB: (() => { let tmp=null,tc=null; return (imageObject,x,y,width,height) => { const source=imageObject?.native?.canvas||imageObject?.native?.image;if(!source||width<=0||height<=0)return[];if(!tmp){tmp=document.createElement('canvas');tc=tmp.getContext('2d',{willReadFrequently:true});}if(tmp.width!==width)tmp.width=width;if(tmp.height!==height)tmp.height=height;try{tc.clearRect(0,0,width,height);tc.drawImage(source,x,y,width,height,0,0,width,height);const d=tc.getImageData(0,0,width,height).data;const out=new Uint32Array(width*height);for(let i=0;i<out.length;i++){const j=i*4;out[i]=((d[j+3]<<24)|(d[j]<<16)|(d[j+1]<<8)|d[j+2])>>>0;}return out;}catch{return[];} }; })(),
    readGraphicsPixels: (graphics,x,y,width,height) => { const native=graphics?.native||{},state=native.state||{};let surface=null;if(native.imageTarget?.native?.canvas)surface=native.imageTarget.native.canvas;else if(native.gameCanvas&&native.canvas)surface=getGameCanvasBuffer(native.canvas).canvas;else surface=frameCanvas;const readCtx=surface?.getContext?.('2d');if(!readCtx||width<=0||height<=0)return null;try{return readCtx.getImageData((x|0)+(state.tx||0),(y|0)+(state.ty||0),width|0,height|0).data;}catch{return null;} },
    loadRecordStore: key => defaultRecordStoreManager.load(key),
    saveRecordStore: (key,value) => defaultRecordStoreManager.save(key,value),
    deleteRecordStore: key => defaultRecordStoreManager.delete(key),
    scheduleRunnable: (() => {
      const queue = [];
      let scheduled = false;
      let sliceStart = 0;
      const channel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
      const drain = async () => {
        scheduled = false;
        sliceStart = performance.now();
        while (queue.length) {
          const cb = queue.shift();
          try { await cb(); } catch (error) { addEvent('error', `Scheduled MIDlet task failed: ${error.message}`); }
          if (performance.now() - sliceStart >= 12) break;
        }
        if (queue.length) {
          scheduled = true;
          window.setTimeout(() => { if (channel) channel.port2.postMessage(null); else void drain(); }, 0);
        }
      };
      if (channel) channel.port1.onmessage = () => { void drain(); };
      return callback => {
        queue.push(callback);
        if (!scheduled) {
          scheduled = true;
          if (channel) channel.port2.postMessage(null);
          else window.setTimeout(() => { void drain(); }, 0);
        }
      };
    })(),
    loadResourceBytes: path => { const normalized=String(path).replace(/^\/+/, ''); return bootJar.entries.get(normalized) || bootJar.entries.get(normalized.split('/').slice(1).join('/')) || null; },
    loadImage: async (path, imageObject) => {
      const normalized=String(path).replace(/^\/+/, '');
      const altKey = normalized.split('/').slice(1).join('/');
      const cached = decodedImageCache.get(normalized) || decodedImageCache.get(altKey);
      if (cached) {
        imageObject.native.image = cached;
        imageObject.native.width = cached.naturalWidth || cached.width || 1;
        imageObject.native.height = cached.naturalHeight || cached.height || 1;
        return true;
      }
      const entry=bootJar.entries.get(normalized) || bootJar.entries.get(altKey);
      if(!entry){addEvent('warn',`JAR image resource not found: ${path}`);return false;}
      const mime=entry[0]===137&&entry[1]===80&&entry[2]===78&&entry[3]===71?'image/png':
        entry[0]===255&&entry[1]===216?'image/jpeg':entry[0]===71&&entry[1]===73&&entry[2]===70?'image/gif':
        entry[0]===82&&entry[1]===73&&entry[2]===70&&entry[3]===70?'image/webp':
        ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp'})[normalized.split('.').pop().toLowerCase()]||null;
      if(!mime) return false;
      try {
        const decoded=await decodeImageBytesInMemory(entry,mime);
        if(!decoded) return false;
        imageObject.native.image=decoded;imageObject.native.width=decoded.naturalWidth||decoded.width||1;imageObject.native.height=decoded.naturalHeight||decoded.height||1;
        await refreshDisplayAfterResourceLoad(vmInstance);
        return true;
      } catch(error) { addEvent('warn',`Could not decode JAR image resource ${path}: ${error.message}`);return false; }
    }
  });
  const decodedImageCache = new Map();
  const detectImageMime = (bytes, path = '') => {
    if (!bytes || bytes.length < 4) return null;
    if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return 'image/png';
    if (bytes[0] === 255 && bytes[1] === 216) return 'image/jpeg';
    if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70) return 'image/gif';
    if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70) return 'image/webp';
    const ext = String(path).split('.').pop().toLowerCase();
    return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' })[ext] || null;
  };
  const preloadTasks = [];
  for (const [entryPath, entryBytes] of bootJar.entries.entries()) {
    const mime = detectImageMime(entryBytes, entryPath);
    if (!mime) continue;
    preloadTasks.push(
      decodeImageBytesInMemory(entryBytes, mime)
        .then(img => { if (img) decodedImageCache.set(entryPath, img); })
        .catch(() => {})
    );
  }
  await Promise.all(preloadTasks);
  activeVM._decodedImageCache = decodedImageCache;
  activeVM.sliceBudgetMs = Number(appSettings.performance?.sliceBudgetMs || 14);
  if (appSettings.performance?.instructionBudgetPerSlice) {
    activeVM.instructionLimit = Math.max(activeVM.instructionLimit || 0, Number(appSettings.performance.instructionBudgetPerSlice));
  }
  setLifecycle('Starting…', 'ready');
  addEvent('info', `Preloaded ${decodedImageCache.size} images into memory · 500 MHz JIT/AOT · Booting ${selected.midlet.className}.`);
  const result = await activeVM.launch(selected.midlet.className);
  lastBootSummary = { ...result, vm: activeVM.summary() };
  setLifecycle(result.state, result.ok ? 'running' : 'ready');
  renderTelemetry();
  if (!activeVM.currentDisplayable) drawSplash(result);
  if (result.ok) addEvent('ok', `MIDlet startApp() completed in ${result.elapsed.toFixed(1)} ms; current display: ${activeVM.currentDisplayable?.className || 'none'}.`);
}
function handleKey(key, pressed = true) {
  if (appSettings.MobileShell && emiSession && emiSession.kernel.state !== 'GAME') {
    emiSession.handleKey(key, pressed);
    return;
  }
  if (!activeVM) return;
  if (pressed) addEvent('info', `Key ${key} pressed.`);
  Promise.resolve(activeVM.dispatchKey(key,pressed)).catch(error => addEvent('error',`Key callback failed: ${error.message}`));
  if (currentTab === 'events') scheduleTelemetryRender();
}
const keyMap = { ArrowUp:'UP', ArrowDown:'DOWN', ArrowLeft:'LEFT', ArrowRight:'RIGHT', Enter:'FIRE', ' ':'FIRE', Backspace:'SOFT2', Escape:'SOFT1', '*':'*', '#':'#' };
const heldKeys = new Set();
document.addEventListener('keydown', e => {
  if (['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'Backspace' && activeVM?.getFocusedTextTarget?.()) {
    e.preventDefault();
    handleKey('BACKSPACE', true);
    return;
  }
  if (e.key.length === 1 && /^[a-zA-Z .,!?:;@_/-]$/.test(e.key) && activeVM?.getFocusedTextTarget?.()) {
    e.preventDefault();
    activeVM.dispatchTextChar?.(e.key);
    return;
  }
  const key = keyMap[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
  if (key) { e.preventDefault(); if(!heldKeys.has(key)){heldKeys.add(key);handleKey(key,true);} }
});
document.addEventListener('keyup', e => {
  const key = keyMap[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
  if (key) { e.preventDefault(); heldKeys.delete(key); handleKey(key,false); }
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', e => { e.preventDefault(); try { button.setPointerCapture?.(e.pointerId); } catch {} button.classList.add('pressed'); handleKey(button.dataset.key,true); });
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
els.bootButton.addEventListener('click', () => { setDebugPopupOpen(false); void bootSelected(); });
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
    app:'jabai webmulator 0.5.0 beta', jar:selected?.jar.fileName, midlet:selected?.midlet,
    manifest:selected?.jar.manifest, classCount:selected?.analysis.classCount, methodCount:selected?.analysis.methods,
    staticOpcodeHistogram:selected?.analysis.bytecodes, apiReferences:selected?.analysis.apis,
    displayMetrics:{midletFrames:midletFrameCount,gameCanvasFlushes:midletFlushCount}, runtime:activeVM?.summary() || null, events:events.map(e=>({type:e.type,message:e.message,time:e.date.toISOString()}))
  };
  try { await navigator.clipboard.writeText(JSON.stringify(report,null,2)); addEvent('ok','Diagnostic report copied to clipboard.'); }
  catch { addEvent('warn','Clipboard access unavailable. Use the browser site settings to allow clipboard access.'); }
});
let lastRenderedOpcodes = -1, lastRenderedFrames = -1;
function animationLoop(now) {
  const delta = now - lastFrame; lastFrame = now;
  if (delta > 0 && delta < 1000) { frameDurations.push(delta); if(frameDurations.length>40)frameDurations.shift(); }
  fpsFrames++;
  const interval = Math.max(250, Number(appSettings.performance?.telemetryIntervalMs) || 500);
  if (now - fpsMark >= interval) {
    const dt = now - fpsMark;
    fps = Math.round(fpsFrames * 1000 / dt);
    const vmFps = Math.max(0, Math.round((midletFrameCount - lastVmFpsFrames) * 1000 / dt));
    lastVmFpsFrames = midletFrameCount;
    fpsFrames=0; fpsMark=now;
    if (els.vmFpsValue) els.vmFpsValue.textContent = `${vmFps} vm fps`;
    els.fpsValue.textContent = `${fps} ui fps`;
    if (midletFrameCount !== lastRenderedFrames) {
      lastRenderedFrames = midletFrameCount;
      els.frameTime.textContent = `${midletFrameCount} frames / ${midletFlushCount} flushes`;
    }
    if (activeVM && activeVM.instructionCount !== lastRenderedOpcodes) {
      lastRenderedOpcodes = activeVM.instructionCount;
      els.runtimeMs.textContent = String(Math.round(activeVM.startedAt ? performance.now() - activeVM.startedAt : 0));
      els.opcodeCount.textContent = String(activeVM.instructionCount);
    }
  }
  requestAnimationFrame(animationLoop);
}
function stopActiveJar() {
  if (activeVM) {
    activeVM.stopRequested = true;
    activeVM = null;
  }
  for (const id of [...soundtrip.players.keys()]) soundtrip.stopPlayer(id);
  setLifecycle('EMI Shell', 'ready');
  syncMobileShellUI();
}

function syncMobileShellUI() {
  const enabled = Boolean(appSettings.MobileShell);
  if (els.mobileShellToggle) {
    els.mobileShellToggle.textContent = enabled ? 'mobile shell: on' : 'mobile shell: off';
    els.mobileShellToggle.setAttribute('aria-pressed', String(enabled));
  }
  if (els.exitToEmiButton) {
    els.exitToEmiButton.hidden = !(enabled && emiSession && emiSession.kernel.state === 'GAME');
  }
  if (enabled && emiSession && emiSession.kernel.state !== 'GAME') {
    els.selectedTitle.textContent = 'Uyab Mobile · EMI';
    setLifecycle(emiSession.kernel.state === 'BOOT' ? 'Booting EMI...' : 'EMI Shell', 'ready');
  }
}

function drawLubotloaderError(message) {
  const w = els.screen.width, h = els.screen.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('JaBAI Lubotloader', 10, 14);
  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
  ctx.fillText('Bootloader Error', 12, 54);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = '10px monospace';
  const words = String(message).split(' ');
  let line = '', y = 82;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 24 && line) {
      ctx.fillText(line, 12, y);
      y += 16;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, 12, y);
  ctx.restore();
  presentFrame();
}

async function startEmiShell() {
  if (emiSession) return emiSession;
  let bootUyabOS = null;
  try {
    const bootRes = await fetch('./src/os/bootloader.json', { cache: 'no-store' });
    if (!bootRes.ok) throw new Error('Missing bootloader.json');
    const mod = await import('./os/main.js');
    bootUyabOS = mod.bootUyabOS;
    if (typeof bootUyabOS !== 'function') throw new Error('Invalid OS entry');
  } catch {
    const msg = "JaBAI Lubotloader - Couldn't Find Bootloader. Set to false.";
    appSettings.MobileShell = false;
    try { localStorage.setItem('jabai-mobile-shell', 'false'); } catch {}
    syncMobileShellUI();
    lubotloaderFailed = true;
    setLifecycle('Lubotloader Error', '');
    addEvent('error', msg);
    drawLubotloaderError(msg);
    throw new Error(msg);
  }
  emiSession = await bootUyabOS({
    ctx,
    screen: els.screen,
    presentFrame,
    getLibrary: () => library,
    launchJar: async item => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, els.screen.width, els.screen.height);
      ctx.restore();
      presentFrame();
      selectItem(item, { fromEmi: true });
      await bootSelected({ fromEmi: true });
      syncMobileShellUI();
    },
    stopActiveJar,
    getSettings: () => appSettings,
    setMobileShell,
    updateSoundtripGain: gain => {
      appSettings.soundtrip = { ...(appSettings.soundtrip || {}), masterGain: gain };
      soundtrip.configure({ masterGain: gain });
    }
  });
  emiSession.kernel.on('game-start', () => syncMobileShellUI());
  emiSession.kernel.on('game-exit', () => syncMobileShellUI());
  syncMobileShellUI();
  void emiSession.ready.then(() => syncMobileShellUI());
  return emiSession;
}

async function setMobileShell(enabled) {
  const next = Boolean(enabled);
  appSettings.MobileShell = next;
  try { localStorage.setItem('jabai-mobile-shell', String(next)); } catch {}
  if (next) {
    stopActiveJar();
    await startEmiShell();
  } else {
    if (emiSession) {
      emiSession.shutdown();
      emiSession = null;
    }
    syncMobileShellUI();
    drawSplash(lastBootSummary);
  }
  syncMobileShellUI();
}

function setDebugPopupOpen(open) {
  const showDbg = Boolean(open);
  els.debugPopup?.classList.toggle('open', showDbg);
  if (els.emulatorViewButton) {
    els.emulatorViewButton.setAttribute('aria-pressed', String(!showDbg));
    els.emulatorViewButton.classList.toggle('button-primary', !showDbg);
    els.emulatorViewButton.classList.toggle('button-secondary', showDbg);
  }
  if (els.debugSettingsButton) {
    els.debugSettingsButton.setAttribute('aria-pressed', String(showDbg));
    els.debugSettingsButton.classList.toggle('button-primary', showDbg);
    els.debugSettingsButton.classList.toggle('button-secondary', !showDbg);
  }
}

els.emulatorViewButton?.addEventListener('click', () => setDebugPopupOpen(false));
els.debugSettingsButton?.addEventListener('click', () => setDebugPopupOpen(!els.debugPopup?.classList.contains('open')));
els.closeDebugPopup?.addEventListener('click', () => setDebugPopupOpen(false));

els.mobileShellToggle?.addEventListener('click', () => {
  void setMobileShell(!appSettings.MobileShell);
});

els.exitToEmiButton?.addEventListener('click', () => {
  if (!emiSession) return;
  emiSession.kernel.exitGameToShell();
  emiSession.openGames();
  syncMobileShellUI();
});

async function initApp() {
  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
    try {
      const f = new FontFace('DynaPuff', 'url(./src/os/assets/DynaPuff.ttf)');
      const loaded = await f.load();
      document.fonts.add(loaded);
    } catch {}
  }
  resizeScreen();
  await loadAppSettings();
  syncMobileShellUI();
  if (appSettings.MobileShell) {
    void loadBundledTests({ autoSelect: false });
    try {
      await startEmiShell();
    } catch (err) {
      requestAnimationFrame(animationLoop);
      throw err;
    }
  } else {
    drawSplash();
    void loadBundledTests({ autoSelect: true });
  }
  requestAnimationFrame(animationLoop);
}

void initApp();
