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
 assert((rotate?fh:fw)<=w&&(rotate?fw:fh)<=h,'frame cropped');
 assert(Math.abs(fw/fh-16/9)<0.015,'frame distorted');
 assert.equal(rotate,h>w&&search!=='?rotate=off');
 const scale=Math.min((rotate?h:w)/1280,(rotate?w:h)/720);
 assert.equal(fw,Math.floor(1280*scale));
 assert.equal(fh,Math.floor(720*scale));
 console.log('FIT PASS',w+'×'+h,'→',fw+'×'+fh,rotate?'rotated':'normal');
}
for(const [w,h] of [[360,800],[390,844],[412,915],[844,390],[915,412],[1280,720],[1024,768],[768,1024],[320,568],[1920,1080]])runFit(w,h);
runFit(390,844,'?rotate=off');
const p=JSON.parse(read('data.json')).project;
assert.equal(p[5].length,54);
assert.equal(p[3].length,69);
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
assert.equal(manifest.version,2026122101);
for(const file of manifest.fileList)assert(fs.existsSync(path.join(root,file)),file+' missing');
assert(manifest.fileList.includes('game.html')&&manifest.fileList.includes('hub-player.js'));
assert(read('scripts/c3runtime.js').includes('async _OnBeforeRuntimeStart(properties){/* Ads disabled for Game Hub. */}'));
assert(read('game.html').includes("connect-src 'self' data: blob:"));
assert(read('index.html').includes('src="game.html"'));
for(const f of ['hub-player.js','sw.js','scripts/main.js','scripts/c3runtime.js'])execFileSync(process.execPath,['--check',path.join(root,f)]);
console.log('PASS: 54 original layouts, 69 object classes, 150 touch controls, ad events disabled, '+manifest.fileList.length+' offline files, JS syntax');
