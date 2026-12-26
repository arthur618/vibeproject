window.inference = [
{
  title:"预填充与解码的性能账本",
  desc:"跟踪一个请求从排队到生成结束的全过程，估算算力和显存带宽给出的速度上限。",
  minutes:25,
  sections:[
    {title:"第一个词从哪里来",body:"把「海水为什么是蓝色」分为 S 个 token。预填充（prefill）一次输入全部 S 个位置，因果掩码限制每个位置只能看自己和过去。各位置输入都已知，可以在同一层并行处理。最后一个位置的 logits 经采样产生第一个输出 token，模型同时留下各层的键和值。\n\n接下来每步解码（decode）输入上一步采样出的一个 token，读取历史键值，写入新键值，预测下一项。普通自回归生成 N 个新 token 通常需要一次预填充和 N−1 次单步解码。即使缓存完整，同一序列的下一步仍依赖本步采样结果。"},
    {title:"把等待拆成可量的指标",body:"记请求到达时刻为 t₀，第一个和最后一个输出到达时刻为 t₁ 和 tₙ。首 token 延迟 TTFT = t₁−t₀，包含排队和预填充。平均输出间隔 TPOT = (tₙ−t₁)/(N−1)，只适用于 N > 1。端到端延迟 = TTFT + (N−1) × TPOT。\n\n例如 TTFT 为 320 ms，随后每 25 ms 一个 token，输出 81 个需要 2.32 s。平均值可能掩盖卡顿，应另记录各相邻输出的间隔 ITL 及其 p95、p99。若服务端合并多个 token 再发给客户端，要注明计时地点和分块策略。"},
    {title:"给解码步骤估一个下界",body:"稠密线性层每个权重每处理一个位置约贡献一次乘加，按 2 FLOP 计。假设 P 个活跃线性权重、批量 B，单步投影计算约 2PB FLOP。若每步从显存读一次权重，另读写 M 字节缓存，算术强度约为 2PB/(P × 权重字节数 + M)。\n\nRoofline 模型给出的理想耗时下界为 max(计算量/峰值算力，搬运字节/峰值带宽)。假设 70 亿权重、BF16、带宽 1 TB/s，则光读取 14 GB 就需 14 ms。增加批量能让多个请求共用这次读取。长上下文会增加每个请求的缓存读取量，收益逐渐变小。这里的 GB、TB 都用十进制。"},
    {title:"实验 · 找到瓶颈转移的位置",body:"用这个简化模型比较 512 和 8192 个历史位置。假设 32 层、32 个查询头、8 个键值头，头宽 128。每个位置每层的 QK 点积与 AV 加权合计约 4 × 查询头数 × 头宽 FLOP。假设同一组键值能在查询头间复用。\n\n观察批量从 1 到 256 时的单步延迟与总吞吐。模型忽略了通信、激活、采样、缓存写入及算子启动开销。它给出理想上限，不能直接当作硬件实测值。",code:`P, peak, bw = 7e9, 100e12, 1e12
L, Hq, Hkv, d = 32, 32, 8, 128
for T in (512, 8192):
    for B in (1, 16, 64, 256):
        flops = 2*P*B + 4*B*L*T*Hq*d
        moved = 2*P + 2*B*L*T*Hkv*d*2
        compute, memory = flops/peak, moved/bw
        t = max(compute, memory)
        print(T, B, round(t*1000, 2), "ms",
              round(B/t), "tok/s",
              "算力" if compute > memory else "带宽")`},
    {title:"设计一场公平的压测",body:"固定模型、精度、采样参数和输入输出长度分布。先预热，再分别测量单请求和多并发。GPU 异步执行时使用设备事件或在计时边界同步，避免只量到 CPU 提交任务的时间。\n\n同时报告测试窗口内总输出 token 数除以墙钟时间、成功请求数、峰值显存和延迟分位数。把输入长度分桶，单独看长提示是否拖慢其他请求。线上优化常以满足延迟目标的请求数为准。"}
  ],
  exercise:"一批 8 个请求同时到达，每个请求 TTFT 为 200 ms、TPOT 为 20 ms，都输出 101 个 token。计算单请求完成时间、稳定解码阶段总吞吐和含预填充的总吞吐。",
  hint:"解码阶段只有 100 次间隔。计算全程总吞吐时记得计入首个 token。",
  solution:"单请求耗时 0.2 + 100 × 0.02 = 2.2 s。稳定解码每 20 ms 产生 8 个 token，共 400 tok/s。全程产生 808 个，吞吐约 367.3 tok/s。若批内请求陆续结束，应用实际输出计数和墙钟时间重算。",
  quiz:{q:"只把排队时间从 300 ms 降到 50 ms，模型执行和流式发送均不变。哪个指标会直接改善？",options:["每层参数量","首 token 延迟","相邻输出的平均间隔"],answer:1,why:"TTFT 从请求到达开始计时，因此缩短 250 ms。TPOT 从第一个输出开始计时。"},
  refs:[{name:"Google · Efficiently Scaling Transformer Inference (2022)",url:"https://arxiv.org/abs/2211.05102"},{name:"Microsoft · Splitwise: Efficient Generative LLM Inference Using Phase Splitting (2023)",url:"https://arxiv.org/abs/2311.18677"}]
},
{
  title:"从零实现 KV Cache",
  desc:"写出可分块的因果注意力，通过逐位置对照定位掩码错位和缓存污染。",
  minutes:35,
  sections:[
    {title:"哪些中间结果可以复用",body:"因果 Transformer 在推理模式下，固定权重、位置规则和前缀，追加新词不会改变历史位置的隐藏状态。对每一层，历史 K 和 V 可以保留。下一步只需要新位置的 Q 和追加后的 K、V，历史 Q 不再参与后续位置的计算。\n\n这个结论可以逐层证明。第 0 层历史嵌入不变。假设某层的历史输入不变，因果掩码保证各历史位置仍只能读取同一组向量，于是注意力输出、逐位置前馈和残差均不变。双向注意力、变化的位置缩放规则或随机 dropout 需要单独处理。"},
    {title:"从张量形状算到容量",body:"常见缓存形状为每层两份 [B, Hkv, T, d]。B 是并发序列数，Hkv 是键值头数，T 是每条序列已缓存长度，d 是头宽。K、V 等宽且每元素占 b 字节时，总有效载荷 = 2 × L × B × Hkv × T × d × b。变长批次把 B × T 换为所有有效长度之和。\n\n32 层、8 个键值头、头宽 128、BF16，每个 token 占 131072 字节，即 128 KiB。长度 8192 的一条序列占 1 GiB。还要为权重、工作区、页内空隙和分配器保留容量。缓存让生成过程的历史投影免于重复计算，单步全注意力仍线性读取历史。"},
    {title:"分块时的因果掩码",body:"已有 p 个位置，本次输入 m 个。新的分数矩阵形状是 [m, p+m]。局部行 i 的绝对位置是 p+i，可见列满足 j ≤ p+i。若 p=3、m=2，第一行可看列 0 至 3，第二行可看列 0 至 4。直接套用左上对齐的下三角会错误遮住大部分历史。\n\n若使用 RoPE，新 Q、K 应用绝对位置 p 到 p+m−1 的旋转，通常缓存旋转后的 K。物理槽号可能因为分页或环形覆盖而变化，不能直接当作绝对位置。批内有填充时，每个请求应维护独立的有效长度与可见范围。"},
    {title:"实验 · 同一输入，三种切法",body:"下面固定一层单头的 Q、K、V 作为投影结果，预分配空间并按块写入。先用整段掩码得到独立参考结果，再对比逐 token、先预填充再解码和不等长分块。所有位置都要一致。试着删掉掩码里的 p，观察第一个失败位置。",code:`import numpy as np
rng = np.random.default_rng(7)
T, d = 9, 4
Q, K, V = rng.normal(size=(3, T, d))

def attn(q, k, v, mask):
    s = np.where(mask, q @ k.T / np.sqrt(d), -np.inf)
    e = np.exp(s - s.max(axis=1, keepdims=True))
    return (e / e.sum(axis=1, keepdims=True)) @ v

ref = attn(Q, K, V, np.tri(T, dtype=bool))
for chunks in ([1]*T, [6, 1, 1, 1], [3, 2, 4]):
    kc, vc = np.empty_like(K), np.empty_like(V)
    out, p = [], 0
    for m in chunks:
        end = p + m
        kc[p:end], vc[p:end] = K[p:end], V[p:end]
        mask = np.arange(end) <= p + np.arange(m)[:, None]
        out.append(attn(Q[p:end], kc[:end], vc[:end], mask))
        p = end
    got = np.vstack(out)
    np.testing.assert_allclose(got, ref, atol=1e-10)
    print(chunks, abs(got-ref).max())`},
    {title:"迁移到多层模型",body:"在每层为当前请求维护独立缓存，用同一个起始位置 p 调用所有层，整轮结束后统一增加长度。对照测试应关闭 dropout，固定一串输入，让全量路径和缓存路径都读取这串真实 token，比较采样前 logits。自由采样会让一个微小误差演变为完全不同的上下文。\n\n再测两个请求交错执行、提前退出、复用槽位和超出上限。若第二个请求的第一步受第一个影响，先检查有效长度、页表和批次重排。释放槽位后必须确保新请求读不到旧内容。"}
  ],
  exercise:"缓存里已有 5 个 token，一次追加 3 个。写出 3×8 的 0/1 可见矩阵，再计算这一块给上述 32 层示例新增的缓存字节数。",
  hint:"新位置是 5、6、7。可见范围包括当前位置。",
  solution:"三行依次为 11111100、11111110、11111111。每 token 128 KiB，新增 384 KiB，即 393216 字节。若已经预分配整块显存，物理分配量可以保持不变。",
  quiz:{q:"全量路径通过，但缓存路径从第二个块开始失败。哪项最值得先检查？",options:["位置偏移和掩码对齐","是否需要缓存所有历史 Q","词表是否足够大"],answer:0,why:"第二块首次出现非零历史长度，最容易暴露错误的局部位置和左上对齐掩码。"},
  refs:[{name:"Google · Fast Transformer Decoding: One Write-Head is All You Need (2019)",url:"https://arxiv.org/abs/1911.02150"},{name:"RoFormer · Enhanced Transformer with Rotary Position Embedding (2021)",url:"https://arxiv.org/abs/2104.09864"}]
},
{
  title:"MQA 与 GQA 的头共享机制",
  desc:"实现无需显式复制键值的分组注意力，比较模型容量、缓存大小和实际读取量。",
  minutes:25,
  sections:[
    {title:"保留多个问题，共享被查询的内容",body:"多头注意力 MHA 为每个查询头配一套键和值。多查询注意力 MQA 只保留一套 K、V，所有查询头共享。分组查询注意力 GQA 取两者之间的配置，用 Hkv 套 K、V 服务 Hq 个查询头。不同查询头仍各自计算分数和 softmax。\n\n假设 Hq 是 Hkv 的整数倍，组大小 g = Hq/Hkv。按连续分组，第 h 个查询头读取编号 ⌊h/g⌋ 的键值头。8 个查询头与 2 个键值头时，对应关系为 [0,0,0,0,1,1,1,1]。权重转换、并行切分和内核都要遵守同一顺序。"},
    {title:"哪些成本会随头数下降",body:"固定 Hq=32、d=128、L=32，BF16 下，每 token 的全层 KV 载荷从 MHA 的 512 KiB 降至 GQA-8 的 128 KiB，MQA 为 16 KiB。输入宽度 D 不变时，K、V 两个投影的权重数合计从 2DHq d 变为 2DHkv d。\n\n每个查询头仍需要与所有可见位置做点积。若先把 K、V 实体复制到 Hq 个头，临时张量和读取量会反弹。理想内核把一份 KV 块载入高速存储后供组内多个查询复用。实际加速取决于内核、批量、并行切分和上下文长度。"},
    {title:"实验 · 用张量收缩表达分组",body:"以单步解码为例，q 的轴为 [批, 查询头, 维度]。把查询头拆成 [键值头, 组内编号]。einsum 的相同字母绑定对应维度，未出现在右侧的轴被求和。这里的 g 只出现在查询一侧，因此可跨 g 共享同一 K、V。用显式复制版本做数值基准。",code:`import numpy as np
rng = np.random.default_rng(9)
B, H, G, T, D = 2, 2, 4, 7, 8
q = rng.normal(size=(B, H*G, D))
k, v = rng.normal(size=(2, B, H, T, D))

def softmax(x):
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)

s = np.einsum("bhgd,bhtd->bhgt", q.reshape(B,H,G,D), k)
y = np.einsum("bhgt,bhtd->bhgd", softmax(s/D**0.5), v)
k2, v2 = [a.repeat(G, axis=1) for a in (k,v)]
s2 = np.einsum("bhd,bhtd->bht", q,k2)
ref = np.einsum("bht,bhtd->bhd", softmax(s2/D**0.5),v2)
np.testing.assert_allclose(y.reshape(q.shape), ref, atol=1e-10)
print("K 缓存字节数", k.nbytes, k2.nbytes)`},
    {title:"已有 MHA 检查点如何改造",body:"GQA 论文的迁移方法是把每组 K 投影按头平均，再对 V 做相同操作。若线性权重按 [输出, 输入] 存储，可把原投影重排为 [Hkv, g, d, D]，沿 g 取均值。保持 Q 和输出投影形状，更新模型配置，再用语言建模数据继续训练。\n\n平均化会改变每个头的分数、概率和输出，无法保证原模型行为。验收时分别记录继续训练前后相同验证集的每 token 负对数似然、长上下文检索正确率、峰值缓存与 TPOT。上面的数值对照只验证两种 GQA 实现等价。"}
  ],
  exercise:"一个 24 层模型有 24 个查询头、6 个键值头，d=64。以 FP16 缓存 4 条长度各 4096 的序列。求总缓存大小、查询头 17 对应的键值头及 MHA 的容量。",
  hint:"从 0 编号。每组 4 个查询头，每个元素占 2 字节。",
  solution:"2 × 24 × 4 × 6 × 4096 × 64 × 2 = 603979776 字节，即 576 MiB。⌊17/4⌋ = 4。MHA 的键值头增加为 4 倍，需 2304 MiB。",
  quiz:{q:"将 32 头 MHA 改成 8 个键值头的 GQA，哪项必然保持不变？假设序列长度、头宽和查询头数固定。",options:["K 投影参数量","解码时间","每个位置的查询头点积个数"],answer:2,why:"32 个查询头仍分别与各可见位置做点积。键值投影和载荷缩小，耗时需实测。"},
  refs:[{name:"Google · GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints (2023)",url:"https://arxiv.org/abs/2305.13245"},{name:"Noam Shazeer · Fast Transformer Decoding (2019)",url:"https://arxiv.org/abs/1911.02150"}]
},
{
  title:"MLA 的低秩压缩与矩阵吸收",
  desc:"从 DeepSeek-V2 的公式推到实际解码路径，用同一组权重验证展开和吸收两种算法。",
  minutes:45,
  sections:[
    {title:"一份潜向量同时生成 K 和 V",body:"多头潜在注意力（Multi-head Latent Attention，MLA）让每个历史位置 j 只保留一份共享内容向量 cⱼ。采用列向量记号，设输入 hⱼ ∈ ℝᴰ，先用下投影 Wᴰᴷⱽ ∈ ℝʳˣᴰ 得到 cⱼ，再由各头的上投影生成内容键 kᶜᵢⱼ = Uᴷᵢ cⱼ 和值 vᵢⱼ = Uⱽᵢ cⱼ。下标 i 表示头，r 是压缩维度。若模型对下投影结果执行归一化，这里 cⱼ 指归一化后的结果。\n\n将所有上投影纵向拼接，就会看到各头的内容 K、V 来自同一个 r 维子空间。每个头的上投影可以不同。GQA 的组内头直接共用相同 K、V。MLA 则能从同一个压缩表示读出不同的内容。训练时也可对查询分支做低秩投影；推理只需当前查询，无需存历史 Q。"},
    {title:"第一步吸收 · 把历史键的投影移到当前查询",body:"假设内容查询 qᶜᵢ ∈ ℝᵈ，键上投影 Uᴷᵢ 形状为 [d,r]。分数中的内容项为 (qᶜᵢ)ᵀ Uᴷᵢ cⱼ = ((Uᴷᵢ)ᵀ qᶜᵢ)ᵀ cⱼ。先把当前查询投影成 r 维，再与所有 cⱼ 逐个点积，就可以省掉逐位置展开 K。\n\n若 qᶜᵢ = Uᑫᵢ cᑫ，则可预先合并 (Uᴷᵢ)ᵀ Uᑫᵢ。若中间穿插非线性函数或额外归一化，需要保留这些操作。实践中可选择分步做矩阵乘法以控制权重体积。矩阵结合律只允许跨线性部分重排。"},
    {title:"为什么要解耦 RoPE",body:"若直接旋转整个内容键，位置 t 的查询与位置 j 的键相乘会得到 qᵀ Rₜᵀ Rⱼ Uᴷᵢ cⱼ。因为 Rⱼ 随历史位置改变，无法将同一个 Uᴷᵢ 一次性移到当前查询侧。DeepSeek-V2 把位置相关部分单独留出。\n\n内容查询与内容键不旋转。另生成各头的旋转查询 qᴿᵢₜ 和各头共享的旋转键 kᴿⱼ，宽度均为 dᵣ。对每个头，logit = [((Uᴷᵢ)ᵀ qᶜᵢ)ᵀ cⱼ + (qᴿᵢₜ)ᵀ kᴿⱼ] / √(d + dᵣ)。两项相加后再做一次 softmax。吸收保留原来的缩放，不能因为内核输入变为 r 维就擅自改分母。真实长上下文配置可能另有温度修正。"},
    {title:"第二步吸收 · 先聚合，再恢复值",body:"记头 i 的注意力概率为 aᵢⱼ。因为同一头的 Uⱽᵢ 对所有位置相同，Σⱼ aᵢⱼ Uⱽᵢ cⱼ = Uⱽᵢ (Σⱼ aᵢⱼ cⱼ)。可先拿概率对压缩向量加权求和，再恢复当前头输出。若输出投影对应的头分块为 Oᵢ，还可合并 Oᵢ Uⱽᵢ，最终把各头贡献求和。\n\n这样每层每个 token 仅保存 cⱼ 和 kᴿⱼ，共 r + dᵣ 个元素。以 r=512、dᵣ=64、BF16 为例，每层 1152 字节。对比 128 头、每头 K 和 V 各 128 维的普通 MHA，其缓存为 65536 字节，约为前者 56.9 倍。这个比值只比较指定形状的缓存，不能当作模型整体加速比。"},
    {title:"实验 · 展开路径与吸收路径逐项核对",body:"为便于手算，用一个头和一个二维旋转对。代码用行向量存放历史位置，C 的每行是 cⱼ。第一条路径显式还原所有 K、V，第二条路径只处理压缩历史。分别检查 logits 和最终输出，避免两处错误恰好抵消。",code:`import numpy as np
rng = np.random.default_rng(42)
T, r, d, dr = 11, 5, 3, 2
C = rng.normal(size=(T, r))
Uk, Uv = rng.normal(size=(2, d, r))
O = rng.normal(size=(7, d))
q = rng.normal(size=d)

def rotate(x, t):
    a, b = x[..., 0], x[..., 1]
    c, s = np.cos(t), np.sin(t)
    return np.stack([a*c-b*s, a*s+b*c], axis=-1)

kr = rotate(rng.normal(size=(T, dr)), np.arange(T))
qr = rotate(rng.normal(size=dr), T-1)
scale = (d + dr)**-0.5

def probs(scores):
    z = np.exp(scores - scores.max())
    return z / z.sum()

K = np.column_stack([C @ Uk.T, kr])
s1 = (K @ np.r_[q, qr]) * scale
y1 = O @ (probs(s1) @ (C @ Uv.T))

s2 = (C @ (Uk.T @ q) + kr @ qr) * scale
y2 = (O @ Uv) @ (probs(s2) @ C)
for a, b in [(s1, s2), (y1, y2)]:
    np.testing.assert_allclose(a, b, atol=1e-10)
    print("最大绝对误差", np.max(np.abs(a-b)))`},
    {title:"选择预填充与解码路径",body:"吸收后每头的内容点积和加权聚合都在 r 维进行。r 若大于 d，注意力算术量可能增加。长提示预填充可考虑临时展开 K、V，复用成熟的多头注意力内核；逐步解码常受历史缓存带宽限制，适合直接读取压缩向量。\n\n工程验收应比较同一个 MLA 检查点两种执行路径的输出误差、峰值临时显存和两阶段延迟。把 MHA 检查点改造成低秩结构涉及重新拟合或训练，以上代数等价只对给定 MLA 权重成立。"}
  ],
  exercise:"有 60 层、r=512、dᵣ=64、BF16、单条 32768 token 的 MLA 模型。计算缓存有效载荷，再与 8 个键值头、K 和 V 均宽 128 的 GQA 比较。若错误使用 √(r+dᵣ) 缩放，原 d=128 时 logits 会怎样变化？",
  hint:"MLA 的压缩内容只存一次。缩放错误带来的比率是两个分母的反比。",
  solution:"MLA 需要 60 × 32768 × 576 × 2 = 2264924160 字节，即 2.109375 GiB。GQA 需要 60 × 32768 × 2 × 8 × 128 × 2 字节，即 7.5 GiB。错误缩放后 logits 是原来的 √(192/576) ≈ 0.577 倍，固定掩码下分布一般会更平坦。",
  quiz:{q:"为什么值投影可以放在加权聚合之后？",options:["不同头的注意力概率相同","softmax 可以与任何函数交换顺序","同一头的值上投影是各位置共享的线性映射"],answer:2,why:"对于已经算好的权重，线性映射可移出加权和。这里没有将投影穿过 softmax。"},
  refs:[{name:"DeepSeek-V2 · §2.1 Multi-head Latent Attention (2024)",url:"https://arxiv.org/abs/2405.04434"},{name:"DeepSeek-V3 Technical Report · §2.1 (2024)",url:"https://arxiv.org/abs/2412.19437"},{name:"DeepSeek · FlashMLA 推理内核",url:"https://github.com/deepseek-ai/FlashMLA"}]
},
{
  title:"FlashAttention 与在线 Softmax",
  desc:"推导跨块归一化递推式，用很少的临时状态计算精确注意力。",
  minutes:32,
  sections:[
    {title:"为何算得一样多却可能更快",body:"朴素注意力先生成 S=QKᵀ/√d，再把 P=softmax(S) 与 V 相乘。若把 S、P 都写回 GPU 高带宽显存（HBM），矩阵要反复跨越显存和片上存储。长度 8192 的单头方阵有 67108864 个元素，FP16 仅一张就有 128 MiB。\n\nFlashAttention 将 Q、K、V 分块调入片上存储，计算局部分数并立刻更新输出。它保留稠密注意力的数学定义，消除完整分数矩阵和概率矩阵的显存驻留需求。因果预填充的有效位置对数量仍按序列长度平方增长。"},
    {title:"保存一行所需的三个量",body:"固定一个查询，对已处理的分数 sⱼ 保存最大值 m，指数和 ℓ = Σ exp(sⱼ−m)，以及向量 u = Σ exp(sⱼ−m)vⱼ。当前输出是 u/ℓ。减去最大值使每个指数项不超过 1，避免大正数溢出。\n\n若新块出现更大的分数，令 m′ = max(m, max(新块))，α = exp(m−m′)。旧指数项满足 exp(sⱼ−m′) = α exp(sⱼ−m)，所以 ℓ′ = αℓ + Σ新 exp(sⱼ−m′)，u′ = αu + Σ新 exp(sⱼ−m′)vⱼ。之前的每个分数无需重读。"},
    {title:"手算两个块",body:"第一块只有分数 0、值 2，更新后 m=0，ℓ=1，u=2。第二块只有分数 ln 3、值 6。新最大值是 ln 3，旧状态乘 1/3，于是 ℓ′=4/3，u′=20/3，输出 5。直接全量归一化的权重为 1/4 和 3/4，得到同一结果。\n\n如果对每块分别做 softmax 再平均，会得到 4。错误在于每一块各自获得了一样大的总权重，忽略了块与块之间分数的绝对大小。"},
    {title:"实验 · 大数、掩码与尾块",body:"代码从极大的分数中减去行最大值，并跳过整块都不可见的情况。若从初始 m=−∞ 开始计算 exp(−∞−(−∞))，会产生 NaN。这里对整行都不可见的输入明确抛出异常，接入模型时要确认框架对空行的约定。",code:`import numpy as np
rng = np.random.default_rng(2)
s = 1000 + rng.normal(size=17)
s[:5] = -np.inf
v = rng.normal(size=(17, 4))

def stream(s, v, block):
    m, l, u = -np.inf, 0., np.zeros(v.shape[1])
    for i in range(0, len(s), block):
        a, b = s[i:i+block], v[i:i+block]
        if np.isneginf(a).all():
            continue
        new = max(m, a.max())
        alpha = np.exp(m-new)
        w = np.exp(a-new)
        l, u = alpha*l + w.sum(), alpha*u + w @ b
        m = new
    if l == 0:
        raise ValueError("查询无可见位置")
    return u/l

w = np.exp(s-s.max())
ref = (w/w.sum()) @ v
for block in [1, 3, 8, 17]:
    out = stream(s, v, block)
    np.testing.assert_allclose(out, ref, atol=1e-12)
    print(block, abs(out-ref).max())`},
    {title:"从递推到 GPU 内核",body:"实际实现同时处理多行查询，块过大时会挤占寄存器和共享内存，块过小则矩阵运算利用率下降。FlashAttention-2 优化线程块和线程束之间的工作划分。FlashAttention-3 面向 Hopper，利用异步数据搬运与矩阵乘法重叠执行。\n\n训练时可保存输出与每行 logsumexp = m + log ℓ，反向传播按块重算概率，换取更低的显存开销。流式 softmax 只解决注意力中间量的存取，解码仍需跨步保留历史键值。"}
  ],
  exercise:"两个并行分块返回 (m, ℓ, u) 分别为 (1, 2, 8) 和 (1+ln 2, 3, 6)。求合并后的输出，并说明如何用相同方法对多个分块做树形归约。",
  hint:"先选择两块最大值中的较大者作为共同基准，重标定两份分子和分母。",
  solution:"选择 1+ln 2。两块的缩放分别为 1/2 和 1，合并后 ℓ=1+3=4，u=4+6=10，输出 2.5。新三元组仍满足相同定义，因此能继续两两合并。浮点舍入会使不同合并顺序有微小差异。",
  quiz:{q:"在线处理新块时最大值增大，旧状态需要怎样处理？",options:["同时缩放旧分子与旧分母","只缩放分子","丢弃旧块"],answer:0,why:"所有旧指数项都要换到同一最大值基准上，因此旧指数和与旧加权和共用相同缩放。"},
  refs:[{name:"FlashAttention · Fast and Memory-Efficient Exact Attention with IO-Awareness (2022)",url:"https://arxiv.org/abs/2205.14135"},{name:"FlashAttention-2 · Better Parallelism and Work Partitioning (2023)",url:"https://arxiv.org/abs/2307.08691"},{name:"FlashAttention-3 · Fast and Accurate Attention with Asynchrony and Low-precision (2024)",url:"https://arxiv.org/abs/2407.08608"}]
},
{
  title:"PagedAttention 与连续批处理",
  desc:"实现一个微型分页缓存分配器，学习在请求不断到达和退出时安排计算。",
  minutes:35,
  sections:[
    {title:"长度未知时怎样预留空间",body:"假设为每个请求一次预留 8192 个位置，实际平均只用 512 个，利用率只有 6.25%。改成连续空间按需扩张，追加时可能找不到足够大的相邻空闲区，需要搬迁缓存。vLLM 提出的 PagedAttention 采用固定大小的物理块，使逻辑连续的位置可以分散存放。\n\n设每页容纳 P 个 token。对零基逻辑位置 t，逻辑页号为 t // P，页内偏移为 t % P。通过当前请求的页表查出物理页号，再访问对应槽位。注意力内核按页表读取 K、V，计算得分时仍遵循逻辑位置和因果约束。"},
    {title:"用数字选择页大小",body:"长度为 T 的非共享请求占用 ⌈T/P⌉ 页，尾页空槽数量小于 P。取 P=16，长度 17、31、32 的三个请求共分配 6 页，实际存放 80 个位置，空槽 16 个。若每个位置跨层占 128 KiB，空槽浪费 2 MiB。\n\n更小的页可以减少尾部浪费，提高短前缀共享的粒度，同时会增大页表并增加寻址开销。分页没有缩小每个有效 token 的 KV 表示。它与 GQA、MLA、缓存量化等优化可以组合。"},
    {title:"实验 · 分配、追加、释放和复用",body:"这个原型把每个 token 用整数代替，四个槽位组成一页。请求 a 先写满一页，b 占用另一页，随后 a 被分配到不相邻的物理页。释放 b 后，c 可复用 b 归还的页。代码按已写长度读取，实际部署还需管理并发、访问隔离和正在执行的 GPU 操作。",code:`P = 4
pool = [[None]*P for _ in range(3)]
free = [2, 1, 0]
tables, lengths = {}, {}

def append(req, token):
    n = lengths.get(req, 0)
    if n % P == 0:
        if not free:
            raise MemoryError("页池已满")
        tables.setdefault(req, []).append(free.pop())
    page = tables[req][n//P]
    pool[page][n%P] = token
    lengths[req] = n + 1

def read(req):
    return [pool[tables[req][t//P]][t%P]
            for t in range(lengths[req])]

def release(req):
    for page in tables.pop(req):
        pool[page] = [None]*P
        free.append(page)
    del lengths[req]

for i in range(4):
    append("a", i)
append("b", 90)
append("a", 4)
assert tables["a"] == [0, 2]
release("b")
append("c", 7)
assert read("c") == [7] and read("a") == list(range(5))
print(tables, read("a"), read("c"))`},
    {title:"共享前缀的写时复制",body:"两个请求若使用相同模型、适配器、位置规则和完全相同的 token 前缀，可以在允许共享的范围内复用前缀缓存。相同文本若分词不同，或先前上下文不同，就不能仅凭当前块的文本判断可复用。\n\n对共享的完整页维护引用计数，最后一个使用者释放后再回收。若两个分支共享尚未写满的尾页，其中一个要追加不同内容，先复制已有有效槽位，再更新它的页表和引用计数。只共享完整页可简化这一逻辑。"},
    {title:"调度器每轮重组批次",body:"静态批次会让短请求完成后留下空闲槽位。连续批处理以迭代为单位，在每轮结束时回收完成请求，把等待者加入下一轮。例如每轮有 8 个输入 token 的预算，3 条活跃解码序列各消耗 1 个，剩余 5 个可处理新请求的一段提示。\n\n分块预填充能减少大提示对解码的阻塞。仅限制 token 数仍可能超出显存，因为新增页数与尾页剩余空间有关。调度前要同时检查页池、预期工作区和等待时间，防止长提示一直排不上。压测时分别看短请求的 p99 间隔和长请求的首 token 时间。"}
  ],
  exercise:"每页 4 个 token，a 和 b 共享 6 个 token 的前缀，包括半满尾页。此后 a 追加 1 个 token，b 追加 3 个不同 token。写时复制后共需多少物理页？尾页共有多少空槽？",
  hint:"完整的第一页一直共享。分叉后的第二页各自独立，b 还会跨到下一页。",
  solution:"共 4 页。第一页共享，a 的第二页用 3 个槽，b 的第二页写满，b 的第三页用 1 个槽。两个尾页分别空 1 和 3 个槽，共 4 个。逻辑长度之和为 16，扣掉共享的 4 个位置后实际存 12 个。",
  quiz:{q:"采用分页后，请求的逻辑位置 35 位于哪里？每页 16 个位置，页表为 [7,2,9]，位置从 0 开始。",options:["物理页 2，偏移 3","物理页 9，偏移 3","物理页 9，偏移 4"],answer:1,why:"35 // 16 = 2，页表第 2 项是 9，35 % 16 = 3。"},
  refs:[{name:"vLLM · Efficient Memory Management for Large Language Model Serving with PagedAttention (2023)",url:"https://arxiv.org/abs/2309.06180"},{name:"Orca · A Distributed Serving System for Transformer-Based Generative Models (2022)",url:"https://www.usenix.org/conference/osdi22/presentation/yu"},{name:"Sarathi-Serve · Taming Throughput-Latency Tradeoff in LLM Inference (2024)",url:"https://arxiv.org/abs/2403.02310"}]
},
{
  title:"权重、激活与 KV 量化",
  desc:"动手实现分组 INT4，分析异常值、比例因子和缓存量化对精度与带宽的影响。",
  minutes:35,
  sections:[
    {title:"先明确压缩对象",body:"W4A16 表示用 4 位存权重、16 位表示激活。常见内核边读边解包权重，乘加精度依实现而定。W8A8 同时量化权重和激活，能否提速取决于硬件是否支持高效的低精度矩阵乘。KV 缓存另有自己的精度策略。\n\n单用户、短上下文解码若主要耗时在读取模型权重，可优先测试权重量化。并发和上下文增大后，历史缓存可能占据主要带宽与容量。先测一轮权重大小、每 token 缓存和真实读写时间，再选择压缩对象。"},
    {title:"从一个比例因子开始",body:"以对称 4 位量化为例，使用整数区间 [−7,7]，保留一个不用的编码。对一组浮点数 x，令 s=max(|x|)/7，若全为 0 则取 s=1。编码为 q=clip(round(x/s),−7,7)，解码为 x̂=sq。没有截断且忽略浮点误差时，单元素绝对误差最多为 s/2。\n\n例如 [0.1, 0.2, 0.3, 7] 的 s=1，前三个值都变成 0。将前两个值单独分组，s≈0.0286，0.2 可精确还原。更小的组能局部适应动态范围，却需要存更多比例因子。非对称量化还会增加零点等额外信息。"},
    {title:"实验 · 看误差如何传到线性层",body:"实验对权重的每一行沿输入维分组，故意添加一个异常值。观察权重均方误差与相对输出误差。这里使用 int8 容器模拟 4 位数值，估算字节数假设部署时两个编码打包为一字节、每组比例因子用 FP16。实验本身没有打包，也无法衡量硬件加速。",code:`import numpy as np
rng = np.random.default_rng(8)
W = rng.normal(size=(32, 128))
W[0, 0] = 40
X = rng.normal(size=(64, 128))
X[:, 1:8] *= 5
Y = X @ W.T

def quantize(W, g):
    rows = W.reshape(W.shape[0], -1, g)
    s = abs(rows).max(-1, keepdims=True) / 7
    s = np.where(s == 0, 1., s)
    q = np.clip(np.rint(rows/s), -7, 7).astype(np.int8)
    restored = (q*s).reshape(W.shape)
    return restored, (q.size + 1)//2 + 2*s.size

for g in (128, 64, 32, 16, 8):
    R, nbytes = quantize(W, g)
    mse = np.mean((W-R)**2)
    err = np.linalg.norm(Y-X@R.T)/np.linalg.norm(Y)
    print(g, nbytes, round(mse, 5), round(err, 5))`},
    {title:"为什么校准数据很重要",body:"线性层输出误差是 X(W−Ŵ)ᵀ。若某输入通道的激活经常很大，该通道即使只有很小的权重误差，也可能主导输出误差。GPTQ 用校准样本估计二阶信息，量化部分权重后调整其余权重，减小层输出重构误差。\n\nAWQ 利用激活统计寻找敏感通道。对角缩放矩阵 D 满足 XWᵀ = (XD⁻¹)(WD)ᵀ。在浮点下等价的缩放经过分组舍入后误差会变化，因此可搜索较优缩放。SmoothQuant 也使用等价缩放，把激活异常值带来的部分量化难度转移给权重，面向 W8A8 场景。"},
    {title:"缓存有不同的统计结构",body:"K 的误差先改变分数，可能让 softmax 重新分配权重。V 的误差在给定概率下直接进入加权和。KIVI 论文观察到部分模型的 K 异常值集中于某些通道，因此跨 token 对每个通道分组量化 K，对 V 则按 token 在通道中分组。最新一段缓存可保留高精度，凑满块后再压缩。\n\n上线前用独立验证数据测试语言建模损失、长上下文检索和真实任务表现。统计比例因子、零点、残留高精度区与临时反量化缓冲区的开销。若每步先把全部历史还原到显存，再启动注意力，可能抵消压缩带来的带宽节省。"}
  ],
  exercise:"模型含 80 亿个可量化权重，原为 BF16。假设每 64 个权重共享一个 FP16 比例因子，4 位编码紧密打包，没有零点和填充。计算有效位宽、总容量和压缩倍数。",
  hint:"每组的开销为 64 × 4 位编码再加 16 位。这里 GB 采用十进制。",
  solution:"有效位宽为 4 + 16/64 = 4.25 bit。总大小 80 亿 × 4.25/8 = 42.5 亿字节，即 4.25 GB。原容量为 16 GB，压缩约 3.76 倍。部署时还有未量化权重和运行时开销。",
  quiz:{q:"两组量化权重的均方误差相同，哪项最能解释它们的线性层输出误差不同？",options:["量化后权重无法参与矩阵乘法","误差落在了不同激活幅度和相关性的通道上","输出误差只取决于词表大小"],answer:1,why:"输出误差还取决于输入 X 的分布，因此校准数据和部署任务应尽量匹配。"},
  refs:[{name:"GPTQ · Accurate Post-Training Quantization for Generative Pre-trained Transformers (2022)",url:"https://arxiv.org/abs/2210.17323"},{name:"AWQ · Activation-aware Weight Quantization (2023)",url:"https://arxiv.org/abs/2306.00978"},{name:"SmoothQuant · Accurate and Efficient Post-Training Quantization for LLMs (2022)",url:"https://arxiv.org/abs/2211.10438"},{name:"KIVI · A Tuning-Free Asymmetric 2bit Quantization for KV Cache (2024)",url:"https://arxiv.org/abs/2402.02750"}]
},
{
  title:"投机采样与无偏验证",
  desc:"用小模型起草、大模型并行验证，推导拒绝后的修正分布，并模拟缓存回滚。",
  minutes:40,
  sections:[
    {title:"让目标模型一次检查多个候选",body:"设目标模型下一 token 分布为 p，便宜的草稿模型分布为 q。先由草稿模型自回归提出 K 个 token，并保留每一步的条件分布。目标模型利用因果掩码并行检查这段已知候选，得到各步目标分布以及全通过后的下一步分布。基本实现假设两个模型使用同一个词表。\n\n要特别检查预测位移。已知前缀的最后一个位置预测第一个草稿 token，输入第一个草稿 token 得到的 logits 预测第二个。若前缀已缓存，可复用上轮保存的下一位置分布，或把最后一个待处理 token 和候选一同送入目标模型。"},
    {title:"接受规则与缺失的概率质量",body:"对于从 q 抽到的候选 x，以 min(1,p(x)/q(x)) 的概率接受。由于 x 来自 q，正常采样不会抽到 q(x)=0 的项。某个词 y 通过接受路径输出的概率是 q(y)min(1,p(y)/q(y)) = min(p(y),q(y))。\n\n总拒绝概率 R = 1−Σ min(p,q) = Σ max(p−q,0)。拒绝时从 r(y)=max(p(y)−q(y),0)/R 抽样。两条路径相加后，每个词的输出概率恰好为 p(y)。当 R=0 时所有候选都会接受，无须构造修正分布。"},
    {title:"算一个三词例子",body:"词表为甲、乙、丙。目标 p=(0.5,0.3,0.2)，草稿 q=(0.2,0.6,0.2)。甲与丙一定接受，乙以 1/2 概率接受。总接受概率 0.2+0.3+0.2=0.7。剩余 0.3 的拒绝事件全部补给甲。\n\n若拒绝后直接从 p 抽一次，最终概率会变成 (0.35,0.39,0.26)。这与目标不符。温度、top-k、top-p 和重复惩罚都会改变分布，公式中的 p 与 q 应采用各自实际采样时处理后的概率。"},
    {title:"实验 · 验证多步联合分布",body:"把模型简化为三状态的转移矩阵，每行是给定上一 token 的条件分布。每轮起草 3 个，遇到第一次拒绝时立刻停止，全接受时额外抽取 1 个。模拟很多次后对照前两个输出的联合分布 p(x₁|起点)p(x₂|x₁)。代码按需读取目标矩阵的行，真实部署会并行取得候选对应的 logits。",code:`import numpy as np
rng = np.random.default_rng(11)
P = np.array([[.5,.3,.2],[.1,.2,.7],[.3,.5,.2]])
Q = np.array([[.2,.6,.2],[.2,.3,.5],[.4,.3,.3]])

def draw(p):
    return int(rng.choice(len(p), p=p))

def step(start, k=3):
    prev, xs = start, []
    for _ in range(k):
        prev = draw(Q[prev])
        xs.append(prev)
    prev, result = start, []
    for x in xs:
        p, q = P[prev], Q[prev]
        if rng.random() < min(1., p[x]/q[x]):
            result.append(x)
            prev = x
        else:
            residual = np.maximum(p-q, 0)
            return result + [draw(residual/residual.sum())]
    return result + [draw(P[prev])]

counts = np.zeros_like(P)
for _ in range(20000):
    seq = step(0)
    if len(seq) == 1:
        seq.extend(step(seq[-1]))
    counts[seq[0], seq[1]] += 1
target = P[0, :, None] * P
print("经验联合分布", counts/counts.sum())
print("理论联合分布", target)
assert np.max(abs(counts/counts.sum()-target)) < .015`},
    {title:"在第一次拒绝处回滚",body:"假设草稿为 A、B、C，A 通过，B 被拒绝并替换为 D。C 的分布依赖 A、B，不能继续验证。目标缓存只提交到前缀加 A，丢弃 B、C 的临时状态。D 是新抽样结果，需要在下一轮或本轮补做前向，草稿模型也要同步到相同的逻辑前缀。\n\n全通过时可额外生成一个目标 token。若任何已提交 token 触发结束符或达到生成上限，应立即截断。分页实现中，回滚可以通过更新已提交长度和释放多余页完成，仍需避免读取同页内已经失效的槽位。"},
    {title:"何时值得增加草稿长度",body:"若每个候选在前面都通过的条件下以相同概率 a 被接受，忽略提前结束，则每轮期望产出 E = 1+a+…+aᴷ。总耗时约为 K × 草稿单步耗时 + 目标验证耗时 + 调度与修正耗时。把 E 除以总耗时，才得到值得与普通解码比较的速度。\n\n接受率会随任务和上下文改变。高批量下目标模型已经很忙，验证多个候选可能争用额外算力。实践中按请求记录候选长度、接受长度、验证延迟、草稿额外显存和最终吞吐。DeepSeek-V3 等模型中的多 token 预测模块也可以提供候选，仍需根据解码目标选择正确的验证算法。"}
  ],
  exercise:"设候选长度 K=3，条件接受率均为 0.8。草稿每步 1 ms，目标验证 12 ms，其他开销 1 ms，普通解码每 token 10 ms。求理论加速比。若第 2 个候选被拒，说明提交哪些 token。",
  hint:"全通过时额外产生一个 token，因此期望长度含从 0 到 K 次幂。加速比等于产出相同期望 token 数时普通解码耗时除以投机耗时。",
  solution:"期望产出 1+0.8+0.64+0.512=2.952 个 token。每轮耗时 3+12+1=16 ms，普通解码生成同样数量约需 29.52 ms，理论加速约 1.845 倍。第 2 个被拒时，输出第 1 个候选和从修正分布得到的替代 token，丢弃其余候选。替代 token 的 KV 需要补算。",
  quiz:{q:"在目标分布与草稿分布完全相同时，忽略结束符和长度限制，起草 4 个 token 的标准投机采样会输出几个？",options:["4 个","1 个","5 个"],answer:2,why:"所有候选的接受概率均为 1。目标模型还提供了第 4 个候选之后的分布，可额外采样 1 个。"},
  refs:[{name:"Google · Fast Inference from Transformers via Speculative Decoding (2022)",url:"https://arxiv.org/abs/2211.17192"},{name:"DeepMind · Accelerating Large Language Model Decoding with Speculative Sampling (2023)",url:"https://arxiv.org/abs/2302.01318"},{name:"DeepSeek-V3 Technical Report · §2.2 Multi-Token Prediction (2024)",url:"https://arxiv.org/abs/2412.19437"}]
}
];
