# Neural Lab · 从零构建大语言模型

解压后直接打开 index.html。若本地文件模式限制笔记持久化，可以在本目录运行以下命令，然后访问 http://127.0.0.1:3000/ 。

    python -m http.server 3000 --bind 127.0.0.1

网站、6 个实验和在线续写均可离线使用。论文原文和安装依赖需要联网。课程进度、笔记和错题保存在当前浏览器、当前站点下，清理站点数据将移除这些记录。

初次体验可从“实战项目”进入“3 小时导学路线”。完整 40 课的估计学习时间约 25 小时，编程、复习和独立实验建议另留时间。

## 实践环境

建议用 Python 3.11 或 3.12，在干净的虚拟环境中执行以下命令。安装 PyTorch 时可按官网指引选择 CPU 构建。

    python -m pip install numpy "torch>=2.6"
    python tiny.py --check
    python tiny.py --steps 300 --save tiny.pt
    python tiny.py --load tiny.pt --temperature 0

tiny.py 自动生成合成中文训练数据。只加载自己生成的权重。使用 VS Code 或 Jupyter 打开 stage-1.ipynb 到 stage-5.ipynb。用同一 Python 环境运行，工作目录应包含 tiny.py 与自己生成的 tiny.pt。第二阶段的评估单元会用到它们。练习册里保留了一次运行的输出以便对照。

网页 demo.js 使用 weights.js 中已训练的权重在本机推理。它面向固定句式的组合练习，只接受训练词表内的字符。分布式训练与 GPU 性能相关课程使用推导和模拟，没有提供集群实测。

## 章节动画

每课开头都有一部动画，也可以从[动画目录](https://arthur618.github.io/vibeproject/studyllm/#films)按阶段选课。点画面播放或暂停，展开「中英解说词」可跳到任意一段。可拖动进度、切换 0.75–2 倍速、静音和放大，按 Esc 退出大屏。在同一页面切换章节会沿用音量开关与倍速。

40 部动画由浏览器实时绘制，图中比例和时间经过教学简化。英文旁白使用 [Kokoro v1.0](https://huggingface.co/hexgrad/Kokoro-82M) 的 `af_heart` 合成。离线使用时请保留 `voice/` 目录，内含 01–40 的 MP3。音频加载失败时动画和双语字幕仍可播放。
