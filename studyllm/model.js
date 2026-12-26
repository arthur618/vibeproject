window.model = [
{
  title:"从一个小语料定义语言模型",
  desc:"把 512 句中文拆成输入与标签，留出一批未见组合，明确项目的验收标准。",
  minutes:25,
  sections:[
    {title:"先定任务，再开始写网络",body:"我们要训练一个能续写「小猫在山上看见月亮，小猫说月亮真美。」的小模型。给到逗号为止，模型必须从上文取回主角和景物，再把它们填回不同位置。这个任务足够小，可以用 CPU 反复试错，也能暴露看错位置、偷看未来和缓存错位等问题。\n\n把 tiny.py 下载到空目录，用 Python 3.10 或更高版本，在终端执行 python -m pip install \"torch>=2.6\"。如只需 CPU，可按 PyTorch 官网选择对应安装命令。进入同一目录执行 python tiny.py --check，应看到 PASS。后面每段 Python 可另存为同目录的 lab.py，运行 python lab.py。不要命名为 torch.py。"},
    {title:"造出可以检查的数据",body:"主角、地点、景物各有 8 种，各字段固定两个汉字。共 8³ = 512 个组合。若三个字段的索引相加是 8 的倍数，就留给验证集。每对主角和地点恰好留下 1 种景物，所以训练集有 448 条，验证集有 64 条。\n\n这使每个单独词都在训练中出现，而验证时必须处理未见过的组合。若先做随机窗口再切分，重叠窗口可能把同一句话送入两个集合。这里先按完整句子切分，再做编码。词表只从训练句收集并排序，固定字符到编号的映射。",code:`from tiny import train, valid, vocab, dataset
print(len(train), len(valid), len(vocab))
print(repr(valid[0]))
assert set(train).isdisjoint(valid)
assert not set("".join(valid)) - set(vocab)
print(dataset(valid).shape)  # [64, 19]，含换行`},
    {title:"输入与目标错开一个位置",body:"令一条记录为 z₀,…,z₁₈，最后一位是换行符。用前 18 个字符作为输入，后 18 个字符作为监督目标。位置 t 的标签是 zₜ₊₁，条件只有 z₀,…,zₜ。这里没有起始符，所以第一个字由用户给出，训练也没有让模型预测它。\n\n在训练时，每个位置都使用真实前缀，这叫教师强制。一次前向就能并行计算所有位置的损失，但需要下一课的因果约束。生成时模型接收自己刚刚写出的字，某一步写错可能影响后续。",code:`from tiny import dataset, valid, vocab
z = dataset(valid[:2])
x, y = z[:, :-1], z[:, 1:]
for t in (0, 1, 8, 9, 17):
    prefix = "".join(vocab[i] for i in x[0, :t+1].tolist())
    print(repr(prefix), "→", repr(vocab[y[0,t].item()]))`},
    {title:"先记录随机模型的起点",body:"45 个字符如果等概率，平均负对数似然为 ln 45 ≈ 3.807，困惑度为 45。随机初始化的模型会偏向某些字，测得的数值不必等于这个基线。困惑度越低，真实下一个字的预测概率的几何平均值越高。\n\n还要测 exact，即给定前 10 个字符后，一直取最大概率字，直至填满正确答案的长度，逐字比较含换行的 9 个目标。它能揭示模型是否串错主角或写错景物。即使拿到 64/64，也只证明它会这个固定句式中的组合续写。",code:`import torch
from tiny import Tiny, evaluate
torch.manual_seed(42)
net = Tiny()
evaluate(net)
print(sum(p.numel() for p in net.parameters()))  # 88000`}
  ],
  exercise:"把每句末尾的换行改成普通句号，保留原有的句号。需要同步修改哪些地方才能让生成过程可靠结束？",
  hint:"观察 generate 遇到什么字符会提前退出。考虑句中也出现句号的情形。",
  solution:"原有生成循环只在遇到换行时退出。改后输入末尾会是两个句号，可以在生成的文本以两个句号结尾时停止，并约定是否移除第二个句号。同步重建词表、检查标注与评测长度，重新训练。更稳妥的方案是保留一个专用结束符，并设置最大生成长度。",
  quiz:{q:"一个批次有 32 条记录，每条含结束符共 19 字，loss_for 一次用到几个预测目标？",options:["32 个","576 个","608 个","64 个"],answer:1,why:"每条记录首字不作为目标，余下 18 个位置分别计入交叉熵，共 32 × 18 = 576 个。"},
  refs:[{name:"PyTorch 安装指南",url:"https://pytorch.org/get-started/locally/"},{name:"Bengio 等 · A Neural Probabilistic Language Model",url:"https://jmlr.org/papers/v3/bengio03a.html"}]
},
{
  title:"从点积写出因果注意力",
  desc:"手算三个位置的权重，用遮罩约束信息流，再验证未来字符不会改变已有预测。",
  minutes:32,
  sections:[
    {title:"把检索问题写成矩阵乘法",body:"在逗号处，模型要回答「前面的主角是谁」。当前位置生成查询向量 q，每个可访问的位置提供键 k 和值 v。q 与 k 的点积给出匹配分数，所有分数归一化为权重后，对 v 做加权和。键负责匹配，值负责携带要传递的信息，二者由不同的可学习矩阵产生。\n\n约定每行是一个位置，每列是一个特征。单头 Q、K、V 都为 [T,d]，于是 QKᵀ 为 [T,T]。第 i 行是查询 i 对所有键的打分。函数 attention(Q,K,V) = softmax(QKᵀ / √d + M) V，softmax 沿每一行的键维度计算。"},
    {title:"理解缩放并手算一个位置",body:"若 q 与 k 的各分量相互独立、均值为 0 且方差为 1，点积的方差约为 d。除以 √d 后，尺度不随头维度显著扩大，能减少初始化时 softmax 过早集中在单个位置的风险。这是一种尺度估算，真实学习出的分量未必独立。\n\n取 d = 2，第三个查询为 [√2,0]，三个键为 [1,0]、[0,1]、[0,0]。缩放后得 [1,0,0]，对应概率约 [0.576,0.212,0.212]。若三个值的第一维是 10、0、5，加权结果约为 6.82。",code:`import math, torch
q = torch.tensor([[math.sqrt(2), 0.]])
k = torch.tensor([[1.,0.],[0.,1.],[0.,0.]])
v = torch.tensor([[10.],[0.],[5.]])
w = (q @ k.T / math.sqrt(2)).softmax(-1)
print(w, w @ v)`},
    {title:"先挡住未来，再计算概率",body:"训练时标签就是相邻的下一个字。如果查询 i 能读位置 i+1，它可能直接复制答案。令 Mᵢⱼ 在 j ≤ i 时为 0，在 j > i 时为负无穷。指数化后未来分数严格变为零，剩下的权重自动归一化。输入当前位置可以保留，因为目标在下一位。\n\n把未来分数改成 0 会留下 exp(0) = 1 的贡献。在 softmax 之后才把未来权重设为 0，又会造成剩余权重和小于 1，且分母曾经依赖未来。每一行都必须至少保留一个有限分数。",code:`import torch
s = torch.zeros(4, 4)
i = torch.arange(4)[:, None]
j = torch.arange(4)
w = s.masked_fill(j > i, -torch.inf).softmax(-1)
print(w)
assert torch.allclose(w.sum(-1), torch.ones(4))
assert w.triu(1).count_nonzero() == 0`},
    {title:"做一个不依赖训练效果的测试",body:"随机权重也应满足因果性。给同一个模型输入完整记录和它的前 8 个字符，比较两次前向中前 8 行的全部词表分数。若遮罩方向错误，未来词会改写前面的表示。数值库可能为不同长度选择不同计算顺序，因此使用绝对和相对误差容限。\n\n这个测试能发现未来泄漏，却无法证明模型有效利用了过去。一个只看当前字符的网络也会通过。后面还会用任务准确率、缓存对照和干预输入补充验证。",code:`import torch
from tiny import Tiny, dataset, valid
net = Tiny().eval()
ids = dataset(valid[:3])
with torch.no_grad():
    full, _ = net(ids)
    short, _ = net(ids[:, :8])
    print((short - full[:, :8]).abs().max().item())
    torch.testing.assert_close(short, full[:, :8], atol=1e-5, rtol=1e-5)`}
  ],
  exercise:"将未遮罩的四个分数设成 [0, 0, 0, 8]。对查询 i=1，分别尝试在 softmax 前填负无穷、填 0、在 softmax 后归零。预测并打印每一行的和以及前两项。",
  hint:"查看第四项 exp(8) 在三种情况下是否参与了分母。",
  solution:"负无穷遮罩得到 [0.5,0.5,0,0]，总和 1。填 0 得到四项各 0.25，总和 1，未来仍可见。最后才归零得到前两项各 1/(3+exp(8))，总和约 0.00067。仅检查行和无法发现第二种错误。",
  quiz:{q:"若把每个头的维度从 16 改为 64，标准注意力的缩放除数如何变化？",options:["4 变 8","16 变 64","4 变 16","保持为 4"],answer:0,why:"除数等于单个头的键向量维度的平方根。"},
  refs:[{name:"Google · Attention Is All You Need，§3.2",url:"https://arxiv.org/abs/1706.03762"},{name:"PyTorch · scaled_dot_product_attention",url:"https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html"}]
},
{
  title:"多头注意力与 RoPE 旋转位置编码",
  desc:"追踪四个注意力头的张量形状，用一次二维旋转解释相对距离如何进入点积。",
  minutes:35,
  sections:[
    {title:"一次线性投影，切出三个角色",body:"tiny.py 的 D=64、H=4，每头维度 DH=16。输入 [B,T,64] 经过一个无偏置的线性层变成 [B,T,192]，最后一维连续排列所有查询、所有键、所有值。先拆成 [B,T,3,4,16]，再把角色轴和头轴移到前面。\n\n结果为 [3,B,4,T,16]。沿第一维解包成 q、k、v 后，矩阵乘法只使用最后两维。每个样本、每个头单独得到一张 T×T 权重表。不同的头可以学习不同检索策略，但不能预设某一个头必然负责主角。",code:`import torch
from tiny import Attention, H, DH, D
attn = Attention()
x = torch.randn(2, 18, D)
fused = attn.qkv(x)
q,k,v = fused.view(2,18,3,H,DH).permute(2,0,3,1,4)
print(q.shape, (q @ k.transpose(-1,-2)).shape)
assert torch.equal(k[:, 0], fused[:, :, D:D+DH])`},
    {title:"把位置写成一个角度",body:"RoPE 将每个头的相邻两个通道组成一个平面。在第 r 个平面，频率 ωᵣ = 10000^(−2r/DH)，位置 p 对应角度 θ = pωᵣ。向量 (a,b) 旋转后变成 (a cosθ − b sinθ, a sinθ + b cosθ)。不同平面有不同的旋转速度。\n\nDH=16 时有 8 个平面，第一个每前进一步转 1 弧度，第二个约 0.316 弧度。若输入位置是 0，旋转保持原值。每个平面的长度都保持不变，方便写单元测试。我们的实现使用相邻配对，若导入采用前后半区配对的模型权重，需要先核对通道排列。",code:`import torch
from tiny import DH, rope
x = torch.randn(1,1,4,DH)
rotated = rope(x, 0)
torch.testing.assert_close(x[:,:,0], rotated[:,:,0])
torch.testing.assert_close(x.norm(dim=-1), rotated.norm(dim=-1))
print(10000.0 ** (-torch.arange(0,DH,2).float()/DH))`},
    {title:"相对位置从何而来",body:"设 R(θ) 是二维旋转矩阵，满足 R(α)ᵀ = R(−α)。位置 m 的查询与位置 n 的键旋转后，内积为 qᵀ R(mω)ᵀ R(nω) k = qᵀ R((n−m)ω) k。保持原始 q、k 不变，同时把位置平移 5 步，分数理论上不变。\n\n实现里只旋转查询与键，让相对距离影响检索权重，值向量保持原样。这个恒等式描述了位置旋转部分，不保证模型能处理任意长的上下文。内容表示、训练长度和未见过的距离组合仍影响结果。",code:`import torch
from tiny import DH, rope
q,k = torch.randn(2,1,1,1,DH)
def score(m,n):
    return (rope(q,m)*rope(k,n)).sum()
print(score(7,2), score(12,7))
torch.testing.assert_close(score(7,2), score(12,7), atol=1e-5, rtol=1e-5)`},
    {title:"拼回残差流，核对参数量",body:"每个头产出 [B,H,T,DH] 中对应的一片。先交换头轴与时间轴，再 reshape 成 [B,T,D]。交换后内存可能不连续，reshape 可以在需要时复制；直接 view 可能报错。漏掉交换则可能静默混合不同位置的值，即使最终形状正确也会出错。\n\n最后的输出投影把来自各个头的通道重新组合。总权重数为 3D² + D² = 16,384，与头数无关，前提是总宽度固定并且所有头使用完整的独立 Q、K、V 投影。改变头数仍会改变注意力分数矩阵的总大小。",code:`from tiny import Attention
a = Attention()
for name, p in a.named_parameters():
    print(name, tuple(p.shape), p.numel())`}
  ],
  exercise:"在 tiny.py 副本中把 H 改为 8。保持 D、B、T 不变，先估算分数矩阵、参数量与缓存元素数，再用 Attention 输出验证。",
  hint:"分数矩阵为 [B,H,T,T]，单层键缓存为 [B,H,T,DH]。",
  solution:"DH 从 16 变 8。分数元素数翻倍，注意力权重参数仍为 16,384。单层 K、V 合计 2BTD 个元素，维持不变。RoPE 平面数每头减半。修改配置需重训并重新检查，汇总尺寸相同不代表计算结果相同。",
  quiz:{q:"已有 10 个字符存在缓存，再输入两个字符，rope 的 offset 应传多少？",options:["0","2","9","10"],answer:3,why:"已处理位置是 0 到 9，新字符应使用位置 10 与 11。"},
  refs:[{name:"RoFormer · Enhanced Transformer with Rotary Position Embedding",url:"https://arxiv.org/abs/2104.09864"},{name:"Meta · LLaMA，§2.2",url:"https://arxiv.org/abs/2302.13971"}]
},
{
  title:"搭建完整的 Transformer 解码器",
  desc:"串起 RMSNorm、残差、SwiGLU 和词表投影，逐项核对 88,000 个参数。",
  minutes:30,
  sections:[
    {title:"沿残差路径读一个块",body:"Block 接收 x，先执行 u = x + Attention(RMSNorm₁(x))，然后执行 y = u + FFN(RMSNorm₂(u))。两个子层都先归一化，故称 Pre-Norm。注意力跨位置读取信息，FFN 对每个位置独立使用同一套权重，两者输出都必须回到 D 维才能相加。\n\n写成 y = x + f(x) 时，对输入的雅可比矩阵是 I + J_f。恒等路径允许梯度绕过复杂分支，有利于训练深层网络，但仍可能出现梯度爆炸或抵消。tiny.py 的缓存来自注意力分支，本层前馈只改变送往下一层的表示。"},
    {title:"用均方根控制尺度",body:"RMSNorm 对每个 token 的 D 个特征计算 r = √(mean(x²) + ε)，再得到 g ⊙ x / r。g 是 D 维可训练缩放，初始为 1。它不减去均值，也不会在不同句子或不同时间位置之间共享统计量。\n\n对向量 [3,4]，忽略 ε 时 r = √12.5，输出约 [0.849,1.131]。若整体放大 10 倍，输出近乎不变。实作时要检查 ε 设置与浮点精度，尤其是加载另一个实现的检查点时。",code:`import torch
x = torch.tensor([[3.,4.],[0.,0.]])
norm = torch.nn.RMSNorm(2, eps=1e-6)
manual = x / (x.square().mean(-1,keepdim=True)+1e-6).sqrt()
torch.testing.assert_close(norm(x), manual)
print(norm(x), norm(x*10))`},
    {title:"SwiGLU 的门控乘法",body:"把归一化后的 u 投影到 4D 维，沿最后一维平分，得到各 2D 维的 gate 和 value。令 SiLU(t) = t·sigmoid(t)，逐元素计算 SiLU(gate) ⊙ value，再投回 D。这让一组由输入算出的数值调节另一组特征。SiLU 的结果可以为负，也可以大于 1。\n\n忽略偏置，第一层 D×4D，第二层 2D×D，共 6D² = 24,576 个参数。对比普通两层前馈网络时，应先匹配参数量或算力。若普通前馈隐藏维为 3D，两个矩阵恰好也是 6D²。",code:`import torch
from tiny import Block, D
b = Block()
x = torch.randn(2,18,D)
g,v = b.up(b.norm2(x)).chunk(2,dim=-1)
print(g.shape, v.shape)
print(b.down(torch.nn.functional.silu(g)*v).shape)`},
    {title:"从字符编号到 45 个候选分数",body:"Embedding 表把编号映射到 D 维，两个 Block 逐层更新，最后再做一次 RMSNorm，线性输出得到 [B,T,45] 的 logits。训练交叉熵直接接收这些分数。nn.ModuleList 用来注册各个独立块，普通 Python 列表中的模块可能不会被优化器或检查点发现。\n\n每层含 16,384 个注意力参数、24,576 个前馈参数、128 个归一化参数。两层为 82,176，加上首尾两个独立的 45×64 矩阵与最终 64 维缩放，得到 88,000 个参数。缓存由输入计算得到，不参与参数计数。",code:`from tiny import Tiny, dataset, valid
net = Tiny()
for name, module in net.named_children():
    print(name, sum(p.numel() for p in module.parameters()))
logits, cache = net(dataset(valid[:2])[:, :-1])
print(logits.shape, len(cache), cache[0][0].shape)`}
  ],
  exercise:"在新模型上令 net.head.weight = net.emb.weight，先创建模型，再绑定，最后创建优化器。统计参数量并测试注意力因果性。",
  hint:"两张 [45,64] 权重表若指向同一参数，net.parameters() 会去重。",
  solution:"参数变为 88,000 − 2,880 = 85,120。绑定后同一参数同时接收输入与输出路径的梯度，因果性不受影响，可运行 check(net) 验证。两表的默认初始化尺度不同，直接绑定可能导致初始 logits 过大，比较效果前应检查初始损失和权重尺度。",
  quiz:{q:"哪一步直接让同一句中不同位置的内容发生交互？",options:["每个位置上的 RMSNorm","注意力权重乘 V","按通道的 SwiGLU","词表线性层"],answer:1,why:"权重矩阵沿历史位置做加权求和，其余三个操作均对各位置独立执行。"},
  refs:[{name:"Zhang 与 Sennrich · RMSNorm",url:"https://arxiv.org/abs/1910.07467"},{name:"Google · GLU Variants Improve Transformer",url:"https://arxiv.org/abs/2002.05202"}]
},
{
  title:"训练循环与梯度调试",
  desc:"从一批样本的交叉熵开始，检查梯度、更新权重，并保存可重新加载的模型。",
  minutes:40,
  sections:[
    {title:"让每个位置提交一份答案",body:"交叉熵对单个位置的计算为 log Σⱼ exp(zⱼ) − zᵧ，其中 z 是 45 个原始分数，y 是正确字符的编号。数值库会用稳定的 logsumexp 计算第一项。对某个分数求导得到 pⱼ − 1[j=y]，因此梯度下降会提高目标字的相对分数。\n\n把 [32,18,45] 变成 [576,45]，把标签变成 [576]。两者按同样的行优先顺序排列。cross_entropy 会内部完成对数归一化，提前 softmax 会使概率被再次当成分数处理。",code:`import torch
from tiny import Tiny, dataset, train, loss_for
net = Tiny()
batch = dataset(train[:32])
logits,_ = net(batch[:, :-1])
y = batch[:, 1:]
nll = -logits.log_softmax(-1).gather(-1, y[...,None])
torch.testing.assert_close(nll.mean(), loss_for(net,batch))
print(nll.shape, nll.mean().item())`},
    {title:"按顺序写完一步更新",body:"每次抽 32 条样本，有放回采样，所以一个 batch 可能重复某句话。先清空上次梯度，再前向、反向、裁剪、更新。未经清理的 .grad 会累积，只有明确要做梯度累积时才保留。学习率 0.003 是这套小任务的起点。\n\nAdamW 维护梯度的一阶与二阶滑动平均，经过偏差修正后按坐标调整更新。权重衰减单独作用于参数。本示例为简洁让所有参数共用衰减，实际项目可把归一化缩放等单独分组。clip_grad_norm_ 返回裁剪前的全局范数，超过阈值时统一缩放梯度。",code:`import torch
from tiny import Tiny, dataset, train, loss_for
net = Tiny()
opt = torch.optim.AdamW(net.parameters(), lr=0.003, weight_decay=0.01)
batch = dataset(train[:32])
before = net.head.weight.detach().clone()
opt.zero_grad(set_to_none=True)
loss = loss_for(net, batch)
loss.backward()
g = torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0, error_if_nonfinite=True)
opt.step()
print("loss", loss.item(), "norm", g.item())
print("最大权重变化", (before-net.head.weight).abs().max().item())`},
    {title:"先过拟合一条句子",body:"完整训练之前，固定一条样本，反复更新 60 次。每个前缀只有一个目标字，模型通常能让损失快速下降。若几乎不变，先确认学习率非零、标签对齐、优化器拿到了当前模型参数、梯度存在并且有限。若第一步就异常接近零，重点排查标签与输入重合。\n\n这项测试验证网络能记住数据。把所有句子混合后，同一个短前缀会接不同字符，因此训练损失通常无法降到零。不要把记住一条样本当作泛化成绩。",code:`import torch
from tiny import train, dataset, Tiny, loss_for
torch.set_num_threads(2)
torch.manual_seed(42)
net = Tiny()
opt = torch.optim.AdamW(net.parameters(), lr=0.003)
one = dataset(train[:1])
for step in range(60):
    opt.zero_grad(set_to_none=True)
    loss = loss_for(net, one)
    loss.backward()
    opt.step()
    if step in (0,9,29,59):
        print(step+1, loss.item())`},
    {title:"完成一次可复现的训练",body:"在同一目录执行 python tiny.py --steps 300 --seed 42 --save tiny.pt。脚本先做因果和缓存测试，每隔 50 步评估一次，末尾再自测、保存和续写。每步处理 576 个预测目标，300 步共 172,800 个，包含重复抽样。\n\n运行 python tiny.py --load tiny.pt --temperature 0 检查重载结果。文件中有权重、词表和模型配置。继续指定 --steps 会新建优化器。若想精确恢复中断训练，还需要优化器状态、步数、采样器和随机数状态，有调度器或混合精度时还应保存相应状态。只加载自己信任的模型文件。"}
  ],
  exercise:"把 batch 从 32 改为 8，同时用 4 个小批次累积梯度来模拟一次 32 条的更新。每个循环内哪些步骤只做一次？",
  hint:"loss_for 返回均值。四个 8 条小批量的均值相加后还需要除以 4。",
  solution:"最外层先 opt.zero_grad。每个小批量调用 (loss_for(net, mini)/4).backward()，四次后统一裁剪并执行 opt.step。验证时把同一批 32 条按顺序分成四份，与同一初始权重下完整批次的梯度比较。若每份有效 token 数不同，按实际目标数加权。",
  quiz:{q:"在所有位置均有效时，训练日志中的 batch 对应什么？",options:["梯度范数","本批更新后的验证集损失","本次更新前的批内平均交叉熵","全部训练数据的精确平均损失"],answer:2,why:"loss 在 opt.step 之前由抽样得到的 batch 计算；同一行的 valid 使用更新后的权重。"},
  refs:[{name:"Loshchilov 与 Hutter · Decoupled Weight Decay Regularization",url:"https://arxiv.org/abs/1711.05101"},{name:"PyTorch · 保存与加载模型",url:"https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html"}]
},
{
  title:"如何评估续写与泛化",
  desc:"区分困惑度、逐字准确率和整句匹配，用受控输入识别模型到底学会了什么。",
  minutes:30,
  sections:[
    {title:"解释三个不同的指标",body:"验证损失 L 是所有有效目标位置上 −ln p(真实字 | 真实前缀) 的均值。字符级困惑度 PPL = exp(L)，也等于这些正确字概率的几何平均数的倒数。只有词表、分词、数据分布和计分规则一致时，PPL 才适合直接比较。\n\n逐字准确率只关心最高分字是否命中。整句 exact 要求在真实前 10 字之后自由续写的全部 9 个字符都匹配。模型对正确字的概率从 0.51 升到 0.95 时，准确率可能没变，负对数似然却会下降。"},
    {title:"把全局指标拆到每个位置",body:"固定模板让许多位置很好猜，例如「看」之后总是「见」。相反，在「小猫在」之后，地点存在多种可能。平均成绩容易掩盖模型总是写错第二次出现的主角。用 gather 按真实编号取对数概率，再沿批次维平均，就能画出每个位置的损失曲线。\n\n下面的例子复用上节的 tiny.pt。输出第一列是目标字在原始句中的下标，0 号字已经作为开头给定。重点查看 10、11、13、14 号位置，这里需要复制主角和景物。",code:`import torch
from tiny import Tiny, dataset, valid
net = Tiny()
net.load_state_dict(torch.load("tiny.pt", weights_only=True)["weights"])
net.eval()
z = dataset(valid)
with torch.no_grad():
    logits,_ = net(z[:,:-1])
    y = z[:,1:]
    nll = -logits.log_softmax(-1).gather(-1, y.unsqueeze(-1)).squeeze(-1)
    acc = (logits.argmax(-1) == y).float()
    for i, (l, a) in enumerate(zip(nll.mean(0), acc.mean(0)), 1):
        print(i, repr(valid[0][i]), round(l.item(),3), round(a.item(),3))`},
    {title:"复盘一次真实运行",body:"本项目在 CPU、随机种子 42 下，一次实测第 1 步验证损失为 3.6724，PPL 为 39.347，整句正确 0/64。第 50 步为 0.3776、1.459 和 56/64。第 300 步为 0.3104、1.364 和 64/64。环境、版本和数值计算顺序可能让复现实验略有变化。\n\n为什么整句全对，PPL 依然大于 1？整句评测已经给定主角、地点和景物，而 PPL 还包含这些词初次出现时的预测。即使后半句完全确定，前半句也有多种合理选择。这里的验证集用于观察训练，不能再当作独立盲测集。"},
    {title:"只改一个因素做对照",body:"固定主角和地点，逐个替换景物，再对比生成结果是否同步改变。这个干预比挑一段好看的生成样例更能检验复制能力。下例中的 8 个组合同时包含训练样本和验证样本，输出标签能区分二者。\n\n如果希望更严格地验证泛化，可额外保留索引和模 8 等于 1 的组合作为最终测试集，训练要从头开始。也可以单独测试调换词序、插入额外修饰语等分布外输入，明确记录哪些是词表覆盖问题，哪些是结构变化。",code:`import torch
from tiny import Tiny, things, valid, generate
torch.set_num_threads(2)
net = Tiny()
net.load_state_dict(torch.load("tiny.pt", weights_only=True)["weights"])
for t in things:
    prefix = f"小猫在山上看见{t}，"
    expected = prefix + f"小猫说{t}真美。"
    result = generate(net, prefix, temperature=0)
    group = "验证" if expected+"\\n" in valid else "训练"
    print(group, result == expected, result)`}
  ],
  exercise:"构造两个只含一个目标字的样本，模型给真实字的概率分别为 0.9 和 0.1。手算联合 PPL，并检查是否可直接平均两个单例的 PPL。",
  hint:"先在损失空间求平均，最后取指数。",
  solution:"联合 PPL = exp(−(ln 0.9 + ln 0.1)/2) = 1/√0.09 = 3.333。直接平均 1/0.9 和 1/0.1 得约 5.556。若句长不同，应先汇总各位置负对数似然，再除以总有效位置数。",
  quiz:{q:"训练集与验证集没有完全相同的句子，整句验证又达到 64/64，可以支持哪条结论？",options:["模型掌握了开放域中文","模型能在该模板的留出组合上按给定规则续写","模型能完成任意长度的复制","验证 PPL 必然为 1"],answer:1,why:"留出的组合检验的是固定分布、固定长度和固定提示下的续写。语法、长距离与开放域迁移均需额外测试。"},
  refs:[{name:"Hugging Face · 自回归语言模型的困惑度",url:"https://huggingface.co/docs/transformers/perplexity"},{name:"OpenAI · Language Models are Few-Shot Learners",url:"https://arxiv.org/abs/2005.14165"}]
},
{
  title:"增量解码与 KV 缓存验证",
  desc:"把全序列前向改造成按块处理，用等价测试定位位置偏移与遮罩错误。",
  minutes:35,
  sections:[
    {title:"哪些中间结果可以安全复用",body:"在权重和输入前缀固定、关闭随机层的情况下，因果注意力保证追加字符不会改写已有位置的隐藏状态。于是每层已经旋转过的 K 和投影后的 V 可以直接复用。旧查询对应的输出已经算完，下一步只需要新查询与所有键做点积。\n\n第一次把整个提示交给模型，得到首个待生成字的分布和各层缓存，这一步称为 prefill。之后每次把刚选出的字作为长度为 1 的输入，同时传回缓存，得到下一字分布。只拼接缓存时，不能把同一个提示再送一遍。"},
    {title:"画出非方形因果遮罩",body:"设已有 P=3 个位置，这次一起输入 T=2 个字符。查询的绝对位置为 3、4，键位置为 0 到 4。正确遮罩第一行允许 [0,1,2,3]，第二行允许 [0,1,2,3,4]。若对 2×5 矩阵使用从左上角开始的普通下三角遮罩，第一行只能看到位置 0。\n\n显式构造绝对位置并判断 j > P+i，既能处理全序列，也能处理分块输入。单字解码且没有填充时，所有已有键都可见。若批内提示长度不同，还要结合每条样本的有效长度和填充遮罩。",code:`import torch
P, T = 3, 2
i = torch.arange(P, P+T)[:,None]
j = torch.arange(P+T)
print((j <= i).int())
print(torch.ones(T,P+T).tril().int())`},
    {title:"把位置、缓存和层号对齐",body:"Attention.forward 从 past[0].size(2) 读出 P。新 q、k 只旋转一次，位置从 P 开始。旧键在缓存里已有位置，重新旋转会重复编码。沿第 2 轴拼接，K 与 V 变为 [B,H,P+T,DH]。Tiny.forward 为每一层分别维护一对张量。\n\n缓存必须与具体请求、模型权重、层号及位置一一对应。切换到无关提示时要清空，若想共享完全相同的前缀，应保证词表、位置和各层计算条件一致，且不同请求后续写入互不污染。",code:`import torch
from tiny import Tiny, dataset, valid
net = Tiny().eval()
z = dataset(valid[:2])
with torch.no_grad():
    first, cache = net(z[:,:10])
    print([k.shape for k,v in cache])
    nxt, cache = net(z[:,10:12], cache)
    full,_ = net(z[:,:12])
    torch.testing.assert_close(nxt, full[:,10:], atol=1e-5, rtol=1e-5)
    print(nxt.shape, cache[0][0].shape)`},
    {title:"用全量前向做参照",body:"tiny.py 的 check 用三条记录构造全量参照，再按 1 字和 5 字分块，拼接每一步输出并比较所有词表分数。单字测试容易漏掉同一块内看见未来的问题，多字测试能覆盖这种情况。只比较最终文本会漏掉尚未改变 argmax 的偏差。\n\n缓存占用按 2×层数×批量×长度×头数×头维度×元素字节数估算。B=1、长度 10、FP32 时为 10,240 字节。缓存减少重复计算，但每次 torch.cat 都要重新分配和复制历史张量。生产系统通常预分配或分块管理缓存，收益需要根据上下文长度与硬件实测。",code:`import torch
from tiny import Tiny, dataset, valid, check
net = Tiny()
check(net)
with torch.no_grad():
    _, c = net(dataset(valid[:1])[:,:10])
    print(sum(x.numel()*x.element_size() for pair in c for x in pair))`}
  ],
  exercise:"在副本中把 rope(q, P) 与 rope(k, P) 的 P 都改成 0。预测 --check 中哪一条断言先失败，解释为什么全量前向可能看不出问题。",
  hint:"比较两次都没有缓存的前向时，原本的 P 就是 0。",
  solution:"前缀因果测试仍通过。单字分块测试中每个新位置的旋转都从 0 开始，第二个字符起相对位置已错，拼接的分数与全量不一致。恢复两处 P 后，重新跑单字与多字分块测试。",
  quiz:{q:"10 字提示经过一次 prefill，刚选出第 11 个字但还没把它送回模型时，单层键缓存长度是多少？",options:["9","10","11","20"],answer:1,why:"缓存只保存已经完成前向的输入。第 11 字成为下一次输入后，长度才增长到 11。"},
  refs:[{name:"Hugging Face · Cache explanation",url:"https://huggingface.co/docs/transformers/cache_explanation"},{name:"Berkeley · PagedAttention",url:"https://arxiv.org/abs/2309.06180"}]
},
{
  title:"采样策略与端到端项目验收",
  desc:"实现温度和 Top-k，运行保存、加载与生成流程，为自己的模型写出可复现的实验报告。",
  minutes:38,
  sections:[
    {title:"从最后一行分数选择一个字",body:"给定长度 T 的提示，logits[:,−1] 对应尚未输入的下一字。温度 τ > 0 时按 softmax(z/τ) 采样。两字概率之比为 exp((z₁−z₂)/τ)，所以温度变小会放大分数差。τ = 0 在代码中单独约定为贪心选择，避免除零。\n\nTop-k 只保留最高的 k 个候选，再归一化。torch.multinomial 返回的编号是候选表中的局部位置，必须经 indices.gather 映射回完整词表。k=1 时只留下一个字，若存在完全相同的最大分数，topk 与 argmax 的并列处理可能不同。",code:`import torch
scores = torch.tensor([[1., 4., 3., -1.]])
values, indices = scores.topk(2)
for tau in (0.5, 1., 2.):
    probs = ((values-values[:,:1])/tau).softmax(-1)
    print(tau, indices.tolist(), probs.tolist())
    local = torch.multinomial(probs, 1)
    print("完整编号", indices.gather(1, local).item())`},
    {title:"定义一个有终点的生成循环",body:"先编码提示，设 cache=None。每轮将当前 ids 和 cache 传给模型，读取最后一行，选字，遇到换行时退出；否则写入结果，并把这个字作为新的 ids。最多生成 --new 指定的字数。若模型没有学会输出结束符，长度上限仍能终止程序。\n\n本模型只认识 45 个字符，陌生字会在命令行入口报错。即使每个字都可编码，过长的提示和未训练过的组合也可能输出重复文本。评估时先用固定提示和贪心，再使用固定种子的采样对照。"},
    {title:"用短提示观察多样性",body:"完整提示「小猫在山上看见月亮，」的下文高度确定。要观察温度的影响，改用「小猫在」让模型自行选择地点与景物。对每个温度使用同一组随机种子，记录不同输出数、格式错误数和主角或景物不一致的次数。\n\n小样本结果可能波动。升温会让低分候选更容易出现，同时也可能增加错字。若高温时不同地点更多但复述准确率下降，应该结合任务目标选择参数。",code:`import torch
from tiny import Tiny, generate
torch.set_num_threads(2)
net = Tiny()
net.load_state_dict(torch.load("tiny.pt", weights_only=True)["weights"])
for tau in (0, 0.7, 1.4):
    rows = []
    for seed in range(12):
        torch.manual_seed(seed)
        rows.append(generate(net, "小猫在", temperature=tau, top_k=8))
    print(tau, len(set(rows)), rows[:3])`},
    {title:"交付一套可以重跑的实验",body:"从空目录开始，保存 tiny.py、Python 和 PyTorch 版本、数据切分规则与随机种子。依次执行 python tiny.py --check、python tiny.py --steps 300 --save tiny.pt、python tiny.py --load tiny.pt --temperature 0。检查训练前后各项测试、重载后的验证指标以及示例输出。\n\n最终提交一张表，列出每组配置的参数数、训练目标总数、验证 PPL、整句正确数和训练耗时。至少做一次消融，例如把 L 从 2 改成 1，重训并保存另一份权重。保持随机种子、训练步数、批量、数据切分和评估脚本一致，换多个种子重复时报告平均值和波动。"},
    {title:"把教程变成独立实现",body:"合上源码，先重写编码与右移标签，再写带遮罩的单头注意力，用手算例子核对权重。随后扩展多头与 RoPE，加入残差块和训练循环。最后先写无缓存生成作为参照，再接入缓存，每一步都用前面的测试约束结果。\n\n若准备换成真实文本，先取得可用语料，按文档去重和切分，决定分词器、未知字符与结束符规则。短记录要补齐并忽略填充标签，长记录要切窗口。记录边界、上下文长度和评测口径也要同步更新。完成这些改动后，原项目的 64/64 将不再是适合新任务的指标。"}
  ],
  exercise:"给 tiny.py 增加一个不使用缓存的贪心生成函数。使用相同权重、提示和生成上限，与 generate(..., temperature=0) 对照。若输出一致，还应补充什么验证？",
  hint:"无缓存函数每次把完整前缀重新编码，调用 net(ids) 后取 logits[0,-1]。不要将同一个缓存同时传给两条路径。",
  solution:"每轮计算 logits, _ = net(torch.tensor([encode(text)]))，令 ch = vocab[logits[0,-1].argmax().item()]。遇换行退出，否则追加到 text。比较两条路径每一步的全部词表分数并使用浮点容差，测试单字提示、多字提示、长度上限和结束符。基准测速前先预热，在相同输入长度与输出步数下重复多次取中位数。",
  quiz:{q:"两个候选的 logits 为 4 和 3，温度取 0.5，保留这两个候选时，前者与后者的概率比约为多少？",options:["1.33","2.72","7.39","54.6"],answer:2,why:"概率比为 exp((4−3)/0.5) = exp(2) ≈ 7.39。"},
  refs:[{name:"Holtzman 等 · The Curious Case of Neural Text Degeneration",url:"https://arxiv.org/abs/1904.09751"},{name:"PyTorch · 随机性与复现实验",url:"https://docs.pytorch.org/docs/stable/notes/randomness.html"}]
}
];
