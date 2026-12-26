# 山河志 · ChinaCiv

一部中文互动地图图志。全国视角观察山河与城市分布，滚轮或双指缩放，点旗标进入城市，点地块查看地形和交通。支持键盘方向键、加减号和 0 复位。按 / 搜索中文、拼音或区划代码，右上角可复制视图链接。

## 版本

- **V1 全国舆图**　34 个省级单元，344 份城市档案，2,874 个县级名称索引，523 个资源条目，143 处人文自然条目，109 个民航机场和 30 个港口。三沙市见南海诸岛附图。省直辖、无独立地块等情况回到上级单元查看。旗标与地块分别选取，县级索引不代表具备县级统计。

- **V2 经济与产业**　27 项可选指标，包括大陆地级与直辖市样本、31 个省区市、五经普工业行业区位商、2020 年七普与 2021–2025 年公报数据。用色带按档筛选、导出选择范围、打开关系散点图或对比最多四座城市。工业内区位商仅覆盖有同口径公报的样本城市。在样本范围外不推断行业结构。

## 快速入口

本地服务启动后可在路径末尾加上以下片段。

- `#place=440300&view=3760,3650,5` 打开深圳档案。
- `#metric=gdp&year=2025` 打开 2025 年经济总量图。年度总量跨年份共用分位点。差额按当前样本分档。
- `#metric=lq&sector=39` 查看电子设备制造业区位商，分母为工业企业法人单位从业人数。
- `#compare=440300,440100,442000&sector=39` 对比深圳、广州和中山。

## 复核与重建

运行 `python3 scripts/audit.py` 检查结构、统计口径和深圳样例。只需 Python 标准库。统计公报的离线快照与出处索引在 data/series.json、data/industry.json，来源包括统计局原文、中国统计信息网及红黑统计公报库转载。核对时取原发布机构最新修订值。年度 GDP 是当年价，不是实际经济增速；人均指标按期末人口折算。2023 年以城市档案和校订记录优先。各年覆盖范围不同，未披露值不参与排序。

如需从发布者复核，另装 lxml、pymupdf 和 antiword，用 `python3 scripts/industry.py --download` 和 `python3 scripts/series.py --download`。部分原站访问有限或已改版，旧快照仍可使用。复核前备份数据；原文缓存不入库。

## 本地运行

在本目录启动 `python3 -m http.server 8080` 后打开 http://localhost:8080/ 。无需编译、数据库、接口密钥或第三方 CDN。使用相对 URL，支持 GitHub Pages 子路径。直接打开 file:// 可能被浏览器阻止加载数据。

## 数据和使用范围

**本项目为学习研究用的概括示意图，未取得审图号。** 不用于导航、划界或正式地图出版。六边形外接半径 25 公里。真实行政区与格子无法一一对应。国界、省界与南海断续线依据 DataV.GeoAtlas，南海诸岛另列附图。港口、道路和资源按网格或代表点定位。对外使用前请按具体方式核实地图审核及各数据授权。

- 地图基础快照取自 [threeaus/chinaciv 3867609](https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5/web/data)。重建方法见[其离线管线](https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5/pipeline)。原始文件、授权、下载清单和哈希见 [sources.json](data/sources.json) 以及应用内「图志凡例」。原始数据按来源登记，并非所有指标都有单独的原文定位。
- [corrections.json](data/corrections.json) 是独立的统计公报补录层，逐条注明链接。仅在加载时覆盖同名字段，重新计算可比的 2020 至 2023 人口变化；不使用上游排名。搜索索引由 [index_search.py](scripts/index_search.py) 生成。
- 全国合计采用国家统计局 31 个省级行政区口径。城市档案口径是行政区域。2023 年现价 GDP，港澳折算人民币，台湾地区人口是户籍人口。保定和咸阳跨年口径变化不作人口增长比较。缺失显示破折号。资源有规模门槛，数量和容量仅指图内条目。
- [© OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 提供的路网采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，整编线段见 [infrastructure.json](data/infrastructure.json) 的 roads、rail。能源数据源自 [Global Energy Monitor](https://globalenergymonitor.org/)（CC BY 4.0）及 Wikidata（CC0）。DataV.GeoAtlas 限学习研究。另含 Natural Earth、NOAA、NASA、联合国教科文组织（CC BY-SA 3.0 IGO）、维基百科（CC BY-SA 4.0）及各统计发布者的资料。各数据适用各自条款。
- 项目受 [Andrej Karpathy 的 USACiv](https://karpathy.ai/usaciv/) 启发。hex.js 沿用上游六边形工具，保留原 [MIT 许可](LICENSE)。美术和交互用 Canvas、SVG 及原生 JavaScript 实现。软件许可不涵盖数据。

