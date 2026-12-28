# Odyssey

Three.js/WebGL 2 静态项目。先确定天体和玩法，阅读 README.md 中对应小节及相关模块。

- pilot-view.js、descent.js、strata.js、universe.js 属于共用视角、飞行与天体数据；修改共享逻辑时兼顾其他天体。
- 优先复用已有场景和采样机制，保留旧存档兼容性。新增天体不要默认扫描全部模型、贴图、截图和音频。
- 用 scripts/dev.py 的 test odyssey --suite <天体/机制> 运行对应离线测试。涉及共用飞行、物理或视角时运行 --full；需要画面验证时按 README 启动静态服务并运行对应 .cjs 浏览器测试，软件渲染模式不能替代视觉验收。
