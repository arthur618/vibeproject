;(()=>{
const frames=[]
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const {sin,cos,PI,exp,sqrt,round,abs,log,min,max}=Math
function scene(i,fn){
 frames[i-21]=(p,t)=>{
  const {g,C,box,txt,dot,glow,ring,phase,line,lerp,ease,arrow}=p
  const f=(a,b)=>phase(t,a,b),s=(a,b)=>ease(f(a,b))
  function label(x,y,w,h,str,c=C.blue,size=19,hot=true){
   box(x-w/2,y-h/2,w,h,hot?c+'20':C.panel,hot?c:C.grid,7)
   txt(x,y,str,hot?c:C.dim,size)
  }
  function peb(x,y,color=C.cyan,r=5){glow(x,y,r*3.6,color);dot(x,y,r,color)}
  function pulse(x,y,u,v,z,c=C.cyan){
   line(x,y,u,v,C.grid)
   if(z>0&&z<1)peb(lerp(x,u,z),lerp(y,v,z),c)
  }
  function grid(x,y,w,n,m,fn,c=C.blue,gap=3){
   for(let r=0;r<n;r++)for(let k=0;k<m;k++){
    let [a,col=c,value]=fn(r,k)
    const X=x+k*w,Y=y+r*w
    box(X,Y,w-gap,w-gap,C.panel,null,4)
    g.save();g.globalAlpha*=max(0,min(1,a));box(X,Y,w-gap,w-gap,col,null,4);g.restore()
    if(value!=null)txt(X+(w-gap)/2,Y+(w-gap)/2,value,C.text,16)
   }
  }
  function foot(str,c=C.cyan){line(26,272,694,272,C.grid,1);txt(360,304,str,c,20)}
  fn({...p,t,f,s,label,peb,pulse,grid,foot})
 }
}
// 21. A scalar rank-one correction, with signed entries.
scene(21,({C,t,s,f,grid,txt,foot})=>{
 let v=[.8,-.6,.3,.9,-.5],u=[.6,.3,-.9,.5,-.4],W=(r,c)=>.28+.23*sin(r*2+c*5)
 let signed=x=>[abs(x)*.86,x>0?C.cyan:C.orange]
 txt(108,45,'冻结 W',C.blue,21)
 grid(32,84,31,5,5,(r,k)=>[W(r,k)*(.7+.3*s((r*5+k)/100,(r*5+k)/100+.08))])
 txt(210,161,'+',C.dim,27)
 grid(245,84,31,5,1,r=>signed(v[r]*(.2+.8*s(.27+r*.025,.4+r*.025))))
 grid(292,146,31,1,5,(r,k)=>signed(u[k]*(.2+.8*s(.35+k*.025,.47+k*.025))))
 txt(343,45,'B  ×  A',C.cyan,21);txt(283,161,'×',C.dim,17)
 txt(478,161,'=',C.dim,27)
 grid(520,84,31,5,5,(r,k)=>{
 let d=v[r]*u[k],q=s(.6+(r*5+k)*.012,.72+(r*5+k)*.012)
 return q===0?[.45*abs(d)*s(.42,.6),d>0?C.cyan:C.orange]:[abs(W(r,k)+.52*q*d),W(r,k)+.52*q*d<0?C.orange:C.blue]
 })
 txt(596,45,t<.6?'ΔW':'W + α ΔW',C.text,21)
 foot(t<1/3?'5 × 5 基座矩阵    ·    25 个冻结参数':t<2/3?'5 × 1 与 1 × 5    ·    只训练 10 个参数':'ΔW = BA    ·    中间维度 1，更新秩为 1')
})
// 22. A loss mask acts on targets, not on the input context.
scene(22,({C,t,s,f,txt,foot,label,arrow})=>{
 let tokens=['用户','天','气','？','助手','晴','天','结束']
 let x=j=>66+j*84
 txt(26,32,'对话序列',C.dim,18,'left')
 tokens.forEach((a,j)=>{
  let y=82-10*sin(PI*f(j*.03,j*.03+.08))
  label(x(j),y,72,42,a,j<5?C.blue:C.green,19,j*.035<=t)
  if(j>0&&t>.30){
   let b=s(.3+.017*j,.5+.017*j),focus=t<.64||j>=5
   arrow(x(j),111,x(j)-b*84,111+46*b,focus?C.purple:C.grid)
   if(b>.05)label(x(j)-b*84,183,72,42,focus?a:'忽略',j>=5?C.green:C.blue,17,focus)
   if(j>=5&&t>.63)txt(x(j-1),236,((.95-.12*(j-5))*s(.63+j*.017,.74+j*.03)).toFixed(2),C.green,19)
  }
 })
 if(t<.3)txt(360,184,'问题与回答都进入因果上下文',C.blue,22)
 foot(t<1/3?'输入全部可见历史':t<2/3?'位置 i 的输出   →   位置 i + 1 的标签':'损失 = 参与监督的三项之和 ÷ 3')
})
// 23. The pairwise margin is compared to a fixed reference.
scene(23,({C,t,s,txt,line,box,foot,peb,path})=>{
 let m=s(.28,.98),d=.6+2*m,loss=x=>Math.log1p(exp(-x))
 txt(190,38,'相对参考的对数概率变化',C.text,19)
 txt(546,38,'配对损失  ·  β = 1',C.text,19)
 line(184,76,184,212,C.dim,1,true)
 for(let j=0;j<2;j++){
 let y=102+78*j,color=j?C.purple:C.blue,a=(j?-.2-.8*m:.4+1.2*m)
 txt(22,y,j?'未选':'偏好',color,18,'left')
 let w=70*a*s(0,.35)
 box(184+min(0,w),y-14,abs(w),28,color,null,4)
 txt(184+w+(j?-7:8),y,(a*s(0,.35)).toFixed(2),C.text,17,j?'right':'left')
 }
 line(396,221,680,221);line(396,65,396,221)
 let X=z=>396+z*91,Y=z=>221-z*204
 path(series(90,j=>[X(j/30),Y(loss(j/30))]),C.cyan,3)
 if(t>.25)peb(X(d),Y(loss(d)),C.orange,7)
 txt(545,247,'优势差  →',C.dim,16)
 foot(t<.3?'两条回答共享同一个问题':'优势差 '+d.toFixed(2)+'    ·    −log σ(差值) = '+loss(d).toFixed(3))
})
// 24. Population standard deviation for a four-response toy group.
scene(24,({C,t,s,txt,line,box,foot,label})=>{
 let bar=s(0,.30),z=s(.32,.63)
 txt(360,35,t<1/3?'四个候选回答的奖励':'均值 0.5     ·     总体标准差 0.316',C.text,20)
 line(380,56,380,254,C.dim,1,true)
 ;[.9,.3,.7,.1].forEach((v,i)=>{
  let a=(v-.5)/sqrt(.1),w=v*bar*235*(1-z)+a*136*z,y=85+i*48
  let col=w<0?C.orange:C.cyan
  txt(36,y,'回答 '+(i+1),C.text,18,'left')
  let x=153+227*z;box(x+min(0,w),y-12,abs(w),24,col,null,5)
  txt(x+w+(w<0?-9:9),y,(v*bar*(1-z)+a*z).toFixed(2),C.text,17,w<0?'right':'left')
  if(t>.63)label(638,y,76,31,w<0?'抑制':'鼓励',col,16,t>.64+i*.08)
 })
 foot(t<1/3?'同一提示，组内比较':t<2/3?'Aᵢ = (rᵢ − μ) / σ':'标准化后，优势之和约为零')
})
// 25. Timings illustrate scheduling rather than a hardware measurement.
scene(25,({C,t,s,f,txt,foot,label,box,line,peb})=>{
 const words=['海','是','什','么','颜','色','？','蓝','色','。']
 txt(22,33,'输入与输出',C.dim,17,'left')
 words.forEach((w,i)=>{
  let r=i<7?0:.34+(i-7)*.28
  if(t>=r)label(62+i*66,81,48,45,w,i<7?C.blue:C.green,22)
  if(i<9){
   let b=i<7?f(.01*i,.34):f(r,r+.28)
   box(45+i*66,119,34,94,C.panel)
   for(let j=0;j<6;j++)if(b*6>j)box(48+i*66,122+j*15,28,11,i<7?C.blue:C.green,null,2)
  }
 })
 line(42,244,674,244,C.grid,4);line(42,244,42+632*t,244,C.cyan,4)
 peb(42+632*t,244)
 foot(t<.34?'预填充  ·  提示位置并行处理':t<.62?'首个新词元已生成  ·  TTFT':'自回归解码  ·  每步依赖上一步的输出')
})
// 26. Old cache entries persist across autoregressive steps.
scene(26,({C,t,s,txt,label,peb,pulse,foot})=>{
 let n=t<.35?4:t<.65?5:6,move=s(.32,.63)
 txt(44,42,'位置',C.dim)
 txt(49,122,'键 K',C.blue);txt(49,189,'值 V',C.purple)
 for(let i=0;i<6;i++){
 let x=119+i*81,b=i<4?s(i*.044,i*.044+.17):i===4?move:s(.64,.8)
 label(x,43,60,38,i+1,C.text,17,i<n)
 for(let j=0;j<2;j++){
 let c=j?C.purple:C.blue,y=122+j*67
 if(b>0)label(x,y-16*(1-b),61,44,(j?'v':'k')+(i+1),c,20,b>.7)
 if(t>.74&&j===0)pulse(636,92,x,92,s(.74+i*.02,.88+i*.02))
 }
 }
 label(637,122,71,45,'Q'+n,C.green,20,t>.33)
 txt(350,243,t<.32?'写入提示缓存':t<.65?'仅追加位置 5':'位置 6 的查询读取全部 6 个位置',C.text,19)
 foot('当前层   ·   '+n+' 组键值   ·   '+(n-4)+' 次增量追加')
})
// 27. Interpolate head assignments while reducing distinct cache records.
scene(27,({C,t,f,s,txt,label,foot,pulse})=>{
 let cols=[C.blue,C.green,C.purple,C.orange],a=s(.26,.44),b=s(.60,.79)
 txt(125,34,'4 个查询头',C.text);txt(446,34,'共享的键值头',C.text)
 let slots=b>.60?1:a>.2?2:4
 for(let i=0;i<4;i++){
 let y=79+i*53,z=(y*(1-a)+(i<2?105.5:211.5)*a)*(1-b)+158.5*b
 let j=slots===4?i:slots===2?Math.floor(i/2):0
 label(124,y,101,38,'Q '+(i+1),cols[i])
 pulse(177,y,380,z,(t*3)%1,cols[i])
 if(i%(4/slots)===0)label(446,slots===4?z:slots===2?105.5+106*j:158.5,132,40,'KV '+(j+1),cols[j])
 }
 txt(613,133,slots+'/4',C.cyan,37);txt(613,184,'相对存量',C.dim,16)
 foot(slots===4?'MHA    ·    一一对应':slots===2?'GQA    ·    两个查询共享一组':'MQA    ·    全部查询共享一组')
})
// 28. The positional component remains separate from compressed content.
scene(28,({C,t,s,f,txt,grid,foot,pulse,label})=>{
 const q=s(.28,.63)
 txt(148,35,'每个历史位置',C.text);txt(520,35,'缓存与聚合',C.text)
 for(let j=0;j<4;j++){
 let y=65+48*j
 txt(32,y+14,j+1,C.dim,16)
 grid(55,y,16,2,12,(r,i)=>[.12+(.48+.22*sin(2*i+j+r))*(1-.85*q)*s(.03*j,.12+.03*j),r?C.purple:C.blue])
 pulse(257,y+15,370,y+15,s(.27+j*.035,.47+j*.04))
 grid(378,y,30,1,4,(r,i)=>[.11+q*(.39+.19*sin(i+j)),C.cyan])
 grid(514,y,30,1,1,()=>[.11+.7*q,C.orange])
 if(t>.63)pulse(544,y+13,601,152,s(.63+j*.035,.82+j*.04),C.green)
 }
 label(645,152,89,64,t<.82?'查询':'聚合',C.green,18,t>.63)
 foot(t<1/3?'蓝色 K  ·  紫色 V  ·  示意维度':t<2/3?'青色共享潜向量   +   橙色旋转位置键':'先聚合共享内容，再应用值上投影')
})
// 29. Online softmax with a maximum change on the second tile.
scene(29,({C,t,s,f,txt,box,label,foot,peb})=>{
 let scores=[1,2,4,3],vals=[1,2,3,4],n=min(4,1+Math.floor(t*4.7))
 let m=max(...scores.slice(0,n)),w=scores.map((a,i)=>i<n?exp(a-m):0)
 let sum=w.reduce((a,b)=>a+b,0),z=w.reduce((a,b,j)=>a+b*vals[j],0)
 txt(181,32,'分数块 1      分数块 2',C.text)
 for(let i=0;i<4;i++){
 let x=61+i*73
 label(x,77,58,38,scores[i],i<2?C.blue:C.purple,21,i<n)
 let h=w[i]*101
 box(x-20,218-h,40,h,i<2?C.blue:C.purple,null,5)
 txt(x,241,'v = '+vals[i],C.dim,16)
 if(i===n-1)peb(x,213-h,C.cyan,4+sin(30*t))
 }
 box(369,35,315,213,C.panel)
 ;[['当前最大值',m],['归一化和',sum.toFixed(3)],['加权和',z.toFixed(3)],['当前输出',(z/sum).toFixed(3)]].forEach(([a,b],i)=>{
 txt(393,69+i*48,a,C.dim,18,'left');txt(659,69+i*48,b,i===3?C.green:C.text,21,'right')
 })
 foot(n<3?'条高 = exp(分数 − 当前最大值)':n===3?'最大值从 2 变为 4，旧贡献乘以 exp(−2)':'完整结果 = 加权和 ÷ 归一化和')
})
// 30. Block table including a partially filled block and page recycling.
scene(30,({C,t,s,f,grid,txt,box,label,foot,pulse})=>{
 let ids=["A1",t<.68?"B0":"C0","A0","—"]
 txt(133,32,'请求 A 的逻辑页',C.text);txt(357,32,'块表',C.text);txt(571,32,'物理页',C.text)
 for(let j=0;j<2;j++){
 let y=89+91*j,target=j?60:176
 label(133,y,146,49,'A'+j,C.blue,20,j===0||t>.27)
 if(!j||t>.27){pulse(209,y,302,y,(t*3)%1);label(354,y,100,40,j?'→ 0':'→ 2',C.cyan);pulse(406,y,503,target+17,(t*3)%1)}
 }
 for(let i=0;i<4;i++){
 let tag=ids[i],y=61+i*58
 if(i===3)tag='—'
 let color=tag.startsWith('A')?C.blue:tag==="B0"?C.orange:C.green
 let n=i===2?min(4,2+Math.floor(8*t)):i===0?min(4,max(0,Math.floor((t-.26)*10))):i===1?t<.68?4:min(4,Math.floor((t-.68)*15)):0
 txt(482,y+15,i,C.dim);txt(655,y+15,tag,n?color:C.dim)
 grid(510,y,31,1,4,(r,k)=>[k<n?.8:.04,color])
 }
 foot(t<.27?'先写物理页 2':t<.68?'逻辑页 A1 映射到物理页 0':'请求 B 完成，请求 C 复用物理页 1')
})
// 31. Seven symmetric integer levels with step size 0.5.
scene(31,({C,t,s,txt,line,foot,peb,lerp,ring})=>{
 const weights=[-2.12,-1.16,-.73,-.29,.14,.68,1.2,1.97]
 txt(360,33,'缩放因子 0.5     ·     整数范围 [−3, 3]',C.text,21)
 for(let i=-3;i<=3;i++){
 let y=149-i*32
 line(87,y,683,y,C.grid,1,true)
 txt(66,y,(i*.5).toFixed(1),C.dim,15,'right')
 }
 weights.forEach((w,i)=>{
 let x=114+i*77,y=149-64*w,a=min(3,max(-3,round(w*2))),z=149-a*32,r=s(.18+i*.04,.47+i*.04)
 line(x,149,x,lerp(149,y,s(0,.18)),C.blue,2)
 ring(x,y,5,C.blue,2)
 if(t>.62)line(x,y,x,lerp(y,z,s(.62+i*.018,.84+i*.018)),C.orange,4)
 peb(x,lerp(y,z,r),C.cyan,5)
 })
 foot(t<.31?'空心圆  ·  原始权重':t<.64?'舍入到最近格点，端点之外截断':'最大绝对误差 '+fmtN(max(...weights.map(v=>abs(v-min(1.5,max(-1.5,round(2*v)*.5))))),2))
})
function fmtN(x,k=2){return x.toFixed(k)}
// 32. At the second position q = (.5,.4,.1), p = (.2,.4,.4).
scene(32,({C,t,f,s,txt,line,label,box,foot,peb})=>{
 txt(33,36,'草稿',C.dim,18,'left')
 ;['阳','光','照'].forEach((w,i)=>{
 let r=s(i*.085,.1+i*.085)
 if(r>0)label(116+i*93,68-32*r,75,42,w,i===0?C.green:i===1&&t>.47?C.red:C.blue,20,t<.57||i===0)
 })
 txt(650,36,'第 2 位分布',C.dim,17,'right')
 ;['光','台','伞'].forEach((a,i)=>{
 let y=101+55*i
 txt(56,y,a,C.text,20)
 let w=[.5,.4,.1][i],v=[.2,.4,.4][i]
 box(93,y-15,460*w*s(.14,.34),12,C.blue,null,4)
 box(93,y+3,460*v*s(.23,.44),12,C.purple,null,4)
 if(t>.63)box(93+min(v,w)*460,y+3,max(0,v-w)*460*s(.63,.92),12,C.green,null,4)
 })
 txt(389,108,'草稿 q',C.blue,17);txt(389,145,'目标 p',C.purple,17)
 if(t>=.3){
  txt(568,99,'p(光) / q(光) = 0.4',C.text,18)
  line(476,142,661,142,C.dim,3);line(476,142,550,142,C.green,4)
  peb(476+185*.7*s(.33,.54),142,C.orange)
  txt(568,173,t<.54?'比较随机数':'0.7 > 0.4，拒绝',C.orange,18)
 }
 if(t>.66)label(555,227,149,40,'阳  →  伞',C.green,20,t>.78)
 foot(t<.33?'一次提议三个词元':t<.66?'第一个词元已接受，验证第二个':'正差只在“伞”上出现，补采后重新起草')
})
// 33. Update the scalar at one address without changing the orthogonal one.
scene(33,({C,t,f,s,txt,line,box,foot,label})=>{
 const a=s(0,.2),b=s(.2,.38),c=s(.63,.95)
 ;[3*a+5*b,3*a+2*c].forEach((v,i)=>{
 let x=195+328*i
 txt(x,33,i?'误差修正':'直接相加',C.text,21)
 line(x-111,237,x+111,237,C.grid,2)
 line(x-115,132,x+115,132,C.green,1,true)
 box(x-33,237-21*v,66,21*v,i?C.cyan:C.orange,null,4)
 txt(x,222-21*v,v.toFixed(1),C.text,18)
 txt(x+87,118,'目标 5',C.green,15)
 })
 line(360,47,360,244,C.grid,2)
 if(t>.38&&t<.75)label(360,177,126,41,'5 − 3 = 2',C.green,18)
 foot(t<1/3?'同一个单位键   ·   先写 3，再写 5':t<2/3?'预测为 3，需要修正的量只有 2':'沿键方向写入误差，读数从 3 变为 5')
})
// 34. Sparse selection and renormalization are different operations.
scene(34,({C,t,s,txt,line,label,foot,box,pulse})=>{
 const scores=[2,4,8,1,5,3,7,2,6,1],ids=[2,6,8],p=[.2,.5,.3]
 txt(23,33,'索引分数',C.dim,17,'left')
 scores.forEach((a,i)=>{
 let x=65+i*65,j=ids.indexOf(i),h=a*8*s(.008*i,.12+.016*i)
 box(x-19,116-h,38,h,t>.31&&j>=0?C.green:C.blue,null,4)
 label(x,143,51,34,i+1,C.green,17,t>.31&&j>=0)
 if(j>=0){
 let y=151+j*208,z=s(.34+j*.048,.57+j*.048)
 pulse(x,163,y,198,z)
 if(z===1)label(y,222,169,42,t<.68?'位置 '+(i+1):'权重 '+(100*p[j]*s(.68,.95)).toFixed(0)+'%',C.cyan,18)
 }
 })
 foot(t<1/3?'10 个历史位置，允许读取 3 个':t<2/3?'选中第 3、7、9 个位置':'示例中，索引最高的位置并未获得最大注意力')
})
// 35. Two alternating normalizations bring both marginals close to one.
scene(35,({C,t,s,txt,box,grid,foot,line})=>{
 const mat=[[5,1,3],[2,4,1],[3,2,8]]
 const iter=Math.floor(s(.18,.85)*10)
 const sum=x=>x.reduce((a,b)=>a+b,0),col=i=>sum(mat.map(a=>a[i]))
 for(let k=0;k<iter;k++){
  let div=series(3,i=>k%2?col(i):sum(mat[i]))
  mat.forEach((row,i)=>row.forEach((a,j)=>row[j]=a/div[k%2?j:i]))
 }
 grid(58,29,57,3,3,(i,j)=>[.15+.63*mat[i][j]/(iter?1:8),C.blue,mat[i][j].toFixed(iter?2:0)])
 txt(283,29,'行和',C.dim,15)
 for(let i=0;i<3;i++){
 txt(282,57+i*57,sum(mat[i]).toFixed(2),C.cyan,18)
 txt(86+i*57,223,col(i).toFixed(2),C.purple,18)
 }
 txt(281,223,'列和',C.dim,15)
 line(353,30,353,241,C.grid)
 txt(517,48,iter===0?'未经约束的矩阵':'已归一化 '+iter+' 次',C.text,21)
 ;['行和','列和'].forEach((str,i)=>{
 let err=max(...series(3,j=>abs((i?col(j):sum(mat[j]))-1)))
 txt(399,112+i*71,str+'最大偏差  '+(err>0&&err<.001?'<0.001':err.toFixed(3)),C.text,17,'left')
 box(398,134+i*71,244,10,C.panel)
 box(398,134+i*71,min(1,sqrt(err))*244,10,i?C.purple:C.cyan)
 })
 foot(iter===0?'混合系数均为正，行和仍可能远大于 1':iter<9?'轮流除以各行、各列的总和':'行和与列和均接近 1    ·    有限次迭代为近似解')
})
// 36. A deterministic lookup precedes a contextual decision.
scene(36,({C,t,s,f,txt,label,foot,pulse,box,peb})=>{
 ;['我','吃','苹','果'].forEach((a,i)=>label(76+69*i,59,55,45,a,i>1?C.cyan:C.blue,20,t>=i*.045))
 txt(161,123,'二元短语「苹果」',C.text,20)
 ;[1,3].forEach((j,i)=>{
 let y=101+i*95
 txt(445,y-37,'表 '+(i+1),C.dim,17)
 for(let k=0;k<5;k++)label(337+54*k,y,48,35,'ID '+k,C.purple,15,j===k&&t>.26)
 pulse(262,117,310,y,s(.18+i*.08,.38+i*.08))
 let x=337+54*j
 pulse(x,y+18,x,y+34,s(.43+i*.03,.47+i*.03))
 pulse(x,y+34,584,y+34,s(.47+i*.03,.60+i*.03))
 pulse(584,y+34,609,155,s(.60+i*.03,.65+i*.03))
 })
 label(644,155,69,50,'记忆',C.green,18,t>.61)
 txt(36,187,'语境匹配门',C.dim,17,'left')
 let gate=.88*s(.59,.95)
 box(36,215,235,16,C.panel);box(36,215,235*gate,16,C.green)
 txt(299,223,gate.toFixed(2),C.green,16)
 foot(t<.32?'输入编号已知   →   计算短语地址':t<.65?'多头查表，拼接向量':'示意门值 0.88    ·    融入与水果有关的记忆')
})
// 37. Counts scaled down to expose the distinction between storage and reading.
scene(37,({C,t,s,txt,grid,box,label,line,foot,pulse})=>{
 txt(36,33,'历史序列   ·   教学缩比',C.text,20,'left')
 grid(40,56,20,1,32,(r,j)=>[j<28?.2:.25+.65*s(j*.006,.29),j<28?C.blue:C.cyan])
 for(let j=0;j<8;j++){
 let x=78+j*80,a=[1,6].includes(j)
 pulse(x,83,x,123,s(.26+j*.012,.43+j*.012))
 label(x,144,65,38,j+1,C.purple,17,a&&t>.49)
 if(t>.62)pulse(x,170,198+320*Math.floor(j/4),204,s(.63,.91),C.green)
 }
 label(198,225,260,39,'粗条目 1',C.green,18,t>.87)
 label(518,225,260,39,'粗条目 2',C.green,18,t>.87)
 foot(t<1/3?'局部窗口   ·   保留最后 4 个位置':t<2/3?'细压缩   ·   8 个候选，选读 2 个':'粗压缩   ·   直接读取 2 个条目，实际比例见正文')
})
// 38. The masked input and the complete target are drawn independently.
scene(38,({C,t,s,f,txt,grid,box,label,foot,pulse,ring})=>{
 function imageTile(x,y,hidden){
 for(let j=0;j<6;j++)for(let i=0;i<7;i++){
 let m=hidden&&j>=3&&i>=1&&i<=3,c=j>=4?C.grid:C.panel
 if((j===3&&i>0&&i<6)||(j===2&&i>1&&i<5))c=C.blue
 if(j===4&&(i===2||i===5))c=C.orange
 box(x+i*22,y+j*22,20,20,m?'#13213c':c,m?C.purple:null,2)
 }
 }
 imageTile(30,80,t>.09);imageTile(539,80,false)
 txt(107,43,'上下文',C.text,20);txt(615,43,'完整图像',C.text,20)
 label(360,49,165,37,'目标位置编码',C.purple,17,t>.32)
 pulse(360,69,360,112,s(.29,.56));pulse(190,145,289,145,s(.12,.4))
 label(360,140,139,47,'预测器',C.cyan,21,t>.27)
 pulse(360,165,360,207,s(.43,.65))
 pulse(528,149,433,222,s(.56,.77),C.green)
 ;[.37,.83,.63,.4,.72].forEach((a,i)=>{
 let k=s(.54,.97),v=.2+(a-.2)*k
 box(266+i*39,255-45*v,13,45*v,C.cyan)
 if(t>.6)box(281+i*39,255-a*45,13,45*a,C.green)
 })
 foot(t<1/3?'车轮附近的目标图块被遮挡':t<2/3?'预测器知道要预测哪个位置':'青色预测向量与绿色目标向量逐步接近')
})
// 39. Receding horizon control with a biased model.
scene(39,({C,t,f,s,txt,ring,dot,peb,path,line,foot,label})=>{
 const start=[61,225],goal=[641,69],pred=[226,159],actual=[204,192]
 ring(...goal,22,C.green,3);dot(...goal,6,C.green);txt(644,32,'目标',C.green,18)
 const routes=[[start,[206,49],[389,41],[491,105]],[start,pred,[399,114],[601,87]],[start,[201,238],[399,213],[528,198]]]
 routes.forEach((pts,i)=>{
 let c=i===1?C.cyan:C.dim
 for(let j=0;j<3;j++){
 let [x,y]=pts[j],[u,v]=pts[j+1],b=s(.10*j,.1+.10*j)
 line(x,y,x+(u-x)*b,y+(v-y)*b,c,i===1?3:1.5,i!==1)
 if(b===1)ring(u,v,5,c)
 }
 })
 let move=s(.34,.63)
 peb(61+143*move,225-33*move,C.orange,8)
 if(t>.56)txt(217,214,'实测',C.orange,17)
 if(t>.61){
 let pts=[actual,[342,151],[506,113],goal]
 for(let j=0;j<3;j++){
 let [x,y]=pts[j],[u,v]=pts[j+1],b=s(.64+.11*j,.75+.11*j)
 line(x,y,x+(u-x)*b,y+(v-y)*b,C.orange,3)
 }
 }
 foot(t<1/3?'虚线与实线表示候选动作的预测轨迹':t<2/3?'青色方案最接近目标，只执行第一个动作':'橙色方案从实际位置重新规划   ·   二维示意')
})
// 40. Frame embeddings projected to one coordinate to visualize grouping.
scene(40,({C,t,f,s,txt,box,line,peb,label,foot})=>{
 txt(40,33,'逐帧语义表征  ·  一维投影',C.text,19,'left')
 let vals=[.18,.21,.24,.18,.22,.19,.81,.84,.79,.87,.8,.26,.21,.22,.23,.18]
 let X=j=>60+40*j,Y=j=>173-109*vals[j]
 for(let j=0;j<16;j++){
 let b=s(j*.022,j*.022+.07),c=j>5&&j<11?C.purple:C.blue
 box(X(j)-15,183,30,19,b>.5?c:C.panel,null,3)
 if(b>0){if(j>0)line(X(j-1),Y(j-1),X(j-1)+40*b,Y(j-1)+(Y(j)-Y(j-1))*b,C.dim,2);peb(X(j),Y(j),c,4)}
 }
 if(t>.34)for(let x of [280,480])line(x,61,x,65+149*s(.32,.63),C.orange,2,true)
 ;['关门','开门','关门'].forEach((v,j)=>{if(t>.64+j*.1)label([159,380,577][j],237,145,37,v,j===1?C.purple:C.blue)})
 foot(t<1/3?'相邻视频帧常常表达相近的语义':t<2/3?'两处语义突变，形成三个时间段':'16 帧   →   3 次文字解码   ·   示意分段')
})
const captions=
[
 {
  "name": "低秩更新如何改变权重",
  "zh": [
   "冻结原始权重。蓝色方格代表保留在显存中的基座矩阵。",
   "只训练两条窄矩阵，乘积的秩不会超过中间维度。",
   "将乘积按比例加回基座。示例中，更新矩阵只有秩一。"
  ],
  "en": [
   "Freeze the original weights. The blue grid represents the base matrix.",
   "Train two narrow matrices. Their inner dimension limits the rank of their product.",
   "Scale the product and add it back. This example uses a rank one update."
  ]
 },
 {
  "name": "只为回答计算损失",
  "zh": [
   "把对话按顺序拼接，用户问题和助手回答都会参与前向计算。",
   "每个位置预测右边的下一个词元。监督标签向左对齐。",
   "忽略问题标签，只对回答和结束标记取平均损失。"
  ],
  "en": [
   "Place both the question and the answer in the same input sequence.",
   "Each position predicts the following token. Shift the target labels one step left.",
   "Ignore prompt targets. Average the loss over the answer and its end marker."
  ]
 },
 {
  "name": "偏好学习如何拉开差距",
  "zh": [
   "同一问题有两种回答。标注者更喜欢蓝色的回答。",
   "分别计算两条回答相对参考策略的对数概率变化。",
   "扩大偏好回答的相对优势，配对的 DPO 损失就会下降。"
  ],
  "en": [
   "Two responses share one prompt. A reviewer prefers the response in blue.",
   "Compare each response with its own log probability under the reference policy.",
   "As the preferred response gains a larger relative advantage, the pairwise loss falls."
  ]
 },
 {
  "name": "一组回答里的相对优势",
  "zh": [
   "为同一个问题采样四个回答，用同一套规则评分。",
   "减去组内平均奖励，再除以标准差，得到标准化优势。",
   "正优势鼓励对应回答，负优势抑制它们。裁剪会限制更新激励。"
  ],
  "en": [
   "Sample four answers to one question and score them with the same rule.",
   "Subtract the group mean and divide by the standard deviation to compare answers.",
   "Positive advantages encourage those answers. Negative advantages discourage them, while clipping limits incentives."
  ]
 },
 {
  "name": "第一个词为什么要等",
  "zh": [
   "预填充阶段同时处理提示词的多个位置，建立历史缓存。",
   "最后一个位置的分数产生首个新词元。此时首词等待结束。",
   "此后逐步解码，每次把刚生成的词元送回模型。"
  ],
  "en": [
   "During prefill, the model processes many prompt positions together and builds a cache.",
   "The final prompt position supplies scores for the first generated token.",
   "Decoding feeds each new token back before the next token can be generated."
  ]
 },
 {
  "name": "缓存命中时跳过了什么",
  "zh": [
   "提示词的键和值按位置写入缓存，每层各有一份。",
   "新位置只需生成自己的查询、键和值，再追加到缓存。",
   "新查询仍要读取历史。避免重复投影不等于免去注意力计算。"
  ],
  "en": [
   "Store one key and value per prompt position in each attention layer.",
   "Compute projections only for the new position and append its key and value.",
   "The query still reads earlier entries. Caching saves projections but attention remains."
  ]
 },
 {
  "name": "共享键值头的三种方式",
  "zh": [
   "四个查询头各自读取独立的键值头，这里需要四份缓存。",
   "分组后，每两个查询头共享一份键值，缓存降到一半。",
   "多查询注意力让全部查询头共享一份键值，查询仍各不相同。"
  ],
  "en": [
   "Four independent query heads read four distinct sets of keys and values.",
   "Group the queries in pairs. Now the cache holds just two sets.",
   "Multi query attention shares one set across all four distinct queries."
  ]
 },
 {
  "name": "把历史压进潜向量",
  "zh": [
   "普通多头注意力逐位置缓存所有头的键和值。",
   "MLA 将内容表示压缩为共享潜向量，并单独保存旋转位置键。",
   "把线性投影移到查询与输出两侧，直接在压缩空间中聚合。"
  ],
  "en": [
   "Ordinary multi head attention caches the keys and values for every head.",
   "Compress content into a shared latent vector and keep a separate positional key.",
   "Move linear projections to the query and output sides to aggregate compressed values."
  ]
 },
 {
  "name": "分块计算同一个 Softmax",
  "zh": [
   "固定一个查询，依次读取分数块，片上只需保留少量状态。",
   "遇到更大的分数时，旧的归一化和与加权和都要重新缩放。",
   "最后用加权和除以归一化和，得到与完整计算相同的结果。"
  ],
  "en": [
   "For one query, read scores in blocks and retain a small running state.",
   "When a larger maximum arrives, rescale both running sums before adding new contributions.",
   "Divide the weighted sum by the normalizer to recover the full attention result."
  ]
 },
 {
  "name": "逻辑顺序与物理页",
  "zh": [
   "请求看到连续的词元序列，实际缓存却可以分散在不同物理页。",
   "块表把逻辑页映射到物理页，新词元填满当前页再申请下一页。",
   "旧请求完成后释放页面。新请求可复用这些页面继续解码。"
  ],
  "en": [
   "A request sees consecutive tokens, even when its cache occupies scattered physical pages.",
   "The block table locates each page. New tokens fill the current page first.",
   "Once a request finishes, another request can reuse its released pages."
  ]
 },
 {
  "name": "落在量化网格之间",
  "zh": [
   "把连续权重映射到有限的整数格点，格距由缩放因子决定。",
   "按最近格点舍入。超出表示范围的值会在边界被截断。",
   "乘回缩放因子后，橙色线段显示每个权重留下的误差。"
  ],
  "en": [
   "Map continuous weights onto a finite integer grid using a scale factor.",
   "Round to the nearest grid point and clip values beyond the supported range.",
   "Scale back to real values. Orange segments show the remaining reconstruction errors."
  ]
 },
 {
  "name": "草稿词元如何通过验证",
  "zh": [
   "小模型先连续提出三个候选词元，大模型并行给出验证分布。",
   "用目标与草稿概率之比决定接受率。第二个候选在这次抽样中被拒绝。",
   "丢弃后续草稿，按目标减草稿的正部归一化后补采一个词元。"
  ],
  "en": [
   "A small model drafts three tokens. The larger model scores their positions together.",
   "Compare the probability ratio with a random draw. The second proposal fails here.",
   "Discard the remaining draft and sample from the normalized positive probability difference."
  ]
 },
 {
  "name": "用预测误差改写记忆",
  "zh": [
   "用相同的键先存入三，再尝试写入五。简单相加会读出八。",
   "先读取当前预测，目标减预测，只把误差写回该方向。",
   "单位键配合完整更新，旧答案被五覆盖，正交方向不受影响。"
  ],
  "en": [
   "Write three, then five, under the same key. Simple accumulation returns eight.",
   "Read the current prediction first. Write only the error along the key direction.",
   "With a unit key and full correction, only the selected direction changes."
  ]
 },
 {
  "name": "稀疏索引器先筛后算",
  "zh": [
   "轻量索引器为可见历史打分。索引分数只负责筛选候选。",
   "保留最高的三个位置。主注意力读取这些位置的键和值。",
   "主注意力用自己的分数重新归一化。其他历史仍留给后续查询。"
  ],
  "en": [
   "A lightweight indexer scores the visible history to select promising candidates.",
   "Keep the top three positions and retrieve their keys and values.",
   "Recompute attention on selected positions. Other entries remain available for future queries."
  ]
 },
 {
  "name": "把残差混合矩阵拉回约束",
  "zh": [
   "多路残差之间的非负权重若不受约束，反复混合可能放大信号。",
   "交替归一化每一行和每一列，使两组和逐步接近一。",
   "近似双随机的混合保留总量，但各通路的差异可能逐渐消失。"
  ],
  "en": [
   "Repeated mixing can amplify residual signals when the weights are unconstrained.",
   "Normalize rows and columns in turn until both sets of sums approach one.",
   "Nearly doubly stochastic mixing preserves totals, while differences between streams can fade."
  ]
 },
 {
  "name": "短语查表与语境门控",
  "zh": [
   "取当前位置结尾的短语，根据输入编号计算多个记忆表地址。",
   "地址只依赖已知输入，因此可以在主干计算期间预取向量。",
   "当前语境与取回的键越匹配，门控允许写入的信号通常越强。"
  ],
  "en": [
   "Use a short phrase ending here to address several memory tables.",
   "Known input identifiers allow memory retrieval to overlap with earlier network layers.",
   "The context gate usually admits more information when the retrieved key matches."
  ]
 },
 {
  "name": "长上下文中要读多少历史",
  "zh": [
   "用短序列示意三种访问方式。局部窗口保留最近的原始细节。",
   "细粒度压缩产生较多候选，再由索引器选择少数条目。",
   "粗粒度压缩合并更多位置，主注意力访问所有可见的粗条目。"
  ],
  "en": [
   "Three paths read this history differently. A local window preserves recent details.",
   "Fine compression creates many candidates. An indexer selects a small subset.",
   "Coarse compression merges larger groups and reads all visible compressed entries."
  ]
 },
 {
  "name": "预测缺失区域的表征",
  "zh": [
   "遮住图像的目标区域，只把可见图块交给上下文编码器。",
   "预测器结合上下文与目标位置，输出一组预测表征。",
   "目标编码器看完整图像。比较特征向量来训练，而非逐像素补画。"
  ],
  "en": [
   "Hide the target region. Only visible patches enter the context encoder.",
   "The predictor combines context with target locations to estimate their representations.",
   "A separate encoder sees the full image and provides targets in feature space."
  ]
 },
 {
  "name": "先预测动作后果，再重新规划",
  "zh": [
   "从当前观测出发，比较几组候选动作对应的未来状态。",
   "按预测终点与目标的距离选出动作序列，只执行第一步。",
   "实际落点偏离预测。读取新观测，再次规划，降低误差累积。"
  ],
  "en": [
   "Start from the current observation and predict outcomes for several candidate actions.",
   "Choose the sequence ending closest to the goal and execute only its first action.",
   "The observed position differs from the prediction. Plan again from that new observation."
  ]
 },
 {
  "name": "什么时候需要解码文字",
  "zh": [
   "连续视频帧被映射到语义空间，相似帧的预测向量聚集在一起。",
   "场景语义变化时，表征距离增大，可以将时间轴划分为片段。",
   "按片段调用文字解码器可减少计算，但过度合并可能遗漏短暂事件。"
  ],
  "en": [
   "Successive frames map to nearby vectors while the visual meaning stays stable.",
   "A change in meaning separates the embeddings and suggests a new segment.",
   "Decoding fewer segments saves computation but may hide brief events."
  ]
 }
];window.filmsB=captions.map((text,i)=>({...text,draw:frames[i]}))})();
