// 代码实验互相独立。运行环境为 Python 3.10+ 和 NumPy。
window.foundation = [
  {
    title: "向量、矩阵与张量",
    desc: "从一个词的三个特征开始，手算线性层，学会检查批量输入的形状。",
    minutes: 35,
    sections: [
      {
        title: "先让第一行代码跑起来",
        body: "我们的目标是做一个能续写文本的程序。给它“今天”，它会为“晴”“雨”等候选词各打一个分。先把这个过程拆成最小的一步，把一排数字变成另一排数字。\n\n本章每个代码框都可以单独运行。安装 Python 3.10 或更高版本，在终端执行 python -m pip install numpy，安装负责数组运算的 NumPy 库。Windows 若找不到 python，可尝试 py，macOS 或 Linux 可尝试 python3。将后面的 Python 代码保存为 lab.py，在同一终端执行 python lab.py。\n\n读代码时先掌握四个符号。= 给名字赋值，# 后是说明，[] 表示列表或取出元素，print(...) 打印结果。Python 从 0 开始编号，用缩进表示某段代码属于哪个循环或函数。",
        code: `# 在终端安装依赖时使用 python -m pip install numpy
import numpy as np

x = np.array([2., 1., -1.])
print(x[0], x.shape, x.dtype)  # 2.0 (3,) float64
print(x * 2)                  # [ 4.  2. -2.]`
      },
      {
        title: "形状描述每个轴上有多少个位置",
        body: "单个分数 2 是标量，三个特征 [2, 1, −1] 组成向量。把两个词的向量按行堆起来，得到 2 行 3 列的矩阵。统称这些有规则排列的数为张量，张量的形状依次列出每个轴的长度。\n\n以后常用 B 表示一个批次中有几段文本，T 表示每段的词元数，D 表示每个词元有几个特征。形状 (2, 4, 3) 的输入有 24 个数。X[1, 0, :] 取出第二段文本中第一个词元的全部三个特征。冒号表示保留整条轴。\n\n注意 (3,) 是一维向量，(1, 3) 是矩阵。两者都有三个数，转置的行为却不同。x.T 对一维 NumPy 数组没有效果，可用 x[:, None] 显式添加一条轴得到列向量。"
      },
      {
        title: "点积给特征分配权重",
        body: "设某个词元的特征 x = [2, 1, −1]，打分规则 w = [1, 2, 0]。点积逐项相乘再求和，x · w = 2×1 + 1×2 + (−1)×0 = 4。第一项和第二项各贡献 2，第三项的权重为零。\n\n点积还等于两个向量的长度乘积再乘夹角余弦。向量的长度是各项平方和的平方根。若要比较方向，可先把每个非零向量除以自身长度。这时点积就是余弦相似度。原始点积还受长度影响，后面分析注意力分数时会用到这个区别。"
      },
      {
        title: "把多套打分规则排成矩阵",
        body: "把两套权重按列放进 W，第一列 [1, 2, 0]，第二列 [0, −1, 3]。令偏置 b = [0.5, 1]，两个分数分别为 4 + 0.5 和 −4 + 1。把这一步写成 y = xW + b，就得到常说的线性层。带偏置的变换在数学上称为仿射变换。\n\n对整个批次做同一件事，只需要把最后一维 D 与 W 的第一维相配。(B, T, D) @ (D, H) 得到 (B, T, H)，再加 (H,) 的偏置。NumPy 将偏置自动应用到每一个位置，称为广播。训练中要学习的参数共 D×H + H 个，与文本长度无关。",
        code: `import numpy as np

X = np.array([[[2., 1., -1.], [1., 0., 1.]]])
W = np.array([[1., 0.], [2., -1.], [0., 3.]])
b = np.array([0.5, 1.])
Y = X @ W + b  # @ 是矩阵乘法，* 是逐元素乘法
print(X.shape, W.shape, Y.shape)
print(Y)
assert np.allclose(Y[0, 0], [4.5, -3.])
assert np.allclose(Y[0, 1], [1.5, 4.])`
      },
      {
        title: "调试技巧与内存估算",
        body: "先在纸上写出每个轴的含义，再用 assert 检查程序。即使代码运行成功也要试一组 B、T、D 各不相等的数。如果碰巧 B = T，交换两条轴可能悄无声息。\n\nfloat32 每个元素占 4 字节。一个 (8, 512, 768) 的 float32 张量仅数据区占 8×512×768×4 = 12,582,912 字节，即 12 MiB。训练还要保存反向计算需要的中间量、梯度和优化器状态。这个估算方法以后同样可以用来计算 KV 缓存的大小。"
      }
    ],
    exercise: "把示例 W 的第三列设为 [−1, 0, 2]，对应偏置设为 0。先写出 Y 的新形状、两个位置新增的输出与参数总数，再修改代码验证。若换成 128 个位置，参数量会变吗？",
    hint: "每个位置都和同一列权重做点积。修改 W 和 b 后，原来的断言也要改为比较新的三个输出或只比较前两列。",
    solution: "形状变成 (1, 2, 3)。第一个位置为 2×(−1) + 1×0 + (−1)×2 = −4，第二个位置为 −1 + 2 = 1。W 有 9 个元素，b 有 3 个，共 12 个参数。128 个位置也共用这 12 个参数。可用 assert np.allclose(Y[0, :, 2], [-4, 1]) 检查。",
    quiz: {q: "输入形状是 (4, 16, 32)，权重形状是 (32, 64)，偏置形状是 (64,)。输出是什么形状？", options: ["(4, 32, 64)", "(4, 16, 64)", "(16, 64)", "(4, 16, 32, 64)"], answer: 1, why: "每个位置的 32 个输入特征被映射为 64 个输出特征。批次和时间轴保留。"},
    refs: [{name:"动手学深度学习 · 线性代数",url:"https://zh.d2l.ai/chapter_preliminaries/linear-algebra.html"},{name:"NumPy · 广播规则",url:"https://numpy.org/doc/stable/user/basics.broadcasting.html"}]
  },
  {
    title: "概率、信息量与交叉熵",
    desc: "把模型分数变成概率，用交叉熵衡量预测质量，读懂困惑度。",
    minutes: 35,
    sections: [
      {
        title: "从频率走向条件概率",
        body: "假设训练集里“今天”后面出现“晴”6 次、“雨”3 次、“雪”1 次。用相对频率估计，P(雨 | 今天) = 3/10。竖线左边是我们想预测的事件，右边是已知条件。所有候选的条件概率相加等于 1。\n\n从左到右生成时，前文会不断变长。概率的乘法法则给出 P(x₁, x₂, x₃) = P(x₁) × P(x₂ | x₁) × P(x₃ | x₁, x₂)。因此，能在任意前缀后预测下一个词元，就能给整段序列计算联合概率。"
      },
      {
        title: "Softmax 把任意实数变成概率",
        body: "线性层输出的原始分数叫 logits，允许为负，也没有总和约束。Softmax 先取指数，再除以指数之和，pᵢ = exp(zᵢ) / Σⱼ exp(zⱼ)。两个类别的分数相差 ln 2 时，分数较高者的概率是另一者的 2 倍。\n\n给所有分数加上同一个常数，分子和分母会同时乘上同一个因子，概率保持不变。实现时先减去最大分数，这样最大的指数就是 1。下面的例子若直接计算 exp(1000)，普通浮点数会溢出。",
        code: `import numpy as np

def log_softmax(z):
    shifted = z - z.max(axis=-1, keepdims=True)
    return shifted - np.log(np.exp(shifted).sum(axis=-1, keepdims=True))

z = np.array([[1000., 999., 998.], [3., 2., 1.]])
log_p = log_softmax(z)
p = np.exp(log_p)
print(p.round(4))  # 两行都是 [0.6652 0.2447 0.0900] 左右
assert np.allclose(p.sum(axis=-1), 1)
assert np.allclose(p[0], p[1])
print("第二类的损失", -log_p[0, 1])  # 约 1.4076`
      },
      {
        title: "预测错误要付出多少代价",
        body: "概率为 p 的结果发生时，信息量定义为 −ln p。预测正确词的概率为 1 时损失为 0，概率为 0.5 时约 0.693，降到 0.01 时约 4.605。一个特性是乘积的对数等于对数之和，长序列的损失可以逐位置相加，也避免了连乘下溢。\n\n若真实分布是 q，模型预测分布是 p，交叉熵 H(q,p) = −Σᵢ qᵢ ln pᵢ。当每条样本只有一个正确标签 y，q 仅在 y 处为 1，损失就化成 −ln pᵧ。在大量样本上取平均，相当于用观测频率估计期望损失。这里用自然对数，单位是 nat。使用以 2 为底的对数时单位是 bit。"
      },
      {
        title: "数据本身也有不确定性",
        body: "即使能完美拟合“晴、雨、雪”的真实频率 [0.6, 0.3, 0.1]，平均交叉熵仍约为 0.898。这个值称为分布 q 的熵 H(q)。差值 H(q,p) − H(q) = Σᵢ qᵢ ln(qᵢ / pᵢ) 叫 KL 散度，衡量使用预测分布 p 带来的额外代价。它非负，且一般不对称。\n\n如果模型总给最常见的“晴”接近 100% 的概率，猜对率仍能达到 60%，一旦出现“雨”或“雪”，损失却会很大。交叉熵让我们看见模型对概率的把握是否合理。",
        code: `import numpy as np

q = np.array([0.6, 0.3, 0.1])
H = -(q * np.log(q)).sum()
for p in [q, np.ones(3) / 3, np.array([0.998, 0.001, 0.001])]:
    ce = -(q * np.log(p)).sum()
    print("交叉熵、KL、困惑度", np.round([ce, ce - H, np.exp(ce)], 4))`
      },
      {
        title: "用困惑度读训练日志",
        body: "在 N 个有效位置上求得平均交叉熵 L，困惑度 PPL = exp(L)，也等于正确词概率几何平均值的倒数。如果每次都在 4 个候选间均匀选择且真实词在其中，L = ln 4，PPL = 4。\n\n比较模型时应使用同一测试语料、分词器和计分规则。跨批次统计时先累加总损失和有效词元数，再做一次除法和指数运算。不同长度的批次等权平均会偏向短批次。填充位置要剔除，否则模型可能靠预测大量空白获得好成绩。"
      }
    ],
    exercise: "三个有效位置上模型给正确词的概率分别为 0.5、0.25 和 0.125。算出整段概率、平均交叉熵与困惑度。如果再加一个填充位置，模型给填充符的概率为 1，错误地将它计入会发生什么？",
    hint: "先把三个概率写成 2 的负整数次方。−ln p 的平均值只需用到 ln 2 ≈ 0.6931。",
    solution: "乘积为 2⁻⁶ = 1/64。总损失为 6 ln 2，平均为 2 ln 2 ≈ 1.3863，PPL 为 4。若误计填充，总损失不变，分母却成了 4，PPL 降至 2 的 1.5 次方，约 2.828，造成虚假改善。",
    quiz: {q: "若 logits 从 [1, 2, 3] 改成 [101, 102, 103]，使用稳定的 Softmax 会怎样？",options:["最大概率更接近 1","概率接近均匀分布","每个类别的概率都不变"],answer:2,why:"每项指数都被乘以 exp(100)，分子与分母的因子抵消。对分数做乘法缩放才通常会改变分布。"},
    refs:[{name:"动手学深度学习 · Softmax 回归",url:"https://zh.d2l.ai/chapter_linear-networks/softmax-regression.html"},{name:"Hugging Face · 自回归模型的困惑度",url:"https://huggingface.co/docs/transformers/perplexity"}]
  },
  {
    title: "梯度与反向传播",
    desc: "沿计算图手推一次梯度，再用中心差分验证自己的实现。",
    minutes: 45,
    sections: [
      {
        title: "把“怎样改参数”变成斜率问题",
        body: "令损失 L(w) = (w − 3)²。在 w = 1 处，把 w 稍微调大，损失会减小。用 [L(w+h) − L(w)] / h 衡量每单位变化，令 h 趋近 0，得到导数 L′(w) = 2(w − 3)。此处导数为 −4。\n\n若同时有很多参数，把其他参数先固定，只改变其中一个，得到它的偏导数。把全部偏导按参数顺序排起来就是梯度 ∇L。小步移动 Δθ 时损失变化近似为 ∇L · Δθ。取 Δθ = −η∇L 且 η 为小正数，可预计损失下降约 η‖∇L‖²。步子太大，这个局部近似会失效。"
      },
      {
        title: "计算图记录依赖关系",
        body: "设输入 x = 2，目标 y = 5，权重 w = 1，偏置 b = 0。向前计算 a = wx = 2，预测 ŷ = a + b = 2，残差 r = ŷ − y = −3，损失 L = r²/2 = 4.5。把这些运算按依赖关系连起来，就是计算图。\n\n链式法则说，若 L 通过 r 依赖 ŷ，那么 ∂L/∂ŷ = (∂L/∂r)(∂r/∂ŷ)。从输出开始，∂L/∂L = 1，经过平方除二得到 ∂L/∂r = r = −3，减去常数和加法的局部导数均为 1，因此 ∂L/∂b = −3。最后乘法节点给出 ∂L/∂w = −3×2 = −6。",
        code: `x, y, w, b = 2., 5., 1., 0.
r = w * x + b - y
dw, db = r * x, r
print("更新前", r ** 2 / 2, "梯度", dw, db)
w -= 0.1 * dw
b -= 0.1 * db
print("更新后", w, b, (w * x + b - y) ** 2 / 2)
# 新预测为 3.5，新损失为 1.125`
      },
      {
        title: "同一个参数走过多条路径",
        body: "若 u = w×w，图里同一个 w 分别作为乘法的左输入和右输入。左路贡献 w，右路也贡献 w，两路相加得到 2w。写反向传播时，对共享参数要把贡献相加。\n\n语言模型中不同词元位置会复用同一层权重，所有位置的梯度都要汇总。若损失取 N 个位置的均值，每个位置反传时还应乘 1/N。自动微分框架也会把多次反传结果累加到参数上，通常在新一轮更新开始前清空它们。"
      },
      {
        title: "一次反传得到整层梯度",
        body: "把批次和时间轴合并成 N 个位置。X 为 (N, D)，W 为 (D, H)，b 为 (H,)，输出 Z = XW + b。已知上游传来的 G = ∂L/∂Z，形状为 (N, H)。对权重 Wᵢⱼ，每个位置 n 的贡献为 XₙᵢGₙⱼ。把所有位置加起来就是矩阵乘法。\n\n由此有 dW = XᵀG，db = Σₙ Gₙ，dX = GWᵀ。检查形状应分别是 (D, H)、(H,) 和 (N, D)。dX 会继续传给前面一层。若最后一层用 Softmax 交叉熵，单个位置 L = ln Σⱼ exp(zⱼ) − zᵧ，对 zᵢ 求导得到 pᵢ − 1[i = y]。方括号中条件成立取 1，否则取 0。"
      },
      {
        title: "用数值方法检查反向公式",
        body: "中心差分用 [L(w+h) − L(w−h)] / (2h) 估计导数。它需要重复算前向，适合在小模型里抽查。用双精度，从 h = 10⁻⁵ 开始。过大的 h 会带来近似误差，过小的 h 会让两个接近的浮点数相减时丢失精度。\n\n下面的实验检查两条样本共用一个矩阵时，交叉熵与线性层连接处的梯度。把 G 中除以样本数的一步去掉，看看断言如何发现错误。检查期间要固定输入和随机性，避免在不可导的折点上比较。",
        code: `import numpy as np

X = np.array([[1., -2.], [2., 1.]])
W = np.array([[0.2, -0.3], [0.4, 0.1]])
Y = np.eye(2)[[1, 0]]  # 正确类别对应的元素为 1

def forward(W):
    Z = X @ W
    E = np.exp(Z - Z.max(axis=1, keepdims=True))
    P = E / E.sum(axis=1, keepdims=True)
    return -(Y * np.log(P)).sum() / len(X), P

L, P = forward(W)
G = (P - Y) / len(X)
dW = X.T @ G
numeric = np.zeros_like(W)
for ij in np.ndindex(W.shape):
    delta = np.zeros_like(W)
    delta[ij] = 1e-5
    numeric[ij] = (forward(W + delta)[0] - forward(W - delta)[0]) / 2e-5
print("最大绝对误差", np.abs(dW - numeric).max())
assert np.allclose(dW, numeric, atol=1e-8, rtol=1e-6)`
      }
    ],
    exercise:"只用纸笔推导 L = (wx + w − y)²/2 对共享参数 w 的导数。取 x = 2，w = 1，y = 5，算出原始损失、梯度和以学习率 0.1 更新后的损失。",
    hint:"把预测写成两路相加，第一路对 w 的导数是 x，第二路是 1。两路都接收同一个残差。",
    solution:"残差 r = w(x+1) − y = −2，原损失为 2。dL/dw = rx + r = −6。新 w = 1.6，预测为 4.8，新损失为 0.02。漏掉第二路会把梯度误算为 −4。",
    quiz:{q:"两个样本各自产生的参数梯度分别是 2 和 8。若总损失是两者损失的均值，总梯度是多少？",options:["5","10","8","16"],answer:0,why:"求导是线性运算。先对两个损失求平均再求导，与先求导再平均的结果相同。"},
    refs:[{name:"动手学深度学习 · 自动微分",url:"https://zh.d2l.ai/chapter_preliminaries/autograd.html"},{name:"PyTorch · Autograd 机制",url:"https://docs.pytorch.org/docs/stable/notes/autograd.html"},{name:"Karpathy · micrograd",url:"https://github.com/karpathy/micrograd"}]
  },
  {
    title:"多层感知机与非线性",
    desc:"从异或问题理解隐藏层，再用 NumPy 训练一个两层分类器。",
    minutes:45,
    sections:[
      {
        title:"为什么增加层数有时毫无帮助",
        body:"有两盏灯，只有一盏亮时报警。用 1 表示亮，0 表示灭，输入 (0,0)、(0,1)、(1,0)、(1,1) 对应标签 0、1、1、0。这就是异或 XOR 问题。把四个点画在纸上，两个正例处在正方形的一条对角线上。\n\n若打分函数为 ax₁ + bx₂ + c，分数大于零就报警。两个正例要求 a+c 和 b+c 都大于零，相加得 a+b+2c > 0。两个负例要求 c ≤ 0 且 a+b+c ≤ 0，又推出 a+b+2c ≤ 0，矛盾。\n\n多加一个线性层也无法解决。将 (XW₁ + b₁)W₂ + b₂ 展开，可写成 X(W₁W₂) + (b₁W₂ + b₂)，仍然等价于一个仿射变换。"
      },
      {
        title:"用两个隐藏单元构造答案",
        body:"定义 ReLU(t) = max(0,t)，它会把负输入截成零。令 s = x₁ + x₂，第一个隐藏单元 h₁ = ReLU(s)，第二个 h₂ = ReLU(s − 1)。令输出 f = h₁ − 2h₂。当 s 等于 0、1、2 时，输出依次为 0、1、0。\n\n隐藏层先计算两个中间特征，输出层再组合它们。这里我们手工选择了权重。换成更复杂的任务时，就交给训练算法去寻找合适的特征。",
        code:`import numpy as np

X = np.array([[0.,0.], [0.,1.], [1.,0.], [1.,1.]])
W1 = np.array([[1., 1.], [1., 1.]])
b1 = np.array([0., -1.])
H = np.maximum(0, X @ W1 + b1)
f = H @ np.array([1., -2.])
print("隐藏层", H, "输出", f, sep="\\n")
assert np.array_equal(f, [0, 1, 1, 0])`
      },
      {
        title:"从分类分数得到梯度",
        body:"多层感知机 MLP 通常交替使用线性变换与非线性激活。训练这四条样本时，改用平滑的 tanh 激活，输出落在 −1 与 1 之间。设 H = tanh(XW₁+b₁)，z = HW₂+b₂。用 sigmoid(z) = 1/(1+exp(−z)) 得到正类概率 p。\n\n二元交叉熵是 −y ln p − (1−y) ln(1−p)。代入 sigmoid 后得到 ln(1+exp(z)) − yz，对 z 求导是 p−y。程序用 logaddexp(0,z) 计算对数项。传播到 H 时先乘 W₂ 的转置。由于 tanh 的导数为 1 − tanh²，继续乘上 1−H² 即可穿过激活层。"
      },
      {
        title:"一次完整的训练循环",
        body:"准备数据、随机初始化、前向计算、求损失、反向传播、同步更新，重复这一过程。用同一个批次算完所有梯度后再修改参数，否则前面层的梯度将混入更新后的权重。\n\n先猜测输出，再运行。初始概率通常接近 0.5，最终应该接近 [0,1,1,0]。试着把 W₁ 和 W₂ 都改成全零，观察这组对称数据下训练会怎样停住。随机初始化能让不同隐藏单元从不同方向开始学习。",
        code:`import numpy as np

rng = np.random.default_rng(7)
X = np.array([[0.,0.], [0.,1.], [1.,0.], [1.,1.]])
Y = np.array([[0.], [1.], [1.], [0.]])
W1, b1 = rng.normal(size=(2, 8)) / np.sqrt(2), np.zeros(8)
W2, b2 = rng.normal(size=(8, 1)) / np.sqrt(8), np.zeros(1)

for step in range(2001):
    H = np.tanh(X @ W1 + b1)
    z = H @ W2 + b2
    P = 1 / (1 + np.exp(-z))
    loss = (np.logaddexp(0, z) - Y*z).mean()
    if step % 500 == 0:
        print(step, round(loss, 4), P.ravel().round(3))
    G = (P - Y) / len(X)
    dW2, db2 = H.T @ G, G.sum(axis=0)
    D = (G @ W2.T) * (1 - H**2)
    dW1, db1 = X.T @ D, D.sum(axis=0)
    W1 -= 0.3 * dW1
    b1 -= 0.3 * db1
    W2 -= 0.3 * dW2
    b2 -= 0.3 * db2
assert np.array_equal(P > 0.5, Y)`
      },
      {
        title:"连接到大模型的前馈网络",
        body:"Transformer 中的前馈网络通常在每个位置独立应用同一个 MLP。若输入为 (B, T, D)，先把 D 扩展到 F，再压回 D。这个操作会混合特征维度，位置之间的信息交互通常由注意力等模块承担。\n\n常见的 SwiGLU 计算为 [SiLU(XWg) ⊙ (XWu)] Wd，其中 SiLU(t) = t × sigmoid(t)，⊙ 表示逐元素相乘。一路生成连续的门控信号，另一路提供内容。忽略偏置时普通双矩阵 MLP 有 2DF 个参数，门控版本有 3DF 个。比较二者时要说明是否保持参数量一致。"
      }
    ],
    exercise:"把上面可训练的网络从 8 个隐藏单元改为 4 个，重算全部参数数量。然后把 tanh 换成恒等函数，同时修改反向公式。能否令四条 XOR 样本全对？",
    hint:"同时调整 W₁ 的列数、b₁ 的长度、W₂ 的行数与初始化分母。恒等函数的导数恒为 1。用分类结果检验时，暂时把末行 assert 改为 print。",
    solution:"4 个隐藏单元的参数总数是 2×4 + 4 + 4×1 + 1 = 17。改为 H = X @ W1 + b1 和 D = G @ W2.T 后，整体 logit 是仿射函数。sigmoid 单调，0.5 阈值等价于 logit 的零阈值，所以线性边界仍然无法分开全部四个点。",
    quiz:{q:"若对每个词元独立应用同一个 MLP，输入 (2, 32, 64)，隐藏宽度 128，输出宽度 64。哪一项正确？",options:["输出一定变成 (2, 128, 64)","第一个词元的输出必然依赖最后一个词元的输入","输出保持 (2, 32, 64)，32 个位置共享参数"],answer:2,why:"MLP 作用在最后一维。即使中间宽度发生变化，序列长度和批量大小依然保持不变。"},
    refs:[{name:"动手学深度学习 · 多层感知机",url:"https://zh.d2l.ai/chapter_multilayer-perceptrons/mlp.html"},{name:"Google · GLU Variants Improve Transformer",url:"https://arxiv.org/abs/2002.05202"}]
  },
  {
    title:"从梯度下降到 AdamW",
    desc:"看懂学习率、动量、梯度裁剪与权重衰减，用实验诊断训练不稳定。",
    minutes:40,
    sections:[
      {
        title:"先分清样本、批次和更新步",
        body:"每次用全部样本计算梯度再更新，称为批量梯度下降。数据集很大时，通常随机选一小批样本估计梯度。这样每一步更便宜，但梯度带有采样噪声。神经网络训练里所说的 SGD 常指这种小批量随机梯度下降。\n\n若有 1,024 条样本，每批 32 条，完整遍历一次数据是 1 个 epoch，共 32 批。若累积 4 批梯度才更新一次，就只有 8 次参数更新。各批有效样本数相同且每批损失取均值时，要再除以 4。语言建模中长度可变，更稳妥的做法是把损失之和除以累计有效词元总数。"
      },
      {
        title:"学习率决定会不会越过最低点",
        body:"用一维损失 L(w) = 5w² 做实验。导数是 10w，梯度下降给出 wₜ₊₁ = (1 − 10η)wₜ。要让误差越来越小，必须满足 |1−10η| < 1，即 0 < η < 0.2。这个结论只针对这条曲线。\n\n学习率 0.05 每步让参数减半，0.15 让参数翻转符号并减半，0.2 让它持续振荡，0.25 则越走越远。真实网络在不同方向上的曲率相差很大，在某个方向安全的步长，可能让另一个方向发散。",
        code:`for lr in [0.05, 0.15, 0.2, 0.25]:
    w = 1.
    path = [w]
    for step in range(6):
        w -= lr * 10 * w
        path.append(round(w, 4))
    print(lr, path)`
      },
      {
        title:"动量和二阶矩分别记住什么",
        body:"动量用指数移动平均保留最近的梯度方向。mₜ = β₁mₜ₋₁ + (1−β₁)gₜ。若某一维的梯度时正时负，平均后可能互相抵消。持续同向的分量会保留下来。Adam 还维护 vₜ = β₂vₜ₋₁ + (1−β₂)gₜ²，这个平方按元素计算，记录每个分量最近的量级。\n\n二者从零初始化，早期偏小。第 t 步分别除以 1−β₁ᵗ 与 1−β₂ᵗ 得到校正值。Adam 用校正后的 m 除以校正后的 v 的平方根加 ε，形成按坐标缩放的更新。v 是梯度的二阶原点矩估计，和损失函数的二阶导数含义不同。"
      },
      {
        title:"亲手实现解耦权重衰减",
        body:"AdamW 将参数直接乘以 (1−ηλ)，再减去自适应更新项。在普通 SGD 下，给损失加 λ‖w‖²/2 与这种衰减等价。但在 Adam 下，如果把 λw 混入梯度，它也会进入动量和二阶矩，改变缩放。因此要区分这两种实现。\n\n下面有两个初值相同的参数，第二个方向的曲率是第一个的 100 倍。运行并比较第一步的梯度和位移。尝试把衰减设为 0，或把学习率调大十倍，记录目标值的变化。这里的学习率专为小型数值实验设置。",
        code:`import numpy as np

w = np.array([3., 3.])
m, v = np.zeros_like(w), np.zeros_like(w)
curvature = np.array([1., 100.])
lr, decay, b1, b2 = 0.05, 0.01, 0.9, 0.999
for t in range(1, 201):
    g = curvature * w
    m = b1 * m + (1 - b1) * g
    v = b2 * v + (1 - b2) * g**2
    mh, vh = m / (1 - b1**t), v / (1 - b2**t)
    w = w * (1 - lr * decay) - lr * mh / (np.sqrt(vh) + 1e-8)
    if t in [1, 10, 50, 100, 200]:
        print(t, g.round(3), w.round(4), 0.5 * (curvature * w**2).sum())`
      },
      {
        title:"搭建可诊断的训练循环",
        body:"真实训练可先线性升高学习率，给优化器统计量一些积累时间，再用余弦曲线降至预定下限。学习率计划应按实际参数更新次数推进。若梯度偶尔过大，可用全局范数裁剪，令 g ← g × min(1, c/(‖g‖+ε))。这样各分量按同一比例缩小，方向保持不变。\n\n记录每次更新前的损失、学习率、裁剪前梯度范数和每秒处理的有效词元数。若出现 NaN，先检查输入和标签是否有效、损失是否已经非有限，再定位首次产生异常的层。混合精度训练若使用损失缩放，应先还原梯度再裁剪。裁剪无法修复已经出现的 NaN。"
      }
    ],
    exercise:"两批数据分别包含 2 个和 6 个有效词元，平均损失分别为 1 和 3。求累计后的正确平均损失。若最终梯度为 [3,4]，裁剪阈值为 2，普通 SGD 用学习率 0.1 更新 [1,1] 后得到什么？",
    hint:"先还原两批的损失总和。梯度的欧氏范数由平方和开根号得到。忽略分母中极小的 ε。",
    solution:"正确平均值是 (2×1 + 6×3)/8 = 2.5。两个均值直接平均只得到 2。梯度范数为 5，统一乘 2/5 后得到 [1.2, 1.6]。新参数为 [1−0.12, 1−0.16] = [0.88, 0.84]。",
    quiz:{q:"AdamW 的“解耦”具体指什么？",options:["每次只更新一个参数","单独衰减权重，衰减项不进入梯度矩估计","每一步都把动量清零"],answer:1,why:"AdamW 将权重衰减从自适应梯度的计算中分离出来。梯度的一阶矩和二阶矩仍然跨步累积。"},
    refs:[{name:"Kingma 与 Ba · Adam",url:"https://arxiv.org/abs/1412.6980"},{name:"Loshchilov 与 Hutter · Decoupled Weight Decay Regularization",url:"https://arxiv.org/abs/1711.05101"},{name:"PyTorch · AdamW 实现约定",url:"https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html"}]
  },
  {
    title:"泛化、数据划分与评估",
    desc:"用有噪声的拟合实验识别过拟合，给文本训练建立可信的评估流程。",
    minutes:35,
    sections:[
      {
        title:"怎样知道模型学到了规律",
        body:"一个模型能把训练样本背下来，面对新样本时却可能频频出错。我们关心它对未来样本的平均损失，这个量无法从有限数据中精确知道，只能用有代表性的留出数据估计。\n\n训练集用于更新参数。验证集用于选学习率、模型大小和停止时机。测试集留到方案固定后做最终评估。如果反复按测试结果修改方案，测试集也开始影响选择，最终成绩容易过于乐观。"
      },
      {
        title:"先划分文档，再构造上下文",
        body:"假设文档为“甲乙丙丁戊己”。长度为 4、步长为 1 的窗口“甲乙丙丁”和“乙丙丁戊”共享三个字符。如果先滑窗再随机划分，验证样本的大部分内容可能已经被训练读过。重复转载和多个版本的文档也会造成类似泄漏。\n\n先识别重复或高度相似的文档，把同一组放进同一划分。需要预测未来事件时按时间切分。需要服务陌生用户时考虑按用户分组。只用训练划分拟合标准化参数、学习分词器或建立词表，再将规则冻结用于验证和测试。"
      },
      {
        title:"动手比较模型容量",
        body:"用 sin(πx) 加噪声生成数据。一次多项式只能画直线，过于僵硬。高次多项式可以绕过每个训练点，却可能追着随机噪声跑。下面通过最小二乘法为每个次数选择系数，令训练集的平方误差之和最小。\n\n均方误差 MSE 是预测值与目标值之差的平方的平均。比较次数 1、3、5、14 的训练和验证 MSE，先按验证集选出一个，再计算一次测试结果。换不同随机种子，看结论是否稳定。",
        code:`import numpy as np

rng = np.random.default_rng(42)
def sample(n):
    x = rng.uniform(-1, 1, n)
    return x, np.sin(np.pi*x) + rng.normal(0, 0.15, n)

train, valid, test = sample(18), sample(200), sample(200)
def mse(model, data):
    x, y = data
    return np.mean((model(x) - y)**2)

models = {}
for degree in [1, 3, 5, 14]:
    model = np.polynomial.Polynomial.fit(*train, deg=degree)
    models[degree] = model
    print(degree, "训练", round(mse(model, train), 5),
          "验证", round(mse(model, valid), 5))
best = min(models, key=lambda k: mse(models[k], valid))
print("选中的次数", best, "测试", round(mse(models[best], test), 5))`
      },
      {
        title:"根据两条曲线决定下一步",
        body:"训练和验证损失都高且几乎不动时，先尝试让模型记住一个小批次。若仍学不会，就检查标签是否错位、梯度是否为零、参数是否真的被更新，再考虑加大模型。训练损失持续下降、验证损失触底反弹，通常提示过拟合。可保存验证损失最低的检查点，连续多次没有改善时提前停止。\n\n一种正则化方法是 Dropout。训练时以概率 p 随机把元素置零，保留项除以 1−p，使期望保持不变。评估时关闭它。在 PyTorch 中，model.eval() 会切换 Dropout 等模块的行为，torch.no_grad() 负责关闭梯度记录，常配合使用。若训练使用了噪声或数据增强，要用统一的评估模式再比较差距。"
      },
      {
        title:"为小型语言模型设计一张实验记录表",
        body:"每次实验保留数据版本、文档划分规则、分词器版本、随机种子、参数量、训练词元数、验证交叉熵和吞吐量。先做一个只按词频预测的基线，再加入上下文。比较模型时固定数据与训练预算，每轮优先改变一个因素。\n\n小数据上的结果容易受随机性影响。至少换几个初始种子，报告均值和波动范围。再做定性检查，给每个模型相同的提示，记录是否重复、是否提前结束，以及长输入时是否失去上下文。几段看起来通顺的输出不能替代留出集评估。"
      }
    ],
    exercise:"某模型在第 1、2、3、4、5 轮的训练损失为 [3.1, 2.3, 1.7, 1.3, 1.0]，验证损失为 [3.0, 2.5, 2.2, 2.3, 2.6]。若连续两轮不改善就停止，会在哪轮停、恢复哪一轮？若发现训练集与验证集有重复文档，你还会沿用该结论吗？",
    hint:"区分触发停止的时刻与验证表现最好的时刻。考虑重复文档会让验证损失向哪个方向偏移。",
    solution:"第 3 轮验证损失最低。第 4、5 轮连续两次变差，因此第 5 轮停止，恢复第 3 轮。若存在泄漏，这次选择不可靠。应先按文档组重新划分、重建训练相关统计量再训练，使用新的验证曲线重新选择。",
    quiz:{q:"要评价模型在未来新闻上的表现，哪种做法最贴近实际使用？",options:["按时间切分并隔离跨集合重复新闻","把所有滑窗打乱后随机切分","反复用测试集挑选学习率"],answer:0,why:"时间切分能模拟只见过过去数据的情形，隔离重复新闻能降低记忆带来的虚高成绩。"},
    refs:[{name:"动手学深度学习 · 欠拟合、过拟合与模型选择",url:"https://zh.d2l.ai/chapter_multilayer-perceptrons/underfit-overfit.html"},{name:"Lee 等 · Deduplicating Training Data Makes Language Models Better",url:"https://arxiv.org/abs/2107.06499"},{name:"Srivastava 等 · Dropout",url:"https://jmlr.org/papers/v15/srivastava14a.html"}]
  },
  {
    title:"分词器与字节对编码",
    desc:"理解文本如何变成整数，亲手训练一个可逆的微型 BPE 分词器。",
    minutes:45,
    sections:[
      {
        title:"模型一次读多少文本",
        body:"词元 token 是分词器交给模型的基本单位。对“小猫在山上”，按汉字切分有 5 个词元，按 UTF-8 字节切分有 15 个词元，按子词切分可能得到“小猫”“在”“山上”三个词元。具体切法取决于词表和编码规则。\n\n每个词元有一个整数 ID，用于查表。ID 17 和 18 相邻，不代表它们含义相近。分词器必须与训练时的模型权重一起保存。即使新词表大小不变，交换两个 ID 也会让模型读到错误的向量。",
        code:`text = "小猫在山上"
raw = text.encode("utf-8")
print(len(text), len(raw), list(raw[:3]))  # 5 15 [229, 176, 143]
assert raw.decode("utf-8") == text
vocab = sorted(set(text))
ids = [vocab.index(c) for c in text]
print(vocab, ids)
assert "".join(vocab[i] for i in ids) == text`
      },
      {
        title:"词表大小和序列长度之间的取舍",
        body:"按字建表容易实现，但新字符可能超出训练词表。以 256 个字节为初始词表，可以表示任何有效的 UTF-8 文本，代价是常用词会被拆得很碎。一个字节词元甚至可能只包含某个汉字的一部分，解码时应先拼接字节再还原文本。\n\n增大词表 V 往往缩短序列 T，能减少标准全注意力需要计算的位置对数量。但输入嵌入表约有 V×D 个参数，输出全词表的打分也会更贵。衡量分词器时，除了压缩率，还要在中文、英文、代码、数字和罕见字符上分别测试。"
      },
      {
        title:"手算一轮 BPE",
        body:"字节对编码 BPE 的核心操作是反复合并相邻符号。先用字符做演示。语料为“小猫跑”“小猫睡”“小狗跑”。相邻对“小、猫”出现 2 次，其余相邻对各 1 次，因此先创建新符号“小猫”。合并后序列从 9 项变成 7 项。\n\n下一轮重新统计相邻对。并列时需要固定选择规则，保证训练可复现。对“aaa”中的两个重叠“aa”，从左到右合并时只能实际替换一次。统计频次和实际缩短量可能不同。不同文档之间不应凭空构造相邻对。"
      },
      {
        title:"实现训练、编码和解码",
        body:"下面用字节作为初始符号，0 到 255 对应原始字节。每次合并产生一个新 ID，按训练顺序保存规则。编码新句子时只应用已有规则，不再根据新句子学习。未出现过的字符仍可拆成原始字节。\n\n先运行，再把合并次数从 16 改为 0 或 4，比较同一句话的长度。这里为了看清原理，每轮都会扫描完整序列。生产级实现通常用更高效的索引来维护候选对，并定义规范化、预切分和特殊词元处理策略。",
        code:`from collections import Counter

def merge(seq, pair, idx):
    out, i = [], 0
    while i < len(seq):
        if i+1 < len(seq) and (seq[i], seq[i+1]) == pair:
            out.append(idx)
            i += 2
        else:
            out.append(seq[i])
            i += 1
    return out

docs = ["小猫跑", "小猫睡", "小狗跑", "小猫跑"]
rows = [list(s.encode("utf-8")) for s in docs]
vocab = [bytes([i]) for i in range(256)]
rules = []
for _ in range(16):
    counts = Counter(p for row in rows for p in zip(row, row[1:]))
    if not counts or max(counts.values()) < 2:
        break
    pair = min(counts, key=lambda p: (-counts[p], p))
    idx = len(vocab)
    vocab.append(vocab[pair[0]] + vocab[pair[1]])
    rules.append((pair, idx))
    rows = [merge(row, pair, idx) for row in rows]

def encode(s):
    seq = list(s.encode("utf-8"))
    for pair, idx in rules:
        seq = merge(seq, pair, idx)
    return seq

def decode(ids):
    return b"".join(vocab[i] for i in ids).decode("utf-8")

for s in ["小猫跑", "小猫看海🌊", " A  B ", ""]:
    ids = encode(s)
    print(repr(s), len(s.encode("utf-8")), len(ids), ids)
    assert decode(ids) == s`
      },
      {
        title:"特殊词元决定训练中的边界",
        body:"BOS 可以标记序列开头，EOS 告诉模型何时结束，PAD 用于把不同长度的序列补齐。它们需要预留独立 ID，或有明确约定来区分用途。普通文本中出现形似控制符的字样时，也应有确定的编码规则。\n\n构造标签时让模型学会预测真正的 EOS，同时排除纯填充位置的损失。若 PAD 与 EOS 共用 ID，就不能简单忽略这个 ID 的全部标签，应利用原始长度区分。只插入 EOS 也不会自动阻止后一个文档读取前一个文档，严格隔离需要分开处理或设置相应的注意力掩码。"
      }
    ],
    exercise:"从字符序列 ababa 和 abab 出发，用 BPE 合并两轮。并列时按符号字符串的字典序选择，从左向右替换不重叠的相邻对。写出两轮规则、最终切分，并编码新串 ababab。",
    hint:"第一轮 ab 共出现 4 次，ba 共出现 3 次。第一轮产生的 ab 在下一轮要当成一个完整符号。",
    solution:"第一轮 (a,b) → ab，两行成为 [ab,ab,a] 和 [ab,ab]。第二轮 (ab,ab) 出现 2 次，(ab,a) 出现 1 次，因此 (ab,ab) → abab。最终得到 [abab,a] 和 [abab]。新串按顺序先变成 [ab,ab,ab]，再得到 [abab,ab]。",
    quiz:{q:"字节级 BPE 遇到训练时没出现过的 emoji，为什么仍可编码？",options:["每个 emoji 必定恰好占一个词元","分词器会在线更新模型参数","完整的初始字节表能表示该字符的 UTF-8 字节序列"],answer:2,why:"即使没有任何合并规则适用，原始字节也可作为词元。需要拼接完整字节后再解码。"},
    refs:[{name:"Sennrich 等 · Neural Machine Translation of Rare Words with Subword Units",url:"https://arxiv.org/abs/1508.07909"},{name:"OpenAI · tiktoken 教学实现",url:"https://github.com/openai/tiktoken/blob/main/tiktoken/_educational.py"},{name:"Google · SentencePiece",url:"https://arxiv.org/abs/1808.06226"}]
  },
  {
    title:"词嵌入与第一个语言模型",
    desc:"从查表、标签移位到采样生成，手写一个能学习中文转移概率的模型。",
    minutes:55,
    sections:[
      {
        title:"从整数 ID 到可学习的向量",
        body:"令词表大小为 V，每个词元用 D 个特征表示。嵌入表 E 是一个 (V, D) 的可训练矩阵，词元 i 的向量就是第 i 行 E[i]。输入 ID 形状是 (B, T)，查表结果形状是 (B, T, D)。在第一节里我们手工给出三个特征，这里让梯度决定它们的值。\n\n也可以用只有第 i 项为 1 的独热向量与 E 相乘，结果完全相同。直接索引避免了构造巨大稀疏向量。反向传播时，多个位置可能使用同一个词元，贡献都要加到同一行。",
        code:`import numpy as np

E = np.arange(12.).reshape(4, 3)
ids = np.array([[2, 1, 2]])
assert np.allclose(E[ids], np.eye(4)[ids] @ E)
dE = np.zeros_like(E)
upstream = np.ones_like(E[ids])
np.add.at(dE, ids, upstream)  # 重复索引也会累加
print(E[ids].shape, dE, sep="\\n")
assert np.all(dE[2] == 2)`
      },
      {
        title:"把一句话变成多个监督信号",
        body:"对“小猫跑”添加边界符，得到 [开头, 小, 猫, 跑, 结束]。输入取除最后一项以外的内容，目标取除第一项以外的内容。位置对依次为 开头→小、小→猫、猫→跑、跑→结束。长度为 5 的序列提供 4 个监督信号。\n\n这里实现二元语言模型 bigram，只用当前词元预测下一个词元，P(xₜ₊₁ | x₁…xₜ) ≈ P(xₜ₊₁ | xₜ)。最直接的实现是学习一张 V×V 分数表。为了练习嵌入层，下面用 E 和 W 两个矩阵表示这张表，Z = EW。若 D < V，分数矩阵的秩最多为 D，参数量变为 2VD。"
      },
      {
        title:"先求出模型应该学到什么",
        body:"训练集包含“小猫跑”6 次、“小猫睡”2 次、“小狗跑”2 次。只看“小”之后的字符，猫占 8/10，狗占 2/10。只看“猫”之后的字符，跑占 6/8，睡占 2/8。给定“狗”，“跑”的经验概率为 1。\n\n这组数据共有 40 个预测位置。按条件频率计算，理想平均损失是 [10H(0.8,0.2) + 8H(0.75,0.25)] / 40 ≈ 0.238，其他确定转移的熵为零。有限的 Softmax 分数不能把某类概率精确变成 1，但可以接近这个下界。这是核对训练代码的有用标准。"
      },
      {
        title:"训练并采样你的第一段文本",
        body:"这个实验只依赖 NumPy。程序把所有位置放在同一批次里，先查表得到 H，再算 Z = HW，最后使用交叉熵更新两个矩阵。观察损失是否接近理论值，以及“小”后出现“猫”的概率是否接近 0.8。训练集很小，目的是验证实现，无法据此评价泛化。\n\n生成时从开头 ID 出发，按概率抽取下一个 ID，把它继续送入模型，遇到结束符或达到长度上限时停止。温度 τ > 0 通过对分数除以 τ 调节分布。较小的 τ 让概率集中，较大的 τ 让概率平坦。这里屏蔽开头符，避免在句中重复它。",
        code:`import numpy as np

rng = np.random.default_rng(11)
docs = ["小猫跑"]*6 + ["小猫睡"]*2 + ["小狗跑"]*2
vocab = ["<BOS>", "<EOS>"] + sorted(set("".join(docs)))
idx = {c:i for i, c in enumerate(vocab)}
V, D = len(vocab), 3
pairs = []
for doc in docs:
    seq = [0] + [idx[c] for c in doc] + [1]
    pairs.extend(zip(seq, seq[1:]))
x, y = np.array(pairs).T
assert len(x) == 40
E = rng.normal(0, 0.2, (V, D))
W = rng.normal(0, 0.2, (D, V))

def softmax(z):
    u = np.exp(z - z.max(axis=-1, keepdims=True))
    return u / u.sum(axis=-1, keepdims=True)

for step in range(2001):
    H = E[x]
    P = softmax(H @ W)
    rows = np.arange(len(y))
    if step % 500 == 0:
        print(step, "平均损失", round(-np.log(P[rows, y]).mean(), 4))
    G = P.copy()
    G[rows, y] -= 1
    G /= len(y)
    dW = H.T @ G
    dE = np.zeros_like(E)
    np.add.at(dE, x, G @ W.T)
    E -= 0.5 * dE
    W -= 0.5 * dW

p_cat = softmax(E[idx["小"]] @ W)[idx["猫"]]
print("小→猫", round(p_cat, 3))
assert abs(p_cat - 0.8) < 0.05

def sample(temp=1.0, limit=12):
    assert temp > 0
    token, out = 0, []
    for _ in range(limit):
        scores = E[token] @ W / temp
        scores[0] = -np.inf
        token = rng.choice(V, p=softmax(scores))
        if token == 1:
            break
        out.append(vocab[token])
    return "".join(out)

for _ in range(8):
    print(sample())`
      },
      {
        title:"为什么它接不住长句",
        body:"把训练语料换成“小猫在山上看见月亮，小猫说月亮真美。”和“小狗在山上看见星星，小狗说星星真美。”。当模型读到逗号后的“小”，它面对完全相同的输入 ID，无论前文是猫还是狗，输出分布都相同。增加嵌入宽度也不能让已经丢失的上下文重新出现。\n\n可以先尝试拼接最近两个词元的嵌入并送入 MLP，但这里两个前缀都以“，小”结尾，仍无法区分。下一阶段会让每个位置通过因果注意力读取前面的信息，同时禁止看到未来标签。保留本节的训练循环、损失函数和采样流程，就能专心研究如何构造依赖上下文的隐藏向量。"
      }
    ],
    exercise:"把训练集改成“小猫跑”3 次、“小猫睡”3 次、“小狗跑”4 次。写出 P(猫 | 小) 和 P(睡 | 猫) 的理论值，修改自动检查并重新运行。随后用温度 0.3 和 1.5 各采样 100 次，比较“小狗”开头的比例。",
    hint:"训练样本仍为 10 条。原程序检查的是 0.8，要一起更新。可以使用 sum(sample(t).startswith('小狗') for _ in range(100)) 计数。",
    solution:"理论概率分别为 6/10 = 0.6 和 3/6 = 0.5。将 p_cat 的断言目标改成 0.6，再检查 softmax(E[idx['猫']] @ W)[idx['睡']]。若忽略其他极小概率，狗相对猫的概率比为 (0.4/0.6) 的 1/τ 次方。温度 0.3 时狗约占 21%，温度 1.5 时约占 43%。有限采样会有波动，高温还会增加抽到其他字符的机会。",
    quiz:{q:"同一个当前词元出现在不同前文后，怎样才能让这里的模型给出不同的下一词分布？",options:["只增加嵌入宽度","让预测所用的隐藏向量包含更早的上下文","将训练轮数增加十倍"],answer:1,why:"模型当前只接收最后一个 ID。若输入和参数相同，确定性的前向计算会给出相同的概率分布。延长训练或增加宽度无法补充缺失的输入。"},
    refs:[{name:"Bengio 等 · A Neural Probabilistic Language Model",url:"https://jmlr.org/papers/v3/bengio03a.html"},{name:"动手学深度学习 · 语言模型和数据集",url:"https://zh.d2l.ai/chapter_recurrent-neural-networks/language-models-and-dataset.html"},{name:"PyTorch · Embedding",url:"https://docs.pytorch.org/docs/stable/generated/torch.nn.Embedding.html"}]
  }
];
