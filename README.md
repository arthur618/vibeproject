# vibeproject

纯机器做工，无古法手工 —— 创意 Vibe Coding 项目合集仓库。

## 🌐 在线体验（GitHub Pages）

- **总导航入口**：https://arthur618.github.io/vibeproject/
- **Arcade9 · 九宫奇趣屋**：https://arthur618.github.io/vibeproject/arcade9/
- **moyu · 摸鱼游乐场**：https://arthur618.github.io/vibeproject/moyu/
- **Papercraft 3D 立体书模板**：https://arthur618.github.io/vibeproject/papercraft/skills/papercraft/assets/templates/popup-3d/
- **Papertrails · 无尽纸艺世界**：https://arthur618.github.io/vibeproject/papertrails/
- **Odyssey · 星海漫游**：https://arthur618.github.io/vibeproject/odyssey/
- **Starwood · 星岛奇旅**　https://arthur618.github.io/vibeproject/starwood/
- **Honeyguard · 蜂巢保卫战**　https://arthur618.github.io/vibeproject/honeyguard/
- **Munch! · 森林餐厅大亨**　https://arthur618.github.io/vibeproject/munch/
- **ChinaCiv · 山河志**　https://arthur618.github.io/vibeproject/chinaciv/
- **Neural Lab · 从零构建大语言模型**　https://arthur618.github.io/vibeproject/studyllm/
- **Quantum Lab · 从大学物理到量子世界**　https://arthur618.github.io/vibeproject/studyquant/

## 📦 项目列表

| 目录 | 项目名称 | 在线试玩 | 简介 |
| :--- | :--- | :---: | :--- |
| [`arcade9/`](./arcade9/) | **Arcade9 · 九宫奇趣屋** | [在线运行](https://arthur618.github.io/vibeproject/arcade9/) | 纯原生 HTML5 Canvas + Web Audio 合成音效的九宫格创意小游戏合集（含 9 款原创微游戏） |
| [`moyu/`](./moyu/) | **moyu · 摸鱼游乐场** | [在线运行](https://arthur618.github.io/vibeproject/moyu/) | 18 个零依赖小游戏：9 个轻量游戏 + 9 个无倒计时益智游戏，支持本地纪录和移动端按钮 |
| [`papercraft/`](./papercraft/) | **Papercraft Skill & Templates**（MIT） | [在线运行](https://arthur618.github.io/vibeproject/papercraft/skills/papercraft/assets/templates/popup-3d/) | 手工立体书纸艺风格 Agent Skill，含 Three.js / Canvas 2D 纸艺渲染库与 3D/2D 模板示例 |
| [`papertrails/`](./papertrails/) | **Papertrails · 无尽纸艺世界**（MIT） | [在线运行](https://arthur618.github.io/vibeproject/papertrails/) | 基于 Three.js 的无尽折纸立体书探索世界，走动时树屋、河流与山丘随折痕立体展开 |
| [`odyssey/`](./odyssey/) | **Odyssey · 星海漫游** | [在线运行](https://arthur618.github.io/vibeproject/odyssey/) | 飞入太阳和四颗巨行星，在 14 处地表低空穿行，采集 19 个天体共 88 个层位的样本并寻找 42 枚遗物 |
| [`starwood/`](./starwood/) | **Starwood · 星岛奇旅** | [在线运行](https://arthur618.github.io/vibeproject/starwood/) | 为 8～9 岁孩子设计的横版跳跃与解谜游戏，含 6 个区域、30 关、90 颗星星、分步提示和自动存档 |
| [`honeyguard/`](./honeyguard/) | **Honeyguard · 蜂巢保卫战** | [在线运行](https://arthur618.github.io/vibeproject/honeyguard/) | 53 关塔防，共 13 张地图、493 波进攻、4 位蜂巢守卫和 10 种敌人，含双首领战与无尽挑战 |
| [`munch/`](./munch/) | **Munch! · 森林餐厅大亨** | [在线运行](https://arthur618.github.io/vibeproject/munch/) | 餐厅经营与英语阅读，16 道菜、35 份订单、厨房升级和随机挑战，保留初级练习 |
| [`chinaciv/`](./chinaciv/) | **ChinaCiv · 山河志** | [在线探索](https://arthur618.github.io/vibeproject/chinaciv/) | 六边形中国地图，含 344 份城市档案、46 个历史时点、跨朝对读和年度经济数据 |
| [`studyllm/`](./studyllm/) | **Neural Lab · 从零构建大语言模型** | [在线学习](https://arthur618.github.io/vibeproject/studyllm/) · [动画目录](https://arthur618.github.io/vibeproject/studyllm/#films) | 40 部双语字幕动画、40 节中文课程、6 个交互实验、5 份 Jupyter 练习册与 PyTorch 小模型实战 |
| [`studyquant/`](./studyquant/) | **Quantum Lab · 从大学物理到量子世界** | [在线学习](https://arthur618.github.io/vibeproject/studyquant/) · [动画目录](https://arthur618.github.io/vibeproject/studyquant/#films) | 40 部双语字幕动画、40 节量子物理课程、13 个交互实验、12 个案例、5 份 Jupyter 练习册与前沿论文精读 |

## 🧩 已安装的 Agent Skill

- `.agents/skills/papercraft/`：`xikhar/papercraft`（v0.6.0）。

## 🚀 本地运行示例

在仓库根目录启动静态服务即可同时预览总导航与全部项目：

```bash
python3 -m http.server 8765
```

然后在浏览器打开 `http://localhost:8765/`。

## 开发协作与用量优化

全仓库默认采用 [Speed First 多 Agent 协作框架](AGENTS.md)。开发前先确认目标子项目及其协作规则，再按[统一开发工具说明](scripts/DEVELOPMENT.md) 查看文件、运行回归测试及查询数据。

```sh
python3 scripts/dev.py list
python3 scripts/dev.py inspect honeyguard
python3 scripts/dev.py test honeyguard --full
```
