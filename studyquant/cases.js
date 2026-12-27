const sourceLines=[656.28518,486.13615,434.0462,410.174,397.0072,388.9049,383.5384]
const cases=[
 ['氢光谱反演','从七条实测谱线拟合氢原子的里德伯常数'],
 ['消除橱窗反光','为什么转动偏振镜就能拍清展品？','光学摄影',6,'假设反射光的 80% 为同一方向的线偏振光，其余 20% 为非偏振光。理想偏振镜的透光方向与主要偏振方向成 75°。进入镜头的反射光占原强度的百分之几？','%',100*(.8*cos(rad(75))**2+.1),'线偏振部分乘 cos²θ，非偏振部分在一个方向上的平均投影强度为一半。','I/I₀ = 0.8 cos²75° + 0.2/2 ≈ 0.1536。即便转到 90° 也还有 10% 的背景。曝光补偿和镜片吸收都会改变相机最终亮度。','先固定相机曝光，旋转镜片测量最大和最小亮度。为什么在自动曝光下很难从照片反推偏振比例？',2],
 ['读懂激光测距','镜面移动多少会使一条亮纹扫过探测器？','精密计量',5,'迈克耳孙干涉仪使用 632.8 nm 激光。一个反射镜在真空中沿光轴移动，中心探测器记录到 15 个完整明暗周期。求镜面移动距离的绝对值。','μm',4.746,'光从分束器走到镜子还要返回。','镜面移动 Δx，光程差改变 2Δx。15 个周期对应 15λ，故 Δx=15×632.8/2 nm=4.746 μm。若只记强度而没有相位参考，不能唯一判断运动方向。','把装置放入折射率随温度变化的空气中，镜子静止也可能有条纹移动。怎样加一条参考光路？',0],
 ['太阳能电池的截止波长','红外光子有没有足够的能量激发电子？','半导体',8,'室温硅的带隙按 1.12 eV 估算。假设一个光子至少需要提供带隙能量，估算最长波长。','nm',1239.842/1.12,'使用 hc≈1239.842 eV·nm。','λ≈hc/Eg≈1107 nm。硅是间接带隙材料，近带边吸收还受声子参与和层厚影响。这个估算不代表所有更短的光都能转化为电流。','比较 850 nm 和 1550 nm 两种通信光源。若只考虑单光子带间吸收，哪种更适合用硅探测器？',4],
 ['电子显微镜的波长','加速电压怎样决定物质波尺度？','电子光学',9,'电子从静止经 100 kV 电势差加速，动能为 100 keV。取电子静能 511 keV，hc=1239.842 keV·pm。求相对论德布罗意波长。','pm',1239.842/sqrt(100*1122),'总能量平方满足 (K+mc²)²=(pc)²+(mc²)²。','pc=√[K(K+2mc²)]，所以 λ≈3.70 pm。波长很短只是分辨率的一个条件，像差、样品稳定性和电子剂量也会限制分辨率。','用非相对论近似再算一次。电压越高，忽略相对论带来的相对误差如何变化？',5],
 ['看见原子台阶','扫描隧道显微镜为什么对高度敏感？','表面科学',15,'真空间隙近似矩形势垒，V−E=4 eV。针尖向外移动 0.10 nm，假设态密度和偏压不变。按厚势垒近似，剩余电流占最初的百分之几？','%',100*exp(-2*5.123167*2*.1),'电流之比约为 exp(−2κΔz)，κ≈5.123√[(V−E)/eV] nm⁻¹。','κ≈10.25 nm⁻¹，电流降到约 12.9%。恒流模式通过反馈调节针尖高度。局域电子态密度也影响电流，图像中的突出区域不一定是几何凸起。','试把势垒改到 2 eV。为什么两种材料的同一真实台阶可能在恒流图中呈现不同高度？',7],
 ['量子点的颜色','把受限区域减半，跃迁能会增加多少？','纳米材料',14,'以一维无限深势阱为教学模型，电子 Eₙ=0.376 n²/L² eV，其中 L 用 nm 表示。阱宽为 2 nm，求从 n=1 到 n=2 的能量差。','eV',.282,'跃迁能取末态与初态的能量之差。','ΔE=3×0.376/4=0.282 eV。宽度减半，能量差增为四倍。真实发光量子点要考虑带隙、电子和空穴的有效质量、有限势垒与库仑作用。不能直接用本题结果当作发光峰。','把阱宽增加 10%，比较直接计算的能量变化和微分近似 ΔE/E≈−2ΔL/L。',6],
 ['磁共振成像的频率','为什么不同磁场需要不同的射频线圈？','医学成像',27,'氢核回旋磁比 γ/(2π)≈42.58 MHz/T。估算 3.0 T 静磁场中氢核的拉莫尔频率，忽略局部屏蔽。','MHz',127.74,'题中给的是普通频率与磁场的比例。','f=γB/(2π)=42.58×3≈127.74 MHz。这里没有再乘 2π。实际设备通过磁场梯度把空间位置映射到频率和相位，组织弛豫也会改变图像对比度。','磁场梯度为 0.020 T/m 时，相隔 1 cm 的两个位置相差约 8.52 kHz。试从公式验证。',9],
 ['用光钟测高度','升高一层楼，原子钟会快多少？','相对论测地',32,'近地面静止两钟相差 3 m。取 g=9.81 m/s²，c=299792458 m/s。按弱场近似，较高的钟经过一天比另一台多走多少皮秒？','ps',9.81*3/299792458**2*86400*1e12,'相对频差约为 gΔh/c²，1 ps=10⁻¹² s。','时差约为 28.3 ps。高处引力势较大，钟走得略快。实际测量还要评估潮汐、钟自身系统频移与频率传输噪声。','若能分辨 10⁻¹⁸ 的相对频差，近地表对应的理想高度尺度约为 9 mm。',3],
 ['一次纠缠检验','有限统计量能否支持违反经典界限？','量子基础',30,'四个独立设置测得 E₁=−0.70、E₂=−0.68、E₃=−0.71、E₄=+0.69，各自标准误差 0.03。求 |E₁+E₂+E₃−E₄| 超过 2 的幅度相当于多少个合成标准误差。','倍',13,'独立误差按平方和开根号合并。','|S|=2.78，合成标准误差 √4×0.03=0.06，超出 0.78/0.06=13 倍。这是教学数据下的简单高斯估计，正式检验还需处理记忆效应、探测和局域性漏洞。','若设置间具有共同漂移，协方差项如何进入误差预算？',10],
 ['辨别热噪声','低温二能级器件为什么仍会有激发？','低温物理',7,'二能级频差 5 GHz，温度 0.10 K，假设处于热平衡且两能级无简并。取 h/kᴮ=0.0479924 K/GHz。求激发态人口百分比。','%',100/(1+exp(.0479924*5/.1)),'激发与基态数目之比为 exp(−hf/kᴮT)，还要归一化。','hf/kᴮT≈2.40，pₑ=1/(1+e²·⁴)≈8.32%。实验中非平衡噪声和读出误差会导致实际激发率偏离热平衡估计。','把温度降到 0.02 K，再估算热人口。此时若测得 1%，需排查哪些额外激发机制？',9],
 ['光子计数与夜空成像','多曝光几倍才能把信噪比翻倍？','天文观测',0,'信号光子到达率为 20 次/秒，天空背景为 80 次/秒。假设两者为独立泊松过程，背景平均值已精确标定，忽略读出噪声。达到信噪比 10 需积分多少秒？','s',25,'平均净信号是 20t，计数噪声的标准差为 √(100t)。','信噪比为 2√t，解得 t=25 s。如果还要用一幅等长的独立背景图来扣除背景，就会额外引入一份背景方差，所需的单幅曝光变为 45 s。','在不饱和且读出噪声可忽略时，分成多次曝光再求和，为什么泊松噪声的总方差不变？',8]
]
function project(i){
 if(!cases[i])i=0
 const [title,question,domain,lessonId,task,unit,answer,hint,solution,more,lab]=cases[i]
 main.innerHTML=`<div class="wrap page">${heading('案例工坊','从仪器读数到物理解释。第一项使用 NIST 谱线数据，其余为真实应用场景下的教学算例。')}
 <div class="casegrid"><aside>${cases.map(([n],j)=>`<a class="${i===j?'selected':''}" href="#project/${j}">${pad(j+1)}　${n}</a>`).join('')}</aside>
 <article class="box"><div class="eyebrow">${domain||'原子光谱学'}</div><h3>${title}</h3><p>${question}</p>
 ${i===0?'<div id="spectra"></div>':`<p>${task}</p><form id="answerBox"><input type="number" step="any" required aria-label="输入数值" placeholder="输入数值"><span>${unit}</span><button class="primary">检查</button></form><p id="feedback" role="status"></p><details><summary>一点提示</summary><p>${hint}</p></details><details><summary>计算与解释</summary><p>${solution}</p></details><h3>进一步思考</h3><p>${more}</p><div class="actions"><a class="ref" href="#lesson/${lessonId}">相关课程 ${I('arrow')}</a><a class="ref" href="#labs/${lab}">拓展实验 ${I('arrow')}</a></div>`}
 </article></div></div>`
 if(!i)return spectrometer()
 $('#answerBox').onsubmit=e=>{e.preventDefault();let v=+$('#answerBox input').value
 $('#feedback').textContent=Math.abs(v-answer)<=.015*answer?'结果正确。打开计算与解释，检查近似条件。':(v>answer?'结果偏大。':'结果偏小。')+'请检查单位和数量级，允许 1.5% 的舍入误差。'}
}
function spectrometer(){
 $('#spectra').innerHTML=`<p>氢灯的可见谱线对应电子从 n≥3 跃迁到 n=2。先用前四条谱线做拟合，再检查其余三条的预测误差。表中波长可改写，你也可以代入自己的读数。</p>
 <div id="spectrum"></div>
 <div class="specTable"><b>选用</b><b>n</b><b>空气波长 / nm</b><b>残差 / pm</b>
 ${sourceLines.map((w,i)=>`<input type="checkbox" aria-label="选择 n=${i+3}" ${i<4?'checked':''}><span>${i+3}</span><input type="number" min="300" max="800" step="any" aria-label="n=${i+3} 的空气波长" value="${w}"><span class="res"></span>`).join('')}</div>
 <label><input type="checkbox" id="vacuum" checked> 近似修正空气折射率（1.00028）</label><p id="fit" aria-live="polite"></p>
 <div class="actions"><button id="restore" class="secondary">恢复数据</button><button id="csv" class="secondary">导出 CSV</button><a class="primary" href="balmer.py" download>下载 Python</a></div>
 <h3>从能级差到直线拟合</h3><p>用量子数标记能级，近似写成 Eₙ=−hcRᴴ/n²。光子能量 hc/λ 等于两能级之差，所以令 x=1/4−1/n²，y=1/λ真空，便有 y=Rᴴx。最小化 Σ(y−Rx)²，对 R 求导并令其为零，得到 R=Σxy/Σx²。此处对波数等权，未引入截距。</p>
 <p>用拟合斜率预测空气波长，残差定义为观测减预测。1 pm=0.001 nm。去掉折射率修正再拟合一次，你会发现即使残差很小，斜率也会系统性地偏离氢原子近似参考值 1.09678×10⁷ m⁻¹。</p>
 <h3>实验报告</h3><p>把第 3 条读数人为加大 0.2 nm，比较剔除该点前后的拟合结果。保留两份 CSV，在终端执行 python balmer.py balmer.csv 复核。写下保留或剔除的理由。仅凭残差大就删除观测可能引入偏差。</p>
 <p>原始表的单位为埃，换算时除以 10。n=3、4 各选表列强度最大的精细结构分量。不同谱线的空气折射率略有差异，简化的能级公式也忽略精细结构等效应。此处展示参数反演方法，无法达到精密光谱测量的精度。上方色带只标出谱线位置，颜色与亮度为示意。</p>
 <a href="https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm" target="_blank" rel="noopener" class="ref">NIST · Strong Lines of Hydrogen ${I('link')}</a>`
 const fields=[...document.querySelectorAll('.specTable input[type=number]')],checks=[...document.querySelectorAll('.specTable input[type=checkbox]')]
 let csv
 function fit(){
 let k=$('#vacuum').checked?1.00028:1
 let data=fields.map((f,i)=>({n:i+3,x:.25-1/(i+3)**2,w:+f.value,use:checks[i].checked}))
 let used=data.filter(v=>v.use)
 let invalid=used.length<2||data.some(v=>v.w<300||v.w>800)
 $('#csv').disabled=invalid
 if(invalid){$('#fit').textContent='请至少选择两条谱线，各波长须为 300 至 800 nm。';$('.specTable').querySelectorAll('.res').forEach(r=>r.textContent='—');$('#spectrum').innerHTML='';return}
 let R=used.reduce((s,v)=>s+v.x*1e9/(v.w*k),0)/used.reduce((s,v)=>s+v.x*v.x,0)
 let rms=sqrt(used.reduce((s,v)=>s+(1e9/(k*v.w)-R*v.x)**2,0)/used.length)
 $('#spectrum').innerHTML='<svg viewBox="0 0 520 85" aria-label="空气谱线 300 至 800 纳米">'+data.map(v=>'<rect x="'+(v.w-290)+'" y="5" height="49" width="2.6" opacity="'+(v.use?1:.42)+'" fill="hsl('+Math.max(0,270-(v.w-380)*.96)+',100%,66%)"/>').join('')+'<text x="10" y="76">300 nm</text><text x="459" y="76">800 nm</text></svg>'
 document.querySelectorAll('.res').forEach((e,i)=>e.textContent=((data[i].w-1e9/(R*data[i].x*k))*1000).toFixed(2))
 $('#fit').textContent='拟合 Rᴴ = '+R.toFixed(1)+' m⁻¹　波数均方根残差 '+rms.toFixed(1)+' m⁻¹'
 csv='n,air_nm,selected,index\n'+data.map(v=>[v.n,v.w,+v.use,k].join(',')).join('\n')
 }
 $('#spectra').oninput=fit
 $('#restore').onclick=spectrometer
 $('#csv').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='balmer.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
 fit()
}
