(() => {
  'use strict';
  const $=sel=>document.querySelector(sel);
  const icons={
    play:'<path d="M6 4 Q6 1 9 3 L21 10 Q24 12 21 14 L9 21 Q6 23 6 20Z" fill="currentColor" stroke="none"/>',
    map:'<path d="M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17"/>',
    book:'<path d="M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1ZM12 5v16M5 8h3m-3 4h3m8-4h3m-3 4h3"/>',
    full:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
    shrink:'<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
    sound:'<path d="M2 9h4l6-5v16l-6-5H2Z" fill="currentColor"/><path d="M16 8q3 4 0 8m3-12q6 8 0 16"/>',
    mute:'<path d="M2 9h4l6-5v16l-6-5H2Z" fill="currentColor"/><path d="m17 9 5 6m0-6-5 6"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="5"/>',
    left:'<path d="m15 5-7 7 7 7" stroke-width="4"/>',
    right:'<path d="m9 5 7 7-7 7" stroke-width="4"/>',
    up:'<path d="M12 20V4m-7 7 7-7 7 7" stroke-width="3.5"/>',
    back:'<path d="M21 12H3m8-8-8 8 8 8" stroke-width="3"/>',
    close:'<path d="m5 5 14 14M5 19 19 5" stroke-width="3"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
    home:'<path d="M2 11 12 2l10 9m-2-1v11h-6v-7h-4v7H4V10"/>',
    controls:'<rect x="1" y="5" width="22" height="15" rx="5"/><path d="M5 12h6m-3-3v6m8-1h.1m3-3h.1"/>'
  };
  function svg(name){
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
  }
  const icon=name=>'<i data-icon="'+name+'">'+svg(name)+'</i>';
  for(const el of document.querySelectorAll('i[data-icon]')) el.innerHTML=svg(el.dataset.icon);
  const {worlds,routes,letters,build}=Islands;
  const {step,create,center,respawn,safe}=Flight;
  const {focus,burst}=Painter;
  const overlay=$('#overlay'), game=$('#game'), use=$('#action');
  const saveName='starwood-journey-v1';
  const data={active:0,mute:false,best:Array(30).fill(-1),runs:{},started:false};
  try{
    const loaded=JSON.parse(localStorage.getItem(saveName));
    if(loaded?.best?.length===30 && routes[loaded.active]) Object.assign(data,loaded);
  }catch{}
  let storable=true;
  function save(){
    try{localStorage.setItem(saveName,JSON.stringify(data));}
    catch{storable=false;}
  }
  function total(){
    return data.best.reduce((n,b)=>n+(b<0?0:(b&1)+(b>>1&1)+(b>>2&1)),0);
  }
  const awards=[[5,'金色星尘'],[20,'薄荷流光'],[40,'紫晶光芒'],[60,'彩虹星河'],[90,'星岛守护者']];
  function rank(){return awards.filter(([n])=>total()>=n).length;}
  function prizes(){
    const list=awards.map(([n,name],i)=>'<div class="'+(rank()<=i?'locked':'')+'"><span><img alt="星星" src="assets/star.webp">'+n+' · '+name+'</span><b>'+(rank()>i?'已获得':'还差 '+(n-total())+' 颗')+'</b></div>').join('');
    panel('prizes','星星收藏册','<p>集星星，给飞星换上新的光尾。收齐 90 颗，还能获得专属称号！</p><div class="prizes">'+list+'</div>',[['close','知道啦',true]]);
  }
  function nextIndex(){return data.best.indexOf(-1);}
  const music=new Audio('assets/music.mp3');
  function soundtrack(index){
    const file=['music','sunset','starlight'][Math.floor(index/10)];
    if(music.src.endsWith('/'+file+'.mp3')) return;
    music.src='assets/'+file+'.mp3';
    if(!data.mute && !document.hidden) music.play().catch(()=>{});
  }
  music.loop=true;music.volume=.26;
  const sounds={};
  for(const name of ['jump','collect','win','oops','tap']) sounds[name]=new Audio('assets/'+name+'.mp3');
  function sfx(name){
    if(data.mute || document.hidden) return;
    const el=sounds[name];
    if(!el) return;
    el.volume=name==='jump'?.36:.61;el.currentTime=0;el.play().catch(()=>{});
  }
  function soundState(user=false){
    const btn=$('#audio');
    btn.innerHTML=icon(data.mute?'mute':'sound');
    btn.ariaLabel=data.mute?'开启声音':'关闭声音';
    if(data.mute || document.hidden) music.pause();
    else if(user) music.play().catch(()=>{});
  }
  soundState();
  let mode='home',modal='',page=0,s=null,noticeUntil=0,action='',jump=false,announced=new Set();
  const held=new Set(),fingers=new Map();
  const stars=bits=>[0,1,2].map(i=>'<img class="'+(bits>=0 && bits&(1<<i)?'':'empty')+'" src="assets/star.webp" alt="'+(bits>=0 && bits&(1<<i)?'已收集':'未收集')+'">').join('');
  function controlsOff(){
    held.clear();jump=false;fingers.clear();
    document.querySelectorAll('#touch .down').forEach(b=>b.classList.remove('down'));
  }
  function dismiss(){
    modal='';overlay.hidden=true;overlay.className='';overlay.innerHTML='';controlsOff();
    music.volume=.26;
  }
  function screen(next){
    dismiss();
    mode=game.dataset.screen=next;
    document.activeElement?.blur();
  }
  function home(){
    screen('home');
    soundtrack(0);
    $('#start span').textContent=nextIndex()<0?'重游星岛':data.started?'继续冒险':'开始冒险';
  }
  function levelId(i){return (1+Math.floor(i/5))+'-'+(i%5+1);}
  function map(p=Math.floor(data.active/5)){
    screen('map');
    page=Math.max(0,Math.min(worlds.length-1,p));
    const current=nextIndex(),portrait=innerHeight>=innerWidth;
    const points=portrait?[[28,10],[72,29],[28,49],[72,69],[28,89]]:[[10,61],[30,33],[50,58],[70,30],[90,56]];
    const cards=points.map(([x,y],j)=>{
      const id=page*5+j,locked=current>=0&&id>current;
      return '<button class="node '+(current===id?'current':'')+'" style="left:'+x+'%;top:'+y+'%;--x:'+(page%2*100)+'%;--y:'+([20.8,50.2,80][Math.floor(page/2)])+'%" data-action="level" data-id="'+id+'" '+(locked?'disabled':'')+'><strong>'+(locked?icon('lock'):levelId(id))+'</strong><span class="label">'+routes[id][0]+'</span><span class="rating">'+stars(data.best[id])+'</span></button>';
    }).join('');
    $('#atlas').innerHTML=
      '<button class="round mapBack" aria-label="返回首页" data-action="home">'+icon('home')+'</button>'+
      '<button class="counter" data-action="prizes" aria-label="星星收藏册"><img alt="已收集星星" src="assets/star.webp">'+total()+' / 90</button>'+
      '<div class="chapter"><button class="round" aria-label="上一区域" data-action="prev" '+(!page?'disabled':'')+'>'+icon('left')+'</button><div><small>第 '+(page+1)+' 章</small><h2>'+worlds[page]+'</h2></div><button class="round" aria-label="下一区域" data-action="next" '+(page===5?'disabled':'')+'>'+icon('right')+'</button></div>'+
      '<div class="route"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+points.join(' ')+'" fill="none" stroke="#fffcea" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 14" vector-effect="non-scaling-stroke"/></svg>'+cards+'</div>'+
      '<div class="dots">'+worlds.map((name,i)=>'<button class="'+(i===page?'chosen':'')+'" aria-label="'+name+'" data-action="chapter" data-id="'+i+'">'+(i+1)+'</button>').join('')+'</div>';
  }
  function notify(text,duration=3.7){
    $('#notice').textContent=text;noticeUntil=s.t+duration;
  }
  function hud(){
    $('#place').textContent=levelId(s.index)+' · '+s.name;
    $('#stars').innerHTML=stars(s.stars);
    $('#key').classList.toggle('empty',!s.key);
    $('#key').alt=s.key?'已拿到钥匙':'还没拿到钥匙';
  }
  function storeRun(){
    data.runs[s.index]={checkpoint:s.checkpoint,key:s.key,stars:s.stars};
    save();
  }
  function start(i,fresh=false){
    if(!routes[i] || (nextIndex()>=0 && i>nextIndex())) return;
    const state=(!fresh && data.runs[i])||{};
    screen('play');
    s=create(build(i),state.checkpoint,state.stars,state.key);
    soundtrack(i);s.rank=rank();
    Painter.load('world'+s.world);
    if(i===29) Painter.load('ending');
    data.active=i;data.started=true;
    storeRun();hud();focus(s,true);
    announced=new Set();
    use.hidden=true;action='';
    const hint=i===0?'阿栗，向右跳！解开宝箱，帮我回家吧。':'找到宝箱拿钥匙，穿过星门！';
    notify(s.checkpoint?'从存档处继续，出发！':hint,4.6);
    $('#keys').style.opacity=+(i===0);
  }
  function panel(name,title,body,actions,close=true){
    modal=name;controlsOff();music.volume=.13;
    overlay.hidden=false;
    overlay.innerHTML='<div role="dialog" aria-modal="true" aria-labelledby="modal-title" class="panel">'+(close?'<button class="close" aria-label="关闭" data-action="close">'+icon('close')+'</button>':'')+
      '<h2 id="modal-title">'+title+'</h2>'+body+'<div class="actions">'+actions.map(([act,label,main])=>'<button class="pill '+(main?'sun':'')+'" data-action="'+act+'">'+label+'</button>').join('')+'</div></div>';
    overlay.querySelector('.sun')?.focus({preventScroll:true});
  }
  function guide(){
    const row=(item,label)=>'<div class="guideRow">'+(item==='controls'?icon(item):'<img alt="" src="assets/'+item+'.webp">')+'<span>'+label+'</span></div>';
    const mobile=matchMedia('(pointer:coarse),(max-width:760px)').matches;
    panel('guide','玩法指南',
      row('controls',mobile?'按住左右箭头移动，点右边的 ↑ 跳跃。空中再点一次，跳得更远！':'按 ← → 或 A D 移动，空格跳跃。空中再按一次，跳得更远！')+
      row('chest','走近宝箱解谜拿钥匙。想不出来时，点一下「提示」。')+
      row('door','带着钥匙走进星门。红旗会自动存档，掉下去也能再试。')+
      row('star','每关有三颗星星，收集多少都能过关。想补齐可以重玩。'),
      [['close','知道啦',true]]);
  }
  function pause(){
    panel('pause','休息一下',
      '<p>'+levelId(s.index)+' · '+worlds[s.world]+' · '+s.name+'</p>'+
      '<button class="sub" data-action="guide">玩法指南</button> <button class="sub" data-action="restart">重玩本关</button> <button class="sub" data-action="home">返回首页</button>'+
      (storable?'':'<p>浏览器无法存档，请保持本页打开。</p>'),
      [['map','关卡地图'],['close','继续冒险',true]]);
  }
  function win(){
    sfx('win');
    const i=s.index, last=i===29,chapterEnd=i%5===4;
    const before=rank();
    data.best[i]=Math.max(0,data.best[i])|s.stars;
    delete data.runs[i];
    data.active=Math.min(29,i+1);
    save();
    const reward=rank()>before?'<p class="prize">新奖励 · '+awards[rank()-1][1]+'</p>':'';
    if(last) overlay.className='finale';
    panel('win',last?'飞星到家啦！':chapterEnd?'灯塔亮起来了！':'闯关成功！',
      '<div class="rating">'+stars(s.stars)+'</div>'+
      '<p>'+(chapterEnd?letters[s.world]:'下一站　'+levelId(i+1)+' · '+routes[i+1][0])+'</p>'+
      (last?'<p>'+(rank()===5?'星岛守护者':'30 关全部完成')+'　★ '+total()+' / 90</p>':reward)+
      (last?'':'<button class="sub" data-action="restart">再玩一次</button>'),
      last?[['home','返回首页'],['map','重游星岛',true]]:[['map','关卡地图'],['advance',chapterEnd?'下一章':'下一关',true]],false);
  }
  function puzzle(){
    modal='puzzle';controlsOff();music.volume=.13;use.hidden=true;
    Puzzles.open(s.index,()=>{
      dismiss();s.key=true;hud();
      const chest=s.platforms.find(p=>p.type==='K');
      s.checkpoint=chest.id;s.anchor=chest;storeRun();
      burst(s.fox.x,s.fox.y-80,32);notify('拿到钥匙啦！向右寻找发光的星门。');
    },()=>{dismiss();notify('走回宝箱旁，随时可以再试。');},sfx);
  }
  function event(name,p){
    const f=s.fox;
    if(name==='jump'||name==='spring'||name==='bounce'||name==='wind'){
      sfx('jump');burst(f.x,f.y,name==='jump'&&!p?4:14,'#a7fbff');
    }else if(name==='land'){
      burst(f.x,f.y,4,'#fff');
    }else if(name==='star'){
      burst(center(p),Flight.starY(p),22,'#ffdf34');sfx('collect');hud();storeRun();
    }else if(name==='save'){
      sfx('collect');burst(f.x,f.y-50,12);storeRun();notify('红旗已存档！',1.8);
    }else if(name==='lost'){
      sfx('oops');focus(s,true);burst(f.x,f.y-40);
      notify(s.falls>=2?'试试飞星帮忙，它能带你飞到下一座安全岛。':'再试一次！跳到最高时再按一下跳跃。',3);
    }else if(name==='puzzle') puzzle();
    else if(name==='win') win();
  }
  function interact(){
    const f=s.fox,ground=f.ground;
    let next='',text='';
    if(ground?.type==='K'&&!s.key){
      next='puzzle';text='打开宝箱';
    }else if(ground?.type==='G'&&!s.key){
      next='chest';text='返回宝箱拿钥匙';
    }else if(s.falls>=2){
      next='help';text='飞星帮忙';
    }
    if(action!==next){
      action=next;use.textContent=text;use.hidden=!next;
    }
    const tips={C:'云朵会左右飘，等它靠近再跳！',V:'云朵会上下移动，坐它到高处。',M:'走到红蘑菇上，它会把你弹起来！',H:'小心刺刺！跳过去，或从上面踩它。',W:'跳进白色风柱，让风托你飞过去！',F:'有裂缝的岛会下沉，快跳到下一座！',I:'冰面很滑，早一点松开方向键。',b:'抬头看！用二段跳去摘高处的星星。',K:'走近宝箱，解开谜题拿钥匙。'};
    for(const p of s.platforms){
      if(tips[p.type] && !announced.has(p.type) && p.x>f.x && p.x-f.x<(p.type==='W'?560:420)){
        announced.add(p.type);
        if(p.type!=='K'||!s.key) notify(tips[p.type],3.4);
      }
    }
    $('#notice').style.opacity=+(s.t<noticeUntil);
    if(s.t>8) $('#keys').style.opacity=0;
  }
  function useAction(){
    if(action==='puzzle') puzzle();
    if(action==='chest'){
      const p=s.platforms.find(p=>p.type==='K');
      respawn(s,p);s.anchor=p;focus(s,true);p.wait=true;puzzle();
    }
    if(action==='help'){
      const p=s.platforms.find(p=>p.id>s.furthest && safe(p))||s.platforms.at(-1);
      respawn(s,p);s.anchor=p;s.furthest=p.id;s.falls=0;
      if(p.type==='!'){s.checkpoint=p.id;storeRun();}
      focus(s,true);burst(s.fox.x,s.fox.y-40,30);
      notify('到了！继续前进吧。');
    }
    action='';use.hidden=true;
  }
  const actions={
    home,guide,pause,prizes,
    close(){
      if(modal==='guide' && mode==='play') pause();
      else dismiss();
    },
    start(){if(nextIndex()<0) map();else start(data.active);},
    advance(){start(s.index+1);},
    restart(){
      if(modal==='win') start(s.index,true);
      else panel('restart','从头再来？','<p>本关会从起点开始。已通关的星星纪录会保留。</p>',[['pause','取消'],['confirm','重新出发',true]]);
    },
    confirm(){start(s.index,true);},
    level(id){start(id);},
    map(){map(mode==='play'?s.world:Math.floor(data.active/5));},
    prev(){map(page-1);},next(){map(page+1);},chapter:map,
    audio(){data.mute=!data.mute;save();soundState(true);},
    async full(){
      try{
        if(document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch{$('#full').hidden=true;}
    },
    use:useAction
  };
  if(!document.fullscreenEnabled) $('#full').hidden=true;
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    $('#full').ariaLabel=full?'退出全屏':'全屏';
    $('#full').innerHTML=icon(full?'shrink':'full');
  });
  game.addEventListener('click',e=>{
    const btn=e.target.closest('[data-action]');
    if(!btn || btn.disabled || modal==='puzzle' || (modal && !overlay.contains(btn))) return;
    const op=btn.dataset.action;
    if(op!=='audio') soundState(true);
    actions[op](Number(btn.dataset.id));
    sfx('tap');
  });
  function press(direction){
    if(direction==='jump') jump=true;
    else held.add(direction);
  }
  const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyW:'jump',ArrowUp:'jump',Space:'jump'};
  addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||modal==='puzzle')return;
    const k=e.code;
    if(modal){
      if(k==='Escape' && modal!=='win') actions.close();
      return;
    }
    if(mode==='play' && keys[k]){
      e.preventDefault();if(!e.repeat)press(keys[k]);return;
    }
    if(e.repeat) return;
    if(k==='Escape'){
      if(mode==='play')pause();
      else if(mode==='map')home();
    }else if(mode==='map'){
      if(k==='ArrowLeft')map(page-1);
      if(k==='ArrowRight')map(page+1);
    }else if(mode==='play' && (k==='KeyE' || (k==='Enter'&&action))){
      e.preventDefault();useAction();
    }else if(mode==='home' && ['Enter','Space'].includes(k) && document.activeElement===document.body){
      e.preventDefault();$('#start').click();
    }
  });
  addEventListener('keyup',e=>held.delete(keys[e.code]));
  function release(id){
    const btn=fingers.get(id);
    if(!btn) return;
    fingers.delete(id);
    if(![...fingers.values()].includes(btn)){
      held.delete(btn.dataset.key);btn.classList.remove('down');
    }
  }
  for(const btn of document.querySelectorAll('#touch button')){
    btn.onpointerdown=e=>{
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,btn);
      press(btn.dataset.key);btn.classList.add('down');
    };
    btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=e=>release(e.pointerId);
  }
  function blur(){
    controlsOff();
    if(mode==='play'&&!modal) pause();
  }
  addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) blur();
    soundState(!document.hidden && data.started);
  });
  addEventListener('resize',()=>{
    if(mode==='map' && !modal) map(page);
    if(mode==='play')focus(s,true);
  });
  let last=performance.now(),bank=0;
  function frame(now){
    const dt=Math.min((now-last)/1000,.067);
    last=now;
    if(mode==='play'&&!modal){
      bank+=dt;
      while(bank>=1/120 && !modal){
        step(s,1/120,Number(held.has('right'))-Number(held.has('left')),jump,event);
        jump=false;bank-=1/120;
      }
      if(!modal) interact();
    }else bank=0;
    Painter.draw(mode,s,page,now/1000,dt);
    requestAnimationFrame(frame);
  }
  home();
  requestAnimationFrame(frame);
})();
