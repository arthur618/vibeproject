const paths={
pause:'M7 5h3v14H7zM14 5h3v14h-3z',repeat:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
sound:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12',
muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0',
moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12',
arrow:'M4 12h16m-7-7 7 7-7 7',left:'M20 12H4m7 7-7-7 7-7',
go:'M9 6l6 6-6 6',menu:'M3 6h18M3 12h18M3 18h18',
close:'M6 6l12 12M18 6 6 18',check:'M4 12l5 5L20 6',
book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
save:'M6 3h12v18l-6-4-6 4z',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
lab:'M8 3h8m-6 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8',
link:'M6 18 18 6M6 6h12v12',copy:'M8 8h12v13H8zM4 16V3h12',
list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
file:'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6M9 16h6',
play:'M8 5v14l11-7z'}
const I=(key,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const $=s=>document.querySelector(s),main=$('main'),pad=i=>String(i).padStart(2,'0')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let db={}
try{db=JSON.parse(localStorage.getItem('quantum-course-1'))||{}}catch{}
function persistProgress(){try{localStorage.setItem('quantum-course-1',JSON.stringify(db))}catch{}}
const done=db.done??={},marks=db.marks??={},answers=db.answers??={},notes=db.notes??={}
const groups=[window.qbase,window.qcore,window.qadvanced,window.qapplied,window.qresearch]
const names=['大学物理与数学工具','量子力学入门','量子体系与近似方法','量子技术与真实应用','前沿论文精读']
const colors=['#599aff','#9e89ff','#42d6bc','#ffb464','#ef84ce']
const all=groups.flat(), count=()=>all.filter((l,i)=>done[i]).length
const nav={home:'课程路径',labs:'交互实验',project:'案例工坊',papers:'论文库',mine:'我的学习'}
let stage=0,figure=0
function theme() {
 document.body.classList.toggle('light',!!db.light)
 $('#theme').innerHTML=I(db.light?'moon':'sun',21)
}
theme()
$('#theme').onclick=()=>{db.light=!db.light;persistProgress();theme()}
$('#menu').innerHTML=I('menu',22)
$('#menu').onclick=()=>$('nav').classList.toggle('open')
$('#search').innerHTML=I('search',20)+'<span>搜索课程</span><kbd>/</kbd>'
const stageIcon=i=>{
let shapes=['<path d="M4 13 20 4l16 9-16 9z M4 13v16l16 9 16-9V13M20 22v16M12 9l16 9v15M28 9l-16 9v15M4 21l16 9 16-9"/>',
'<path d="M2 12l18-9 18 9-18 9zM2 20l18 9 18-9-8-4M2 28l18 9 18-9-8-4M2 20l8-4M2 28l8-4"/>',
'<path d="M5 13l15-9 15 9v16l-15 8-15-8zM5 13l30 16M5 29l30-16M20 4v33M5 13l15 24 15-24z"/>',
'<path d="M3 31 16 5h8L11 31zM15 31 28 5h8L23 31zM26 31l10-19v19z"/>',
[0,60,120].map(r=>'<ellipse cx="20" cy="20" rx="18" ry="7" transform="rotate('+r+' 20 20)"/>').join('')]
return '<svg width="39" height="39" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round">'+shapes[i]+'</svg>'}
function row(l,i=all.indexOf(l)){
 return `<a class="row" href="#lesson/${i}"><span class="num ${done[i]?'ok':''}">${done[i]?I('check'):pad(i+1)}</span><b>${esc(l.title)}</b><span class="time">${I('clock',15)}${l.minutes} 分钟</span>${I('go',17)}</a>`
}
function progress(){
return `<div class="progress">学习进度 <b>${count()} / ${all.length}</b><div><i style="width:${100*count()/all.length}%"></i></div></div>`}
function curriculum(){
 $('#course').innerHTML=`<aside>${groups.map((g,i)=>`<button style="--accent:${colors[i]}" class="stage ${stage===i?'selected':''}" onclick="stage=${i};curriculum()">${stageIcon(i)}<span><small>阶段 ${pad(i+1)}</small>${names[i]}</span>${I('go')}</button>`).join('')}</aside><div class="panel"><div class="panelHead"><h3>${names[stage]}</h3><span>共 ${groups[stage].length} 节</span><a download class="booklet" href="stage-${stage+1}.ipynb">${I("download",16)}练习册</a></div>${groups[stage].map(l=>row(l)).join('')}</div>`
 $('aside .selected').parentNode.scrollLeft=$('aside .selected').offsetLeft-$('aside').offsetLeft
}
function draw(){
 if(!$('canvas.heroArt'))return
 orbital($('.heroArt'),figure)
 $('#fig').textContent=['3d(z²)','2p(z)','3d(x²−y²)'][figure]
}
let resize;window.onresize=()=>{clearTimeout(resize);resize=setTimeout(draw,160)}
function home(){
 let next=db.last??0
 if(done[next])next=all.findIndex((_,i)=>!done[i])
 main.innerHTML=`<section class="hero"><canvas class="heroArt" aria-label="实球谐函数的角向示意，颜色区分波函数正负号"></canvas><div class="shade"></div><div class="wrap intro">
 <div class="eyebrow">QUANTUM PHYSICS</div>
 <h1>从大学物理到<span>量子世界</span></h1>
 <p>从波与振动出发，推导量子力学的基本规律。<br>模拟双缝干涉、量子隧穿与自旋测量，读懂前沿实验。</p>
 <div class="actions"><a class="primary" href="#lesson/${Math.max(next,0)}">${next<0?'重新学习':db.last==null?'开始学习':'继续学习'}${I('arrow',19)}</a><a class="secondary" href="#labs">${I('lab',20)}交互实验</a></div>
 <div class="fig"><a href="#labs/12" title="角向波函数示意，点的密度不代表测量概率">原子轨道</a><span id="fig"></span><button aria-label="上一张" onclick="figure=(figure+2)%3;draw()">${I('go',16)}</button><button aria-label="下一张" onclick="figure=(figure+1)%3;draw()">${I('go',16)}</button></div>
 </div></section><section class="wrap path"><div class="heading"><h2>课程大纲</h2><span>5 个阶段 <em>·</em> ${all.length} 节课程</span><a href="#films" class="films-entry">${I('play',16)}动画目录</a>${progress()}</div><div id="course"></div><div class="quicklinks"><a class="ref guideLink" href="#guide">${I("clock")} 3 小时导学路线 ${I("arrow")}</a><a class="ref" href="#formulas">${I("book")} 公式手册</a></div></section>`
 curriculum();draw()
}
function heading(t,sub){return `<h2>${t}</h2><p class="sub">${sub}</p>`}
const outputBySection=new Map(all.flatMap(l=>l.sections.filter(s=>s.code)).map((s,i)=>[s,outputs[i]]))
function syntax(text){
 const re=/(#[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\b(?:from|def|in|for|import|as|if|else|elif|return|with|or|and|not|assert|while|break|continue|True|False|None|class|print|range|len|int|float|sum|lambda)\b|\b\d+(?:\.\d*)?\b)/g
 return text.split(re).map((t,i)=>i%2?'<span class="tok'+(t[0]==='#'?1:/^['"]/.test(t)?2:/^\d/.test(t)?3:4)+'">'+esc(t)+'</span>':esc(t)).join('')
}
function code(section){
 return '<div class="code"><div>Python <button onclick="copyCode(this)">'+I('copy',15)+'复制</button></div><pre><code>'+syntax(section.code)+'</code></pre><details class="output"><summary>查看运行结果</summary><small>一次 CPU 实测输出，随机初始化与运行环境可能影响数值。</small><pre>'+esc(outputBySection.get(section))+'</pre></details></div>'
}
async function copyCode(el){
 let t=el.parentNode.nextElementSibling.textContent
 try{await navigator.clipboard.writeText(t)}catch{let a=document.createElement('textarea');document.body.append(a);a.value=t;a.select();document.execCommand('copy');a.remove()}
 el.textContent='已复制';setTimeout(()=>el.innerHTML=I('copy',15)+'复制',1400)
}
function bookmark(i){return I('save')+(marks[i]?'已收藏':'收藏')}
function labLink(i){
 const lab=experiments.findIndex(e=>e.ids.includes(i))
 return lab===-1?'#labs':'#labs/'+lab
}
function caseLink(i){
 const ids=[11,1,1,2,4,2,1,10,3,4,11,1,4,5,6,5,10,0,0,7,6,0,7,9,2,3,6,7,5,10,9,9,8,4,9,11,6,6,9,10]
 return '#project/'+ids[i]
}
function formula(i,listing=false){
 const [name,html,note]=equations[i]
 return `<div class="formula"><div><b>${name}</b><a href="${listing?'#lesson/'+i:'#formulas/'+Math.floor(i/8)}">${listing?'第 '+pad(i+1)+' 课':'公式手册'} ${I('arrow',15)}</a></div><div class="expression">${html}</div><p>${note}</p></div>`
}
function formulas(g){
 if(!groups[g])g=0
 main.innerHTML=`<div class="wrap page narrow">${heading('公式手册','每课一个关键关系。先判断适用条件，再代入数值。')}<div class="tabs">${names.map((n,i)=>`<a href="#formulas/${i}" class="${i===g?'selected':''}">阶段 ${pad(i+1)}</a>`).join('')}</div><h3>${names[g]}</h3>${groups[g].map((_,i)=>formula(g*8+i,true)).join('')}</div>`
}
function lesson(i){
 let l=all[i];db.last=i;persistProgress();stage=groups.findIndex(g=>g.includes(l))
 main.innerHTML=`<div class="wrap reader"><div class="crumb"><a href="#path">${I('left')} ${names[stage]}</a> / 第 ${pad(i+1)} 课<button onclick="marks[${i}]=!marks[${i}];this.innerHTML=bookmark(${i});persistProgress()">${bookmark(i)}</button></div>
 <div class="readGrid"><article>${heading(esc(l.title),esc(l.desc))}${Motion.card(i)}${formula(i)}${l.sections.map((s,j)=>`<section id="s${j}"><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p>${s.code?code(s):''}</section>`).join('')}
 <div class="actions support"><a class="ref" href="${labLink(i)}">${I("lab")} 交互实验</a><a class="ref" href="${caseLink(i)}">${I("book")} 相关案例</a></div><section id="exercise"><h3>动手练习</h3><p>${esc(l.exercise)}</p><details><summary>查看提示</summary><p>${esc(l.hint)}</p></details><details><summary>参考解答</summary><p>${esc(l.solution)}</p></details></section>
 <section id="quiz"><h3>课后自测</h3><p>${esc(l.quiz.q)}</p><div id="choices"></div></section>
 <a download class="ref" href="stage-${stage+1}.ipynb">${I("download",16)}下载本阶段 Jupyter 练习册</a><section id="note"><h3>学习笔记</h3><textarea placeholder="记录你的推导和疑问，自动保存在本机…" oninput="notes[${i}]=this.value;persistProgress()">${esc(notes[i]||'')}</textarea></section>
 <h3>延伸阅读</h3>${l.refs.map(r=>`<a class="ref" target="_blank" rel="noopener" href="${esc(r.url)}">${esc(r.name)} ${I('link')}</a>`).join('')}
 <div class="actions bottom"><button class="secondary" id="finish"></button><a class="primary" href="${i+1<all.length?'#lesson/'+(i+1):'#project'}">${i+1<all.length?'下一课':'案例工坊'} ${I('arrow')}</a></div></article>
 <div class="toc"><b>本课目录 · ${l.minutes} 分钟</b>${[['movie','章节动画'],...l.sections.map((s,j)=>['s'+j,s.title]),['exercise','动手练习'],['quiz','课后自测'],['note','学习笔记']].map(([id,t])=>`<button onclick="document.getElementById('${id}').scrollIntoView()">${esc(t)}</button>`).join('')}<a href="${labLink(i)}">${I('lab')} 进入交互实验</a><a href="${caseLink(i)}">${I('book')} 相关案例</a><a download href="stage-${stage+1}.ipynb">${I("download",16)}下载本阶段练习册</a></div></div></div>`
 Motion.mount(i)
 function finish(){$('#finish').innerHTML=I('check')+(done[i]?'已完成 · 撤销':'标记完成')}
 $('#finish').onclick=()=>{done[i]=!done[i];persistProgress();finish()};finish();quiz(i)
}
function quiz(i,a){
 if(a!=null){answers[i]=a;persistProgress()}
 let q=all[i].quiz,b=answers[i],ok=q.answer===b
 $('#choices').innerHTML=q.options.map((t,j)=>`<button class="${j===b?ok?'correct':'wrong':''}" onclick="quiz(${i},${j})">${'ABCDE'[j]}　${esc(t)}</button>`).join('')+(b!=null?`<p>${ok?'回答正确。':'再想想。'}${esc(q.why)}</p>`:'')
}
function mine(tab=0){
 const filters=[i=>i===db.last||done[i]||marks[i]||notes[i]||answers[i]!=null,i=>marks[i],i=>notes[i]?.trim(),i=>answers[i]!=null&&answers[i]!==all[i].quiz.answer]
 main.innerHTML=`<div class="wrap page">${heading('我的学习','在当前浏览器自动保存进度、收藏、笔记与答题记录。')}${progress()}
 <a class="ref" href="#guide">3 小时导学路线 ${I("arrow")}</a><div class="tabs">${['学习记录','我的收藏','学习笔记','错题复习'].map((t,i)=>`<button class="${tab===i?'selected':''}" onclick="mine(${i})">${t}</button>`).join('')}</div>
 <div class="panel">${all.map((l,i)=>filters[tab](i)?row(l)+(tab===2?'<p class="memo">'+esc(notes[i])+'</p>':''):'').join('')||'<a class="row" href="#path">暂无记录，去浏览课程 '+I('arrow')+'</a>'}</div><div class="actions"><button class="secondary" onclick="exportStudy()">导出学习记录</button><button class="secondary" onclick="document.getElementById('json').click()">导入学习记录</button><input type="file" id="json" accept=".json" hidden onchange="importStudy(this)"></div><p id="stateMsg"></p></div>`
}
function papers(){
 main.innerHTML=`<div class="wrap page">${heading('论文库','按阶段筛选原始论文、大学教材与实验资料。第五阶段提供前沿论文精读。部分出版商需要浏览器验证或机构权限。')}
 <div class="filters"><input type="search" id="paperQ" placeholder="搜索论文、关键词或课程" aria-label="搜索论文"><select id="groupQ" aria-label="筛选阶段"><option value="-1">全部阶段</option>${names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select></div><div id="paperList"></div></div>`
 function filter(){
 let q=$('#paperQ').value.toLowerCase(),g=+$('#groupQ').value,seen=new Set()
 $('#paperList').innerHTML=all.map((l,i)=>g>=0&&!groups[g].includes(l)?'':l.refs.map(r=>{
 if(!(r.name+l.title+l.desc+r.url).toLowerCase().includes(q)||seen.has(r.url))return ''
 seen.add(r.url)
 return `<div class="paper"><a href="${esc(r.url)}" target="_blank" rel="noopener">${I('file',22)}<b>${esc(r.name)}</b>${I('link')}</a><a href="#lesson/${i}">第 ${pad(i+1)} 课 · ${esc(l.title)}${I('go',16)}</a></div>`
 }).join('')).join('')||'<p>没有匹配的资料，试试其他关键词。</p>'
 }
 $('#paperQ').oninput=$('#groupQ').onchange=filter;filter()
}
function exportStudy(){
 let a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}))
 a.download='quantum-progress.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function importStudy(input){
 const status=$('#stateMsg')
 if(!input.files.length)return
 try{
 let file=input.files[0]
 if(file.size>5000000)throw Error()
 let source=JSON.parse(await file.text())
 let types={done:'boolean',marks:'boolean',answers:'number',notes:'string',labs:'object'}
 if(!source||!Object.keys(types).every(k=>source[k]&&typeof source[k]==='object'||(k==='labs'&&!source.labs)))throw Error()
 for(const [name,type] of Object.entries(types)){
  for(const [n,val] of Object.entries(source[name]||{})){
   if(!/^(0|[1-9][0-9]?)$/.test(n)||!all[n]||typeof val!==type)throw Error()
   if(name==='labs'&&(!experiments[n]||!Array.isArray(val)||val.some(x=>typeof x!=='string')))throw Error()
   if(name==='answers'&&(!Number.isInteger(val)||!all[n].quiz.options[val]))throw Error()
  }
 }
 if(!confirm('将用备份替换本机的学习记录、收藏、笔记与实验读数。继续吗？'))return
 const safe=Object.fromEntries(Object.keys(types).map(k=>[k,source[k]||{}]))
 if(Number.isInteger(source.last)&&all[source.last])safe.last=source.last
 localStorage.setItem('quantum-course-1',JSON.stringify(safe))
 location.reload()
 }catch{status.textContent='无法读取备份。请使用本课程导出的 JSON 文件，并确认浏览器允许本地存储。'}
}
const dialog=$('dialog')
function search(){
 $('#field').innerHTML=I('search',21)+'<input type="search" placeholder="搜索课程、概念或论文…" aria-label="课程关键词"><button aria-label="关闭">'+I('close')+'</button>'
 $('#field button').onclick=()=>dialog.close()
 let input=$('#field input')
 input.oninput=()=>{
 let q=input.value.trim().toLowerCase()
 let matches=all.filter(l=>(l.title+l.desc+equations[all.indexOf(l)][0]+equations[all.indexOf(l)][2]+l.sections.map(s=>s.title+s.body).join('')+l.refs.map(r=>r.name).join('')).toLowerCase().includes(q)).sort((a,b)=>+b.title.toLowerCase().includes(q)-a.title.toLowerCase().includes(q))
 $('#results').innerHTML=matches.map(l=>row(l)).join('')||'<p>没有匹配的课程</p>'
 }
 input.onkeydown=e=>{if(e.key==='Enter')$('#results a')?.click()}
 input.oninput();dialog.showModal();input.focus();$('#results').scrollTop=0
}
dialog.onclick=e=>{if(e.target.closest('a')||e.target===dialog)dialog.close()}
$('#search').onclick=search
document.onkeydown=e=>{if(e.key==='/'&&!dialog.open&&!e.target.matches('textarea,input')){e.preventDefault();search()}}
function route(){
 Motion.cleanup()
 let [key,id]=location.hash.slice(1).split('/')
 $('nav').classList.remove('open')
 $('nav').innerHTML=Object.keys(nav).map(n=>`<a href="#${n}" class="${(nav[key]?key:'home')===n?'here':''}">${nav[n]}</a>`).join('')
 document.title=(key==='lesson'&&all[+id]?all[+id].title:nav[key]||'从大学物理到量子世界')+' · Quantum Lab'
 if(key==='films')Motion.gallery(+id||0)
 else if(key==='lesson'&&all[+id])lesson(+id)
 else if(key==='mine')mine()
 else if(key==='papers')papers()
 else if(key==='labs')labs(+id||0)
 else if(key==='formulas')formulas(+id||0)
 else if(key==='guide')guide()
 else if(key==='project')project(+id||0)
 else home()
 window.scrollTo(0,0)
 if(key==='project'||key==='labs'){
 const el=$(key==='project'?'.casegrid .selected':'.tabs .selected')
 if(el)el.parentElement.scrollLeft=el.offsetLeft-el.parentElement.offsetLeft
 }
 if(key==='path')$('.path').scrollIntoView()
}
document.addEventListener('click',e=>{
 let a=e.target.closest('a')
 if(a?.closest('nav')&&a.hash==='#home')stage=0
 if(a?.hash&&a.hash===location.hash&&!a.target){e.preventDefault();route()}

})
window.onhashchange=route;route()
