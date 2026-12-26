"""两层字符级 Transformer，Python 3.10+ 与 PyTorch 2.6+，仅需 CPU。
python -m pip install torch
python tiny.py --check
python tiny.py --steps 300 --save tiny.pt
python tiny.py --load tiny.pt --prompt "小猫在山上看见月亮，" --temperature 0
仅加载自己生成的检查点。加载后默认只推理，显式传入 --steps 可用新优化器继续训练。
"""
import argparse
import math
from pathlib import Path
import torch
from torch import nn
import torch.nn.functional as F

D, H, L = 64, 4, 2
DH = D // H
assert D % H == 0 and DH % 2 == 0

# 1. 按组合留出验证集，换行表示结束。每个字段都是两个字。
actors = "小猫 白兔 小狗 松鼠 小熊 小鹿 小鱼 小鸟".split()
places = "山上 河边 林间 海边 田野 桥上 湖边 路上".split()
things = "月亮 星星 花朵 白云 彩虹 夕阳 雪花 晨光".split()
train, valid = [], []
for i, a in enumerate(actors):
    for j, p in enumerate(places):
        for k, t in enumerate(things):
            split = valid if (i + j + k) % 8 == 0 else train
            split.append(f"{a}在{p}看见{t}，{a}说{t}真美。\n")
vocab = "".join(sorted(set("".join(train))))
stoi = {ch: i for i, ch in enumerate(vocab)}


def encode(s):
    return [stoi[ch] for ch in s]


def dataset(lines):
    return torch.tensor([encode(s) for s in lines], dtype=torch.long)


# 2. 相邻通道成对旋转，历史键已经旋转过。
def rope(x, offset):
    freq = 10000.0 ** (-torch.arange(0, DH, 2, device=x.device).float() / DH)
    pos = torch.arange(offset, offset + x.size(2), device=x.device)
    theta = pos[:, None] * freq
    c, s = theta.cos(), theta.sin()
    a, b = x[..., ::2], x[..., 1::2]
    return torch.stack((a*c - b*s, a*s + b*c), dim=-1).flatten(-2)


class Attention(nn.Module):
    def __init__(self):
        super().__init__()
        self.qkv = nn.Linear(D, 3*D, bias=False)
        self.out = nn.Linear(D, D, bias=False)

    def forward(self, x, past=None):
        B, T, _ = x.shape
        q, k, v = self.qkv(x).view(B, T, 3, H, DH).permute(2, 0, 3, 1, 4)
        P = 0 if past is None else past[0].size(2)
        q, k = rope(q, P), rope(k, P)
        if past is not None:
            k = torch.cat((past[0], k), dim=2)
            v = torch.cat((past[1], v), dim=2)
        scores = q @ k.transpose(-1, -2) / math.sqrt(DH)
        i = torch.arange(P, P + T, device=x.device)[:, None]
        j = torch.arange(P + T, device=x.device)
        weights = scores.masked_fill(j > i, -torch.inf).softmax(-1)
        y = (weights @ v).transpose(1, 2).reshape(B, T, D)
        return self.out(y), (k, v)


# 3. Pre-Norm 残差块，前馈网络采用 SwiGLU。
class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1, self.norm2 = nn.RMSNorm(D), nn.RMSNorm(D)
        self.attn = Attention()
        self.up = nn.Linear(D, 4*D, bias=False)
        self.down = nn.Linear(2*D, D, bias=False)

    def forward(self, x, past=None):
        y, cache = self.attn(self.norm1(x), past)
        x = x + y
        gate, value = self.up(self.norm2(x)).chunk(2, dim=-1)
        return x + self.down(F.silu(gate) * value), cache


class Tiny(nn.Module):
    def __init__(self):
        super().__init__()
        self.emb = nn.Embedding(len(vocab), D)
        self.blocks = nn.ModuleList(Block() for _ in range(L))
        self.norm = nn.RMSNorm(D)
        self.head = nn.Linear(D, len(vocab), bias=False)

    def forward(self, ids, past=None):
        x = self.emb(ids)
        cache = []
        for i, block in enumerate(self.blocks):
            x, kv = block(x, None if past is None else past[i])
            cache.append(kv)
        return self.head(self.norm(x)), cache


# 4. 输入去末字、标签去首字，所有位置共同参与损失。
def loss_for(net, batch):
    logits, _ = net(batch[:, :-1])
    return F.cross_entropy(logits.flatten(0, 1), batch[:, 1:].reshape(-1))


@torch.no_grad()
def evaluate(net):
    net.eval()
    data = dataset(valid)
    loss = loss_for(net, data).item()
    # 只给到逗号，每行独立贪心续写剩余字符，含结束符。
    truth = data[:, 10:]
    logits, cache = net(data[:, :10])
    correct = torch.ones(len(data), dtype=torch.bool)
    for expected in truth.T:
        token = logits[:, -1].argmax(-1)
        correct &= token == expected
        logits, cache = net(token[:, None], cache)
    print(f"valid={loss:.4f} ppl={math.exp(loss):.3f} exact={correct.sum().item()}/{len(data)}")


def fit(net, steps):
    data = dataset(train)
    opt = torch.optim.AdamW(net.parameters(), lr=0.003, weight_decay=0.01)
    for step in range(1, steps + 1):
        net.train()
        batch = data[torch.randint(len(data), (32,))]
        opt.zero_grad(set_to_none=True)
        loss = loss_for(net, batch)
        loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(), 1.0, error_if_nonfinite=True)
        opt.step()
        if step == 1 or step % 50 == 0 or step == steps:
            print(f"step={step} batch={loss.item():.4f}", end=" ")
            evaluate(net)


# 5. 对比每一位置的全部 logits，覆盖单字解码及分块输入。
@torch.no_grad()
def check(net):
    net.eval()
    data = dataset(valid[:3])
    full, _ = net(data)
    prefix, _ = net(data[:, :8])
    torch.testing.assert_close(prefix, full[:, :8], atol=1e-5, rtol=1e-5)
    for chunks in (data.split(1, dim=1), data.split(5, dim=1)):
        outputs, cache = [], None
        for chunk in chunks:
            logits, cache = net(chunk, cache)
            outputs.append(logits)
        assert all(k.shape == v.shape == (len(data), H, data.size(1), DH)
                   for k, v in cache)
        torch.testing.assert_close(torch.cat(outputs, dim=1), full, atol=1e-5, rtol=1e-5)
    print("PASS: causal prefix / single-token cache / chunked cache")


@torch.no_grad()
def generate(net, prompt, new=24, temperature=0.7, top_k=8):
    net.eval()
    ids = torch.tensor([encode(prompt)])
    cache = None
    result = prompt
    for _ in range(new):
        logits, cache = net(ids, cache)
        scores = logits[:, -1]
        if temperature == 0:
            ids = scores.argmax(-1, keepdim=True)
        else:
            values, indices = scores.topk(min(top_k, len(vocab)))
            probs = ((values - values[:, :1]) / temperature).softmax(-1)
            ids = indices.gather(1, torch.multinomial(probs, 1))
        ch = vocab[ids.item()]
        if ch == "\n":
            break
        result += ch
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--steps", type=int)
    parser.add_argument("--check", action="store_true", help="仅执行自测")
    parser.add_argument("--save", type=Path)
    parser.add_argument("--load", type=Path)
    parser.add_argument("--prompt", default="小猫在山上看见月亮，")
    parser.add_argument("--new", type=int, default=24)
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--top-k", type=int, default=8)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    steps = args.steps if args.steps is not None else (0 if args.load else 300)
    if steps < 0 or args.new < 0 or args.top_k < 1 or not math.isfinite(args.temperature) or args.temperature < 0:
        parser.error("步数、生成长度和温度须非负，top-k 须为正，温度须有限。")
    if not args.prompt or set(args.prompt) - set(vocab):
        parser.error(f"请输入非空提示，字符须来自 {vocab!r}")
    torch.set_num_threads(2)
    torch.manual_seed(args.seed)
    net = Tiny()
    if args.load:
        ckpt = torch.load(args.load, map_location="cpu", weights_only=True)
        if ckpt["vocab"] != vocab or ckpt["config"] != (D, H, L):
            parser.error("模型配置或词表不匹配")
        net.load_state_dict(ckpt["weights"])
    print(f"params={sum(p.numel() for p in net.parameters())} vocab={len(vocab)}")
    check(net)
    if args.check:
        return
    if steps:
        fit(net, steps)
        check(net)
    else:
        evaluate(net)
    if args.save:
        torch.save(dict(weights=net.state_dict(), config=(D, H, L), vocab=vocab), args.save)
    torch.manual_seed(args.seed)
    print(generate(net, args.prompt, args.new, args.temperature, args.top_k))


if __name__ == "__main__":
    main()
