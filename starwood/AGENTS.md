# Starwood

levels.js 定义路线与故事，physics.js 负责固定时间步长运动和碰撞，paint.js 渲染，game.js 管理交互与存档，puzzles.js 实现谜题。

- 新关卡优先在 levels.js 中复用已有物理与谜题机制。
- 修改路线、碰撞或公共物理时运行 node test-flight.cjs；修改谜题运行 node puzzles.js。视觉和真实儿童体验需独立检查。
- 保留既有存档、星星与存档点语义，素材按需查看。
