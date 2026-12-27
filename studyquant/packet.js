// In units with hbar=m=1, solve the Crank–Nicolson tridiagonal system.
// A = I + i dt H / 2. LU factors stay fixed while the potential stays fixed.
function packetModel(height,width,k){
 const dx=.1,dt=.0125,N=1401,c=dt/(4*dx*dx),end=Math.round(36/k/dt)
 const vector=()=>new Float64Array(N)
 const x=vector(),u=vector(),v=vector(),a=vector(),b=vector(),diag=vector(),ir=vector(),ii=vector()
 let norm=0,count=0
 for(let j=1;j<N-1;j++){
  x[j]=(j-700)*dx
  const z=exp(-((x[j]+18)**2)/36)
  u[j]=z*cos(k*x[j]);v[j]=z*sin(k*x[j])
  norm+=dx*z*z
  diag[j]=2*c+(j>=700&&j<700+Math.round(width/dx)?height*dt/2:0)
  const r=1+c*c*ir[j-1],s=diag[j]+c*c*ii[j-1]
  ir[j]=r/(r*r+s*s);ii[j]=-s/(r*r+s*s)
 }
 x[0]=-70;x[N-1]=70
 for(let j=1;j<N-1;j++){u[j]/=sqrt(norm);v[j]/=sqrt(norm)}
 function advance(n){
 for(let m=0;m<n&&count<end;m++,count++){
  for(let j=1;j<N-1;j++){
   const r=u[j]+diag[j]*v[j]-c*(v[j-1]+v[j+1]+b[j-1])
   const s=v[j]-diag[j]*u[j]+c*(u[j-1]+u[j+1]+a[j-1])
   a[j]=r*ir[j]-s*ii[j]
   b[j]=s*ir[j]+r*ii[j]
  }
  for(let j=N-2;j>0;j--){
   u[j]=a[j]-c*(ir[j]*v[j+1]+ii[j]*u[j+1])
   v[j]=b[j]+c*(ir[j]*u[j+1]-ii[j]*v[j+1])
  }
 }
 }
 function read(){
 let left=0,inside=0,right=0
 for(let j=1;j<N-1;j++){
 let p=dx*(u[j]**2+v[j]**2)
 if(j<700)left+=p
 else if(j<700+Math.round(width/dx))inside+=p
 else right+=p
 }
 return {left,inside,right,total:left+inside+right,time:count*dt,count}
 }
 return {u,v,x,advance,read,end}
}
function packetLab(){
 const e=$('#packet')
 e.innerHTML=`<p>一个高斯波包正从左边射向矩形势垒。按下播放，观察波包分成反射与透射两部分。切换势垒高度后，试着预测右侧最终的概率。</p>
 <div class="packetControls">${[['势垒高度 V',0,6,.1,2.6],['势垒宽度 a',.2,4,.1,1.2],['中心波数 k',1.5,3,.1,2]].map(([label,min,max,step,val])=>`<label>${label}<b></b><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`).join('')}</div>
 <canvas id="wave" aria-label="波包概率密度随时间演化"></canvas>
 <div id="probability"></div>
 <div class="actions"><button id="animate" class="primary">播放</button><button class="secondary" id="step">前进 40 步</button><button class="secondary" id="rewind">回到起点</button><button class="secondary" id="end">查看末态</button></div>
 <details><summary>数值方法与验收指标</summary>
 <p>选取 ℏ=m=1 的无量纲单位，i∂ψ/∂t=−½∂²ψ/∂x²+Vψ。初态 ψ∝exp[−(x+18)²/36] exp(ikx)，位置标准差为 3，中心动量对应的动能为 k²/2。动量有展宽，因此波包透射概率不必等于单色平面波的透射率。</p>
 <p>图中显示 x∈[−42,42]，积分覆盖整个 [−70,70]，边界波函数为零。网格间距 0.1，时间步长 0.0125，区间 [0,a) 内为常势垒。纵轴是概率密度，色带高度只标示势垒区域。为减少边界反射，实验在 t≈36/k 停止。</p>
 <p>把二阶空间导数替换为中心差分，每一步解 (I+iΔtH/2)ψ′=(I−iΔtH/2)ψ。这是 Crank–Nicolson 格式。检查总概率接近 1，再比较无势垒与高势垒。左侧概率包含尚未到达的入射波，只有在充分分离后才近似等于反射率。</p>
 <p>配套 Python 程序用分步傅里叶法独立求解。边界和离散方式不同，比较时要看随网格加密而变化的误差。若末态仍有较多势垒内概率，需要扩大计算区域并延长演化时间。</p>
 </details>
 <div class="actions"><a download href="packet.py" class="ref">${I('download')} 下载数值模拟</a><a class="ref" href="#lesson/13">时间演化 ${I('arrow')}</a><a class="ref" href="#labs/7">平面波透射 ${I('arrow')}</a></div>`
 const canvas=$('#wave'),g=canvas.getContext('2d'),controls=[...e.querySelectorAll('input')]
 let sim,H,A,K,frame=0
 function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight,scale=2
 canvas.width=w*scale;canvas.height=h*scale;g.scale(scale,scale)
 const X=x=>28+(x+42)/84*(w-42),Y=p=>h-31-(h-66)*p/.55
 g.fillStyle='#081224';g.fillRect(0,0,w,h)
 g.fillStyle='#f8be6955';if(H>0)g.fillRect(X(0),29,X(A)-X(0),Y(0)-29)
 g.font='12px sans-serif'
 for(let j=0;j<=5;j++){
 g.strokeStyle='#22334c';g.beginPath();g.moveTo(28,Y(j/10));g.lineTo(w-14,Y(j/10));g.stroke()
 g.fillStyle='#a1b2cd';g.fillText((j/10).toFixed(1),4,Y(j/10)+4)
 }
 for(let x=-40;x<=40;x+=10)g.fillText(x,X(x)-7,h-10)
 let q=sim.read()
 g.fillStyle='#83ceff';g.fillText('|ψ|²     t = '+q.time.toFixed(2)+'     k²/2 = '+fmt(K*K/2),12,20)
 g.strokeStyle='#63d2ff';g.lineWidth=2;g.beginPath()
 for(let j=280;j<=1120;j++)g.lineTo(X(sim.x[j]),Y(sim.u[j]**2+sim.v[j]**2))
 g.stroke();g.lineTo(X(42),Y(0));g.lineTo(X(-42),Y(0));g.closePath();g.fillStyle='#39a5fe42';g.fill()
 $('#probability').textContent='左侧 '+q.left.toFixed(4)+'　势垒区 '+q.inside.toFixed(4)+'　右侧 '+q.right.toFixed(4)+'　总概率 '+q.total.toFixed(7)
 }
 function stop(){cancelAnimationFrame(frame);frame=0;e.querySelector('#animate').textContent='播放'}
 function reset(){stop();[H,A,K]=controls.map(x=>{x.previousElementSibling.textContent=x.value;return +x.value});sim=packetModel(H,A,K);draw()}
 controls.forEach(el=>el.oninput=reset)
 function tick(){
 if(!canvas.isConnected)return
 sim.advance(6);draw()
 if(sim.read().count<sim.end)frame=requestAnimationFrame(tick)
 else stop()
 }
 $('#animate').onclick=()=>{if(frame)return stop();if(sim.read().count>=sim.end)reset();$('#animate').textContent='暂停';tick()}
 $('#step').onclick=()=>{stop();sim.advance(40);draw()}
 $('#rewind').onclick=reset
 $('#end').onclick=()=>{stop();sim.advance(sim.end);draw()}
 reset()
}
