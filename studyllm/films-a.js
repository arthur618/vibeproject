// Chapters 1–20. All values derive from a normalized clock so seeking is deterministic.
window.filmsA = (() => {
  const clamp=x=>Math.max(0,Math.min(1,x))
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
  const mix=(a,b,r)=>a+(b-a)*r
  const soft=z=>{const a=z.map(x=>Math.exp(x-Math.max(...z))),s=a.reduce((a,b)=>a+b);return a.map(x=>x/s)}
  const fmt=x=>Number.isInteger(x)?String(x):x.toFixed(2)
  const pct=p=>(p*100).toFixed(1)+'%'
  const narration=[
    ['一个词，两个分数',
     '逐项相乘，第一列权重让前两个特征各贡献 2。|把三项相加得到 4，再加偏置 0.5，输出 4.5。|换到第二列，同一输入算出 −4，加偏置后得到 −3。',
     'Multiply matching features and weights. The first two products both equal two.|Sum these products, then add the bias to get four point five.|Another column scores the same input differently, giving negative three after bias.'],
    ['从分数到预测代价',
     '真实答案是“晴”。分数相等时，三个候选各占三分之一。|提高“晴”的分数，指数归一化后它占据更多概率。|降低正确答案的分数，代价按负对数急剧上升。',
     'With three equal scores, each possible answer receives one third probability.|Raising the correct score shifts probability toward the sunny weather prediction.|When the correct probability drops, its negative logarithm rises sharply.'],
    ['沿计算图找回梯度',
     '输入为 2，权重为 1，偏置为 0。预测比目标小 3。|损失对预测的导数是 −3，经过加法原样传给偏置。|再乘输入 2，得到权重梯度 −6。负号意味着应增加权重。',
     'The prediction is two, while our target is five. The residual is negative three.|The loss gradient travels unchanged through addition to reach the bias.|Multiplying by the input gives negative six. Increasing the weight reduces loss locally.'],
    ['用两个折角实现异或',
     '把两个二进制输入相加。异或要求只有和为 1 时输出 1。|第一个隐藏单元保留正数，第二个只响应超过 1 的部分。|从第一条曲线减去第二条的两倍，就得到中间高、两端低的折线。',
     'Add both input bits. Exactly one active bit should produce a one.|One unit keeps positive sums. Another responds only above one.|Subtract twice the second response. The result peaks at one.'],
    ['同一个谷底，三种步长',
     '对损失 5w² 做梯度下降，更新因子为 1−10η。|学习率 0.05 时同侧靠近，0.15 时来回穿过谷底。|学习率升到 0.20，误差翻转符号却不缩小，损失保持不变。',
     'For this quadratic loss, the slope equals ten times the weight.|A small step approaches smoothly. A larger step crosses the minimum repeatedly.|At this critical rate the weight changes sign without losing magnitude.'],
    ['训练点之外的误差',
     '直线抓不住弯曲的趋势，训练点和验证点都偏离预测。|增加到三次多项式，曲线可以弯折，验证误差下降。|进一步提高次数，曲线穿过训练点，却在点与点之间偏离验证数据。',
     'A straight line misses the curved pattern in both data sets.|A cubic polynomial follows the main trend and reduces validation error.|Interpolating every training point creates oscillations, making predictions worse between observations.'],
    ['一次字节对合并',
     '按句子分别统计相邻对。“小”和“猫”连续出现两次。|给最常见的相邻对分配新符号，同时合并两处。|三个句子的总长度从 9 变成 7，展开新符号仍可复原原文。',
     'Count adjacent pairs within each sentence. The same pair appears twice.|Assign that frequent pair a new token and merge both occurrences.|Nine tokens become seven. Expanding the merged tokens restores the original text.'],
    ['让词频变成概率',
     '十句话都从“小”开始，其中八次接“猫”，两次接“狗”。|用行内计数除以总次数，得到条件概率 0.8 和 0.2。|一旦生成“猫”，就换到对应的行，用 6 比 2 的频数预测下一个字。',
     'Eight examples continue with cat, while only two continue with dog.|Divide each count by the row total to obtain transition probabilities.|After choosing cat, switch rows and predict the following character from eight examples.'],
    ['从组合到预测标签',
     '角色、地点与景物各有八种取值。固定角色后，每一层有 64 种组合。|三个编号之和能被八整除的组合留作验证，合计 64 句。|取一句话，输入删去末字，标签删去首字。每个位置学习预测下一个字。',
     'Each actor pairs with eight places and eight objects, forming one layer.|Reserve combinations whose three indices sum to a multiple of eight.|Shift the sentence by one character to build the prediction targets.'],
    ['先遮住未来，再计算权重',
     '每个查询只能读取自己和过去。上三角的未来位置在归一化之前被屏蔽。|第三行的缩放分数为 1、0、0。指数归一化得到三个权重。|把三个值分别乘权重再相加，得到约 6.82。',
     'Every query sees only itself and earlier positions. Mask future entries first.|Normalize the third row. The largest score receives about fifty eight percent.|Weight the three values and add them to obtain six point eight two.'],
    ['共同旋转，相对角不变',
     '选取一个通道对，把查询和键画成单位向量。每个位置旋转 30°。|将两个位置同时向后移动，相对角保持 60°，点积保持 0.5。|只移动查询，角度差改变，点积跟着改变。',
     'Represent one channel pair as a unit vector rotating thirty degrees per position.|Shifting both positions together preserves their relative angle and their dot product.|Move only the query. The angle changes, and so does the dot product.'],
    ['RMSNorm 怎样消除尺度',
     '两个通道分别为 3 和 4。平方取平均得到 12.5。|除以均方根后，两通道约为 0.849 和 1.131，方向保留。|输入整体放大十倍，分母同步增大。忽略 ε 且增益为 1 时，输出不变。',
     'Square both components and average them. The result is twelve point five.|Divide by the root mean square to preserve direction while normalizing scale.|Multiply the input by ten. The denominator scales equally, preserving the output.'],
    ['裁剪的是整条梯度',
     '用两个参数演示一次反向传播。梯度分量为 3 和 4，总范数为 5。|阈值设为 1，所有分量同时乘 0.2，方向保持不变。|按裁剪后的梯度做一步简单梯度下降，再清零，为下一批做好准备。',
     'Two gradient components, three and four, give a total norm of five.|Multiply both components by one fifth. The direction stays exactly the same.|Take a simple descent step, then clear gradients for the next batch.'],
    ['为什么全句正确，困惑度仍大于一',
     '一次 CPU 运行中，第 1 步还没有一条验证续写完全正确。|第 50 步答对 56 条，第 300 步答对全部 64 条。|整句匹配只检查逗号后的续写，困惑度还包含前半句的多种选择。',
     'At the first training step, no validation completion matches its target exactly.|Fifty six completions match at step fifty. Eventually all sixty four match.|Perplexity also covers the uncertain prompt, while exact matching scores only the completion.'],
    ['分块解码的缓存偏移',
     '已经缓存三个位置的键和值，新来的两个查询从绝对位置 3 开始。|第一个新查询能读到位置 3，第二个能读到位置 4。|如果忽略缓存长度，遮罩会错误地挡住本应可见的历史。',
     'Three cached entries shift the new query positions to three and four.|Each new query reads every key up to its own absolute position.|Ignoring the offset hides valid history and produces the wrong attention mask.'],
    ['采样后别忘了映射编号',
     '保留分数最高的两个候选。它们在原词表里的编号是 1 和 2。|调低温度，最高分的概率上升。提高温度，第二名也更容易被抽中。|用固定随机数 0.8 演示抽样，再把局部下标映射回完整词表。',
     'Keep the two highest scores and remember their original vocabulary indices.|Lower temperatures favor the winner. Higher temperatures give the runner up more probability.|Locate the random draw, then map its local index back to the vocabulary.'],
    ['固定算力下的取舍',
     '总计算量约为 6ND。固定预算，参数量翻倍就要把训练词数减半。|沿示意损失曲线寻找最低点。参数太少或数据不足都会付出代价。|将预算扩大四倍。在这组对称指数的假设下，最优参数量和词数都翻倍。',
     'With fixed compute, doubling model size halves the available training tokens.|Follow this illustrative loss curve. Both extremes waste the available budget.|With these symmetric exponents, quadrupling compute doubles both optimal quantities.'],
    ['让微小梯度穿过半精度',
     '直接写入半精度时，十亿分之一会被舍入为零。|损失放大 16384 倍，梯度进入可表示区间。转回高精度再除回去。|比例太大，原本等于 1 的梯度也会溢出。缩放必须兼顾两端。',
     'This tiny gradient rounds to zero when stored directly in half precision.|Scale up before storage, then divide in higher precision to recover the gradient.|Excessive scaling overflows larger gradients. Both ends of the range matter.'],
    ['四张卡如何分摊模型状态',
     '按每参数 16 字节估算，普通数据并行在四张卡上保存四份完整状态。|先分摊优化器状态，每张卡只存四分之一。再分摊梯度。|最后连低精度参数也分片。每卡常驻用量降到原先的四分之一。',
     'Ordinary data parallelism keeps a complete training state on every device.|Partition optimizer states across four devices. Next, partition the gradients as well.|Sharding model weights too cuts persistent memory per device to one quarter.'],
    ['选择专家与计算权重',
     '三个专家按亲和度排序。初始选出一号和二号，归一化权重为 9 比 7。|给三号专家的选择分数加 0.2，三号取代二号进入前两名。|混合输出时回到原始亲和度，一号与三号专家的权重为 0.6 和 0.4。',
     'Choose two experts by affinity. Their original scores determine the mixture weights.|Boost the third selection score. It now outranks the second expert.|Return to original affinities for mixing. The weights become sixty and forty percent.']
  ]
  const films=[]
  const make=(i,render)=>{
    const [name,zh,en]=narration[i-1]
    films.push({name,zh:zh.split('|'),en:en.split('|'),draw(p,t){
      const {g,txt,box,line,path,dot,glow,C}=p
      function tile(x,y,w,h,value,c=C.blue,sz=21,on=true){
        box(x-w/2,y-h/2,w,h,on?c+'22':C.panel,on?c:C.grid,Math.min(8,h/4))
        if(value!=='')txt(x,y,value,on?c:C.dim,sz,'center',600)
      }
      function curve(x0,x1,fn,c=C.blue,w=3,r=1) {
        const pts=[]
        for(let j=0;j<=120;j++){let f=r*j/120;pts.push([mix(x0,x1,f),fn(f)])}
        path(pts,c,w)
      }
      function bead(x,y,c=C.cyan,r=6){glow(x,y,r*3,c);dot(x,y,r,c);dot(x-1,y-1,r*.42,C.text)}
      function flow(x,y,u,v,f,c=C.cyan){line(x,y,u,v,C.grid,2);bead(mix(x,u,f),mix(y,v,f),c,5)}
      function meter(x,y,w,h,f,c=C.cyan) {
        box(x,y-h/2,w,h,C.panel,null,Math.min(6,h/3))
        if(f>0)box(x,y-h/2,w*clamp(f),h,c,null,Math.min(6,h/3,w*clamp(f)/2))
      }
      const R=(a,b)=>clamp((t-a)/(b-a)),S=(a,b)=>ease(R(a,b))
      g.save()
      render({...p,t,R,S,tile,curve,bead,flow,meter,stage:Math.min(2,Math.floor(3*t))})
      g.restore()
    }})
  }
  make(1,({t,stage,R,S,txt,tile,line,flow,box,C})=>{
    const second=stage===2, c=second?C.purple:C.cyan, start=second?2/3:0
    const x=[2,1,-1],w=second?[0,-1,3]:[1,2,0],b=second?1:.5
    txt(84,35,'输入 x',C.text,20)
    txt(247,35,'权重列 '+(second?2:1),c,20)
    txt(414,35,'逐项乘积',C.text,20)
    let sum=0
    for(let i=0;i<3;i++){
      const y=91+i*64, f=R(start+i*.078,start+i*.078+.086)
      tile(84,y,83,46,x[i],C.blue);txt(164,y,'×',C.dim,24)
      tile(247,y,90,46,w[i],c,21,f>0)
      if(f>0)flow(295,y,365,y,f,c)
      if(f>=1)sum+=x[i]*w[i]
      tile(414,y,90,46,f>=1?x[i]*w[i]:'·',c,21,f>=1)
    }
    const j=second?R(.909,.965):R(.32,.635)
    txt(592,35,'输出 y',C.text,20)
    for(let i=0;i<2;i++){
      const done=i===0?t>=.56:t>=.952
      tile(592,116+81*i,140,60,done?(i?'−3':'4.5'):'?',i?C.purple:C.cyan,25,done)
    }
    if(j>0)for(let i=0;i<3;i++)flow(464,91+i*64,520,second?197:116,j,c)
    line(40,263,680,263,C.grid)
    txt(360,295,'累加值  '+sum+(j>0?'    +    偏置  '+b+(j>.75?'    =    '+fmt(sum+b):''):''),c,23)
  })
  make(2,({t,S,txt,curve,bead,meter,line,C})=>{
    const z=2.6*S(.245,.63)-6*S(.65,1),p=soft([z,0,0]),L=-Math.log(p[0])
    txt(38,34,'分数 → 概率',C.text,20,'left')
    txt(543,34,'损失  −ln p(晴)',C.text,20)
    for(let i=0;i<3;i++){
      const y=89+i*70,c=i?C.dim:C.cyan
      txt(47,y,['晴','雨','雪'][i],c,22)
      txt(122,y,i?'0.00':z.toFixed(2),c,19,'right')
      meter(137,y,146,22,p[i]*S(-.11,.24),i?C.blue:c)
      txt(324,y,pct(p[i]),c,19)
    }
    line(399,62,399,262,C.grid);line(399,262,676,262,C.grid)
    const Y=v=>262-196*v/4.5
    curve(399,676,f=>Y(-Math.log(Math.max(.012,f))),C.orange)
    const X=399+277*p[0],y=Y(L)
    line(X,262,X,y,C.cyan,2,true);line(399,y,X,y,C.cyan,2,true)
    bead(X,y,C.cyan)
    txt(393,288,'0',C.dim);txt(674,288,'1',C.dim)
    txt(536,299,'概率 p(晴)',C.dim,18)
    txt(194,299,'当前损失  '+L.toFixed(3),C.orange,23)
  })
  make(3,({t,stage,R,S,txt,bead,tile,line,flow,C})=>{
    const xs=[81,267,453,639],y=144
    const vals=['w = 1','ŷ = 2','r = −3','L = 4.5']
    const labels=['× 2 + 0','− 5','平方 ÷ 2']
    for(let j=0;j<3;j++){
      txt((xs[j]+xs[j+1])/2,77,labels[j],C.dim,19)
      const a=xs[j]+61,b=xs[j+1]-61
      line(a,y,b,y,C.grid,3)
      if(stage===0)flow(a,y,b,y,R(j/9,(j+1)/9))
      else if(j===0&&t>2/3||j>0){
        const start=[2/3,.495,.333][j]
        flow(b,y,a,y,R(start,start+(j===0?.30:.157)),C.orange)
      }
    }
    xs.forEach((x,i)=>{
      tile(x,y,122,58,t>=i/9?vals[i]:'…',C.cyan,21,t>=i/9)
      const start=[.89,.60,.43,.33][i],a=S(start,start+.085)
      if(a>0){
        line(x,177,x,177+38*a,C.orange,2)
        txt(x,244,['∂L/∂w','∂L/∂ŷ','∂L/∂r','∂L/∂L'][i],C.dim,20)
        txt(x,284,['−6','−3','−3','1'][i],C.orange,26)
      }
    })
    txt(360,31,stage===0?'前向计算  →':stage===1?'←  反向传播    ∂L/∂b = −3':'←  乘输入 2    ∂L/∂w = −3 × 2',stage===0?C.cyan:C.orange,21)
  })
  make(4,({t,stage,R,S,txt,line,path,curve,bead,tile,C})=>{
    const X=x=>88+x*171,Y=y=>261-102*y
    const f=R(0,1/3),r=R(1/3,2/3),u=S(2/3,.975)
    txt(255,31,'横轴 s = x₁ + x₂',C.text,20)
    line(88,50,88,261,C.dim);line(88,261,444,261,C.dim)
    for(let i=0;i<=2;i++){
      line(88,Y(i),430,Y(i),C.grid,1,true)
      txt(58,Y(i),i,C.dim);txt(X(i),291,i,C.dim)
    }
    if(r>0){
      curve(88,430,x=>Y(2*x),C.blue,3,r)
      curve(88,430,x=>Y(Math.max(0,2*x-1)),C.orange,3,r)
      if(stage===1)bead(X(2*r),Y(2*r),C.blue)
    }
    if(stage===2)path([[88,261],[259,159],[430,Y(2-2*u)]],C.green,5)
    for(let i=0;i<3;i++){
      let h=1-Math.min(1,Math.abs(2*f-i))
      bead(X(i),Y(i===1?1:0),C.green,6+h*4)
    }
    txt(575,53,'异或目标',C.green,21)
    txt(575,99,'s     0     1     2',C.dim)
    txt(575,135,'y     0     1     0',C.green,21)
    if(stage>0){
      txt(575,194,'h₁ = ReLU(s)',C.blue)
      txt(575,232,'h₂ = ReLU(s − 1)',C.orange)
    }
    if(stage===2)tile(575,287,210,47,'h₁ − '+(2*u).toFixed(1)+' h₂',C.green,21)
  })
  make(5,({t,txt,curve,bead,line,C})=>{
    txt(360,32,'损失 L = 5w²       更新 w ← (1 − 10η)w',C.text,21)
    ;[.05,.15,.20].forEach((rate,i)=>{
      const x=135+i*225,c=[C.cyan,C.green,C.orange][i]
      txt(x,78,'η = '+rate.toFixed(2),c,22)
      const X=v=>x+86*v,Y=v=>255-128*v*v
      curve(X(-1.05),X(1.05),r=>Y(2.1*r-1.05),C.grid,4)
      line(X(-1.1),255,X(1.1),255,C.grid)
      const f=1-10*rate,step=t*6,k=Math.floor(step)
      const w=mix(f**k,f**(k+1),ease(step-k))
      for(let j=0;j<=k;j++)bead(X(f**j),Y(f**j),c,3)
      bead(X(w),Y(w),c,8)
      txt(x,291,'第 '+k+' 步  w='+((f**k).toFixed(2)),c,18)
    })
  })
  // Lagrange interpolation on nine points, compared with the two least-squares fits.
  const data=[-.07,-.48,-1.06,-.56,-.15,.69,1.12,.58,.03]
  function polynomial(n){
    const v=data.map((_,i)=>Array.from({length:n+1},(_,k)=>(i/4-1)**k))
    const m=v[0].map((_,i)=>Array.from({length:n+2},(_,j)=>v.reduce((s,row,r)=>s+row[i]*(j<=n?row[j]:data[r]),0)))
    for(let i=0;i<=n;i++){
      const d=m[i][i];m[i]=m[i].map(x=>x/d)
      m.forEach((r,j)=>{if(i!==j){const b=r[i];m[j]=r.map((x,k)=>x-b*m[i][k])}})
    }
    return x=>m.reduce((s,row,i)=>s+row[n+1]*(x**i),0)
  }
  const fits=[1,3,8].map(polynomial)
  make(6,({t,stage,S,R,txt,line,curve,dot,bead,C})=>{
    const x=f=>46+406*f,y=a=>172-69*a
    const f=fits[stage],k=stage===0?R(0,1/3):S(stage/3,stage/3+.29)
    const pred=u=>stage===0?f(u):mix(fits[stage-1](u),f(u),k)
    line(46,172,452,172,C.grid);line(249,57,249,285,C.grid)
    txt(249,33,'训练点',C.cyan,19);txt(391,33,'验证点',C.orange,19)
    txt(86,33,'示意数据',C.dim,18)
    let train=0,val=0
    data.forEach((a,i)=>{
      let u=i/8
      train+=(pred(2*u-1)-a)**2/9
      dot(x(u),y(a),5,C.cyan)
      if(i===8)return
      u+=1/16
      const b=Math.sin(Math.PI*(2*u-1))
      val+=(pred(2*u-1)-b)**2/8
      line(x(u),y(b),x(u),y(pred(2*u-1)),C.orange,2)
      dot(x(u),y(b),5,C.orange)
    })
    curve(46,452,u=>y(pred(2*u-1)),C.blue,3,stage?1:k)
    if(!stage)bead(x(k),y(pred(2*k-1)),C.blue)
    txt(581,62,[1,3,8][stage]+' 次拟合'+(stage&&k<1?'过渡':''),C.blue,21)
    txt(581,123,'训练 MSE',C.cyan)
    txt(581,158,train.toFixed(4),C.text,24)
    txt(581,212,'验证 MSE',C.orange)
    txt(581,247,val.toFixed(4),C.text,24)
    txt(249,303,'x ∈ [−1, 1]',C.dim,18)
  })
  make(7,({t,stage,S,R,txt,tile,line,box,bead,C})=>{
    const f=S(.33,.59),r=S(.685,1),gap=94-50*f
    txt(68,34,'语料',C.dim,19)
    txt(277,34,'相邻符号',C.text,20)
    line(454,26,454,302,C.grid)
    ;['小猫跑','小猫睡','小狗跑'].forEach((s,i)=>{
      const y=98+i*79,m=i<2&&f>.96
      txt(68,y,'0'+(i+1),C.dim)
      if(m)tile(205,y,128,53,'小猫',C.cyan,23)
      else [...s].slice(0,2).forEach((a,j)=>{
        const u=i<2?gap:94
        tile(205+(j-.5)*u,y,Math.min(76,u-4),53,a,i<2?C.cyan:C.dim,23,t>=i*.10&&i<2)
      })
      tile(i<2?346-38*f:346,y,76,53,s[2],C.blue,23)
    })
    if(!stage)bead(112,89+R(0,1/3)*170,C.cyan,5)
    txt(575,67,'小 + 猫',C.cyan,25)
    txt(575,112,'出现 '+(t<.10?1:2)+' 次',C.text,22)
    txt(575,171,'长度  9 → '+(f>.96?'7':'?'),C.green,22)
    if(stage===2){
      txt(575,220,'展开检查',C.dim,18)
      ;['小','猫'].forEach((v,i)=>tile(575+(i-.5)*(54+44*r),268,50,46,v,C.cyan,21))
    }
  })
  make(8,({stage,t,R,S,txt,tile,line,meter,flow,C})=>{
    const n=Math.min(10,Math.floor(t*31)+1),next=stage===2
    txt(360,31,'二元模型 · 只看上一个字',C.text,21)
    ;['小','猫'].forEach((s,i)=>{
      const y=115+i*128,sel=+next===i,c=sel?C.cyan:C.dim
      tile(75,y,60,60,s,c,26,sel)
      let m=i?Math.min(8,n):n
      for(let j=0;j<(i?8:10);j++){
        const a=j<(i?6:8)
        tile(141+31*j,y,28,38,j<m?(i?(a?'跑':'睡'):(a?'猫':'狗')):'',a?C.blue:C.orange,18,j<m)
      }
      txt(279,y-40,'计数  '+m+' 次',c,18)
      for(let k=0;k<2;k++){
        const u=k?C.orange:C.blue,p=i?(k?.25:.75):(k?.2:.8)
        const f=i?S(.72,.98):S(.33,.62)
        const by=y+(k-.5)*42
        txt(471,by,i?(k?'睡':'跑'):(k?'狗':'猫'),u,20)
        meter(493,by,111,20,p*f,u)
        if(f>.96)txt(650,by,p.toFixed(2),u,18)
      }
    })
    if(next)flow(460,163,85,202,R(.665,.93),C.blue)
  })
  make(9,({stage,t,S,R,txt,tile,box,bead,line,C})=>{
    if(stage!==2){
      const layer=stage===0?Math.min(7,Math.floor(t*24)):7
      const sel=stage===1?Math.min(8,Math.ceil((t-1/3)*24)):0
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        const valid=(i+j+layer)%8===0&&i<sel
        const x=82+j*31,y=58+i*31
        const light=stage===0&&i+j/8<=8*(t*24-layer)
        box(x,y,25,25,valid?C.orange:light?C.blue:C.blue+'66',valid?C.orange:C.blue,4)
        if(i===sel-1&&valid)bead(x+12,y+12,C.orange,6)
      }
      txt(202,31,'景物编号 →',C.dim)
      txt(40,158,'地',C.dim);txt(40,188,'点',C.dim)
      txt(515,62,'角色编号  '+layer,C.cyan,22)
      txt(515,119,'8 × 8 × 8 = 512',C.text,25)
      txt(515,174,'(角色 + 地点 + 景物) % 8',C.dim,18)
      txt(515,212,'余数 0  →  留出验证',C.orange,20)
      txt(515,274,'总计 448 训练 / 64 验证',C.green,20)
      return
    }
    const s='小猫在山上看见月亮，',n=Math.min(8,Math.floor(R(2/3,1)*9))
    txt(360,40,'原句开头  ·  '+s,C.text,21)
    txt(63,111,'输入',C.dim);txt(63,231,'标签',C.dim)
    for(let j=0;j<9;j++){
      let x=139+62*j
      tile(x,111,53,50,s[j],C.blue,22,j<=n)
      line(x,143,x,196,j<=n?C.cyan:C.grid,2)
      tile(x,231,53,50,s[j+1],C.cyan,22,j<=n)
    }
    txt(360,293,'用前缀「'+s.slice(0,n+1)+'」预测「'+s[n+1]+'」',C.cyan,20)
  })
  make(10,({stage,t,S,R,txt,tile,meter,bead,line,C})=>{
    const a=Math.min(2,Math.floor(R(0,1/3)*3)),p=soft([1,0,0])
    txt(162,34,'因果遮罩',C.text,20)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const valid=j<=i
      tile(88+j*78,104+i*73,67,60,valid?'✓':'×',valid?C.cyan:C.red,25,i===a)
    }
    if(!stage){const progress=R(0,1/3)*3;bead(36,104+73*a,C.cyan,6);line(55,142+73*a,55+(a*78+65)*(progress-a),142+73*a,C.cyan,3)}
    line(308,45,308,281,C.grid)
    txt(357,34,'分数',C.dim)
    txt(484,34,'第三行概率',C.blue)
    txt(637,34,'值',C.dim)
    let sum=0
    for(let i=0;i<3;i++){
      const y=104+i*73,f=S(.33+i*.055,.55+i*.055),v=[10,0,5][i],q=S(.67+i*.09,.81+i*.09)
      txt(357,y,[1,0,0][i],C.text,22)
      meter(397,y,100,21,p[i]*f,C.blue)
      txt(544,y,f>.94?p[i].toFixed(3):'·',C.blue,18)
      tile(637,y,65,45,v,C.orange,20,q>0)
      sum+=q*v*p[i]
    }
    txt(159,304,'行：查询　列：键',C.dim,18)
    txt(499,304,stage<2?'仅对可见位置归一化':'加权累加  '+sum.toFixed(2),C.orange,21)
  })
  make(11,({stage,t,S,R,txt,dot,arrow,ring,bead,line,path,tile,C})=>{
    const x=185,y=169,r=119
    const a=.5+.5*S(0,1/3),b=S(1/3,2/3),d=S(2/3,.965)
    const j=1+3*b,i=j+2*a+3*d
    const u=j*Math.PI/6,v=i*Math.PI/6
    ring(x,y,r,C.grid,2);line(x-141,y,x+141,y,C.grid);line(x,y-134,x,y+134,C.grid)
    for(let k=0;k<12;k++)dot(x+r*Math.cos(k*Math.PI/6),y-r*Math.sin(k*Math.PI/6),3,C.dim)
    const X=(p,w=r)=>x+w*Math.cos(p),Y=(p,w=r)=>y-w*Math.sin(p)
    const arc=Array.from({length:41},(_,n)=>[X(mix(u,v,n/40),52),Y(mix(u,v,n/40),52)])
    path(arc,C.orange,3)
    ;[[u,C.cyan,'K'],[v,C.purple,'Q']].forEach(([p,c,label],k)=>{
      arrow(x,y,X(p),Y(p),c,3)
      bead(X(p),Y(p),c,5)
      if(k||a>.25)txt(X(p,139),Y(p,139),label,c,20)
    })
    txt(516,50,'单位向量 · 每步 30°',C.text,20)
    txt(516,102,'K 角度   '+(j*30).toFixed(0)+'°',C.cyan,21)
    txt(516,146,'Q 角度   '+(i*30).toFixed(0)+'°',C.purple,21)
    txt(516,198,'相对角   '+((i-j)*30).toFixed(0)+'°',C.orange,22)
    tile(516,265,288,60,'Q · K = '+Math.cos(v-u).toFixed(3),C.green,23)
  })
  make(12,({stage,t,S,R,txt,arrow,line,dot,bead,tile,C})=>{
    const scale=1+9*S(2/3,1),r=Math.sqrt(12.5)*scale
    const x=75,y=265
    line(x,y,x+244,y,C.grid);line(x,y,x,47,C.grid)
    const unit=40/(1+.70*(scale-1))
    const end=1
    const X=x+3*scale*unit*end,Y=y-4*scale*unit*end
    line(X,y,X,Y,C.grid,2,true);line(x,Y,X,Y,C.grid,2,true)
    arrow(x,y,X,Y,C.blue,4)
    txt(X,y+24,(3*scale).toFixed(1),C.blue,18)
    txt(x-9,Y,(4*scale).toFixed(1),C.blue,18,'right')
    const normalized=S(.333,.64)
    const m=unit*.848528137
    if(stage>0){
      const U=mix(X,x+m,normalized),V=mix(Y,y-m*4/3,normalized)
      arrow(x,y,U,V,C.cyan,4);bead(U,V,C.cyan,5)
    }
    txt(489,41,'输入  ['+(3*scale).toFixed(1)+', '+(4*scale).toFixed(1)+']',C.blue,22)
    txt(489,101,'平方均值  =  '+(12.5*scale**2).toFixed(2),C.text,21)
    if(stage===0){const f=R(0,1/3);bead(mix(x,X,f),mix(y,Y,f),C.blue,6);txt(170,44,'3² + 4² = 25',C.dim,18)}
    txt(489,162,'均方根  =  '+r.toFixed(3),C.orange,22)
    tile(489,229,331,56,stage===0?'除以均方根':'[ 0.849, 1.131 ]',C.cyan,22,stage!==0)
    txt(489,291,'动态刻度 · 忽略 ε',C.dim,18)
  })
  make(13,({stage,t,R,S,txt,line,arrow,bead,tile,ring,C})=>{
    const x=83,y=251,u=45
    const f=stage===0?.05+.95*S(0,.324):1-.8*S(1/3,2/3)
    line(x,y,x+223,y,C.grid);line(x,y,x,46,C.grid)
    for(let j=1;j<=4;j++){
      line(x+u*j,y,x+u*j,67,C.grid,1,true)
      line(x,y-u*j,x+u*4,y-u*j,C.grid,1,true)
      txt(x-32,y-u*j,j,C.dim);txt(x+u*j,y+39,j,C.dim)
    }
    ring(x,y,u,C.orange,2)
    line(x,y,x+3*u,y-4*u,C.blue,2,true)
    let len=stage===2?1-S(.92,1):1
    const X=x+3*f*u*len,Y=y-4*f*u*len
    if(len>.16)arrow(x,y,X,Y,C.cyan,4)
    bead(X,Y,C.cyan,6)
    txt(495,42,'梯度裁剪 · 阈值 1',C.orange,21)
    txt(495,94,'梯度  ('+(3*f*len).toFixed(2)+', '+(4*f*len).toFixed(2)+')',C.cyan,21)
    txt(495,141,'范数  '+(5*f*len).toFixed(2),C.text,23)
    if(stage<2){
      tile(495,226,326,56,stage===0?'反传累积梯度':'统一缩放到原来的 20%',C.blue)
    }else{
      const a=S(.67,.91)
      txt(495,187,'示意 SGD · 学习率 0.1',C.dim,18)
      tile(495,236,326,57,'参数  ('+(1-.06*a).toFixed(3)+', '+(1-.08*a).toFixed(3)+')',C.green,20)
      txt(495,296,t>.92?'更新完成 · 梯度清零':'沿负梯度方向更新',C.dim,18)
    }
  })
  make(14,({stage,t,R,S,txt,tile,line,box,dot,C})=>{
    const ix=t<1/3?0:t<.515?1:2,count=[0,56,64][ix]
    if(stage<2){
      for(let j=0;j<64;j++){
        const x=47+j%8*32,y=43+Math.floor(j/8)*32
        const u=R([0,.333,.515][ix],[.33,.51,.66][ix])
        const hit=j<count
        box(x,y,25,25,hit?C.green+'45':C.red+'20',hit?C.green:C.red,5)
        if(j<=u*64)dot(x+12.5,y+12.5,3.7,hit?C.green:C.red)
      }
      txt(493,48,'第 '+[1,50,300][ix]+' 步 · CPU 实测',C.text,20)
      txt(493,100,'整句完全匹配',C.dim,18)
      txt(493,148,count+' / 64',count?C.green:C.red,34)
      txt(493,213,'验证损失  '+[3.6724,.3776,.3104][ix],C.dim,20)
      tile(493,266,274,51,'PPL  '+[39.347,1.459,1.364][ix],C.orange,22)
    }else{
      const s='小猫在山上看见月亮，小猫说月亮真美。'
      const n=Math.floor(R(.666,1)*18)
      txt(360,48,'同一句话，两种评估范围',C.text,22)
      txt(216,114,'已知提示',C.blue);txt(541,114,'待生成后缀',C.green)
      for(let j=0;j<s.length;j++){
        tile(54+j*36,164,33,46,s[j],j<10?C.blue:C.green,20,j<=n)
      }
      line(397,206,686,206,C.green,3)
      txt(541,231,'整句匹配检查后缀（含换行）',C.green,18)
      line(74,265,686,265,C.orange,3)
      txt(360,293,'困惑度还覆盖提示中的预测位置',C.orange,19)
    }
  })
  make(15,({stage,t,R,S,txt,tile,line,box,bead,C})=>{
    txt(96,36,'键位置',C.dim,19)
    const n=R(0,1/3)*5
    for(let j=0;j<5;j++){
      let x=196+104*j
      tile(x,55,85,51,j,j<3?C.blue:C.cyan,22,n>j)
      if(n>j&&n<j+1)bead(x-32+64*(n-j),89,j<3?C.blue:C.cyan,4)
    }
    for(let i=0;i<2;i++){
      const y=143+74*i
      txt(85,y,'查询 '+(i+3),C.cyan,20)
      for(let j=0;j<5;j++){
        const ok=j<=3+i,missing=j>i&&ok
        const gone=stage===2&&missing&&R(.666,.98)*6>(i*3+j-i-1)
        const active=t>1/3&&(stage===2||R(1/3,2/3)*10>=i*5+j)
        tile(196+104*j,y,85,58,active?gone?'误挡':ok?'✓':'×':'·',gone?C.red:ok?C.green:C.dim,20,active)
      }
    }
    if(!stage){
      txt(300,291,'缓存  P = 3',C.blue,20)
      txt(558,291,'新增  T = 2',C.cyan,20)
    }else txt(360,290,stage===1?'正确：键位置 j ≤ 3 + i':'误用 j ≤ i   ·   每行少读 3 个键',stage===1?C.green:C.red,21)
  })
  make(16,({stage,t,R,S,txt,tile,line,box,bead,C})=>{
    const T=1-.5*S(1/3,.48)+1.5*S(.48,2/3)
    const p=soft([4/T,3/T])[0]
    txt(42,37,'词表编号',C.dim,18,'left')
    txt(190,37,'分数',C.dim,18)
    ;[1,4,3,-1].forEach((v,i)=>{
      const selected=i===1||i===2,y=90+i*55
      const c=selected?(i===1?C.blue:C.orange):C.dim
      tile(74,y,65,43,i,c,19,selected)
      tile(190,y,78,43,v,c,21,selected)
      if(stage===0&&selected)line(235,y,235+65*S(i===1?.02:.155,i===1?.15:.32),y,c,3)
    })
    if(!stage){
      txt(482,40,'Top-k · 保留两项',C.text,21)
      tile(473,145,282,46,'局部 0  →  词表 1',C.blue,21,t>.12)
      tile(473,200,282,46,'局部 1  →  词表 2',C.orange,21,t>.29)
    }else{
      const a=300,w=370
      txt(483,58,'温度 τ = '+T.toFixed(2),C.text,22)
      txt(367,118,pct(p),C.blue,20)
      txt(600,118,pct(1-p),C.orange,20)
      box(a,148,w,32,C.orange,null,6)
      box(a,148,w*p,32,C.blue,null,6)
      txt(a,210,'0',C.dim);txt(a+w,210,'1',C.dim)
      if(stage===2){
        const x=a+w*.8*S(.67,.88)
        line(x,133,x,194,C.text,3);bead(x,194,C.text,5)
        txt(482,264,t<.87?'抽样点移动到 0.80':'0.80 → 局部 1 → 词表 2',C.orange,21)
      }
    }
  })
  make(17,({stage,t,R,S,txt,curve,line,dot,bead,tile,C})=>{
    const u=S(2/3,.956),b=4**u
    const LogN=stage===0?mix(-3,3,R(0,1/3)):stage===1?3*(1-S(1/3,2/3)):u
    const n=2**LogN,d=20*b/n
    const X=l=>59+(l+3)*62,Y=y=>273-(y-3)*178
    function loss(l,m){return 1.5+2**(-.3*l)+(m/2**l)**(-.3)}
    line(59,57,59,273,C.grid);line(59,273,443,273,C.grid)
    txt(240,31,'示意损失 · 越低越好',C.text,19)
    curve(59,431,x=>Y(loss(6*x-3,1)),C.blue,3)
    if(stage===2)curve(59,431,x=>Y(loss(6*x-3,b)),C.green,3)
    const y=Y(loss(LogN,b))
    line(X(LogN),y,X(LogN),273,C.orange,2,true);bead(X(LogN),y,C.orange,7)
    for(let j=-3;j<=3;j++)txt(X(j),297,2**j,C.dim,17)
    txt(564,61,'计算量 ≈ 6ND',C.text,20)
    txt(564,112,'预算 × '+b.toFixed(2),stage===2?C.green:C.blue,21)
    txt(564,164,'参数 N = '+n.toFixed(3)+' B',C.orange,19)
    txt(564,211,'词数 D = '+d.toFixed(1)+' B',C.cyan,19)
    txt(564,268,'横轴 N · B 为十亿',C.dim,17)
  })
  make(18,({t,stage,R,S,txt,line,box,bead,tile,C})=>{
    const power=stage===0?0:stage===1?14*S(.334,.58):14+10*S(.667,.94)
    const X=v=>45+v*627/60+627*33/60
    let x0=X(-24),x1=X(Math.log2(65504))
    box(x0,121,x1-x0,55,C.green+'22',C.green,8)
    txt(360,36,'FP16 · 非零有限值范围（含次正规数）',C.text,20)
    txt(360,82,'缩放因子  2^'+power.toFixed(1),C.blue,21)
    line(45,149,672,149,C.dim)
    txt(x0,201,'2⁻²⁴',C.dim,18)
    txt(x1,201,'65504',C.dim,18)
    const tiny=Math.log2(1e-9)+power
    if(!stage){const x=X(tiny);line(x,149,x,149+74*R(0,.31),C.cyan,2,true)}
    for(const [v,c] of [[tiny,C.cyan],[power,C.orange]]){
      const x=X(v),r=t<1/3?5+4*Math.sin(t*3*Math.PI):6
      bead(x,149,c,r)
    }
    txt(186,247,'微小梯度  10⁻⁹',C.cyan,19)
    txt(532,247,'普通梯度  1',C.orange,19)
    tile(186,293,265,43,tiny< -25?'舍入为零':tiny< -24?'次正规舍入':'可恢复近似值',C.cyan,19)
    tile(532,293,248,43,power>=16?'上溢为 ∞':'可表示',power>=16?C.red:C.green,19)
  })
  make(19,({t,stage,R,S,txt,box,line,C})=>{
    txt(360,31,'四卡数据并行 · 每参数常驻字节',C.text,21)
    const state=[['参数',2,C.cyan,S(.67,.975)],['梯度',2,C.purple,S(.52,.65)],['优化器',12,C.blue,S(.33,.49)]]
    for(let i=0;i<4;i++){
      let x=112,y=102+53*i,total=0
      txt(63,y,'卡 '+i,C.dim)
      for(const [,size,color,f] of state){
        for(let j=0;j<4;j++){
          const part=size/4*(i===j?1:1-f)
          const w=part*30
          if(w>1)box(x,y-14,w-1,28,color+(i===j?'':'90'),null,2)
          x+=w;total+=part
        }
      }
      txt(646,y,total.toFixed(1)+' B',C.text,20)
    }
    for(let i=0;i<3;i++)txt(166+i*184,63,state[i][0],state[i][2],18)
    if(!stage){
      const f=R(0,1/3)*4,k=Math.floor(f),y=102+53*k
      box(108,y-18,483*(f-k),36,C.blue+'25',C.cyan,4)
    }
    txt(360,304,!stage?'DDP · 每卡完整保存':t<.515?'ZeRO-1 · 优化器分片':t<.667?'ZeRO-2 · 再分梯度':'ZeRO-3 · 再分参数',C.text,20)
  })
  make(20,({t,stage,R,S,txt,tile,line,bead,meter,flow,C})=>{
    const bias=.2*S(.333,.64),third=bias>.1
    txt(84,37,'原始亲和度',C.dim,18);txt(282,37,'选择分数',C.dim,18)
    txt(479,37,'专家',C.dim,18);txt(624,37,'混合权重',C.dim,18)
    ;[.9,.7,.6].forEach((s,i)=>{
      const y=95+i*77,q=s+(i===2?bias:0)
      const active=i===0||(third?i===2:i===1),c=active?(i?C.cyan:C.blue):C.dim
      tile(84,y,91,45,s.toFixed(1),c,21,active)
      meter(159,y,165,21,q*(stage===0?.4+.6*S(0,.297):1),c)
      txt(363,y,q.toFixed(2),c,20)
      tile(479,y,100,51,'E'+(i+1),c,21,active)
      if(active){
        const f=stage===0?R(.03*i,.28+.04*i):stage===2?R(.67+i*.025,.93+i*.025):1
        flow(537,y,563,y,f,c)
        if(stage===2){const a=R(.67,.964);line(423,y+29,423+230*a,y+29,c,2)}
        txt(624,y,f>.90?pct(s/(third?1.5:1.6)):'…',c,21)
      }else txt(624,y,'—',C.dim,20)
    })
    txt(360,308,'三号选择偏置 +'+bias.toFixed(2)+'　·　权重仅用原始亲和度',C.orange,19)
  })
  return films
})();
