(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const overlay = get('gamehub-options'), launcher = get('gamehub-settings-launch'), back = get('gamehub-back');
  const dialog = get('gamehub-dialog'), status = get('gamehub-options-status');
  const sound = get('gamehub-sound'), music = get('gamehub-music'), restart = get('gamehub-restart');
  let send, currentLayout='', busy=false;
  let prefs={sound:true,music:true};
  try {
    const saved=JSON.parse(localStorage.getItem('rabbit-gamehub-options')||'{}');
    for(const key of ['sound','music'])if(typeof saved[key]==='boolean')prefs[key]=saved[key];
  } catch {}
  function render(){
    for(const [button,key] of [[sound,'sound'],[music,'music']]){
      button.setAttribute('aria-pressed',String(prefs[key]));
      button.querySelector('.option-state').textContent=prefs[key]?'ON':'OFF';
    }
    const playing=/^Level \d+$/.test(currentLayout);
    restart.textContent=playing?'↻ Restart level':'▶ Choose level';
    restart.dataset.command=playing?'restart':'levels';
    get('gamehub-done').textContent=playing?'✓ Resume':'✓ Done';
  }
  function setLayout(name){
    currentLayout=name||'';
    const main=currentLayout==='Home Screen'||!currentLayout;
    launcher.hidden=main;
    back.hidden=main;
    render();
  }
  function hide(){overlay.hidden=true;status.textContent='';}
  function lock(value){
    busy=value;
    for(const b of dialog.querySelectorAll('button'))b.disabled=value;
    launcher.disabled=value;back.disabled=value;
  }
  async function command(type,extra={}){
    if(!send||busy)return false;
    lock(true);status.textContent='';
    try{
      const response=await send({type,...extra});
      if(!response?.ok)throw new Error('Please try again.');
      return true;
    }catch{
      status.textContent='Please try again.';
      return false;
    }finally{lock(false);}
  }
  async function navigate(type){if(await command(type))hide();}
  async function toggle(key){
    const previous=prefs[key];prefs[key]=!previous;render();
    if(await command('prefs',prefs)){
      try{localStorage.setItem('rabbit-gamehub-options',JSON.stringify(prefs));}catch{}
    }else{prefs[key]=previous;render();}
  }
  window.GameHubOptions={
    sync(data,bridge){
      send=bridge;hide();setLayout(data.layout);
      // Preferences are local per player and survive a relaunch.
      Promise.resolve(send({type:'prefs',...prefs})).catch(()=>{});
    },
    open(data,bridge){
      send=bridge;setLayout(data.layout);render();overlay.hidden=false;
      get('gamehub-done').focus({preventScroll:true});
    }
  };
  // Prevent Construct's window-level touch listeners from handling modal taps.
  for(const el of [overlay,launcher,back]){
    for(const name of ['pointerdown','pointerup','pointermove','pointercancel','touchstart','touchend','touchmove','touchcancel','mousedown','mouseup','click','dblclick','keydown','keyup']){
      el.addEventListener(name,e=>e.stopPropagation());
    }
  }
  overlay.addEventListener('click',e=>{if(e.target===overlay)navigate('close');});
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();navigate('close');}});
  launcher.addEventListener('click',()=>command('open'));
  back.addEventListener('click',()=>navigate('home'));
  sound.addEventListener('click',()=>toggle('sound'));
  music.addEventListener('click',()=>toggle('music'));
  restart.addEventListener('click',()=>navigate(restart.dataset.command));
  get('gamehub-home').addEventListener('click',()=>navigate('home'));
  get('gamehub-done').addEventListener('click',()=>navigate('close'));
  get('gamehub-options-close').addEventListener('click',()=>navigate('close'));
  render();
})();
