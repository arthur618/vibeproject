# Quantum Lab · 从大学物理到量子世界

[在线课程](https://arthur618.github.io/vibeproject/studyquant/) · [3 小时导学](https://arthur618.github.io/vibeproject/studyquant/#guide) · [交互实验室](https://arthur618.github.io/vibeproject/studyquant/#labs) · [氢光谱项目](https://arthur618.github.io/vibeproject/studyquant/#project)

适合学过基础物理、希望系统学习量子力学的读者。先复习大学力学与波动，再学习测量、量子态、时间演化、多体系统、技术应用与前沿论文。每阶段 8 课，含公式卡、推导、数值实验、练习、自测与资料来源。导学路线只选取部分内容。

| 阶段 | 关键词 | 练习册 |
|---|---|---|
| 大学物理与数学工具 | 误差、振动、傅里叶、干涉、黑体辐射 | [01](stage-1.ipynb) |
| 量子力学入门 | 物质波、玻恩规则、测量、势阱、隧穿 | [02](stage-2.ipynb) |
| 量子体系与近似方法 | 谐振子、氢原子、自旋、微扰、密度矩阵 | [03](stage-3.ipynb) |
| 量子技术与真实应用 | 激光、半导体、MRI、STM、超导、纠缠 | [04](stage-4.ipynb) |
| 前沿论文精读 | 光钟、原子阵列、量子模拟、机械振子、纠错 | [05](stage-5.ipynb) |

## 本地使用

直接打开 index.html，或在 studyquant 目录中启动本地服务，再访问 http://127.0.0.1:8765/ 。

    python -m http.server 8765 --bind 127.0.0.1

网页不需要安装框架。课程、公式、交互实验、案例与练习册可离线使用，打开论文原文和安装依赖时需要联网。进度、收藏、笔记和实验读数保存在当前浏览器，可从“我的学习”导出 JSON 备份。不同站点、设备或浏览器之间需要手动导入。

## 数值项目

使用 Python 3.10+。在 JupyterLab 或 VS Code 打开练习册，选择安装了 NumPy 的 Python 环境。

    python -m pip install numpy
    python balmer.py
    python packet.py

- [balmer.py](balmer.py) 对 [NIST 氢原子强线表](https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm)的 7 条谱线做最小二乘拟合。网站初始选择前四条用于预测，其余三条留作检验。命令行默认拟合全部七条。要复现页面选择，请从案例工坊导出 CSV，执行 `python balmer.py balmer.csv`。
- [packet.py](packet.py) 使用分步傅里叶法，网页 [packet.js](packet.js) 使用 Crank–Nicolson 法，模拟同一组初始条件。默认 V=2.6、a=1.2、k=2 时，网格间距 0.1 下，右侧概率分别约为 0.203 与 0.201。两法的空间离散和边界条件有差异。

论文库含开放讲义、原始研究与预印本，部分出版商可能要求机构权限。除明确标明的来源数据外，数值实验用于理解模型与误差，没有复刻论文的全部实验流程。

## 章节动画

每课开头都有一部动画，也可以从[动画目录](https://arthur618.github.io/vibeproject/studyquant/#films)按阶段选课。点画面播放或暂停，展开「中英解说词」可跳到任意一段。可拖动进度、切换 0.75–2 倍速、静音和放大，按 Esc 退出大屏。在同一页面切换章节会沿用音量开关与倍速。

40 部动画由浏览器实时绘制，图中比例和时间经过教学简化。英文旁白使用 [Kokoro v1.0](https://huggingface.co/hexgrad/Kokoro-82M) 的 `af_bella` 合成。离线使用时请保留 `voice/` 目录，内含 01–40 的 MP3。音频加载失败时动画和双语字幕仍可播放。
