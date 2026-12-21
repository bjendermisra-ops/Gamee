'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const {execFileSync}=require('child_process');
const path=require('path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const code=read('hub-player.js');
function runFit(w,h,search=''){
 const props={};
 const stage={clientWidth:w,clientHeight:h,style:{setProperty:(k,v)=>props[k]=v},dataset:{}};
 const frame={addEventListener(){},focus(){}};
 const panel={hidden:true};
 const resume={addEventListener(){},focus(){}};
 const elements={player:stage,game:frame,'exit-panel':panel,resume};
 const document={getElementById:k=>elements[k],addEventListener(){}};
 const window={addEventListener(){},dispatchEvent(){}};
 vm.runInNewContext(code,{window,document,navigator:{},location:{search,origin:'https://example.test'},URLSearchParams,requestAnimationFrame:f=>f()});
 const fw=parseInt(props['--game-width']),fh=parseInt(props['--game-height']),rotate=props['--rotation']==='90deg';
 assert.equal(rotate,h>w&&search!=='?rotate=off');
 const preview=search==='?rotate=off'&&h>w;
 if(preview){
  assert(fw<=w&&fh<=h);
  assert(Math.abs(fw/fh-16/9)<0.015);
 }else{
  assert.equal(rotate?fh:fw,w,'unused horizontal pixels');
  assert.equal(rotate?fw:fh,h,'unused vertical pixels');
  // The engine must expand its logical viewport, not stretch game art.
  const scale=Math.min(fw/1280,fh/720);
  assert(fw/scale>=1280-1e-8&&fh/scale>=720-1e-8);
 }
 console.log('FIT PASS',w+'×'+h,'→',fw+'×'+fh,rotate?'rotated':'normal');
}
for(const [w,h] of [[360,800],[390,844],[412,915],[844,390],[915,412],[1280,720],[1024,768],[768,1024],[320,568],[1920,1080],[686,1404],[1418,629],[2560,1080],[800,600]])runFit(w,h);
runFit(390,844,'?rotate=off');
const p=JSON.parse(read('data.json')).project;
assert.equal(p[5].length,54);
assert.equal(p[3].length,69);
assert.equal(p[12],3,'Construct must use scale-outer');
assert.equal(p[6][0][1].find(e=>e[0]===1&&e[1]==='MobileControl')[3],true);
const decor=new Set(['TiledBackground16','TiledBackground3','TiledBackground5','TiledBackground6','TiledBackground7']);
let backgrounds=0;
for(const level of p[5])for(const layer of level[9])for(const i of layer[14]){
 if(!decor.has(p[3][i[1]][0]))continue;
 const [x,y,,w,h]=i[0];
 assert(x<=-512&&y<=-512&&x+w>=level[1]+512&&y+h>=level[2]+512);
 backgrounds++;
}
assert.equal(backgrounds,51);
const runtime=read('scripts/c3runtime.js');
const method=(start,end)=>runtime.slice(runtime.indexOf(start),runtime.indexOf(end,runtime.indexOf(start)));
const scaleMethods=method('GetDisplayScale(){const fullscreenMode','GetEffectLayerScaleParam(){');
const sizeMethod=method('_CalculateFullsizeCanvas(availableWidth,availableHeight){','_CalculateFixedSizeCanvas(');
const engine=vm.runInNewContext('({'+scaleMethods+','+sizeMethod+'})');
for(const [w,h] of [[1418,629],[1404,686],[1024,768],[1920,1080],[2560,1080]]){
 let viewport;
 const ctx={...engine,GetCurrentFullscreenMode:()=> 'scale-outer',_runtime:{
  GetDevicePixelRatio:()=>2,GetOriginalViewportWidth:()=>1280,GetOriginalViewportHeight:()=>720,
  SetViewportSize:(vw,vh)=>viewport=[vw,vh]
 }};
 ctx._CalculateFullsizeCanvas(w,h);
 assert.equal(ctx._canvasCssWidth,w);assert.equal(ctx._canvasCssHeight,h);
 assert.equal(ctx._canvasCssOffsetX,0);assert.equal(ctx._canvasCssOffsetY,0);
 assert(Math.abs(w/viewport[0]-h/viewport[1])<1e-8);
 assert(viewport[0]>=1280-1e-8&&viewport[1]>=720-1e-8);
}
const marginMethod=method('_GetScrollBoundMarginHorizontal(){','GetScrollLeftBound(){');
const camera=vm.runInNewContext('({'+marginMethod.replace('}_GetScrollBoundMarginVertical','},_GetScrollBoundMarginVertical')+'})');
const ctx={...camera,GetWidth:()=>1280,GetHeight:()=>720,GetMinLayerScale:()=>1,_runtime:{GetViewportWidth:()=>1624,GetViewportHeight:()=>720}};
assert.equal(ctx._GetScrollBoundMarginHorizontal(),640);
assert.equal(ctx._GetScrollBoundMarginVertical(),360);
console.log('ENGINE PASS: full canvas, uniform scale, centered small levels, 51 extended backgrounds');
assert.equal(p[3][5][16][1],'');
assert.equal(p[3][5][16][4],false);
assert(!read('data.json').includes('ca-app-pub-'));
const groups=p[6][0][1].filter(e=>e[0]===3&&['Interstitial Ads','Banner Ads'].includes(e[1][1]));
assert(groups.length===2&&groups.every(g=>g[1][0]===false&&g[8].length===0));
let actions=0,controls=0;
function walk(a){if(!Array.isArray(a))return;if(a[0]===0&&a[1]===0&&Array.isArray(a[7]))actions+=a[7].filter(x=>x[0]===5&&[23,69,70,72].includes(x[1])).length;a.forEach(walk);}
walk(p[6]);assert.equal(actions,0);
for(const level of p[5])for(const layer of level[9])for(const inst of layer[14])if([41,45,54].includes(inst[1])){
 const [x,y,,w,h]=inst[0];
 assert(x-w/2>=0&&x+w/2<=1280&&y-h/2>=0&&y+h/2<=720);
 controls++;
}
assert.equal(controls,150);
const manifest=JSON.parse(read('offline.json'));
assert.equal(manifest.version,2026122103);
for(const file of manifest.fileList)assert(fs.existsSync(path.join(root,file)),file+' missing');
assert(manifest.fileList.includes('game.html')&&manifest.fileList.includes('hub-player.js'));
assert(read('scripts/c3runtime.js').includes('async _OnBeforeRuntimeStart(properties){/* Ads disabled for Game Hub. */}'));
assert(read('game.html').includes("connect-src 'self' data: blob:"));
assert(read('index.html').includes('src="game.html"'));
for(const f of ['hub-player.js','sw.js','scripts/main.js','scripts/c3runtime.js'])execFileSync(process.execPath,['--check',path.join(root,f)]);
console.log('PASS: 54 original layouts, 69 object classes, 150 touch controls, ad events disabled, '+manifest.fileList.length+' offline files, JS syntax');
// Modal actions must be runtime-backed and independent of Construct layout sprites.
const obsolete = new Set([33,34,35,37,40,47,49,51,53,56]);
for(const l of p[5])for(const layer of l[9])for(const inst of layer[14]){
 assert(!obsolete.has(inst[1]),'legacy overlay/exit/toggle survived in '+l[0]);
 if([41,45,54].includes(inst[1]))assert.equal(inst.at(-1)[0],true);
}
const eventSheet=p[6][0][1],touch=eventSheet.find(e=>e[0]===3&&e[1][1]==='Touch');
assert.deepEqual(touch[8].map(e=>e[5]),[35,36,38]);
assert(touch[8].slice(1).every(e=>e[7][0][1]===85));
assert(eventSheet.find(e=>e[0]===0&&e[5]===50)[7].some(a=>a[1]===86));
const bridge=method('// Game Hub: modal state','{\nconst C3 = self.C3;\nself.C3_GetObjectRefTable');
const played=[],stops=[],posted=[],changes=[];
let name='Home Screen',scale=1,key=3,reset=0;
const audio={};
const C3={Plugins:{System:{Acts:{}},Audio:{Acts:{Stop:t=>stops.push(t),_DoPlay:(...a)=>played.push(a)}}}};
const manager={GetMainRunningLayout:()=>({GetName:()=>name}),IsPendingChangeMainLayout:()=>false,GetLayoutByName:n=>n,ChangeMainLayout:n=>{changes.push(n);name=n;}};
const engineRuntime={GetLayoutManager:()=>manager,GetTimeScale:()=>scale,SetTimeScale:n=>scale=n,PostComponentMessageToDOM:(...a)=>posted.push(a),GetSingleGlobalObjectClassByCtor:()=>({GetSingleGlobalInstance:()=>({GetSdkInstance:()=>audio})}),IsLoading:()=>false,GetEventSheetManager:()=>({GetEventVariableBySID:()=>({SetValue:n=>key=n}),ResetAllGroupsInitialActivation:()=>reset++})};
const self={C3};vm.runInNewContext(bridge,{self,WeakMap,Promise});
const runtimeCommand=data=>self.C3_GameHubOptionsCommand(engineRuntime,data);
C3.Plugins.System.Acts.GameHubOpenOptions.call({_runtime:engineRuntime});
assert.equal(scale,0);assert.equal(posted.at(-1)[1],'gamehub-options-open');
assert.equal(runtimeCommand({type:'close'}).ok,true);assert.equal(scale,1);
runtimeCommand({type:'prefs',sound:false,music:false});
assert.equal(self.C3_GameHubAudioAllowed(engineRuntime,false),false);
assert.equal(self.C3_GameHubAudioAllowed(engineRuntime,true),false);assert.deepEqual(stops,['SFX','Music']);
runtimeCommand({type:'prefs',sound:true,music:true});runtimeCommand({type:'prefs',sound:true,music:true});
assert.equal(played.length,1);assert.equal(played[0][4],'Music');
runtimeCommand({type:'levels'});assert.equal(name,'Level Select');
name='Level 3';runtimeCommand({type:'open'});runtimeCommand({type:'restart'});assert.equal(name,'Level 3');assert.equal(scale,1);assert.equal(key,0);assert.equal(reset,1);
runtimeCommand({type:'open'});runtimeCommand({type:'home'});assert.equal(name,'Home Screen');assert.equal(scale,1);
runtimeCommand({type:'open'});C3.Plugins.System.Acts.GameHubSyncOptions.call({_runtime:engineRuntime});assert.equal(scale,1);assert.equal(posted.at(-1)[1],'gamehub-options-sync');
assert.equal(runtimeCommand({type:'exit'}).ok,false);
assert(manifest.fileList.includes('game-options.js')&&manifest.fileList.includes('game-options.css'));
execFileSync(process.execPath,['--check',path.join(root,'game-options.js')]);
console.log('OPTIONS PASS: immediate open, pause/resume, home, level selection, restart, independent audio prefs, no persistent overlays or exit');
