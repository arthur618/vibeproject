// 极坐标曲面半径与实球谐角向因子绝对值成正比。两色区分正负号。
function orbital(canvas,which){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,Math.max(1.5,devicePixelRatio))
 canvas.width=w*d;canvas.height=h*d
 const g=canvas.getContext('2d'),pi=Math.PI,{sin,cos,abs}=Math
 g.scale(d,d)
 let seed=2216,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function glow(x,y,r,color){
 const p=g.createRadialGradient(x,y,0,x,y,r)
 p.addColorStop(0,color);p.addColorStop(1,'transparent')
 g.fillStyle=p;g.fillRect(x-r,y-r,2*r,2*r)
 }
 let cx=w*(w>500?.57:.5),cy=h*.48,R=Math.min(w*.408,h*.58)
 glow(cx,cy,R*1.8,'#0b245ad0')
 for(let n=0;n<1250;n++){
 let x=rand()*w,y=rand()*h,a=rand()**4
 g.fillStyle='rgba(177,218,255,'+a*.83+')';g.fillRect(x,y,.45+a,.45+a)
 if(a>.94)glow(x,y,6,'#428affa6')
 }
 g.translate(cx,cy)
 g.rotate(which===2?-.4:.83)
 g.globalCompositeOperation='lighter'
 for(let i=0;i<5;i++){
  g.lineWidth=.65;g.strokeStyle=['#399adf80','#2c84c449','#3c8dd925','#529bd742','#62b4f655'][i]
  g.setLineDash(i%2?[2,6]:[])
  g.beginPath();g.ellipse(0,0,R*(1.18+i*.245),R*(.24+i*.06),-.14+i*.055,0,pi*2);g.stroke()
 }
 g.setLineDash([])
 let pal=['#338aff','#a079ff'],dots=['#69cfff','#d3a3ff']
 const tilt=which===2?1.02:.29
 function project(t,p,spread=1){
 let z=cos(t),u=sin(t),x=u*cos(p),y=u*sin(p)
 let f=which===0?(3*z*z-1)/2:which===1?z:x*x-y*y
 let r=R*abs(f)*spread
 return [x*r,(-z*cos(tilt)+y*sin(tilt))*r,+(f<0)]
 }
 for(let j=0;j<265;j++){
 let t=j*pi/264
 g.lineWidth=.58
 let last=null
 for(let k=0;k<=200;k++){
 let p=k*2*pi/200, [x,y,s]=project(t,p)
 g.globalAlpha=.14
 g.strokeStyle=pal[s]
 if(last&&j%3===0){g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(x,y);g.stroke()}
 if(k%5===0){let a=project(t+pi/264,p);g.beginPath();g.moveTo(x,y);g.lineTo(a[0],a[1]);g.stroke()}
 last=[x,y]
 }
 }
 for(let i=0;i<75000;i++){
 let t=Math.acos(2*rand()-1),p=rand()*2*pi
 let spread=i<30000?1+(rand()-.5)*.025:i<61000?rand()**.36:1+rand()**3*.55
 let [x,y,s]=project(t,p,spread),r=Math.hypot(x,y)/R
 if(r<.025)continue
 g.globalAlpha=Math.min(1,r*2.5)*(.12+.58*rand())*(spread>1.04?.52:1)
 g.fillStyle=rand()>.68?dots[s]:pal[s]
 let a=rand()**3*1.18+.4
 g.fillRect(x,y,a,a)
 }
 g.globalAlpha=1
 glow(0,0,R*.33,'#508fff9e');glow(0,0,27,'#84cbff');glow(0,0,9,'#ffffff')
 for(let i=0;i<53;i++){
 let a=rand()*pi*2,x=R*1.18*cos(a),y=R*.24*sin(a)
 let u=x*cos(.14)+y*sin(.14),v=-x*sin(.14)+y*cos(.14)
 if(i%7===0){glow(u,v,11,'#4ba3ff');glow(u,v,3,'white')}
 }
}
function orbitLab(){
 const orbitals=[
  ['1s','1','球对称，没有角节点。氢原子 1s 概率密度随半径变化，球面半径在这里仅表示各方向角因子相同。'],
  ['2p(z)','cos θ','赤道平面 z=0 是节点。平面两侧波函数符号相反，但在等距的镜像点上概率密度相同。'],
  ['3d(z²)','(3 cos²θ − 1)/2','当 cos²θ=1/3 时角因子为零，形成两个圆锥形节面。中间的环和两端的叶瓣符号相反。'],
  ['3d(x²−y²)','sin²θ cos(2φ)','两个互相垂直的节点平面 x=y 和 x=−y 将四个叶瓣分开。沿 x 与 y 方向振幅的符号相反。'],
  ['3d(xy)','sin²θ sin(2φ)','节点平面为 x=0 和 y=0。绕 z 轴旋转 45° 后，叶瓣可以与上一种实轨道重合。']
 ]
 $('#orbiter').innerHTML=`<p>保持主量子数不变，换一种角向函数，观察节点的个数和位置。拖动图形旋转视角，也可以使用滑块。</p><div class="tabs">${orbitals.map(([t],i)=>'<button data-orbit="'+i+'">'+t+'</button>').join('')}</div>
 <canvas id="atom" aria-label="球谐函数角向曲面"></canvas><div class="legend"><span><i style="background:#53c7ff"></i>正号</span><span><i style="background:#c28aff"></i>负号</span></div>
 <div class="packetControls"><label>方位角 <b></b><input type="range" min="0" max="360" value="25"></label><label>仰角 <b></b><input type="range" min="-90" max="90" value="22"></label><label>半径表示<select id="amp"><option value="1">|角因子|</option><option value="2">|角因子|²</option></select></label></div>
 <div id="shape"></div><p>θ 是与 z 轴的夹角，φ 是绕 z 轴的方位角。上式省去归一化常数。图形按各方向角因子的大小缩放，未包含径向波函数。颜色表示实波函数的相对符号，点的密度和曲面围出的体积都不能用来读取电子出现的概率。首页的轨道图也采用这一约定，外围细线是装饰。</p><a href="#lesson/17" class="ref">阅读角动量与球谐函数 ${I('arrow')}</a>`
 let n=2,drag
 const c=$('#atom'),g=c.getContext('2d'),[az,el]=document.querySelectorAll('#orbiter input')
 const buttons=document.querySelectorAll('#orbiter button')
 function draw(){
 let w=c.clientWidth,h=c.clientHeight
 c.width=w*2;c.height=h*2;g.scale(2,2)
 let alpha=rad(+az.value),beta=rad(+el.value),scale=Math.min(w,h)*.405
 az.previousElementSibling.textContent=az.value+'°';el.previousElementSibling.textContent=el.value+'°'
 buttons.forEach((b,i)=>b.classList.toggle('selected',i===n))
 let [title,expr,info]=orbitals[n]
 $('#shape').innerHTML='<strong>'+title+'　角因子 ∝ '+expr+'</strong><p>'+info+'</p>'
 let power=+$('#amp').value
 g.translate(w/2,h/2)
 function point(x,y,z){
 let u=x*cos(alpha)-y*sin(alpha),v=x*sin(alpha)+y*cos(alpha)
 return [scale*u,scale*(-z*cos(beta)+v*sin(beta))]
 }
 g.strokeStyle='#5877a1';g.fillStyle='#c8dbfc';g.font='14px sans-serif';g.lineWidth=.8
 for(let [name,x,y,z] of [['x',1,0,0],['y',0,1,0],['z',0,0,1]]){
 let [a,b]=point(x,y,z)
 g.beginPath();g.moveTo(-1.1*a,-1.1*b);g.lineTo(1.1*a,1.1*b);g.stroke()
 if(Math.hypot(a,b)>20)g.fillText(name,a*1.1+4,b*1.1)
 }
 g.globalCompositeOperation='lighter'
 for(let i=0;i<119;i++){
 let t=i*π/118,z=cos(t),r=sin(t)
 for(let j=0;j<200;j++){
 let p=j*π/100,x=r*cos(p),y=r*sin(p)
 let f=[1,z,(3*z*z-1)/2,x*x-y*y,2*x*y][n]
 let a=Math.abs(f)**power
 let [u,v]=point(a*x,a*y,a*z)
 g.fillStyle=f<0?'#ac69fe':'#349bee'
 g.globalAlpha=.62*Math.min(1,a*2)*(.3+r*.7)
 g.fillRect(u,v,1.5,1.5)
 }
 }
 }
 az.oninput=el.oninput=$('#amp').onchange=draw
 buttons.forEach((b,i)=>b.onclick=()=>{n=i;draw()})
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,+az.value,+el.value]}
 c.onpointermove=e=>{if(!drag)return;az.value=((drag[2]+e.clientX-drag[0])%360+360)%360;el.value=drag[3]+drag[1]-e.clientY;draw()}
 c.onlostpointercapture=()=>drag=null
 draw()
}
