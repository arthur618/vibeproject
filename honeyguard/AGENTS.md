# Honeyguard

静态塔防，原生 ES 模块；无需构建。

- engine.mjs：战斗、经济、技能和波次。campaign.mjs：关卡编排。maps.mjs、biomes.mjs、east.mjs、west.mjs：道路和塔位。paint.mjs：渲染。main.mjs：交互、菜单和存档。atlas.mjs、roster.mjs：选关、守卫和图鉴。
- 关卡配置优先修改对应数据，避免无关引擎调整。保留既有存档；共享战斗逻辑变更应覆盖全部关卡模拟。
- node --test engine.test.mjs expedition.test.mjs（在本目录执行）。视觉修改需要浏览器实际检查相关战场，素材按需查看。
