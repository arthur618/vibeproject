"""巴耳末谱线拟合。只需要 Python 3 的标准库，可读取案例工坊导出的 CSV。"""
import csv
import math
import sys

# NIST 氢强线表，空气波长由 Å 换算为 nm。n=3,4 各取表中最强分量。
# https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm
data = [656.28518, 486.13615, 434.0462, 410.174, 397.0072, 388.9049, 383.5384]

def fit(rows, index=1.00028):
    """拟合 y = R x，使波数残差平方和最小。"""
    if len(rows) < 2:
        raise ValueError('至少选择两条谱线')
    xs = [1/4 - 1/n**2 for n, _ in rows]
    ys = [1e9/(index*w) for _, w in rows]
    r = sum(x*y for x,y in zip(xs,ys))/sum(x*x for x in xs)
    rms = math.sqrt(sum((y-r*x)**2 for x,y in zip(xs,ys))/len(rows))
    return r, rms

if __name__ == '__main__':
    rows = list(enumerate(data, 3))
    index = 1.00028
    if len(sys.argv) > 1:
        with open(sys.argv[1], encoding='utf-8-sig') as f:
            lines = list(csv.DictReader(f))
        rows = [(int(line['n']), float(line['air_nm'])) for line in lines if line['selected']=='1']
        index = float(lines[0]['index'])
    r, rms = fit(rows, index)
    print(f'R_H ≈ {r:.1f} m⁻¹, 波数均方根残差 {rms:.1f} m⁻¹')
    for n, w in rows:
        pred = 1e9 / (index*r*(.25-1/n**2))
        print(f'{n} → 2   观测 {w:.5f} nm   预测 {pred:.5f} nm   差 {w-pred:+.5f} nm')
