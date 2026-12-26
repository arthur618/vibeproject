function predict(prompt,temp=0){
 for(const k in weights)if(typeof weights[k]==='string')weights[k]=new Float32Array(Uint8Array.from(atob(weights[k]),c=>c.charCodeAt(0)).buffer)
 const mul=(x,k)=>{
 let w=weights[k],y=new Float64Array(w.length/x.length)
 for(let i=0,p=0;i<y.length;i++)for(let j=0;j<x.length;j++)y[i]+=x[j]*w[p++]
 return y
 }
 const norm=(x,k)=>{
 let rms=Math.sqrt(x.reduce((s,a)=>s+a*a,0)/64+2**-23)
 return x.map((a,i)=>a/rms*weights[k][i])
 }
 const add=(x,y)=>x.map((a,i)=>a+y[i])
 const soft=x=>{let m=Math.max(...x),y=x.map(a=>Math.exp(a-m)),s=y.reduce((a,b)=>a+b);return y.map(a=>a/s)}
 let cache=[[],[]],text=prompt,trace=[]
 for(let t=0;t<prompt.length+19;t++){
 let id=vocab.indexOf(text[t]),x=weights.emb.slice(id*64,id*64+64)
 for(let l=0;l<2;l++){
 let b='blocks.'+l+'.',a=mul(norm(x,b+'norm1'),b+'attn.qkv')
 for(let i=0;i<128;i+=2){
 let p=t/10000**((i%16)/16),c=Math.cos(p),s=Math.sin(p),u=a[i]
 a[i]=u*c-a[i+1]*s;a[i+1]=u*s+a[i+1]*c
 }
 cache[l].push(a.slice(64))
 let y=new Float64Array(64)
 for(let h=0;h<64;h+=16){
 let probs=soft(cache[l].map(k=>{let r=0;for(let i=h;i<h+16;i++)r+=a[i]*k[i];return r/4}))
 cache[l].forEach((v,j)=>{for(let i=h;i<h+16;i++)y[i]+=probs[j]*v[64+i]})
 }
 x=add(x,mul(y,b+'attn.out'))
 let u=mul(norm(x,b+'norm2'),b+'up')
 x=add(x,mul(u.slice(0,128).map((a,i)=>a*u[128+i]/(1+Math.exp(-a))),b+'down'))
 }
 if(t+1<prompt.length)continue
 let logits=mul(norm(x,'norm'),'head'),p=soft(logits),j=logits.indexOf(Math.max(...logits))
 if(temp){let r=Math.random(),s=soft(logits.map(a=>a/temp));j=s.findIndex(a=>(r-=a)<0);if(j<0)j=0}
 trace.push([vocab[j],p[j],t+1])
 if(vocab[j]==='\n')break
 text+=vocab[j]
 }
 return {text,trace}
}
function project(){
 main.innerHTML=`<article class="wrap page narrow">${heading('实战项目 · Tiny Transformer','2 层 Transformer　/　4 个注意力头　/　88,000 个参数')}
 <div class="box"><h3>在线试跑中文续写</h3>
 <p>在浏览器里运行训练了 300 步的模型。改写前半句，观察它能否记住角色和景物。</p>
 <input id="prompt" maxlength="40" aria-label="中文提示词" value="小猫在山上看见月亮，">
 <div class="actions"><select id="temp" aria-label="温度"><option value="0">贪心解码</option><option value="0.8">温度 0.8</option><option value="1.6">温度 1.6</option></select><button class="primary" onclick="sample()">生成续写 ${I('play')}</button><button onclick="randomize()">换个例子</button></div><div id="out"></div></div>
 <a href="#guide" class="ref">${I("clock")} 3 小时导学路线 ${I("arrow")}</a><h3>01　准备环境与数据</h3><p>安装 Python 3.10+，下载单文件源码。在源码所在目录打开终端，逐行运行以下命令。建议使用独立虚拟环境。只需要 CPU，训练集由程序自动生成。</p>
 <a class="secondary" download href="tiny.py">${I('download')}下载 tiny.py</a>
 <pre>python -m pip install "torch>=2.6"
python tiny.py --check</pre>
 <p>先读文件里的 actors、places 和 things。三个字段各 8 种选择，512 种组合中留出 64 种做验证。检查程序会对比因果前缀、逐字缓存和分块缓存的全部输出分数。若失败，优先排查旋转位置偏移和掩码。</p>
 <h3>02　从随机权重训练，再加载生成</h3>
 <pre>python tiny.py --steps 300 --save tiny.pt
python tiny.py --load tiny.pt --temperature 0</pre>
 <p>本次 CPU 运行以 42 为随机种子，验证损失从第 1 步的 3.6724 降至第 300 步的 0.3104。贪心续写整句匹配从 0/64 升至 64/64。硬件和软件版本可能影响结果。这只验证了固定句式内的组合泛化，不能推断开放问答能力。仅加载自己生成的检查点。</p>
 <h3>03　独立重写与验收</h3><p>按第二阶段的顺序重写数据集、旋转位置编码、注意力、残差块、训练循环和生成器。每完成一步，就用相同输入与参考实现比较。最后完成三项实验，记录现象与解释。</p>
 <ol><li>把训练步数改成 50、100、300，绘制验证损失和整句准确率，解释两者为何不同步。</li><li>在代码副本中把缓存分支的位置偏移设为 0，确认自测能发现错误，再修复并复测。</li><li>加入新句式并按模板留出测试集。重新训练，比较随机拆分与按模板拆分的差异。</li></ol>
 <h3>配套 Jupyter 练习册</h3><p>在 JupyterLab 或 VS Code 中打开。安装 NumPy 与 PyTorch 后，逐段运行并填写练习。第二阶段需先按上面的命令在同一目录生成 tiny.pt。</p>${names.map((n,i)=>`<a class="ref" download href="stage-${i+1}.ipynb">${I("download",16)} ${n} · Notebook</a>`).join("")}<br><a class="primary" href="#lesson/8">进入模型实战 ${I('arrow')}</a></article>`
 sample()
}
function randomize(){
 const pick=s=>s.split(' ')[Math.floor(Math.random()*8)]
 $('#prompt').value=pick('小猫 白兔 小狗 松鼠 小熊 小鹿 小鱼 小鸟')+'在'+pick('山上 河边 林间 海边 田野 桥上 湖边 路上')+'看见'+pick('月亮 星星 花朵 白云 彩虹 夕阳 雪花 晨光')+'，';sample()
}
function sample(){
 const s=$('#prompt').value.trim()
 if(!s||[...s].some(a=>!vocab.includes(a))){$('#out').textContent='请输入词表内的字符。可用字符有 '+vocab;return}
 let r=predict(s,+$('#temp').value)
 $('#out').innerHTML='<h3>'+s+'<strong>'+r.text.slice(s.length)+'</strong></h3><details><summary>逐字概率与 KV 缓存</summary><p>各步所选字符在原始分布中的概率，以及预测前两层 K、V 按 tiny.py 的 FP32 精度折算的数据量（每个历史字符 1 KiB）。网页用双精度存缓存，实际数据量为表中两倍。</p>'+r.trace.map(([a,p,n])=>'<div class="metric">'+(a==='\n'?'结束':a)+'<span>'+(100*p).toFixed(2)+'%</span><b>'+n+' KiB</b></div>').join('')+'</details>'
}
