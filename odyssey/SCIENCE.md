# 天体剖面的资料与比例

`strata.js` 记录 19 个天体的平均半径、大气概况和径向结构。半径以千米计。`start` 是从外缘向中心量得的相对深度，0 对应岩石或冰质天体的表面，1 对应中心。巨行星以接近 1 巴的参考半径为外缘，云和稠密流体随深度连续变化。绝对深度可由相对深度乘以平均半径得到。

太阳采用 695,700 千米的标称光球半径，光球外侧的相对深度为负。日冕航行从光球上方约 97,398 千米开始，这个高度仅为游戏入口，日冕会延伸得更远。过渡区未单列，色球与光球厚度采用简化值。对流区下缘约为 0.71 倍太阳半径，聚变区主要占中心约四分之一半径。深部采用伪彩成像。

日珥是受磁场约束的等离子体结构，其中的物质相对周围日冕更冷、更密。游戏以发光丝束、粒子和光球米粒纹理表现磁场引导的流动及对流。两处航点「焰桥」「双弧」由游戏设计，形态、位置、颜色、时间和大小均经过艺术处理。接近时增强的辉光用于提示穿越，不代表飞船会触发真实太阳活动。按钮上的米数是局部飞行距离，与光球上下的模型千米数分别计算。

地球着陆区是虚构的极地峡湾。极光源于高层大气与带电粒子的相互作用，游戏用随时间变化的彩色光幕近似，水面从相同方向场取样反射。峡湾尺度、月球视直径、极光强度和昼夜切换速度为游玩取景做了调整。极昼与极夜通常随季节交替，游戏将其压缩成可切换的环境状态。探险服提供浮力和自动定深。水深按峡湾局部场景的海平面计算，和地层探针的深度分开显示。

水下用随距离和颜色变化的光衰减来表现红光较快消失的效果。波面下方的亮窗、岩壁上的焦散与水中光束是着色器近似。海床起伏、鲱鱼群的活动范围和宝物位置均为创作设定，未使用实地测深或生态观测数据。

色带边界取自常见模型或经过简化的位置，用于展示数量级。邻接层可能互相混合，冰壳厚度也随地形变化。谷神星的卤水证据主要来自奥卡托陨石坑附近，火卫一内部的碎岩分层只是示意。木星和土星的弥散核心、冰巨行星的中心组成，以及个别冰卫星内海的深度，均存在多种自洽模型。

- **观测**表示表面、云层、成分或地震界面有任务数据直接支持。地震波测得的界面可以清晰，矿物和元素成分仍可能由实验与模型解释。
- **推断**表示由重力、光谱、磁场、潮汐或其他观测约束的物理解释。
- **假说**表示一种合理但尚无足够观测可单独确立的内部结构。

## 土星环

从外向内，主航线经过 A 环、卡西尼缝、B 环。土星环主要由大小不同的水冰颗粒组成，卡西尼缝的粒子密度较低，缝中仍有物质。土卫一与 B 环外缘附近颗粒的 2∶1 轨道共振影响了环缘结构。恩克缝位于 A 环内，与卡西尼缝是两处不同的结构。

近轨切入时按与倾斜环面的交点选择环区，之后切换至缩尺的局部场景。仪表读数采用场景米。大冰块在局部坐标中自转，尘粒沿环带漂移。环宽、冰块间距和直径经过调整，未求解环粒的轨道运动。日食通过加速改变光源方向来表现。采样距离与避障范围属于游戏设定。

## 巨行星的风暴观测

木星的大红斑、土星北极的六边形急流、天王星的极区云层和海王星曾出现的暗涡，分别为游戏提供了外观参考。它们的成因、形状和寿命各不相同。土星六边形内部还有独立的极地气旋。天王星的极区亮度随季节变化，海王星的暗斑会出现和消散。

游戏将四个观测点缩放到可驾驶穿越的距离，采用程序化云层和示意性的旋转、风切变、粒子与闪电。导航中的「中心」是游戏设置的观测位置，未假定这些天气系统都有中空的风眼。图鉴展示游戏渲染画面。按钮中的米表示场景距离，不能据此推算真实风暴尺寸、风速或闪电频率。

## 资料来源

| 天体 | 资料 |
| --- | --- |
| 太阳 | [NASA 太阳结构及活动](https://science.nasa.gov/sun/facts/) · [IAU 2015 标称单位](https://www.iau.org/static/resolutions/IAU2015_English.pdf) |
| 水星 | [NASA 水星概况及信使号观测](https://science.nasa.gov/mercury/facts/) |
| 金星 | [NASA 金星概况及推定内核](https://science.nasa.gov/venus/venus-facts/) |
| 地球 | [NASA 地球构造概况](https://science.nasa.gov/earth/facts/) · [地震学的初步参考地球模型](https://doi.org/10.1016/0031-9201(81)90046-7) |
| 月球 | [NASA 月球概况及内部模型](https://science.nasa.gov/moon/facts/) |
| 火星 | [NASA 火星概况](https://science.nasa.gov/mars/facts/) · [洞察号资料支持的地幔底部熔融层模型](https://doi.org/10.1038/s41586-023-06586-4) |
| 火卫一 | [NASA 火卫一概况](https://science.nasa.gov/mars/moons/phobos/) |
| 谷神星 | [NASA 谷神星概况](https://science.nasa.gov/dwarf-planets/ceres/facts/) · [奥卡托卤水运移研究](https://doi.org/10.1038/s41550-020-1168-2) |
| 木星 | [NASA 木星概况、朱诺号云下观测与弥散核心](https://science.nasa.gov/jupiter/jupiter-facts/) |
| 木卫二 | [NASA 木卫二概况](https://science.nasa.gov/jupiter/jupiter-moons/europa/) · [欧罗巴快船任务的冰壳和海洋说明](https://science.nasa.gov/mission/europa-clipper/why-europa-europa-up-close/) |
| 木卫一 | [NASA 木卫一概况](https://science.nasa.gov/jupiter/jupiter-moons/io/) · [JPL 朱诺号潮汐观测与局部岩浆储库](https://www.jpl.nasa.gov/news/nasas-juno-mission-uncovers-heart-of-jovian-moons-volcanic-rage/) |
| 土星 | [NASA 土星概况](https://science.nasa.gov/saturn/facts/) · [卡西尼号环震学支持的弥散核心研究](https://doi.org/10.1038/s41550-021-01448-3) |
| 土卫六 | [NASA 土卫六概况及卡西尼号—惠更斯号模型](https://science.nasa.gov/saturn/moons/titan/facts/) · [卡西尼资料再分析与连续海洋的不确定性](https://doi.org/10.1063/pt.a1fec42e6a) |
| 土卫二 | [NASA 土卫二概况、喷流与海洋证据](https://science.nasa.gov/saturn/moons/enceladus/) |
| 天王星 | [NASA 天王星概况、深部挥发物流体模型](https://science.nasa.gov/uranus/facts/) |
| 天卫三 | [NASA 天卫三概况](https://science.nasa.gov/uranus/moons/titania/) · [JPL 天王星主要卫星的海洋模型](https://www.jpl.nasa.gov/news/new-study-of-uranus-large-moons-shows-4-may-hold-water/) |
| 海王星 | [NASA 海王星概况、风暴与深部组成](https://science.nasa.gov/neptune/neptune-facts/) |
| 海卫一 | [NASA 海卫一概况及旅行者二号观测](https://science.nasa.gov/neptune/moons/triton/) |
| 冥王星 | [NASA 冥王星概况及新视野号观测](https://science.nasa.gov/dwarf-planets/pluto/facts/) · [斯普特尼克平原重定向与地下海洋假说](https://doi.org/10.1038/nature20148) |
