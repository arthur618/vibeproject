"""一维波包散射，分步傅里叶法。运行 python packet.py，依赖 NumPy。"""
import numpy as np

def scatter(height=2.6, width=1.2, k=2., dx=.1, dt=.0125):
    # 周期边界；在波包返回之前停止。空间格点在 0 对齐。
    n = round(140 / dx)
    x = (np.arange(n) - n//2)*dx
    q = 2*np.pi*np.fft.fftfreq(n, d=dx)
    region = (x >= 0) & (x < width-1e-9)
    psi = np.exp(-(x+18)**2/36 + 1j*k*x)
    psi /= np.sqrt(dx * np.vdot(psi, psi).real)
    half = np.exp(-.5j*dt*height*region)
    kinetic = np.exp(-.5j*dt*q**2)
    for _ in range(round(36/k/dt)):
        psi = half*np.fft.ifft(kinetic*np.fft.fft(half*psi))
    prob = abs(psi)**2 * dx
    assert abs(prob.sum()-1) < 1e-9
    return np.array([prob[x < 0].sum(), prob[region].sum(),
                     prob[x >= width-1e-9].sum()])

if __name__ == '__main__':
    for h in [0, 2.6, 5]:
        for dx in [.1, .05]:
            p = scatter(h, dx=dx, dt=dx/8)
            print(f'V={h:.1f}, dx={dx:.2f}   左侧 / 势垒 / 右侧', p.round(7))
