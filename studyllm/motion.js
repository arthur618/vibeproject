// All scenes use a normalized clock. Rescrubbing rerenders from time, never from a previous frame.
;(function(){
const C={text:'#edf6ff',dim:'#95abc7',blue:'#60a5ff',cyan:'#4de5ef',green:'#5ce4ac',purple:'#bc9aff',orange:'#ffb968',red:'#ff798c',panel:'#122138',grid:'#2a405c'}
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t,phase=(t,a,b)=>clamp((t-a)/(b-a))
function painter(canvas){
 const g=canvas.getContext('2d')
 function txt(x,y,value,color=C.text,size=19,align='center',weight=500){
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+size+'px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';g.fillText(String(value),x,y)
 }
 function line(x,y,u,v,c=C.dim,w=2,dashed=false){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w
  if(dashed)g.setLineDash([6,6])
  g.stroke()
  if(dashed)g.setLineDash([])
 }
 function arrow(x,y,u,v,c=C.blue,w=2){
  let a=Math.atan2(v-y,u-x),l=Math.min(10,Math.hypot(v-y,u-x)*.45)
  line(x,y,u,v,c,w)
  for(let r of [a+.53,a-.53])line(u,v,u-l*Math.cos(r),v-l*Math.sin(r),c,w)
 }
 function dot(x,y,r,c=C.blue){g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,Math.PI*2);g.fill()}
 function ring(x,y,r,c=C.blue,w=2){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,Math.max(0,r),0,Math.PI*2);g.stroke()}
 function glow(x,y,r,c=C.blue){
  if(r<=0)return
  let grd=g.createRadialGradient(x,y,0,x,y,r)
  grd.addColorStop(0,c);grd.addColorStop(1,'transparent')
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=.52;dot(x,y,r,grd);g.restore()
 }
 function box(x,y,w,h,fill=C.panel,stroke=null,r=8){
  g.beginPath()
  if(g.roundRect)g.roundRect(x,y,w,h,Math.max(0,r));else g.rect(x,y,w,h)
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.lineWidth=1.4;g.strokeStyle=stroke;g.stroke()}
 }
 function path(pts,c=C.blue,w=2,fill=null){
  if(!pts.length)return
  g.beginPath();g.moveTo(...pts[0])
  for(let i=1;i<pts.length;i++)g.lineTo(...pts[i])
  if(fill){g.closePath();g.fillStyle=fill;g.fill()}
  if(w&&c){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
 }
 const p={g,C,txt,line,arrow,dot,ring,glow,box,path,lerp,ease,phase,clamp}
 return (scene,t)=>{
  g.save()
  try{
   g.setTransform(canvas.width/720,0,0,canvas.height/340,0,0)
   g.fillStyle='#07101e';g.fillRect(0,0,720,340)
   g.lineCap='round';g.lineJoin='round'
   for(let x=0;x<720;x+=30)line(x,0,x,340,'#122036',.65)
   for(let y=20;y<340;y+=30)line(0,y,720,y,'#122036',.65)
   scene.draw(p,clamp(t))
  }finally{g.restore()}
 }
}
const films=window.filmsA.concat(window.filmsB)
const time=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')
let release=()=>{}
function cleanup(){release();release=()=>{}}
function card(i){
 const film=films[i]
 return `<section id="movie" class="movie">
 <div class="m-title"><span>${I('play',16)}动画</span><b>${esc(film.name)}</b><a href="#films/${i}" title="动画目录" aria-label="动画目录">${I('list',19)}</a></div>
 <button class="m-screen" aria-label="播放动画"><canvas width="1440" height="680"></canvas></button>
 <div class="m-caption"><span class="m-part"></span><div><div class="m-zh"></div><div class="m-en" lang="en"></div></div></div>
 <div class="m-bar"><input type="range" aria-label="动画进度" min="0" max="10000" value="0"></div>
 <div class="m-controls"><button class="m-play" aria-label="播放"></button><span class="m-clock"></span>
 <button class="m-sound" aria-label="英文配音"></button>
 <select aria-label="播放速度"><option value=".75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>
 <button class="m-expand" aria-label="放大动画" title="放大动画">${I('expand')}</button></div>
 <div class="m-alert" role="status"></div>
 <details class="m-script"><summary>中英解说词</summary>${film.zh.map((s,j)=>`<button data-step="${j}"><span>0${j+1}</span><span>${esc(s)}<small lang="en">${esc(film.en[j])}</small></span></button>`).join('')}</details></section>`
}
let preferredRate=1,muted=false
function mount(i){
 const root=document.getElementById('movie')
 if(!root)return
 const film=films[i],draw=painter(root.querySelector('canvas')),q=s=>root.querySelector(s)
 const audio=new Audio(),play=q('.m-play'),screen=q('.m-screen'),sound=q('.m-sound'),slider=q('input'),speed=q('select'),clock=q('.m-clock')
 let playing=false,dead=false,full=false,raf=0,unavailable=false,seek=0,lastPart=-1,now=0,started=false,duration=21,stamp=0
 function render(t){
  seek=clamp(t)
  draw(film,seek)
  slider.value=Math.round(seek*10000)
  slider.style.setProperty('--pos',seek*100+'%')
  clock.textContent=time(seek*duration)+' / '+time(duration)
  slider.setAttribute('aria-valuetext',clock.textContent)
  const part=Math.min(2,Math.floor(seek*3))
  if(part!==lastPart){
   q('.m-part').textContent='0'+(part+1)+' / 03'
   q('.m-zh').textContent=film.zh[part];q('.m-en').textContent=film.en[part]
   root.querySelectorAll('[data-step]').forEach((b,j)=>b.classList.toggle('current',part===j))
   lastPart=part
  }
 }
 function state(){
  let label=playing?'暂停':seek===1?'重播':'播放'
  play.innerHTML=I(playing?'pause':seek===1?'repeat':'play',20)+'<span>'+label+'</span>'
  play.setAttribute('aria-label',label);screen.setAttribute('aria-label',label+'动画')
  sound.innerHTML=I(audio.muted?'muted':'sound',18)+'<span>'+(audio.muted?'已静音':'英文')+'</span>'
  sound.setAttribute('aria-pressed',String(!audio.muted))
  sound.title=audio.muted?'打开英文配音':'静音'
 }
 function tick(ms){
  if(dead||!playing)return
  if(!unavailable){if(audio.readyState>0)now=audio.currentTime}
  else now+=Math.max(0,ms-stamp)/1000*Number(speed.value)
  stamp=ms
  render(now/duration)
  if(now>=duration){playing=false;state();return}
  raf=requestAnimationFrame(tick)
 }
 function pause(){playing=false;cancelAnimationFrame(raf);audio.pause();state()}
 function move(v){
  now=duration*clamp(v);stamp=performance.now()
  if(!unavailable&&audio.readyState>0)audio.currentTime=now
  started=true;render(v)
  if(seek===1)pause();else state()
 }
 function fallback(){
  if(dead||unavailable)return
  unavailable=true;stamp=performance.now();audio.pause();audio.muted=true;sound.disabled=true
  q('.m-alert').textContent='音频暂时无法加载，仍可观看动画和双语字幕。'
  state()
 }
 function toggle(){
  if(playing)return pause()
  if(!started||seek>=1)move(0)
  playing=true;stamp=performance.now();state()
  if(!unavailable&&audio.src)startAudio()
  raf=requestAnimationFrame(tick)
 }
 function startAudio(){
  audio.play().catch(err=>{
   if(dead||!playing||err.name==='AbortError')return
   if(err.name==='NotAllowedError'){pause();q('.m-alert').textContent='请再次点按播放，允许浏览器播放声音。'}
   else fallback()
  })
 }
 function expand(){
  full=!full;root.classList.toggle('wide-movie',full)
  document.body.classList.toggle('has-movie',full)
  q('.m-expand').innerHTML=I(full?'close':'expand')
  q('.m-expand').setAttribute('aria-label',full?'退出大屏':'放大动画')
  q('.m-expand').title=full?'退出大屏':'放大动画'
  if(full)root.scrollTop=0
 }
 function onKey(e){if(full&&e.key==='Escape')expand()}
 function hidden(){if(document.hidden&&playing)pause()}
 audio.onloadedmetadata=()=>{
  if(dead||unavailable||!Number.isFinite(audio.duration))return
  clearTimeout(timer)
  duration=audio.duration;now=seek*duration
  if(now>0)audio.currentTime=now
  clock.textContent=time(now)+' / '+time(duration)
 }
 audio.onerror=fallback
 audio.onended=()=>{if(!dead&&!unavailable){pause();render(1);state()}}
 speed.value=preferredRate===.75?'.75':String(preferredRate)
 audio.muted=muted;audio.defaultPlaybackRate=preferredRate
 const file='voice/'+String(i+1).padStart(2,'0')+'.mp3'
 const timer=setTimeout(fallback,15000)
 let localURL
 audio.preload='auto'
 // A small local blob supports seeking even when the host ignores byte ranges.
 if(location.protocol==='file:')audio.src=file
 else fetch(file).then(r=>{
  if(!r.ok)throw Error(r.status)
  return r.blob()
 }).then(blob=>{
  if(dead||unavailable)return
  localURL=URL.createObjectURL(blob);audio.src=localURL
  if(playing)startAudio()
 }).catch(fallback)
 play.onclick=screen.onclick=toggle
 speed.onchange=()=>preferredRate=audio.playbackRate=Number(speed.value)
 sound.onclick=()=>{muted=audio.muted=!audio.muted;state()}
 slider.oninput=()=>move(+slider.value/10000)
 q('.m-expand').onclick=expand
 root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{move(+b.dataset.step/3);if(!playing)toggle()})
 document.addEventListener('keydown',onKey)
 document.addEventListener('visibilitychange',hidden)
 render(0);draw(film,.18);state()
 release=()=>{
  dead=true;clearTimeout(timer);pause()
  audio.onended=audio.onerror=audio.onloadedmetadata=null
  audio.removeAttribute('src');audio.load()
  if(localURL)URL.revokeObjectURL(localURL)
  document.body.classList.remove('has-movie')
  document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',hidden)
 }
}
function gallery(i){
 if(!Number.isInteger(i)||i<0||i>=films.length)i=0
 const stage=Math.floor(i/8)
 main.innerHTML=`<div class="wrap page"><div class="crumb"><a href="#path">${I('left')}课程大纲</a> / 章节动画</div>
 <div class="screening"><div><h2>第 ${pad(i+1)} 课 · ${esc(all[i].title)}</h2>${card(i)}
 <div class="actions bottom"><a class="secondary" href="#lesson/${i}">${I('book')}阅读本课</a>${i<films.length-1?`<a class="primary" href="#films/${i+1}">下一部 ${I('arrow')}</a>`:''}</div></div>
 <div class="m-index"><h3>动画目录</h3><select aria-label="选择学习阶段">${names.map((n,j)=>`<option value="${j}" ${stage===j?'selected':''}>${pad(j+1)}　${n}</option>`).join('')}</select>
 ${films.slice(stage*8,stage*8+8).map((f,j)=>`<a href="#films/${stage*8+j}" class="${j===i%8?'selected':''}"><span>${pad(stage*8+j+1)}</span>${esc(f.name)}</a>`).join('')}</div></div></div>`
 document.querySelector('.m-index select').onchange=e=>location.hash='films/'+8*Number(e.target.value)
 mount(i)
}
window.Motion={films,card,mount,cleanup,gallery,painter}
})();
