const {sin,cos,exp,sqrt,PI:π}=Math
const rad=t=>t*π/180, sinc=x=>Math.abs(x)<1e-8?1:sin(x)/x
const fmt=x=>Math.abs(x)<1e-12?'0':Math.abs(x)>=1e4||Math.abs(x)<.001?x.toExponential(2):+x.toPrecision(4)+''
const curves=['#4daaff','#b28cff','#ffb45f']
function plot(xlabel,ylabel,left,right,min,max,series,markers=[],dashes=[]){
 const X=x=>75+500*(x-left)/(right-left),Y=y=>265-225*(y-min)/(max-min)
 let s='<svg viewBox="0 0 600 325" role="img" aria-label="'+ylabel+' 随 '+xlabel+' 的变化"><g fill="currentColor" font-size="14">'
 for(let i=0;i<=4;i++){
 let y=min+(max-min)*i/4
 s+='<path stroke="var(--line)" d="M75 '+Y(y)+'h500"/><text text-anchor="end" x="67" y="'+(Y(y)+5)+'">'+fmt(y)+'</text>'
 }
 for(let i=0;i<=5;i++){
 let x=left+(right-left)*i/5
 s+='<path stroke="var(--line)" d="M'+X(x)+' 40V265"/><text text-anchor="middle" x="'+X(x)+'" y="287">'+fmt(x)+'</text>'
 }
 s+='<text x="76" y="21">'+ylabel+'</text><text x="325" y="316" text-anchor="middle">'+xlabel+'</text></g>'
 for(let d of dashes)if(d>=left&&d<=right)s+='<path d="M'+X(d)+' 40V265" stroke="currentColor" stroke-dasharray="4 5" opacity=".5"/>'
 series.forEach(([name,fn],j)=>{
 let path=''
 for(let i=0;i<=800;i++){
 let x=left+(right-left)*i/800, y=fn(x)
 path+=(i?'L':'M')+X(x).toFixed(2)+' '+Y(Math.max(min,Math.min(max,y))).toFixed(2)
 }
 s+='<path fill="none" stroke="'+curves[j]+'" stroke-width="2.5" d="'+path+'"/>'
 })
 markers.forEach(([x,y])=>{if(x>=left&&x<=right&&y>=min&&y<=max)s+='<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="5" stroke="white" fill="#ff9349"/>'})
 return s+'</svg><div class="legend">'+series.map(([n],j)=>'<span><i style="background:'+curves[j]+'"></i>'+n+'</span>').join('')+'</div>'
}
const experiments=[
{title:'双缝干涉',ids:[3,5,9],intro:'在远场屏幕上观察两条等宽狭缝的条纹。拉大缝距时，亮纹会变密还是变疏？',controls:[['波长','nm',380,760,10,550],['缝距','mm',.1,.5,.01,.25],['单缝宽','mm',.02,.09,.01,.05],['屏距','m',1,4,.1,2]],
 run([l,d,b,L]){
 let step=l*L/(d*1000),zero=l*L/(b*1000),env=x=>sinc(π*x/zero)**2,I=x=>env(x)*cos(π*x/step)**2
 let range=3.5*step
 let strip=Array.from({length:500},(_,i)=>'<rect x="'+i+'" width="1.2" height="40" opacity="'+I(range*(2*i/500-1))+'"/>').join('')
 return [`干涉项周期 ${fmt(step)} mm　包络首零点 ±${fmt(zero)} mm`, '<svg viewBox="0 0 600 46"><g transform="translate(75,3)"><rect width="500" height="40" fill="#020812"/><g fill="hsl('+Math.max(0,260-(l-380)*.77)+',100%,68%)">'+strip+'</g></g></svg>'+plot('屏幕位置 / mm','相对光强',-range,range,0,1,[['双缝光强',I],['单缝包络',env]])]
 },tip:'按理想夫琅禾费模型计算。大缝距与短屏距组合在自由空间可能尚未进入远场。在小角度近似下，I/I₀ = sinc²(πbx/λL) cos²(πdx/λL)。横轴自动缩放以显示七个周期，注意读刻度。屏幕颜色仅为示意。若 d/b 是整数，第 d/b 级干涉亮纹正好缺失。'},
{title:'受迫共振',ids:[1,2,16],intro:'扫过驱动频率，观察稳态位移响应。阻尼增大时，共振峰会怎样移动？',controls:[['固有频率','Hz',2,20,1,10],['阻尼比','',.03,.9,.01,.12],['驱动频率','Hz',0,30,.5,9]],
 run([f,z,t]){
 const A=x=>1/Math.hypot(1-(x/f)**2,2*z*x/f),peak=f*sqrt(Math.max(0,1-2*z*z))
 return ['放大倍数 '+fmt(A(t))+'　峰值频率 '+fmt(peak)+' Hz',plot('驱动频率 / Hz','位移 ÷ 静位移',0,30,0,1.12*A(peak),[['稳态响应',A]],[[t,A(t)]],[f,t])]
 },tip:'令 r=f/f₀，放大倍数为 1/√[(1−r²)²+(2ζr)²]。橙点是驱动频率，虚线同时标注固有频率。当阻尼比达到 1/√2 时，位移曲线不再有非零频率的峰。'},
{title:'偏振片',ids:[6],intro:'把第三块偏振片插在两块正交偏振片之间。是否能让原本消失的光重新出现？默认末片为 90°，可以调节角度比较非正交情形。',controls:[['中间片角度','°',0,90,1,45],['末片角度','°',0,180,1,90]],
 run([a,b]){
 const P=x=>cos(rad(x))**2*cos(rad(b-x))**2,C=cos(rad(b))**2
 return ['插入后 '+fmt(100*P(a))+'%　未插入 '+fmt(100*C)+'%',plot('中间片角度 / °','相对透射率',0,90,0,1,[['三片',P],['两片',()=>C]],[[a,P(a)]])]
 },tip:'将第一块之后的强度归一为 1。每次通过理想偏振片，强度乘以相邻方向夹角的余弦平方。若第一块之前为非偏振光，按原始入射强度计还要乘 1/2。'},
{title:'黑体辐射',ids:[7,32],intro:'比较灯丝与太阳表面温度对应的理想黑体谱。观察峰值波长和总辐射功率的变化。',controls:[['温度','K',1000,10000,100,5800]],
 run([t]){
 let peak=2897772/t,B=x=>(peak/x)**5*Math.expm1(14387769/(peak*t))/Math.expm1(14387769/(x*t))
 return ['峰值 '+fmt(peak)+' nm　辐出度 '+fmt(5.670374419e-8*t**4)+' W/m²',plot('波长 / nm','归一化光谱辐亮度',100,Math.max(1600,peak*2.5),0,1.1,[['普朗克分布',B]],[[peak,1]],[380,760])]
 },tip:'波长谱峰值满足 λₘₐₓT ≈ 2.898×10⁶ nm·K，曲线按自身峰值归一。两条虚线近似标出可见区。真实物体还受发射率影响。频率谱与波长谱的峰不能简单互取倒数。'},
{title:'光电效应',ids:[8,25],intro:'用单色光照射理想金属，考察最大光电子动能与频率的关系。',controls:[['逸出功','eV',1.5,5.5,.1,2.3],['波长','nm',180,900,5,450]],
 run([w,l]){
 let f=2997.92458/l,K=x=>Math.max(0,.41356677*x-w)
 return ['阈值波长 '+fmt(1239.842/w)+' nm　'+(K(f)>0?'遏止电压 '+fmt(K(f))+' V':'未超过阈值'),plot('频率 / 10¹⁴ Hz','最大动能 / eV',0,18,0,6.2,[['可用动能',K]],[[f,K(f)]],[w/.41356677])]
 },tip:'单光子模型给出 Kₘₐₓ = hf−φ，遏止电压满足 eU = Kₘₐₓ。低于阈值的横线只表示无可用动能，此时没有光电子可供测量。增大光强不能改变单个光子的能量。'},
{title:'高斯波包',ids:[4,10,12,33],intro:'比较自由电子在初始时刻与一段时间后的概率密度。减小初始宽度，波包会扩散得更快吗？',controls:[['初始标准差','nm',.2,3,.1,1],['演化时间','fs',0,100,1,20]],
 run([s,t]){
 let b=s*Math.hypot(1,.05788382*t/s**2),P=(x,a)=>exp(-.5*(x/a)**2)/(sqrt(2*π)*a)
 return ['位置标准差 '+fmt(b)+' nm　初始 Δk = '+fmt(.5/s)+' nm⁻¹',plot('相对波包中心 / nm','概率密度 / nm⁻¹',-4*b,4*b,0,P(0,s)*1.05,[['初始',x=>P(x,s)],['演化后',x=>P(x,b)]])]
 },tip:'无初始位置动量关联的最小不确定度高斯态满足 σ(t)²=σ₀²+(ℏt/2mσ₀)²。这里跟随波包中心移动，忽略外势和相对论修正。对两条曲线积分均约为 1。'},
{title:'势阱与叠加',ids:[11,14,20,21,26,29,37],intro:'在无限深势阱中混合前两个能量本征态。拖动相对相位，检查能量分布是否改变。',controls:[['阱宽','nm',.5,5,.1,2],['基态概率','%',0,100,1,50],['相对相位','°',0,360,5,0]],
 run([L,p,a]){
 p/=100
 let P=x=>{let u=sqrt(p)*sin(π*x/L),v=sqrt(1-p)*sin(2*π*x/L);return 2/L*(u*u+v*v+2*u*v*cos(rad(a)))}
 return ['电子平均能量 '+fmt(.37603016*(4-3*p)/L**2)+' eV',plot('位置 / nm','概率密度 / nm⁻¹',0,L,0,4/L,[['相干叠加',P],['同权重混合态',x=>2/L*(p*sin(π*x/L)**2+(1-p)*sin(2*π*x/L)**2)]])]
 },tip:'叠加态为 √p ψ₁ + eⁱᵅ√(1−p) ψ₂。交叉项使位置密度依赖相位，平均能量 pE₁+(1−p)E₂ 不变。比较 0° 和 180°，再看 90° 时两种密度是否可区分。'},
{title:'量子隧穿',ids:[15,28],intro:'当电子能量低于矩形势垒时，估算厚度改变 0.1 nm 对透射率的影响。',controls:[['势垒高度','eV',3,8,.1,5],['电子能量','eV',.1,2.9,.1,1],['厚度','nm',.05,1.5,.01,.5]],
 run([V,E,a]){
 let k=5.123167*sqrt(V-E),T=x=>1/(1+V*V*Math.sinh(k*x)**2/(4*E*(V-E)))
 return ['透射率 '+fmt(T(a))+'　加厚 0.1 nm 后剩 '+fmt(100*T(a+.1)/T(a))+'%',plot('厚度 / nm','log₁₀ T',0,1.5,-20,0,[['矩形势垒精确值',x=>Math.log10(T(x))],['仅保留指数项',x=>-2*k*x/Math.LN10]],[[a,Math.log10(T(a))]])]
 },tip:'κ = √[2m(V−E)]/ℏ。势垒两侧势能相同且粒子质量不变时，T⁻¹=1+V²sinh²(κa)/[4E(V−E)]。指数近似丢掉了前因子，尤其在薄势垒下要小心。'},
{title:'自旋测量',ids:[19,35],intro:'把沿 z 正向制备的自旋 1/2 粒子送入倾斜的分析器。选择重复次数，比较理论概率和随机测量。',controls:[['方向夹角','°',0,180,1,90],['测量次数','次',10,2000,10,100]],
 run([a,n]){
 let P=x=>cos(rad(x/2))**2,h=0
 for(let i=0;i<n;i++)if(Math.random()<P(a))h++
 return ['测得正向 '+h+' / '+n+'　理论 '+fmt(100*P(a))+'%',plot('分析方向 / °','测得正向的概率',0,180,0,1,[['玻恩概率',P]],[[a,h/n]])]
 },tip:'橙色点为一批独立制备的模拟频率。每次测量只有两个输出。理论值 p=cos²(θ/2)，频率的标准差为 √[p(1−p)/N]。对比偏振片的 cos²θ，留意半角。'},
{title:'拉比振荡',ids:[22,24,27,31,36,39],intro:'调节驱动与二能级跃迁间的失谐，寻找把系统从基态翻转到激发态的最短脉冲。',controls:[['共振拉比频率','MHz',.5,4,.1,1],['失谐','MHz',-4,4,.1,0],['脉冲时长','μs',0,2,.01,.5]],
 run([f,d,t]){
 const g=Math.hypot(f,d),P=x=>(f/g*sin(π*g*x))**2
 return ['激发概率 '+fmt(P(t)*100)+'%　首峰 '+fmt(.5/g)+' μs',plot('时间 / μs','激发概率',0,2,0,1,[['实际失谐',P],['共振参考',x=>sin(π*f*x)**2]],[[t,P(t)]])]
 },tip:'旋波近似下有效频率 g=√(f²+δ²)，激发概率为 (f/g)² sin²(πgt)。这里频率用每秒周期数表示，忽略耗散。失谐增大时峰来得更早，峰值却更低。'},
{title:'贝尔关联',ids:[30,23,34,38],intro:'在单态与完全混合态的混合模型中，检验 CHSH 组合是否超过局域隐变量上限。',controls:[['单态权重','%',0,100,1,90],['分析方向 θ','°',0,90,1,45]],
 run([v,a]){
 const S=x=>Math.abs(v/100*(3*cos(rad(x))-cos(rad(3*x))))
 return ['|S| = '+fmt(S(a))+(S(a)>2+1e-9?'　超过局域界':'　未超过局域界'),plot('角度 θ / °','|S|',0,90,0,3,[['理论值',S],['局域界',()=>2]],[[a,S(a)]])]
 },tip:'两侧自旋方向分别为 (0,2θ) 与 (θ,−θ)，关联 E=−v cos(a−b)。理想情况下 θ=45° 给出 2√2。未违反这组不等式不能证明没有纠缠；真实实验还需处理统计不确定度、探测与设置选择。'}
]
experiments.push({title:"波包散射",ids:[13,15]})
experiments.push({title:"原子轨道",ids:[17,18]})
function labs(i){
 if(!experiments[i])i=0
 const e=experiments[i]
 const top=`<div class="wrap page">${heading('交互实验室','先写下预测，再调整参数。图中的数值由物理模型实时计算。')}<div class="tabs">${experiments.map((x,j)=>`<a class="${i===j?'selected':''}" href="#labs/${j}">${x.title}</a>`).join('')}</div><div class="box"><h3>${pad(i+1)}　${e.title}</h3>`
 if(i>=11){
 main.innerHTML=top+'<div id="'+(i===11?'packet':'orbiter')+'"></div></div></div>'
 return i===11?packetLab():orbitLab()
 }
 main.innerHTML=top+`<p>${e.intro}</p><div class="lab"><div>${e.controls.map(([l,u,min,max,step,val])=>`<label>${l} <b></b><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`).join('')}<button class="secondary" id="reset">重置</button> <button class="primary" id="log">记录读数</button>${i===8?'<button class="secondary" id="again">再测一次</button>':''}</div><div id="chart"></div></div><p>${e.tip}</p><div id="logbook"></div><div class="actions"><a class="ref" href="#lesson/${e.ids[0]}">阅读相关课程 ${I('arrow')}</a><a class="ref" href="#project">案例工坊 ${I('arrow')}</a></div></div></div>`
 const els=[...document.querySelectorAll('.lab input')]
 const logs=(db.labs??={})[i]??=[]
 let reading=''
 function update(){
 let [value,html]=e.run(els.map((el,j)=>{el.previousElementSibling.textContent=el.value+' '+e.controls[j][1];return +el.value}))
 $('#chart').innerHTML=html+'<strong>'+value+'</strong>'
 reading=els.map(el=>el.parentNode.innerText.trim()).join(' · ')+' → '+value
 }
 function show(){ $('#logbook').innerHTML=logs.length?'<h4>实验记录　<button id="clearLog">清空</button></h4>'+logs.map(x=>'<p>'+esc(x)+'</p>').join(''):''
 if(logs.length)$('#clearLog').onclick=()=>{logs.length=0;persistProgress();show()}}
 els.forEach(el=>el.oninput=update)
 $('#reset').onclick=()=>{els.forEach((el,j)=>el.value=e.controls[j][5]);update()}
 if($('#again'))$('#again').onclick=update
 $('#log').onclick=()=>{logs.unshift(reading);persistProgress();show()}
 update();show()
}
