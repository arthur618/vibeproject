// 大学物理和量子力学。所有坐标和数值都从归一化播放时间重建，可逐帧拖动。
;(() => {
const {PI:pi,sin,cos,exp,sqrt,abs,hypot}=Math, tau=2*pi
const list=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const curve=(p,x,w,fn,c,width=3,n=160)=>p.path(list(n,u=>[x+w*u,fn(u)]),c,width)
function bead({dot,glow},x,y,c,r=6){
  glow(x,y,3.6*r,c)
  dot(x,y,r,c);dot(x-1,y-1,.35*r,'#fff')
}
function clock(p,x,y,r,phi,color){
  const {line,ring,C,arrow}=p
  ring(x,y,r,C.grid,1.5)
  for(let j=0;j<12;j++){
    const a=tau*j/12;line(x+(r-6)*cos(a),y+(r-6)*sin(a),x+r*cos(a),y+r*sin(a),C.dim,1)
  }
  const a=x+r*cos(phi),b=y-r*sin(phi)
  arrow(x,y,a,b,color,3);bead(p,a,b,color,5);p.dot(x,y,3,C.text)
}
function meter(p,x,y,w,u,c){
  p.box(x,y-7,w,14,p.C.grid,null,5)
  if(u>0)p.box(x,y-7,w*u,14,c,null,Math.min(5,w*u/2))
}
function axes(p,x,y,w,h){
  p.line(x,y,x+w,y,p.C.dim,1.5);p.line(x,y,x,y-h,p.C.dim,1.5)
  for(let j=1;j<=3;j++)p.line(x,y-j*h/3,x+w,y-j*h/3,p.C.grid,1,true)
}
function traceArea(p,x,w,y,fn,c,n=160){
  const pts=list(n,u=>[x+u*w,fn(u)])
  p.path([[x,y],...pts,[x+w,y]],'transparent',0,c+'22')
  p.path(pts,c,3)
}
const gaussian=z=>exp(-z*z/2)/sqrt(tau)
const sinc=z=>abs(z)<1e-9?1:sin(z)/z
// 固定模拟样本，按双缝强度拒绝采样，纵向坐标仅用于分开显示事件。
function makeScreen(){
  let seed=123
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const hits=[]
  while(hits.length<6000){
    const m=9.6*(rnd()-.5)
    if(rnd()*1.95<sinc(pi*m/5)**2*(1+.95*cos(tau*m)))hits.push([(m+4.8)/9.6,rnd()])
  }
  return hits
}
const sample=makeScreen()
window.filmsA=[
{
 name:'用十次往返测出重力加速度',
 zh:['摆球回到同一位置、运动方向也相同时，才走完一个周期。左边放大摆角，右边是六组独立模拟。','六组模拟记录都测十个周期。每个点除以十，再对六组取平均。','平均周期约为 2.006 秒。代入摆长和周期，注意周期在分母上还要平方。'],
 en:['One cycle ends when the pendulum returns with the same direction of motion.','Time ten swings per trial, then average the six simulated measurements.','Divide by the squared period to estimate the local gravitational acceleration.'],
 draw(p,t){
  const {C,line,path,txt,dot,box,phase}=p
  const x=162,y=62,r=172,a=.41*cos(tau*10*t)
  txt(x,32,'L = 1.000 m',C.text,20)
  line(x-49,y,x+49,y,C.dim,5);line(x,y,x,y+r,C.grid,2,true)
  path(list(70,u=>[x+r*sin(.82*u-.41),y+r*cos(.82*u-.41)]),C.grid,2)
  const bx=x+r*sin(a),by=y+r*cos(a)
  line(x,y,bx,by,C.cyan,3);dot(x,y,5,C.text);bead(p,bx,by,C.cyan,12)
  meter(p,52,271,220,t,C.cyan)
  txt(x,306,'完整往返  '+Math.floor(10*t)+' / 10',C.cyan,19)
  const data=[20.07,20.03,20.10,20.04,20.06,20.06],n=1+Math.floor(5*phase(t,.17,.72))
  const Y=s=>164-(s-20.02)*1030
  txt(486,31,'六组模拟计时  10T / s',C.dim)
  for(let i=0;i<6;i++){
    const xx=338+i*60,yy=Y(data[i])
    line(xx,76,xx,190,C.grid,1,true)
    if(i<n){txt(xx,yy+(data[i]<20.06?19:-19),data[i].toFixed(2),C.text,16);dot(xx,yy,6,C.blue)}
    txt(xx,207,i+1,C.dim,16)
  }
  const T=data.slice(0,n).reduce((a,b)=>a+b)/(10*n)
  line(308,Y(10*T),670,Y(10*T),C.orange+'b5',2,true)
  box(300,233,386,85,C.panel)
  txt(493,256,'平均周期  '+T.toFixed(4)+' s',C.orange,20)
  txt(493,293,'4π²L / T²  =  '+(4*pi*pi/T**2).toFixed(3)+' m/s²',C.text,21)
 }
},
{
 name:'沿势能曲线追踪弹簧小车',
 zh:['水平线表示固定的总能量。小车在右端释放，势能逐渐转化为动能。','经过平衡点时，势能最低、速度最大，动力学状态由曲线上下的能量差给出。','两端转向点满足势能等于总能量。更远处需要负动能，是经典禁区。'],
 en:['The cart starts at rest, converting spring energy into kinetic energy.','At equilibrium, potential energy reaches its minimum and speed reaches its maximum.','Beyond either turning point, motion would require negative kinetic energy.'],
 draw(p,t){
  const {C,txt,line,path,box,dot}=p
  const x=cos(3*pi*t),X=230+147*x,U=x*x,Y=231-147*U
  txt(230,31,'U = kx² / 2',C.blue,22)
  box(51,58,32,174,C.red+'18',null,0);box(377,58,32,174,C.red+'18',null,0)
  line(51,231,409,231,C.dim,1);line(230,61,230,238,C.grid,2,true)
  curve(p,70,320,u=>231-(320*u-160)**2/147,C.blue)
  line(51,84,409,84,C.orange,2,true)
  for(const z of [-1,1])dot(230+147*z,84,5,C.orange)
  line(X,84,X,Y,C.green,5);line(X,Y,X,232,C.cyan,1.5,true);bead(p,X,Y,C.cyan)
  txt(83,252,'−0.10 m',C.dim,17);txt(230,252,'0',C.dim,17);txt(377,252,'0.10 m',C.dim,17)
  line(41,304,420,304,C.dim,2);line(36,267,36,304,C.dim,6)
  path(list(24,(u,i)=>[36+(X-56)*u,285+(i===0||i===24?0:(i%2?7:-7))]),C.dim,2)
  box(X-20,272,40,24,C.cyan);dot(X-12,299,5,C.text);dot(X+12,299,5,C.text)
  txt(566,58,'总能量  0.100 J',C.orange,21)
  txt(462,123,'势能  '+(.1*U).toFixed(3)+' J',C.blue,20,'left')
  meter(p,462,153,211,U,C.blue)
  txt(462,198,'动能  '+(.1*(1-U)).toFixed(3)+' J',C.green,20,'left')
  meter(p,462,228,211,1-U,C.green)
  txt(566,286,'速率  '+abs(sin(3*pi*t)).toFixed(2)+' m/s',C.text,20)
 }
},
{
 name:'扫频寻找共振峰',
 zh:['固定驱动力的大小，逐步提高驱动角频率。亮点表示每个频率下的稳态振幅。','接近每秒 10 弧度时，小阻尼系统的响应迅速升高。两条曲线使用同一纵轴。','把阻尼系数加倍，峰值约减半，响应峰变宽。远离共振区，两者又逐渐接近。'],
 en:['Sweep the driving frequency while keeping the force amplitude constant.','Near resonance, the lightly damped oscillator develops a much larger amplitude.','Doubling the damping lowers and broadens the displacement response peak.'],
 draw(p,t){
  const {C,txt,line}=p
  const f=10+.72*(10*(2*t-1)**3+3*(2*t-1)), X=53+29*f
  const amp=(o,b)=>100/hypot(20-.2*o*o,b*o)
  txt(53,35,'稳态振幅 / mm',C.dim,19,'left')
  axes(p,53,257,580,195)
  for(let j=0;j<=3;j++)txt(35,257-j*65,18*j,C.dim,16)
  for(let j=0;j<=4;j++)txt(53+j*145,277,5*j,C.dim,16)
  line(X,257-amp(f,.2)*65/18,X,257,C.dim,1,true)
  for(const [b,c,j] of [[.2,C.cyan,0],[.4,C.purple,1]]){
   const a=amp(f,b)
   curve(p,53,580,u=>257-amp(20*u,b)*65/18,c,3,400)
   bead(p,X,257-a*65/18,c)
   const sx=74+395*j
   txt(sx,96,'b = '+b+' kg/s',c,18,'left')
   txt(sx,127,a.toFixed(1)+' mm',c,23,'left')
  }
  txt(353,310,'驱动角频率  ω = '+f.toFixed(2)+' rad/s',C.text,20)
 }
},
{
 name:'两束波如何相长与相消',
 zh:['两束等振幅波同相时，合振幅加倍。相对单束波，强度变成四倍。','转动紫色相量，两个相量首尾相接。橙色合相量的长度决定合波振幅。','相位差达到 180°，各时刻的两个振动恰好相反。此处的合波完全抵消。'],
 en:['Equal waves in phase double the amplitude and quadruple the intensity.','Add the two arrows tip to tail before squaring their resultant length.','At half a cycle of separation, the waves cancel at this point.'],
 draw(p,t){
  const {C,txt,line,arrow,ring,ease}=p
  const a=pi*ease((t-.09)/.83),X=159+80*cos(a),Y=190-80*sin(a)
  txt(151,37,'相位差  '+Math.round(a*180/pi)+'°',C.text,22)
  ring(159,190,80,C.grid,1)
  line(44,190,260,190,C.dim,1);line(159,92,159,278,C.dim,1)
  arrow(79,190,159,190,C.cyan,4);arrow(159,190,X,Y,C.purple,4)
  if(X>79.8)arrow(79,196,X,Y+6,C.orange,3)
  bead(p,X,Y,C.orange,5)
  for(const [baseline,c,fn] of [[80,C.cyan,q=>sin(q)],[153,C.purple,q=>sin(q+a)],[251,C.orange,q=>sin(q)+sin(q+a)]]){
    line(304,baseline,680,baseline,C.grid)
    curve(p,304,376,u=>baseline-26*fn(tau*(u*1.8-3*t)),c,3)
  }
  txt(152,303,'I / I₁ = '+(2+2*cos(a)).toFixed(2),C.orange,23)
  txt(493,28,'波 1、波 2 与合波',C.dim,18)
 }
},
{
 name:'把波包压窄，频谱会怎样',
 zh:['把波包分解成许多波数分量。初始波包很宽，所需的波数范围却很窄。','缩小位置标准差，频谱自动展开。两个面板都显示归一化的模平方。','高斯包络的位置宽度与波数宽度互为反比，标准差的乘积始终为二分之一。'],
 en:['A broad Gaussian wave packet contains a narrow range of wave numbers.','Narrowing the position distribution spreads the spectrum around its central wave number.','For this Gaussian, multiplying the two standard deviations always gives one half.'],
 draw(p,t){
  const {C,txt,line,box,ease}=p
  const s=2*4**(-ease(t)),q=.5/s
  for(const [x,a,r,c,label,axis] of [[43,s,5,C.cyan,'位置密度','x'],[387,q,2.5,C.purple,'波数密度','k − 5']]){
   txt(x+146,35,label,c,21);line(x,235,x+290,235,C.dim)
   const z=145*a/r
   box(x+145-z,62,2*z,173,c+'15',null,0)
   for(const sign of [-1,1])line(x+145+sign*z,62,x+145+sign*z,235,c,1,true)
   traceArea(p,x,290,235,u=>235-190*r/10*gaussian((2*u-1)*r/a)/a*2,c)
   txt(x,254,'−'+r,C.dim,16);txt(x+145,254,axis,C.dim,17);txt(x+290,254,r,C.dim,16)
  }
  txt(360,304,'σₓ = '+s.toFixed(3)+'      σₖ = '+q.toFixed(3)+'      σₓ σₖ = 0.500',C.text,21)
 }
},
{
 name:'第五级亮纹为何消失',
 zh:['固定双缝间距，观察屏上整数级次对应的条纹。橙线标出单缝衍射包络。','增大每条狭缝的宽度，衍射包络收窄。亮纹间距仍由双缝间距决定。','缝距恰为缝宽五倍时，包络的首个零点落在第五级，亮纹消失。'],
 en:['Bright fringes appear at integer orders beneath a diffraction envelope.','Wider slits narrow the envelope without changing the interference period.','When the separation equals five slit widths, the fifth order disappears.'],
 draw(p,t){
  const {g,C,txt,line,ease}=p
  const a=15+35*ease(t),env=m=>sinc(pi*m*a/250)**2,I=m=>env(m)*cos(pi*m)**2
  txt(52,32,'缝宽  '+a.toFixed(1)+' μm',C.cyan,20,'left')
  txt(670,32,'缝距  250 μm',C.dim,20,'right')
  for(let i=0;i<624;i++){
    g.fillStyle='rgba(98,226,255,'+I((i-312)/48)+')'
    g.fillRect(i+48,60,1,46)
  }
  line(48,256,672,256,C.dim,1)
  traceArea(p,48,624,256,u=>256-131*I(13*u-6.5),C.cyan,520)
  curve(p,48,624,u=>256-131*env(13*u-6.5),C.orange,2.5)
  for(let m=-6;m<=6;m++){
   txt(360+m*48,277,m,abs(m)===5?C.orange:C.dim,17)
   if(abs(m)===5){line(360+m*48,56,360+m*48,256,C.orange,1,true);bead(p,360+m*48,256-131*I(m),C.orange,4)}
  }
  txt(360,311,'第 5 级相对强度  '+(100*I(5)).toFixed(1)+'%',C.orange,20)
 }
},
{
 name:'在正交偏振片之间插入第三片',
 zh:['第一片给出水平偏振。若中间片也水平，末片只允许竖直分量通过，输出为零。','中间片转向 45° 时，先后两次投影各保留一半光强，末端得到四分之一。','继续转到 90°，第一道投影已挡住全部光。每一步都要相对上一步计算夹角。'],
 en:['Horizontal light cannot pass the final vertical polarizer on its own.','At forty five degrees, two successive projections each transmit half the incident power.','Turning further toward vertical blocks the light at the middle polarizer.'],
 draw(p,t){
  const {C,txt,line,ring,arrow}=p
  const a=pi*t/2,P=cos(a)**2
  for(const [x,label,theta,f,c] of [[122,'水平输入',0,1,C.cyan],[360,'中间片  '+Math.round(t*90)+'°',a,P,C.purple],[598,'竖直末片',pi/2,P*(1-P),C.orange]]){
    txt(x,44,label,c,20)
    ring(x,158,75,C.grid,3)
    const u=cos(theta),v=-sin(theta)
    line(x-u*72,158-v*72,x+u*72,158+v*72,C.dim,1.5,true)
    if(f>.0001)line(x-u*70*sqrt(f),158-v*70*sqrt(f),x+u*70*sqrt(f),158+v*70*sqrt(f),c,6)
    p.dot(x,158,4,C.text)
    meter(p,x-78,266,156,f,c)
    txt(x,302,(100*f).toFixed(1)+'%',C.text,21)
  }
  arrow(213,158,268,158,C.dim,2);arrow(452,158,506,158,C.dim,2)
 }
},
{
 name:'从热像仪到太阳的辐射峰',
 zh:['室温黑体的波长谱在约十微米处最强，落在红外区。横坐标采用对数刻度。','温度升高到灯丝量级，峰值向短波移动。图中每条谱都按自己的峰值归一。','到约 5800 开尔文时，峰值进入可见区。峰值波长与温度的乘积保持不变。'],
 en:['A room temperature blackbody peaks in the infrared near ten micrometers.','Heating shifts the peak left. Each spectrum is normalized to its own maximum.','Near solar temperatures the peak enters the visible range, following Wien’s law.'],
 draw(p,t){
  const {C,txt,line,box,g,phase}=p
  const T=t<.66?300*(2800/300)**phase(t,0,.66):2800*(5800/2800)**phase(t,.66,1)
  const peak=2897.772/T,X=l=>51+612*Math.log10(10*l)/3,F=(l0,l)=>Math.pow(l0/l,5)*Math.expm1(4.9651)/Math.expm1(4.9651*l0/l)
  txt(51,32,'T = '+Math.round(T)+' K',C.orange,21,'left')
  txt(666,32,'λ峰 = '+peak.toFixed(2)+' μm',C.cyan,21,'right')
  const grad=g.createLinearGradient(X(.38),0,X(.76),0)
  ;['#8150e23d','#488df43d','#49efac3d','#ffe7693d','#ff5c623d'].forEach((c,j)=>grad.addColorStop(j/4,c))
  box(X(.38),60,X(.76)-X(.38),186,grad,null,0)
  line(51,246,663,246,C.dim)
  for(const l of [.1,1,10,100]){line(X(l),236,X(l),252,C.dim);txt(X(l),267,l,C.dim,17)}
  curve(p,51,612,u=>246-172*F(2897.772/300,.1*10**(3*u)),C.grid,2)
  traceArea(p,51,612,246,u=>246-172*F(peak,.1*10**(3*u)),C.cyan)
  line(X(peak),74,X(peak),246,C.orange,1.5,true);bead(p,X(peak),74,C.orange)
  txt(360,306,'波长 / μm       λ峰 T ≈ 2898 μm·K',C.text,19)
 }
},
{
 name:'追踪光电子的发射阈值',
 zh:['红光照在逸出功为 2.30 eV 的模拟阴极上。单个光子的能量还不足以释放电子。','逐渐缩短波长。越过约 539 nm 的阈值，光子能量的剩余部分变成电子最大动能。','短波光对应更大的遏止电压。用频率作横坐标，直线斜率为 h/e。'],
 en:['These red photons lack enough energy to release electrons from this surface.','Shorter wavelengths cross the threshold, making some photon energy available for motion.','The stopping voltage then increases linearly with the incident light frequency.'],
 draw(p,t){
  const {C,txt,line,box,arrow,dot}=p
  const f=4.15+4.35*t,l=2997.92458/f,U=.41356677*f-2.30,f0=2.30/.41356677
  const c='hsl('+Math.min(274,Math.max(0,270*(720-l)/340))+',90%,68%)'
  txt(172,34,'λ = '+Math.round(l)+' nm',C.text,21)
  box(47,220,255,38,C.panel,C.grid,5);txt(175,239,'φ = 2.30 eV',C.text,19)
  const sourceX=56, sourceY=78
  curve(p,sourceX,107,u=>sourceY+140*u+7*sin(tau*(u*f-11*t)),c,3)
  const travel=t*9%1
  dot(sourceX+107*travel,sourceY+140*travel+7*sin(tau*(travel*f-11*t)),5,c)
  if(U>0){
   const speed=sqrt(U/1.22)
   arrow(168,215,168+99*speed,215-140*speed,C.orange,2)
   for(let j=0;j<3;j++){
    const q=((t-(f0-4.15)/4.35)*6+j/3)%1
    bead(p,168+99*q*speed,215-140*q*speed,C.orange,4)
   }
  }
  txt(175,289,U>0?'最大动能  '+U.toFixed(2)+' eV':'未超过阈值',C.orange,20)
  const X=v=>377+66*(v-4),Y=u=>242-132*u
  axes(p,377,242,306,190)
  txt(526,34,'遏止电压 / V',C.dim,19)
  line(X(f0),64,X(f0),242,C.orange,1,true)
  line(X(f0),242,X(8.5),Y(.41356677*8.5-2.30),C.cyan,3)
  for(let n=4;n<=8;n++)txt(X(n),262,n,C.dim,16)
  txt(529,301,'频率 / 10¹⁴ Hz',C.dim,18)
  if(U>0){line(X(f),Y(U),X(f),242,C.cyan,1,true);bead(p,X(f),Y(U),C.cyan)}
  else line(X(f),222,X(f),242,C.red,3)
  txt(390,97,U>0?U.toFixed(2)+' V':'无光电子',C.cyan,20,'left')
 }
},
{
 name:'从一个落点到六千次计数',
 zh:['每次探测只给出一个落点。这里按双缝模型逐个抽取横向位置，纵向散开仅为便于观察。','样本增加后，落点聚成一条条亮带。下方直方图统计同一批位置，纵轴随样本数缩放。','累计六千次后，频数轮廓接近光滑的概率模型。局部仍有随机起伏。'],
 en:['Each simulated electron leaves one mark at a randomly sampled horizontal position.','Repeated trials build bright bands. The histogram counts those same detector events.','After six thousand detections, random fluctuations remain around a clear interference pattern.'],
 draw(p,t){
  const {g,C,txt,box,line}=p
  const count=Math.round(1+5999*t**3),bins=new Uint16Array(120)
  txt(50,31,'模拟探测屏',C.text,19,'left');txt(670,31,'N = '+count,C.cyan,22,'right')
  box(48,58,624,93,'#050b16',C.grid,6)
  g.fillStyle='#84ddffaa'
  for(let j=0;j<count;j++){
   const [x,y]=sample[j];bins[Math.floor(120*x)]++
   g.fillRect(49+620*x,59+88*y,2.3,2.3)
  }
  const [x,y]=sample[count-1];bead(p,50+620*x,60+88*y,C.orange,4)
  const weight=u=>sinc(pi*9.6*(u-.5)/5)**2*(1+.95*cos(tau*9.6*(u-.5)))
  const expected=Array.from(bins,(_,i)=>weight((i+.5)/120))
  const norm=expected.reduce((a,b)=>a+b)
  const scale=92/Math.max(...bins,count*1.95/norm)
  line(48,266,672,266,C.grid)
  g.fillStyle='#3d99ef'
  bins.forEach((v,i)=>g.fillRect(48+5.2*i,266-scale*v,4.4,scale*v))
  curve(p,48,624,u=>266-count*weight(u)*scale/norm,C.orange,2.2,400)
  txt(50,293,'−240',C.dim,17,'left');txt(670,293,'240 μm',C.dim,17,'right')
  txt(277,300,'抽样频数',C.blue,17);txt(450,300,'模型期望',C.orange,17)
 }
},
{
 name:'像素读到的是曲线下面积',
 zh:['蓝线是归一化位置密度。中心像素很窄，即使正对峰顶，也只能接收部分粒子。','增大像素宽度，蓝色面积对应的概率增加。密度本身仍然保持原样。','宽度达到六个标准差时，这个像素覆盖了约 99.73% 的位置概率。'],
 en:['A narrow pixel captures little probability, even at the highest density.','Widening the detector increases the shaded area without changing the distribution.','A width of six standard deviations captures nearly all the probability.'],
 draw(p,t){
  const {C,txt,line,path}=p
  const w=.02+1.18*t, a=2.5*w
  const X=z=>360+81*z,Y=z=>230-418*gaussian(z)
  const pts=list(160,u=>-a+2*a*u)
  let integral=0
  for(let i=0;i<400;i++)integral+=gaussian(-a+2*a*(i+.5)/400)*(2*a/400)
  txt(50,32,'σ = 0.20 μm',C.dim,19,'left')
  txt(670,32,'像素宽度  '+w.toFixed(2)+' μm',C.text,20,'right')
  line(50,230,670,230,C.dim,1)
  path([[X(-a),230],...pts.map(z=>[X(z),Y(z)]),[X(a),230]],'transparent',0,C.cyan+'44')
  curve(p,52,616,u=>Y((u-.5)*616/81),C.cyan,3)
  for(const s of [-1,1])line(X(a*s),65,X(a*s),243,C.orange,2,true)
  for(let j=-3;j<=3;j++)txt(X(j),254,(j/5).toFixed(1),C.dim,17)
  meter(p,61,298,296,integral,C.cyan)
  txt(665,298,'区间概率  '+(integral*100).toFixed(2)+'%',C.orange,21,'right')
 }
},
{
 name:'换一组基底，看见相对相位',
 zh:['水平和竖直分量的模相等。转动竖直分量的相位，水平与竖直的测量概率依旧各半。','换到对角和反对角基底，两种测量结果的概率开始随相位重新分配。','相对相位为 π 时，两个分量在对角端口抵消，反对角端口概率为一。'],
 en:['Changing the relative phase leaves horizontal and vertical measurement probabilities unchanged.','Diagonal measurements reveal interference between these two components as the phase changes.','At opposite phases, the diagonal port goes dark and the other wins.'],
 draw(p,t){
  const {C,txt,line}=p,a=pi*t
  txt(165,41,'H 与 V 的复相量',C.text,20)
  clock(p,92,139,57,0,C.cyan);clock(p,242,139,57,a,C.purple)
  txt(92,222,'H',C.cyan,22);txt(242,222,'V',C.purple,22)
  txt(166,280,'相对相位  '+Math.round(180*t)+'°',C.text,20)
  line(333,42,333,298,C.grid)
  for(const [tag,y,f,c] of [['H',76,.5,C.cyan],['V',129,.5,C.purple],['D',219,(1+cos(a))/2,C.orange],['A',272,(1-cos(a))/2,C.green]]){
   txt(371,y,tag,c,21)
   meter(p,398,y,207,f,c);txt(688,y,f.toFixed(2),C.text,20,'right')
  }
  line(365,173,680,173,C.grid,1,true)
  txt(509,35,'测量概率',C.dim,18)
 }
},
{
 name:'位置密度相同，动量却不同',
 zh:['从最小不确定度的高斯态出发。蓝色位置密度在整个演示里都不改变。','加入二次相位，橙色实部弯曲。位置分布一样，动量分布却逐渐铺开。','当相位系数达到 2，宽度乘积超过下界。这里取 ℏ = 1。'],
 en:['Start with a Gaussian state that saturates the uncertainty bound.','A quadratic phase changes the real component and broadens the momentum distribution.','Position statistics stay fixed while the uncertainty product rises above its minimum.'],
 draw(p,t){
  const {C,txt,line}=p
  const b=2*t,s=hypot(.5,b)
  txt(186,38,'|ψ|² 与实部（示意）',C.text,19)
  txt(529,38,'动量概率密度',C.purple,19)
  line(42,189,331,189,C.dim,1.5)
  traceArea(p,42,289,189,u=>189-116*exp(-.5*(8*u-4)**2),C.cyan)
  curve(p,42,289,u=>189-90*cos(.5*b*(8*u-4)**2)*exp(-.25*(8*u-4)**2),C.orange,2.5)
  line(389,222,677,222,C.dim,1.5)
  curve(p,389,288,u=>222-180*gaussian((12*u-6)/.5)/.5,C.grid,2)
  traceArea(p,389,288,222,u=>222-180*gaussian((12*u-6)/s)/s,C.purple)
  txt(187,262,'相位  '+(.5*b).toFixed(2)+' x²',C.orange,19)
  txt(534,262,'Δp = '+s.toFixed(3),C.purple,19)
  txt(360,307,'Δx = 1       Δx Δp = '+s.toFixed(3)+' ≥ 0.500',C.text,21)
 }
},
{
 name:'两个能级怎样产生一个振荡周期',
 zh:['制备两个能量本征态的等权叠加。略去共同相位，只跟踪第二项的相对相位。','转过半圈时，两项在初态方向上抵消。此时返回概率为零，能量概率仍各占一半。','相位差再走半圈，态重新回到原来的方向。能级差越大，振荡周期越短。'],
 en:['Prepare an equal superposition and track only the relative phase.','Halfway through, the return probability vanishes although the energy probabilities remain unchanged.','One complete turn restores the original state. Larger energy gaps shorten the period.'],
 draw(p,t){
  const {C,txt,line}=p,R=u=>cos(pi*u)**2
  txt(154,35,'相对相位',C.dim,19)
  clock(p,154,157,82,-tau*t,C.cyan)
  line(154,157,236,157,C.orange,2,true)
  txt(154,274,'能级差  1 μeV',C.text,19)
  txt(154,303,'时间  '+(4.136*t).toFixed(2)+' ns',C.cyan,19)
  txt(482,35,'返回概率  '+R(t).toFixed(3),C.orange,21)
  axes(p,319,223,350,151)
  curve(p,319,350,u=>223-151*R(u),C.grid,3)
  if(t>0)curve(p,319,350*t,u=>223-151*R(t*u),C.orange,3)
  bead(p,319+350*t,223-151*R(t),C.orange)
  for(let j=0;j<3;j++)txt(319+175*j,247,['0','T/2','T'][j],C.dim,17)
  txt(490,293,'P(E₁) = P(E₂) = 0.50',C.text,20)
 }
},
{
 name:'势阱变窄，驻波与能级一起变',
 zh:['两端必须为零，所以只能容纳整数个半波。三条曲线依次对应一、二、三个半波。','缩小阱宽时，波形挤在更短的区间内，允许的动量尺度随之增加。','阱宽从两纳米减到一纳米，所有能量都升为四倍，仍按 1、4、9 排列。'],
 en:['Zero amplitude at both walls allows only whole numbers of half wavelengths.','Squeezing the well shortens each standing wave and raises its energy.','Halving the width quadruples every energy while preserving the squared integer ratios.'],
 draw(p,t){
  const {C,txt,line,box}=p
  const L=2-t,w=L*163,x=225-w/2
  txt(224,36,'电子势阱  L = '+L.toFixed(2)+' nm',C.text,20)
  txt(565,36,'能量 / eV',C.dim,19)
  box(x,65,w,227,C.panel,null,0)
  line(x,65,x,293,C.text,4);line(x+w,65,x+w,293,C.text,4)
  for(let j=1;j<=3;j++){
   const y=330-j*75,c=[C.cyan,C.purple,C.orange][j-1],E=.37603*j*j/L**2
   txt(x-23,y,j,c,18)
   line(x,y,x+w,y,C.grid,1)
   curve(p,x,w,u=>y-22*sqrt(2/L)*sin(j*pi*u),c)
   for(let k=0;k<=j;k++)p.dot(x+w*k/j,y,3.3,c)
   txt(446,y-16,'E'+['₁','₂','₃'][j-1]+' = '+E.toFixed(3),c,19,'left')
   meter(p,446,y+10,231,E/3.4,c)
  }
  txt(220,313,'各阶波函数',C.dim,17)
  txt(558,313,'能量比  1 : 4 : 9',C.text,19)
 }
},
{
 name:'势垒加厚，透射率怎样下降',
 zh:['电子能量为 1 eV，低于 5 eV 的矩形势垒。蓝色实部在势垒内含指数分量。','把势垒加厚，能量保持不变。右侧只有向前传播的透射波，振幅迅速减小。','橙色曲线给出透射率的常用对数。厚势垒区近似直线，对应指数衰减。'],
 en:['The electron energy lies below this rectangular barrier. Watch the wave inside.','A thicker barrier reduces transmitted amplitude without changing the electron energy.','Transmission looks nearly linear on a logarithmic scale because it decays exponentially.'],
 draw(p,t){
  const {C,txt,line,box}=p
  const a=.05+.55*t,k=sqrt(1/.038099821),q=2*k
  const T=w=>1/(1+25*Math.sinh(q*w)**2/16),amp=sqrt(T(a))
  // 取透射端为相位参考，匹配出口处 ψ 和 ψ′，再将实部沿入口延伸。
  const phi=5*tau*t,c=cos(phi),s=sin(phi)
  const H=d=>amp*(Math.cosh(q*d)*c+k/q*Math.sinh(q*d)*s)
  const Hp=d=>amp*(q*Math.sinh(q*d)*c+k*Math.cosh(q*d)*s)
  const wave=x=>x<0?H(-a)*cos(k*x)+Hp(-a)/k*sin(k*x):x<=a?H(x-a):amp*cos(k*(x-a)-phi)
  const x0=234,W=195*a
  txt(238,35,'实部  Re ψ   ·   E = 1 eV',C.cyan,20)
  box(x0,70,W,175,C.orange+'2f',C.orange,1)
  line(41,157,443,157,C.dim,1)
  curve(p,41,402,u=>157-40*wave((41+402*u-x0)/195),C.cyan,2.5,500)
  txt(235,277,'V₀ = 5 eV    a = '+a.toFixed(3)+' nm',C.orange,19)
  txt(579,35,'log₁₀ T',C.orange,20)
  const Y=x=>76-29*Math.log10(T(x))
  for(let j=0;j<=5;j++){
    line(498,76+29*j,678,76+29*j,C.grid,1);txt(480,76+29*j,-j,C.dim,16)
  }
  curve(p,498,180,u=>Y(.6*u),C.grid,3)
  curve(p,498,180*a/.6,u=>Y(a*u),C.orange,3)
  bead(p,498+180*a/.6,Y(a),C.orange,5)
  txt(498,245,'0',C.dim,16);txt(678,245,'0.6',C.dim,16)
  txt(583,276,'厚度 / nm',C.dim,18)
  txt(360,312,'T = '+T(a).toExponential(3),C.text,20)
 }
},
{
 name:'逐级读取量子谐振子的能量阶梯',
 zh:['抛物势的最低点取零，基态能量却有半个 ℏω。蓝色曲线表示对应波函数。','升高算符把态映到高一级。比较实波函数，第一激发态多出一个节点。','再升一级，节点数变为两个。相邻能级间距不变，每次都相差一个 ℏω。'],
 en:['The ground state sits half a quantum above the potential minimum.','The raising operator produces the next state with one extra node.','Raising once more adds another node and the same energy increment.'],
 draw(p,t){
  const {C,txt,line,arrow,phase}=p
  const n=Math.min(2,Math.floor(t*3)),u=t*3-n
  txt(239,32,'谐振势与能级',C.text,20)
  const X=q=>235+70*q,Y=e=>293-64*e
  line(47,293,423,293,C.grid);curve(p,46,378,v=>Y(.5*(5.4*v-2.7)**2),C.dim)
  for(let j=0;j<3;j++){
    const y=Y(j+.5)
    line(65,y,405,y,j===n?C.cyan:C.grid,1.5,true)
    txt(439,y,(j+.5).toFixed(1),j===n?C.cyan:C.dim,17)
  }
  // 定态波函数，沿每级能量参考线依次展开，不在不同能级之间插值。
  const f=q=>exp(-q*q/2)*[1,sqrt(2)*q,(2*q*q-1)/sqrt(2)][n]
  const q=-2.6+5.2*phase(u,0,.95)
  const h=z=>Y(n+.5)-34*f(z)
  curve(p,X(-2.6),364,v=>h(-2.6+5.2*v),C.blue+'70',2)
  if(u>0)curve(p,X(-2.6),X(q)-X(-2.6),v=>h(-2.6+(q+2.6)*v),C.cyan)
  bead(p,X(q),h(q),C.cyan,4)
  for(let z of [[],[0],[-1/sqrt(2),1/sqrt(2)]][n])p.ring(X(z),Y(n+.5),5,C.orange,2.5)
  if(n>0)arrow(390,Y(n-.5)-6,390,Y(n+.5)+6,C.orange,2)
  txt(574,78,'n = '+n,C.cyan,27)
  txt(574,138,'E = '+(n+.5).toFixed(1)+' ℏω',C.text,22)
  txt(574,199,'节点数  '+n,C.orange,21)
  txt(574,256,'ΔE = ℏω',C.dim,21)
  txt(235,314,'位置  x / ℓ',C.dim,17)
 }
},
{
 name:'球面上的两个极冠能收集多少概率',
 zh:['从两个极点向赤道扩大收集区域。两个极冠的面积给出各向均匀的 s 态概率。','p 轨道沿两极方向的概率密度较大。积分时要把角向密度乘上球面面积元。','半顶角达到 60°，两极冠覆盖一半球面，却收集到 pᶻ 态的八分之七。'],
 en:['Expand two caps from the poles of a sphere toward the equator.','The p orbital favors the poles. Weight each region by its solid angle.','At sixty degrees, half the sphere captures seven eighths of this distribution.'],
 draw(p,t){
  const {g,C,txt,line,ring}=p,a=pi*(.04+.96*t)/3,c=cos(a)
  const x=177,y=166,r=114
  ring(x,y,r,C.dim,1.5)
  g.save();g.beginPath();g.arc(x,y,r,0,tau);g.clip()
  for(let j=-1;j<=1;j+=2){
    const h=y+j*c*r
    g.fillStyle=C.cyan+'45';g.fillRect(x-r,h,2*r,j*r*(1-c))
    line(x-r,h,x+r,h,C.cyan,2.5)
    line(x,y,x+j*r*sin(a),h,C.orange,2)
    line(x,y,x-j*r*sin(a),h,C.orange,2)
  }
  for(let j=1;j<8;j++){
   g.strokeStyle=C.dim+'60';g.lineWidth=1
   g.beginPath();g.ellipse(x,y,j*r/8,r,0,0,tau);g.stroke()
  }
  line(x-r,y,x+r,y,C.grid,1,true);line(x,y-r,x,y+r,C.dim,1,true)
  g.restore()
  txt(x,32,'两极冠 · 球面侧视',C.text,18)
  txt(x,310,'半顶角  '+(a*180/pi).toFixed(1)+'°',C.orange,20)
  for(const [y0,label,v,c0] of [[78,'s 态     1 − cos θ',1-c,C.blue],[201,'pᶻ 态   1 − cos³θ',1-c**3,C.cyan]]){
   txt(368,y0,label,c0,19,'left')
   meter(p,368,y0+35,298,v,c0)
   txt(666,y0+71,(v*100).toFixed(2)+'%',C.text,22,'right')
  }
 }
},
{
 name:'巴耳末系的三条可见谱线',
 zh:['氢原子从第三能级跃迁到第二能级，放出真空波长约 656 nm 的红光。','若从第四能级出发，释放的能量更大。蓝绿色光子的波长也更短。','第五能级到第二能级产生紫色谱线。三次跃迁的终态相同，初态不同。'],
 en:['A transition from level three to level two emits a red photon.','Starting at level four releases more energy, producing a shorter wavelength.','Starting at level five produces violet light with the same final state.'],
 draw(p,t){
  const {C,txt,line,box,arrow,phase}=p
  const n=3+Math.min(2,Math.floor(t*3)),u=3*t-(n-3)
  const lam=j=>1e9/(10967758*(.25-1/j**2))
  const ys=[0,0,238,155,102,62]
  const X=w=>345+(w-380)*1.04
  const color=['#ff7575','#53d8ff','#b096ff']
  txt(162,29,'能级示意 · 未按比例',C.dim,17)
  for(let j=2;j<=5;j++){
   line(92,ys[j],294,ys[j],j===2||j===n?C.text:C.grid,2)
   txt(59,ys[j],'n='+j,C.dim,18)
  }
  box(330,150,360,81,'#040917',C.grid,5)
  for(let j=3;j<=n;j++){
   const x=125+(j-3)*64,c=color[j-3],q=j===n?phase(u,0,.47):1
   if(q>.1)arrow(x,ys[j]+4,x,ys[j]+q*(ys[2]-ys[j]-4),c,3)
   const v=j===n?phase(u,.47,.96):1
   const xx=X(lam(j))
   if(v>0)line(xx,190-37*v,xx,190+37*v,c,4)
  }
  const c=color[n-3],L=lam(n)
  curve(p,348,324,v=>95+13*sin(tau*(v*3400/L-3*u)),c,2.8)
  txt(512,42,'λ = '+L.toFixed(2)+' nm',c,23)
  for(let w of [400,500,600,700])txt(X(w),254,w,C.dim,16)
  txt(512,296,'真空波长 / nm',C.dim,18)
  txt(165,293,'ΔE = '+(1239.842/L).toFixed(3)+' eV',C.text,20)
 }
},
{
 name:'旋转自旋分析器，比较两个出口',
 zh:['输入沿 z 正向制备的银原子。分析器同向时，原子都从正端口离开。','把分析方向转到与 z 垂直。正负端口等概率，单次探测仍只记录其中一个。','转到相反方向，正端口概率降至零。这里转动的是测量轴，两条路径仅作示意。'],
 en:['With aligned axes, every prepared atom leaves through the positive output.','Perpendicular axes give equal probabilities, yet each atom triggers just one detector.','Reverse the measurement axis and only the negative detector will register atoms.'],
 draw(p,t){
  const {C,txt,line,box,arrow,ring}=p,a=pi*(.5-.5*cos(pi*t)),P=cos(a/2)**2
  txt(124,43,'制备  |+z⟩',C.text,20)
  txt(350,43,'θ = '+Math.round(180*t)+'°',C.orange,21)
  line(47,157,242,157,C.grid,5)
  box(242,73,216,168,C.panel,C.grid,12)
  ring(350,157,66,C.grid,1.5)
  line(350,85,350,229,C.dim,1,true)
  arrow(350,157,350+62*sin(a),157-62*cos(a),C.orange,4)
  txt(668,43,'P(+)',C.cyan,18,'right')
  txt(668,267,'P(−)',C.purple,18,'right')
  for(let i=0;i<6;i++){
    const x=54+177*((5*t+i/6)%1)
    bead(p,x,157,C.text,3)
  }
  for(const [sign,prob,c] of [[-1,P,C.cyan],[1,1-P,C.purple]]){
    const Y=u=>157+sign*67*u**2
    curve(p,456,142,Y,C.grid,4)
    if(prob>.001)curve(p,456,142,Y,c,1+5*prob)
    for(let i=0;i<Math.round(6*prob);i++){
     const u=(5*t+i/Math.round(6*prob))%1
     bead(p,456+142*u,Y(u),c,4)
    }
    box(597,Y(1)-21,7,42,C.grid)
    txt(655,Y(1),(prob*100).toFixed(1)+'%',c,20)
  }
  txt(356,289,'P(+) = cos²(θ/2)      ·      P(−) = sin²(θ/2)',C.text,21)
 }
}
]
})();
