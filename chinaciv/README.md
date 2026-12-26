# 山河志 · ChinaCiv

一部中文互动地图图志。全国视角观察山河与城市分布，滚轮或双指缩放，点旗标进入城市，点地块查看地形和交通。支持键盘方向键、加减号和 0 复位。按 / 搜索中文、拼音或区划代码，右上角可复制视图链接。

## 版本

- **V1 全国舆图**　34 个省级单元，344 份城市档案，2,874 个县级名称索引，523 个资源条目，143 处人文自然条目，109 个民航机场和 30 个港口。三沙市见南海诸岛附图。省直辖、无独立地块等情况回到上级单元查看。旗标与地块分别选取，县级索引不代表具备县级统计。

## 本地运行

在本目录启动 `python3 -m http.server 8080` 后打开 http://localhost:8080/ 。无需编译、数据库、接口密钥或第三方 CDN。使用相对 URL，支持 GitHub Pages 子路径。直接打开 file:// 可能被浏览器阻止加载数据。

## 数据和使用范围

**本项目为学习研究用的概括示意图，未取得审图号。** 不用于导航、划界或正式地图出版。六边形外接半径 25 公里。真实行政区与格子无法一一对应。国界、省界与南海断续线依据 DataV.GeoAtlas，南海诸岛另列附图。港口、道路和资源按网格或代表点定位。对外使用前请按具体方式核实地图审核及各数据授权。

- 地图基础快照取自 [threeaus/chinaciv 3867609](https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5/web/data)。重建方法见[其离线管线](https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5/pipeline)。原始文件、授权、下载清单和哈希见 [sources.json](data/sources.json) 以及应用内「图志凡例」。原始数据按来源登记，并非所有指标都有单独的原文定位。
- [corrections.json](data/corrections.json) 是独立的统计公报补录层，逐条注明链接。仅在加载时覆盖同名字段，重新计算可比的 2020 至 2023 人口变化；不使用上游排名。搜索索引由 [index_search.py](scripts/index_search.py) 生成。
- 全国合计采用国家统计局 31 个省级行政区口径。城市档案口径是行政区域。2023 年现价 GDP，港澳折算人民币，台湾地区人口是户籍人口。保定和咸阳跨年口径变化不作人口增长比较。缺失显示破折号。资源有规模门槛，数量和容量仅指图内条目。
- [© OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 提供的路网采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，整编线段见 [infrastructure.json](data/infrastructure.json) 的 roads、rail。能源数据源自 [Global Energy Monitor](https://globalenergymonitor.org/)（CC BY 4.0）及 Wikidata（CC0）。DataV.GeoAtlas 限学习研究。另含 Natural Earth、NOAA、NASA、联合国教科文组织（CC BY-SA 3.0 IGO）、维基百科（CC BY-SA 4.0）及各统计发布者的资料。各数据适用各自条款。
- 项目受 [Andrej Karpathy 的 USACiv](https://karpathy.ai/usaciv/) 启发。hex.js 沿用上游六边形工具，保留原 [MIT 许可](LICENSE)。美术和交互用 Canvas、SVG 及原生 JavaScript 实现。软件许可不涵盖数据。

