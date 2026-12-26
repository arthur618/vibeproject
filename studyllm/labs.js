function labs(tab=0){
 const ex=[
 ['梯度下降','观察学习率如何改变收敛速度。对 f(x) = x²，从 x = 4 开始，连续更新 12 次。',[['学习率 η',0,1.15,.05,.15]],([a])=>{
 let x=4,series=[]
 for(let i=0;i<=12;i++){series.push(x);x*=1-2*a}
 let m=Math.max(5,...series.map(Math.abs))
 return '<svg viewBox="0 0 600 230" style="width:100%"><path d="M20 115H580" stroke="currentColor" opacity=".4"/><polyline fill="none" stroke="var(--blue)" stroke-width="2.5" points="'+series.map((y,i)=>(24+i*46)+','+(115-y/m*95)).join(' ')+'"/>'+series.map((y,i)=>'<circle fill="var(--blue)" cx="'+(24+i*46)+'" cy="'+(115-y/m*95)+'" r="4"/>').join('')+'</svg><p>第 12 步 x = '+series[12].toPrecision(4)+'　'+(a===0?'停止更新':a===1?'等幅振荡':a>1?'振荡发散':a>.5?'振荡收敛':a===.5?'一步到达最低点':'单调收敛')+'</p>'
 },'更新公式 x ← (1 − 2η)x。把学习率从 0.5 推至 1.05，找出振荡开始和发散开始的分界。',2],
 ['注意力权重','固定四个位置的注意力分数 [1, 3, 0, 2]。在因果掩码下，当前位置只能访问自己与之前的词。',[['查询位置',1,4,1,4],['温度',.1,3,.1,1]],([n,t])=>{
 let a=[1,3,0,2].map((s,i)=>i<n?Math.exp(s/t):0),sum=a.reduce((a,b)=>a+b)
 return a.map((v,i)=>bar(['小猫','在','窗边','睡觉'][i],v/sum,i<n?(v/sum*100).toFixed(2)+'%':'已屏蔽')).join('')
 },'先把不可访问位置设为负无穷，再计算 softmax(分数 / 温度)。尝试把查询位置改到 2，然后调低温度，检查剩余概率之和。',9],
 ['KV Cache 与 MLA','比较一个假想的 32 层模型，每层有 32 个查询头，键和值各 128 维。MLA 缓存 512 维潜向量和 64 维旋转键。',[['并发序列',1,32,1,4],['每条上下文长度（Ki tokens）',1,128,1,8],['每元素字节数',1,4,1,2]],([b,t,d])=>{
 let unit=b*t*1024*32*d/2**30
 return [['MHA',8192],['GQA · 8 头',2048],['MQA',256],['MLA',576]].map(([k,v])=>bar(k,v/8192,(v*unit).toFixed(3)+' GiB')).join('')
 },'占用 = 并发 × 长度 × 层数 × 每层每词元素数 × 每元素字节。这里只比较缓存载荷，忽略权重、分页、量化元数据和临时空间。思考为什么 MLA 未必比 MQA 更省。',27],
 ['采样温度','假设下一个词有四个候选，原始分数为 [4, 3, 2, 1]。调节温度与 top-k，再做 1,000 次随机采样。',[['温度',.1,3,.1,.8],['top-k',1,4,1,3]],([t,k])=>{
 let a=[4,3,2,1].map((s,i)=>i<k?Math.exp(s/t):0),sum=a.reduce((x,y)=>x+y),ns=[0,0,0,0]
 for(let i=0;i<1000;i++){let r=Math.random()*sum;for(let j=0;j<k;j++)if((r-=a[j])<0){ns[j]++;break}}
 return a.map((v,i)=>bar(['晴天','阴天','小雨','大雪'][i],v/sum,(v/sum*100).toFixed(1)+'% · '+ns[i]+' 次')).join('')+'<button class="secondary" id="resample">重新采样</button>'
 },'条形长度表示理论概率，数字同时展示实际次数。把 top-k 设为 1，再提高温度，解释为何采样结果依然固定。',15],
 ['RoPE 旋转','在一个二维通道对中，让同一个单位向量按位置旋转。蓝色是查询，紫色是键。',[['查询位置',0,32,1,8],['键位置',0,32,1,4],['每步弧度',.05,1,.05,.25]],([q,k,t])=>{
 const line=(pos,c)=>'<line x1="140" y1="110" x2="'+(140+90*Math.cos(pos*t))+'" y2="'+(110-90*Math.sin(pos*t))+'" stroke="'+c+'" stroke-width="3"/><circle cx="'+(140+90*Math.cos(pos*t))+'" cy="'+(110-90*Math.sin(pos*t))+'" r="5" fill="'+c+'"/>'
 return '<svg viewBox="0 0 280 220" style="height:230px;width:100%"><path d="M20 110H260M140 5V215" stroke="var(--muted)" opacity=".5"/><circle cx="140" cy="110" r="90" fill="none" stroke="var(--muted)"/>'+line(q,'#4188ff')+line(k,'#b076ff')+'</svg><p>相对角度 '+((q-k)*t).toFixed(2)+' rad　点积 '+Math.cos((q-k)*t).toFixed(4)+'</p>'
 },'把两个位置同时加 3，点积保持不变。这个实验只展示位置旋转，不施加因果掩码。真实 RoPE 在不同通道对上使用不同频率。',10],
 ['JEPA 表征','模拟两个样本的二维表征。目标分别为 [a, −a]、[−a, a]，预测在第一维上有共同误差 e。',[['目标幅度 a',0,2,.1,1],['预测误差 e',0,1,.05,.2]],([a,e])=>{
 return bar('均方误差',e*e/2,(e*e/2).toFixed(3))+bar('目标标准差',a/2,a.toFixed(2))+bar('样本间距',a/2,(Math.sqrt(8)*a).toFixed(2))+'<p>'+(a===0?'两个样本得到完全一样的目标表示。':'这些目标仍然可以区分两个样本。')+'</p>'
 },'先令 e=0，再把 a 降到 0。预测始终准确，样本却失去可区分性。这里用均方误差演示表征坍塌，三个条形分别以 1、2、4√2 为满刻度。',37]
]
 const [title,sub,ctrl,calc,tip,link]=ex[tab]
 main.innerHTML=`<div class="wrap page">${heading('交互实验','调节参数，先预测结果，再用计算检验直觉。')}<div class="tabs">${ex.map(([t],i)=>'<button class="'+(tab===i?'selected':'')+'" onclick="labs('+i+')">'+t+'</button>').join('')}</div>
 <div class="box"><h3>${title}</h3><p>${sub}</p><div class="lab"><div>${ctrl.map(([label,min,max,step,v])=>`<label>${label} <b></b><input type="range" min="${min}" max="${max}" step="${step}" value="${v}"></label>`).join('')}</div><div id="chart"></div></div><p>${tip}</p><a class="ref" href="#lesson/${link}">阅读相关课程 ${I('arrow')}</a></div></div>`
 function bar(name,p,val){return '<div class="metric">'+name+'<div><i style="width:'+100*p+'%"></i></div>'+val+'</div>'}
 const inputs=[...document.querySelectorAll('.lab input')]
 function update(){
 $('#chart').innerHTML=calc(inputs.map(e=>{e.previousElementSibling.textContent=e.value;return +e.value}))
 if($('#resample'))$('#resample').onclick=update
 }
 inputs.forEach(e=>e.oninput=update);update()
}
