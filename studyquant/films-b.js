// Quantum Lab · 每幅图由归一化时间独立重建，支持倒放检查。
// 第 21–32 课采用简化模型，第 33–40 课显示文中指定数据或示意计算。
;(()=>{
const {sin,cos,abs,sqrt,PI,exp,round}=Math,TAU=2*PI
const fixed=(x,n=2)=>(Math.abs(x)<.5*10**-n?0:x).toFixed(n)
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const step=(p,t,a,b)=>p.ease(p.phase(t,a,b))
function split({txt,line,C},a,b){
 line(340,21,340,317,C.grid,1)
 txt(170,34,a,C.text,20)
 txt(526,34,b,C.text,20)
}
function read({txt,box,C},a,b,ca=C.cyan,cb=C.orange){
 box(20,270,300,50,C.panel,null,11)
 box(362,270,338,50,C.panel,null,11)
 txt(170,295,a,ca,21)
 txt(531,295,b,cb,21)
}
function plot(p,xmin,xmax,ymin,ymax,xunit,ylabel){
 const {txt,line,C}=p
 const X=x=>418+255*(x-xmin)/(xmax-xmin), Y=y=>217-136*(y-ymin)/(ymax-ymin)
 for(let i=0;i<5;i++)line(418,81+i*34,673,81+i*34,C.grid,1,i>0&&i<4)
 line(418,81,418,217,C.dim,1.5)
 line(418,217,673,217,C.dim,1.5)
 txt(409,81,''+ymax,C.dim,16,'right')
 txt(409,217,''+ymin,C.dim,16,'right')
 txt(418,240,''+xmin,C.dim,16)
 txt(673,240,''+xmax,C.dim,16)
 txt(546,240,xunit,C.dim,16)
 if(ylabel)txt(418,62,ylabel,C.dim,16,'left')
 const curve=(fn,c,end=xmax,w=2.8)=>p.path(seq(201,j=>{const x=xmin+j/200*(end-xmin);return [X(x),Y(fn(x))]}),c,w)
 const mark=(x,y,c=C.orange)=>{line(X(x),217,X(x),Y(y),c,1,true);p.glow(X(x),Y(y),12,c);p.dot(X(x),Y(y),5,c)}
 return {X,Y,curve,mark}
}
function arrowSpin(p,x,y,d,col){
 p.dot(x,y,18,col+'21');p.ring(x,y,18,col,1.5)
 p.arrow(x,y+10*d,x,y-10*d,col,2.8)
}
function photon(p,x,y,w,length,c){
 const {g,path}=p
 g.save();g.translate(x,y);g.rotate(w)
 path(seq(64,j=>[length*j/63,9*sin(3*TAU*j/63)*sin(PI*j/63)]),c,2.8)
 p.arrow(length,0,length+12,0,c,2)
 g.restore()
}
window.filmsB=[
{
 name:'第七个电子要去哪一层？',
 zh:['从最低能级开始填电子。一个空间轨道能容纳两个自旋相反的电子。','第三、第四个电子填入第二层。六个电子恰好填满前三层。','第七个电子只能进入第四层，单粒子能量是基态的十六倍。'],
 en:['Each spatial orbital can hold two electrons with opposite spin projections.','Six electrons fill the three lowest levels of this ideal box.','The seventh needs level four, costing sixteen times the ground state energy.'],
 draw(p,t){
  const {line,txt,C}=p
  split(p,'一维盒 · 自旋占据','单粒子能量  Eₙ / E₁')
  const time=t<1/3?1+3*t:t<2/3?2+12*(t-1/3):6+3*(t-2/3),n=Math.floor(time),total=[0,1,2,6,10,19,28,44]
  for(let j=0;j<4;j++){
   let y=240-53*j,active=n>2*j,col=active?C.cyan:C.dim
   txt(59,y,'n='+ (j+1),col,18)
   line(95,y+20,277,y+20,active?C.blue:C.grid,2)
   for(let k=0;k<2;k++){
    let f=p.ease(time-2*j-k)
    p.ring(153+k*70,y,18,C.grid,1)
    if(f>0)arrowSpin(p,153+k*70+(k?1:-1)*54*(1-f),y-12*(1-f),1-2*k,k===0?C.cyan:C.purple)
   }
   let b=(j+1)**2
   p.box(397,y-11,240,22,C.panel)
   if(active||time>j*2)p.box(397,y-11,15*b*p.ease(time-j*2),22,j===3?C.orange:C.blue)
   txt(665,y,b,active?C.text:C.dim,19)
  }
  read(p,'电子数  '+n,'总能量  '+total[n]+' E₁')
 }
},
{
 name:'压缩试探态，寻找能量上界',
 zh:['在谐振势上加入 0.1 x⁴。取宽度参数 b=1，得到一阶估计 0.575。','逐渐收窄高斯试探态。势能降低，但动能增大，能量经过一个谷底。','返回最低点，得到更紧的上界。紫色虚线是独立网格解的近似值。'],
 en:['The original Gaussian gives our first estimate for the quartic oscillator.','Narrowing the trial state reduces potential energy but raises kinetic energy.','Return to the minimum to obtain a tighter upper bound.'],
 draw(p,t){
  const {txt,path,line,C}=p
  const b=1+.70*step(p,t,.30,.68)-.478803*step(p,t,.68,.98)
  const E=x=>(x+1/x+.3/x**2)/4
  split(p,'试探概率密度','变分能量  ⟨H⟩')
  const wave=z=>seq(151,i=>{
   const x=(i-75)/30
   return [33+i*1.82,227-240*sqrt(z/PI)*exp(-z*x*x)]
  })
  path(wave(1),C.dim,1.5)
  path(wave(b),C.cyan,3,C.cyan+'29')
  line(32,227,308,227,C.grid)
  txt(170,245,'x = 0',C.dim,16)
  const {X,Y,curve,mark}=plot(p,.8,1.8,.55,.64,'b','ℏ = m = ω = 1')
  curve(E,C.blue+'44');curve(E,C.blue,.8+step(p,t,0,.30))
  line(X(.8),Y(.55915),X(1.8),Y(.55915),C.purple,2,true)
  mark(b,E(b))
  read(p,'b = '+fixed(b,3),'⟨H⟩ = '+fixed(E(b),5))
 }
},
{
 name:'失谐能靠延长脉冲补偿吗？',
 zh:['两条曲线用相同的驱动强度。蓝线共振，橙线有 30 kHz 失谐。','失谐曲线先到峰值，激发概率却只有 64%。共振曲线随后达到 100%。','继续延长同一个脉冲，激发概率又回落。失谐限制了可达峰高。'],
 en:['Both drives have identical strength, but only the blue one resonates.','The detuned drive peaks earlier, reaching only sixty four percent excitation.','Longer pulses bring the population back down without removing the detuning.'],
 draw(p,t){
  const {txt,box,line,C}=p
  const time=25*t,A=x=>sin(PI*.04*x)**2,B=x=>.64*sin(PI*.05*x)**2
  split(p,'激发态概率','拉比振荡 · 40 kHz 驱动')
  ;[[A,C.blue,'共振'],[B,C.orange,'失谐']].forEach(([F,c,label],j)=>{
   const x=67+j*122,h=137*F(time)
   box(x,79,82,137,C.panel)
   if(h>.01)box(x,216-h,82,h,c,null,Math.min(6,h/2))
   txt(x+41,61,fixed(100*F(time),1)+'%',c,18)
   txt(x+41,240,label,C.text,18)
  })
  const {curve,X,Y,mark}=plot(p,0,25,0,1,'脉宽 / μs')
  line(X(0),Y(.64),X(25),Y(.64),C.orange,1,true)
  ;[[A,C.blue],[B,C.orange]].forEach(([F,c])=>{curve(F,c+'50');curve(F,c,time);mark(time,F(time),c)})
  read(p,'脉宽  '+fixed(time,1)+' μs','失谐首峰  10 μs · 64%')
 }
},
{
 name:'环境怎样抹去相干项',
 zh:['两个环境态起初重合。系统处于等权叠加态，四个矩阵元都是 0.5。','环境态逐渐可以区分。这里取实重叠，非对角元随重叠减小。','两种环境记录完全正交时，系统的局域纯度降到一半，布居仍旧相同。'],
 en:['Identical environment records leave the system in a pure superposition.','As the records separate, off diagonal entries shrink with their overlap.','Orthogonal records erase local coherence while both populations remain unchanged.'],
 draw(p,t){
  const {txt,line,arrow,ring,box,C}=p
  let a=PI/2*p.ease(t),v=cos(a)
  split(p,'环境态 · 二维实示意','系统的约化密度矩阵')
  ring(155,163,94,C.grid,1)
  line(46,163,274,163,C.grid)
  line(155,52,155,257,C.grid)
  arrow(155,163,249,163,C.blue,4)
  arrow(155,163,155+94*v,163-94*sin(a),C.cyan,3)
  txt(274,179,'e₀',C.blue,19)
  txt(155+113*v,163-101*sin(a)-11*v,'e₁',C.cyan,19)
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
   let x=426+103*j,y=63+97*i,w=i===j?1:v,c=i===j?C.blue:C.cyan
   box(x,y,94,88,C.panel,c+'66')
   if(w>0)box(x,y+88*(1-w),94,88*w,c+'49')
   txt(x+47,y+44,fixed(w/2),C.text,23)
  }
  read(p,'重叠  '+fixed(v),'纯度  '+fixed((1+v*v)/2))
 }
},
{
 name:'一次往返，光强是涨还是跌',
 zh:['光穿过增益介质，在两面镜子之间往返。橙色光束通过输出镜离开。','把输出镜反射率由 80% 提高，补偿损耗所需的增益逐渐减小。','往返倍率越过 1，腔内光在小信号模型下增长。持续增长最终会受饱和限制。'],
 en:['The gain medium amplifies light while the output mirror leaks some energy.','Increasing mirror reflectivity reduces the gain needed to compensate round trip losses.','Above threshold, light builds up until saturation limits further growth.'],
 draw(p,t){
  const {txt,box,line,C}=p
  const R=.8+.18*p.ease(t),G=.995*R*exp(.14)
  split(p,'激光腔 · 示意','固定反射率下的往返预测')
  box(84,102,120,93,'#183c4b',C.cyan)
  txt(144,122,'增益介质',C.cyan,18)
  line(44,80,44,218,C.blue,8)
  line(242,80,242,218,C.purple,4)
  line(48,157,240,157,C.cyan+'88',1,true)
  const off=(t*4)%1,x=68+150*(1-abs(2*off-1))
  p.glow(x,157,23,C.cyan)
  photon(p,x+(off<.5?-16:16),157,off<.5?0:PI,23,C.cyan)
  p.g.save();p.g.globalAlpha=.3+.7*(.98-R)/.18;photon(p,251,157,0,43,C.orange);p.g.restore()
  txt(143,235,'小信号增益  0.90 m⁻¹',C.dim,17)
  let {curve,X,Y,mark}=plot(p,0,10,0,3.5,'往返次数','相对光强')
  line(X(0),Y(1),X(10),Y(1),C.dim,1,true)
  curve(n=>G**n,C.orange)
  for(let i=0;i<=10;i++)p.dot(X(i),Y(G**i),3,C.orange)
  mark(10,G**10)
  read(p,'输出镜  '+fixed(R*100,1)+'%','往返倍率  '+fixed(G,3))
 }
},
{
 name:'一瓦光能产生多大电流',
 zh:['固定入射功率，每个光子最多收集一个电子。短波光子能量高，数目较少。','波长增加时光子通量上升。只要仍能跨过带隙，理想电流就会增加。','超过硅的近似截止波长后，单个光子能量不足。阶跃来自简化的吸收模型。'],
 en:['At fixed power, more energetic photons arrive in smaller numbers.','Longer wavelengths increase photon flux while each photon can still excite electrons.','Beyond the ideal cutoff, individual photons cannot bridge the silicon band gap.'],
 draw(p,t){
  const {txt,box,arrow,C}=p
  let w=400+900*t,e=1239.84/w,limit=1239.84/1.12,ok=w<=limit
  split(p,'单光子吸收 · 硅','1 W 入射 · 理想短路电流')
  box(36,196,265,36,C.blue+'39',C.blue);txt(168,214,'价带',C.blue)
  box(36,79,265,36,C.purple+'39',C.purple);txt(168,97,'导带',C.purple)
  arrow(247,190,247,121,C.dim)
  txt(189,154,'1.12 eV',C.dim,17)
  const y=196-81*Math.min(1,e/1.12)
  arrow(93,196,93,y,ok?C.cyan:C.orange,3)
  const f=(t*12)%1
  p.dot(93,196-(196-y)*(ok?f:sin(PI*f)),6,ok?C.cyan:C.orange)
  photon(p,33,157,0,41,ok?C.cyan:C.orange)
  const {X,Y,mark}=plot(p,400,1300,0,1,'波长 / nm','I / A')
  p.path([[X(400),Y(400/1239.84)],[X(limit),Y(1/1.12)],[X(limit),Y(0)],[X(1300),Y(0)]],C.blue,3)
  mark(w,ok?1/e:0)
  read(p,round(w)+' nm · '+fixed(e)+' eV','电流  '+fixed(ok?1/e:0,3)+' A')
 }
},
{
 name:'缩小量子点，发光峰向哪边走',
 zh:['把量子点的材料固定，逐渐减小半径。左侧圆盘按半径成比例缩放。','限域动能按半径平方的倒数上升，比电子与空穴的吸引修正增长更快。','跃迁能量升高，发光峰移向短波。图中颜色只帮助辨认峰位。'],
 en:['Watch the radius decrease while the material remains exactly the same.','Confinement energy rises faster than the attractive correction as size decreases.','The larger transition energy shifts the emission peak toward shorter wavelengths.'],
 draw(p,t){
  const {txt,ring,glow,dot,C}=p
  const r=3.5-1.5*p.ease(t),E=1.74+3.73/(r*r)-.273/r,w=1239.84/E
  const color=x=>'hsl('+Math.max(0,235-(x-450)*1.25)+',95%,65%)'
  split(p,'球形量子点 · 尺寸模型','示意发光谱 · 固定线宽')
  glow(170,153,r*31,color(w))
  ring(170,153,r*26,color(w),3)
  for(let i=0;i<70;i++){
   const a=i*2.4,R=24*r*sqrt(i/70)
   dot(170+cos(a)*R,153+sin(a)*R,2.6,color(w))
  }
  p.arrow(170,153,170+r*26,153,C.text)
  const {curve,X,Y}=plot(p,400,700,0,1,'波长 / nm')
  for(let i=0;i<255;i++)p.line(418+i,217,418+i,223,color(400+i*300/255),1.3)
  curve(x=>exp(-(((x-w)/15)**2)),color(w))
  txt(X(w),Y(1)-16,round(w)+' nm',color(w),19)
  read(p,'半径  '+fixed(r)+' nm','跃迁能量  '+fixed(E,3)+' eV')
 }
},
{
 name:'同一片组织，对比度为何反转',
 zh:['短重复时间和短回波时间下，纵向恢复更快的组织 A 更亮。','延长重复时间，两种组织都有更多时间恢复，信号差距逐渐减小。','再延长回波时间，横向衰减较慢的组织 B 反而更亮。'],
 en:['At short repetition times, tissue A recovers faster and appears brighter.','Longer repetition times let both tissues recover before the next excitation.','A longer echo time favors tissue B because its transverse signal persists.'],
 draw(p,t){
  const {g,txt,box,C}=p
  let tr=450+3550*step(p,t,.015,.67),te=10+90*step(p,t,.67,1)
  const sig=[(1-exp(-tr/500))*exp(-te/60),(1-exp(-tr/1500))*exp(-te/130)]
  split(p,'双组织模型 · 等质子密度','归一化回波信号')
  const shade=w=>'hsl(215,10%,'+round(100*w)+'%)'
  g.save();g.fillStyle=shade(sig[0]);g.beginPath();g.ellipse(170,156,111,92,0,0,TAU);g.fill()
  g.fillStyle=shade(sig[1])
  for(let i of [-1,1]){g.beginPath();g.ellipse(170+i*47,159,32,53,i*.28,0,TAU);g.fill()}
  g.restore()
  ;[[170,101,'A'],[219,158,'B']].forEach(([x,y,k])=>{p.dot(x,y,14,C.panel);txt(x,y,k,C.text,17)})
  for(let i=0;i<2;i++){
   let y=104+92*i,c=i?C.orange:C.cyan
   txt(392,y,i?'B':'A',c,22)
   box(422,y-15,201,30,C.panel)
   box(422,y-15,201*sig[i],30,c)
   txt(659,y,fixed(sig[i]),c)
  }
  read(p,'TR = '+round(tr)+' ms','TE = '+round(te)+' ms')
 }
},
{
 name:'平坦表面也能扫出凸起',
 zh:['针尖沿等高表面扫描。反馈回路调节针尖高度，让隧穿电流保持不变。','局域电子态因子增大时，针尖必须后退，才能抵消电流的增加。','针尖记录出一座小丘。这里真实表面始终平坦，峰高来自电子结构。'],
 en:['The feedback loop adjusts tip height to maintain a constant tunneling current.','More available electronic states force the tip to move farther away.','The recorded bump reflects electronic structure even though our surface stays flat.'],
 draw(p,t){
  const {line,txt,path,dot,glow,C}=p
  const Z=q=>.05*exp(-((q-.5)**2)/.038),x=50+240*t,h=Z(t),y=168-h*1200
  split(p,'恒流扫描 · κ = 10 nm⁻¹','记录的相对高度')
  line(28,221,312,221,C.dim,2)
  for(let k=0;k<=10;k++){
   let X=40+k*26,f=Z((X-50)/240)
   glow(X,209,14+430*f,C.blue)
   dot(X,222,11,C.blue)
  }
  txt(170,248,'真实表面等高',C.dim,17)
  path([[x-24,56],[x+24,56],[x+24,y-39],[x,y],[x-24,y-39]],C.cyan,2,'#1b5269')
  for(let j=0;j<4;j++)dot(x,211-(211-y-4)*((j/4+5*t)%1),3,C.orange)
  const {curve,mark}=plot(p,0,1,0,.06,'相对位置','Δs / nm')
  curve(Z,C.blue+'50')
  curve(Z,C.cyan,t)
  mark(t,h)
  read(p,'态因子比  '+fixed(exp(20*h)),'Δs = '+fixed(h*1000,1)+' pm')
 }
},
{
 name:'双结环里的一次磁通周期',
 zh:['两个相同的约瑟夫森结对应两根等长相量。零磁通时，两者同向相加。','当穿过环的磁通达到半个磁通量子，相量方向相反，临界电流降为零。','再增加半个磁通量子，两相量重新对齐。理想环的临界电流恢复峰值。'],
 en:['At zero flux, both junction contributions point in the same direction.','Half a flux quantum makes the two equal contributions cancel completely.','One full flux quantum restores alignment and the maximum critical current.'],
 draw(p,t){
  const {ring,arrow,txt,line,C}=p
  let a=TAU*t,x=178+82*cos(a),y=157-82*sin(a)
  split(p,'相量首尾相接','对称双结 · 忽略自感')
  ring(178,157,82,C.grid,1)
  line(75,157,284,157,C.grid)
  if(abs(x-96)+abs(y-157)>8)arrow(96,157,x,y,C.orange,6)
  arrow(96,157,178,157,C.cyan,3)
  arrow(178,157,x,y,C.purple,3)
  txt(63,134,'起点',C.dim,16)
  p.dot(x,y,5,C.orange)
  const {curve,mark}=plot(p,0,1,0,2,'Φ / Φ₀','I / μA')
  const I=v=>2*abs(cos(PI*v))
  curve(I,C.orange+'60')
  curve(I,C.orange,t);mark(t,I(t))
  read(p,'相位差  '+round(t*360)+'°','临界电流  '+fixed(I(t))+' μA')
 }
},
{
 name:'四组偏振测量越过经典界限',
 zh:['保持四组偏振角固定，让干涉可见度从 50% 开始增加。每行是一个关联值。','前三行的关联为正，最后一行为负。组合时减去最后一项，四个贡献同向。','可见度超过约 70.7% 后，理论组合超过 2。实测结论还要检查统计误差。'],
 en:['Keep the four polarizer settings fixed and slowly increase fringe visibility.','Subtracting the negative fourth correlation makes all four contributions add constructively.','Above approximately seventy one percent visibility, this model violates the classical bound.'],
 draw(p,t){
  const {line,txt,box,C}=p
  let v=.5+.5*t*t,mag=v/Math.SQRT2
  split(p,'偏振方向  a / b','CHSH 组合 · 预测值')
  line(195,61,195,252,C.grid)
  ;['0° / 22.5°','0° / −22.5°','45° / 22.5°','45° / −22.5°'].forEach((l,i)=>{
   const y=84+48*i,s=i===3?-1:1,c=s===1?C.cyan:C.purple
   txt(21,y,l,C.dim,16,'left')
   box(195+(s===1?0:-74*mag),y-10,74*mag,20,c,null,5)
   txt(287,y,(s===1?'+':'−')+fixed(mag),c,18)
  })
  const {curve,X,Y,mark}=plot(p,.5,1,1,3,'可见度','S')
  const S=z=>2*Math.SQRT2*z
  line(X(.5),Y(2),X(1),Y(2),C.red,2,true)
  txt(X(.88),Y(2)+20,'局域界 2',C.red,16)
  curve(S,C.cyan+'60');curve(S,C.cyan,v)
  mark(v,S(v))
  read(p,'可见度  '+fixed(v*100,1)+'%','S = '+fixed(S(v),3),C.cyan,S(v)>2?C.green:C.orange)
 }
},
{
 name:'拉姆齐条纹怎样失去对比度',
 zh:['第一次脉冲制备叠加态。旋转坐标系中，失谐让相对相位不断积累。','横向相干逐渐衰减。第二次脉冲把横向投影变成读出概率。','延迟越长，条纹越接近一半。紫色包络给出相干时间对对比度的影响。'],
 en:['After the first pulse, detuning steadily changes the relative phase.','The second pulse converts the decaying horizontal projection into a measurement probability.','Longer delays reduce fringe contrast as coherence gradually disappears from the system.'],
 draw(p,t){
  const {line,ring,arrow,txt,C}=p
  let d=8*t,R=w=>exp(-w/4),x=170+88*R(d)*cos(PI*d),y=155-88*R(d)*sin(PI*d)
  split(p,'赤道投影 · 失谐 0.5 MHz','读出 0 的概率')
  ring(170,155,88,C.grid)
  line(68,155,272,155,C.dim,1);line(170,54,170,254,C.dim,1)
  txt(288,155,'x',C.dim,18)
  p.path(seq(240,i=>{let q=i/239*d;return [170+88*R(q)*cos(PI*q),155-88*R(q)*sin(PI*q)]}),C.purple+'99',1.5)
  line(x,y,x,155,C.cyan,1,true)
  arrow(170,155,x,y,C.cyan,3)
  p.dot(x,155,5,C.orange)
  const {curve,mark}=plot(p,0,8,0,1,'延迟 / μs')
  const P=w=>(1+R(w)*cos(PI*w))/2
  for(let i of [1,-1])curve(w=>(1+i*R(w))/2,C.purple,8,1.4)
  curve(P,C.cyan,d)
  mark(d,P(d))
  read(p,'相干幅度  '+fixed(R(d)),'P₀ = '+fixed(P(d),3))
 }
},
{
 name:'光钟的误差预算应该先改哪一项',
 zh:['用论文中的七项主要不确定度估算总量。独立误差按方差相加。','假设先把磁场项减半，总不确定度只下降一点。再恢复原值。','改为把黑体辐射项减半。总不确定度明显下降，优先级来自方差占比。'],
 en:['Combine the seven leading independent uncertainties by adding their squared values.','Halving the magnetic contribution barely changes the total uncertainty of this clock.','Halving the thermal contribution instead removes much more of the total variance.'],
 draw(p,t){
  const {box,txt,C}=p
  let mag=1-.5*step(p,t,.31,.47)+.5*step(p,t,.5,.64),thermal=1-.5*step(p,t,.65,.96)
  let a=[7.3*thermal,3.2,mag,.9,.7,.5,.1],total=Math.hypot(...a),acc=0
  const co=[C.orange,C.cyan,C.purple,C.green,C.red,C.blue,C.dim]
  split(p,'标准不确定度 · ×10⁻¹⁹','方差占比 · 独立模型')
  a.forEach((x,i)=>{
   let y=70+i*28,c=co[i],v=x*x/total**2,appear=p.ease((t*1.1-.035*i)*9)
   txt(88,y,['黑体','晶格','磁场','其余 1','其余 2','其余 3','其余 4'][i],C.dim,16,'right')
   box(100,y-6,158,12,C.panel)
   box(100,y-6,Math.max(1,21*x)*appear,12,c,null,2)
   txt(291,y,fixed(x,2),c,16)
   p.g.save();p.g.lineCap='butt';p.g.beginPath();p.g.arc(528,157,81,TAU*acc-PI/2,TAU*(acc+v)-PI/2);p.g.strokeStyle=c;p.g.lineWidth=20;p.g.stroke();p.g.restore()
   acc+=v
  })
  txt(528,142,'黑体',C.dim,17)
  txt(528,175,fixed((a[0]/total)**2*100,1)+'%',C.orange,24)
  read(p,t<.31?'表 I · 主要分量':t<.65?'假设改进磁场项':'假设改进黑体项','合成  '+fixed(total)+' × 10⁻¹⁹')
 }
},
{
 name:'从原子云半径读出膨胀速度',
 zh:['让一团冷原子自由膨胀。十字标记云团中心，圆环表示单轴标准差。','描出云宽平方与时间平方的关系。初始位置和速度不相关时，图像是直线。','取斜率的平方根，就得到速度标准差。这里的云团是数值示意。'],
 en:['The cloud expands freely, and the ring tracks its width along one axis.','Squaring both width and elapsed time reveals an approximately linear relationship.','The square root of the slope gives our simulated velocity spread.'],
 draw(p,t){
  const {txt,ring,dot,line,g,C}=p
  let d=.7*t,width=q=>sqrt(18**2+86**2*q*q),r=width(d)*.85
  split(p,'弹道膨胀 · 模拟投影','云宽平方  σ² / μm²')
  g.save();g.beginPath();g.rect(22,56,296,202);g.clip()
  line(24,157,316,157,C.grid,1);line(170,58,170,255,C.grid,1)
  for(let i=0;i<720;i++){
   let radius=sqrt(-2*Math.log((i+.5)/720)),phi=2.39996323*i
   dot(170+r*radius*cos(phi),157+r*radius*sin(phi),1.9,'#5ad5ff91')
  }
  ring(170,157,r,C.orange,1.8)
  g.restore()
  const {curve,X,Y,mark}=plot(p,0,.5,0,4200,'t² / s²')
  let V=x=>324+86**2*x
  curve(V,C.blue+'44')
  curve(V,C.cyan,d*d)
  for(let sec of [0,.1,.2,.35,.5,.7])if(d+1e-9>=sec)dot(X(sec**2),Y(V(sec**2)),4,C.cyan)
  mark(d*d,V(d*d))
  read(p,'t = '+fixed(d)+' s　σ = '+fixed(width(d),1)+' μm','σᵥ = √7396 = 86 μm/s')
 }
},
{
 name:'调节两束光的到达时间',
 zh:['两颗光子从不同端口入射。时间间隔很大时，可以由到达时间区分它们。','两个波包逐渐重叠，分别从两个端口出去的量子振幅相消，符合数下降。','越过零延迟，符合率再次上升。凹陷深度取决于两颗光子的不可区分性。'],
 en:['Photons enter separate ports, distinguishable at first by their arrival times.','Overlapping packets suppress coincidences through destructive interference between two probability amplitudes.','Beyond zero delay, the coincidence rate rises as overlap decreases again.'],
 draw(p,t){
  const {txt,path,line,C}=p
  let delay=12*t-6,rate=d=>1-.94*exp(-.5*(d/1.1)**2)
  split(p,'两路入射包络 · 模型','双光子符合率 / 基线')
  ;[[-delay/2,C.cyan],[delay/2,C.purple]].forEach(([center,c],i)=>{
   let b=128+103*i
   line(38,b,301,b,C.grid)
   path(seq(201,j=>[38+1.31*j,b-58*exp(-.5*((j*.06-6-center)/(.55*sqrt(2)))**2)]),c,3,c+'20')
   txt(52,b-49,i?'B':'A',c,19)
  })
  line(169,61,169,238,C.dim,1,true)
  txt(170,249,'时间 →',C.dim,16)
  const {curve,mark}=plot(p,-6,6,0,1,'延迟 / ps')
  curve(rate,C.orange+'44')
  curve(rate,C.orange,delay)
  mark(delay,rate(delay))
  read(p,'延迟  '+fixed(delay)+' ps','相对符合率  '+fixed(rate(delay)*100,1)+'%')
 }
},
{
 name:'高生存率能保证整片无损吗',
 zh:['单颗原子一次成像后的生存率约为 99.99%。试着逐步扩大阵列。','如果每个位置独立生存，就要把所有位置的生存概率相乘。','放到 6100 颗原子时，平均损失仍不到一颗，但整片无损概率仅约 53%。'],
 en:['Each trapped atom survives one image with almost perfect probability.','For independent atoms, multiply those individual probabilities across the entire array.','With thousands of atoms, even one image leaves substantial risk of loss.'],
 draw(p,t){
  const {txt,dot,ring,C}=p
  let n=1+round(6099*t),s=.9998952
  split(p,'阵列示意 · 每格 25 颗','一次成像 · 整片无损概率')
  for(let i=0;i<244;i++){
   const x=40+13.5*(i%20),y=77+13*Math.floor(i/20)
   ring(x,y,4,C.grid,1)
   if(i*25<n)dot(x,y,3.9*p.clamp((n-i*25)/25),C.cyan)
  }
  const {curve,mark}=plot(p,0,6100,.5,1,'原子数')
  curve(x=>s**x,C.orange+'44')
  curve(x=>s**x,C.orange,n)
  mark(n,s**n)
  txt(170,253,'平均损失  '+fixed(n*(1-s))+' 颗',C.dim,16)
  read(p,'阵列  '+n+' 颗','无损概率  '+fixed(s**n*100,1)+'%')
 }
},
{
 name:'平均照片为何看不见棋盘格',
 zh:['先看理想棋盘格 A。交替的格点被激发，交错占据为正二分之一。','把激发位置切换到另一组格点，得到同样有序的 B，交错占据变号。','把两种图像等权平均，格点都变成半亮。先平方再平均，仍能识别有序。'],
 en:['Alternating excited sites form a checkerboard with positive staggered occupation.','Switching the occupied sublattice reverses the sign without destroying the pattern.','Averaging images hides the order, but averaging squared occupation reveals it.'],
 draw(p,t){
  const {txt,box,line,dot,ring,C}=p
  let a=1-step(p,t,.30,.46)+.5*step(p,t,.63,.98),m=a-.5
  split(p,'理想构型 · 叠图示意','混合样本的统计量')
  for(let i=0;i<64;i++){
   const x=90+i%8*23,y=75+Math.floor(i/8)*23,occupied=(i%8+Math.floor(i/8))%2?a:1-a
   ring(x,y,8,C.grid,1.6)
   if(occupied>0)dot(x,y,8,'rgba(77,229,239,'+occupied+')')
   if(t<1&&i===Math.floor((t*3%1)*64))ring(x,y,10,C.orange,1.5)
  }
  const y=107
  txt(402,76,'⟨m⟩',C.dim,19)
  txt(645,76,fixed(m),C.cyan)
  box(390,y-11,272,22,C.panel)
  if(abs(m)>0)box(526+Math.min(0,272*m),y-11,272*abs(m),22,C.cyan,null,4)
  line(526,y-17,526,y+17,C.dim,1)
  txt(390,139,'−½',C.dim,16);txt(526,139,'0',C.dim,16);txt(662,139,'+½',C.dim,16)
  txt(409,176,'⟨m²⟩',C.dim,19)
  txt(645,176,'0.25',C.orange)
  box(390,199,272,22,C.orange)
  txt(390,240,'0',C.dim,16);txt(662,240,'¼',C.dim,16)
  read(p,'样本 A 占比  '+round(100*a)+'%','⟨m²⟩ = ¼')
 }
},
{
 name:'两个谱峰怎样变成一条宽峰',
 zh:['固定两条谱线的位置，先以很小的数值展宽画出两个峰。','增加洛伦兹展宽，两峰的尾部相互叠加。仪器或算法的分辨能力很重要。','最后只剩一个宽峰。没有改变内禀寿命，也能得到这种结果。'],
 en:['Start with two distinct spectral lines and a small numerical broadening.','Increasing the broadening makes the neighboring tails overlap and merge.','One broad peak appears even though the underlying lifetimes never changed.'],
 draw(p,t){
  const {txt,line,path,C}=p
  const eta=.002+.018*t**1.6,L=(x,w)=>eta/(PI*((x-w)**2+eta**2))
  const X=x=>72+(x-.94)*4800,Y=y=>221-y*1.48
  line(72,58,72,221,C.grid)
  line(72,221,648,221,C.dim)
  for(let s of [0,50,100]){
   line(72,Y(s),648,Y(s),C.grid,1,true);txt(57,Y(s),s,C.dim,16,'right')
  }
  for(let x of [.94,.97,1,1.03,1.06])txt(X(x),242,fixed(x),C.dim,16)
  txt(74,32,'谱强度随频率变化 · 教学单位',C.text,19,'left')
  txt(645,32,'中心间距  0.010',C.dim,18,'right')
  for(let w of [.995,1.005])line(X(w),62,X(w),221,C.dim,1,true)
  ;[[x=>.6*L(x,.995),C.cyan],[x=>.4*L(x,1.005),C.purple],[x=>.6*L(x,.995)+.4*L(x,1.005),C.orange]].forEach(([F,c],i)=>{
   path(seq(401,j=>{const x=.94+.12*j/400;return [X(x),Y(F(x))]}),c,i===2?3.5:2,i===2?null:c+'1a')
   txt(503,86+i*31,['谱线 A','谱线 B','叠加谱'][i],c,18,'left')
  })
  read(p,'半宽 η = '+fixed(eta,4),'单条线全宽  '+fixed(2*eta,4))
 }
},
{
 name:'损耗会让导引失去一个方向吗',
 zh:['从理想双模压缩态开始。两个方向的最优残差都低于见证阈值 1。','只在 B 端增加损耗。透过率降到一半时，B 对 A 的导引见证先失效。','另一方向还能通过一段时间。某个见证失效，并不能证明纠缠消失。'],
 en:['Initially, each oscillator helps predict its partner below the steering threshold.','Loss on side B first prevents that side from demonstrating steering.','The reverse direction still passes, and failed tests cannot rule out entanglement.'],
 draw(p,t){
  const {txt,line,C,box}=p
  const A=Math.cosh(1.2)/2,C0=Math.sinh(1.2)/2
  const B=e=>e*A+(1-e)/2,BA=e=>2*(A-e*C0*C0/B(e)),AB=e=>2*(B(e)-e*C0*C0/A),e=1-t
  split(p,'纯损耗模型 · 压缩参数 0.6','最优预测残差  D')
  ;[[BA,C.orange,'B → A'],[AB,C.cyan,'A → B']].forEach(([fn,color,label],j)=>{
   let y=104+95*j
   txt(42,y-26,label,color,20,'left')
   txt(298,y-26,fixed(fn(e),3),color,19,'right')
   box(42,y,256,22,C.panel);box(42,y,128*fn(e),22,color)
   line(170,y-4,170,y+26,C.text,1.5)
  })
  txt(170,246,'竖线  D = 1',C.dim,16)
  const {curve,X,Y,mark}=plot(p,0,1,0,2,'损耗  1 − η')
  line(X(0),Y(1),X(1),Y(1),C.dim,2,true)
  for(let [fn,c] of [[BA,C.orange],[AB,C.cyan]]){
   curve(x=>fn(1-x),c+'55');curve(x=>fn(1-x),c,t);mark(t,fn(e),c)
  }
  read(p,'B 端透过率  '+round(e*100)+'%',t<.5?'双向通过':t<1?'仅 A → B 通过':'两个方向均未通过')
 }
},
{
 name:'纠错轮数增加，风险如何积累',
 zh:['从论文中的距离七存储器出发。示例假设每一轮以相同概率独立翻转。','把码距增至九和十一，按固定抑制比外推。两条外推曲线不是实测结果。','即使单轮错误率很低，长时间运行也会积累风险。比较一千轮后的概率。'],
 en:['Start with the reported error rate and model independent flips each round.','Larger code distances here are projections using a fixed suppression factor.','Even small error rates accumulate into significant risk over a thousand rounds.'],
 draw(p,t){
  const {txt,box,line,C}=p
  const n=round(1000*t),colors=[C.orange,C.cyan,C.purple]
  split(p,'独立模型 · 至少一次错误','累计错误概率')
  const {curve,mark}=plot(p,0,1000,0,1,'轮数')
  for(let j=0;j<3;j++){
   const prob=.00143/2.14**j,F=x=>1-(1-prob)**x
   let y=90+65*j,c=colors[j],val=F(n)
   txt(35,y-19,'d='+ (7+j*2)+(j?'  外推':'  实测速率'),c,17,'left')
   txt(298,y-19,fixed(val*100,1)+'%',c,18,'right')
   box(35,y,264,14,C.panel)
   if(val>0)box(35,y,264*val,14,c,null,Math.min(6,132*val))
   curve(F,c+'45');curve(F,c,n);mark(n,val,c)
  }
  read(p,'轮数  '+n,'固定抑制比  Λ = 2.14')
 }
}
]
})();
