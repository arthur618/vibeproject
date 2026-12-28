# TyNAS

Mac mini 原生 Python 服务，内置 SSD 的 SQLite 索引及预览与外接 RAID 原件分离。先读 README.md、docs/architecture.md 和任务相关的 docs/acceptance.md。

- Web 外观、交互优先定位 web/；后端定位 server/。使用 scripts/service.sh doctor 和 logs 时只读取必要诊断信息，不输出密钥、家庭文件名或私人资料。
- 测试使用临时资料卷。鉴权、路径边界、掉盘拒绝、续传、同名冲突、回收站与恢复必须保持原有语义；不将真实家庭数据用于测试。
- 先运行 python3 -m pytest -q；涉及 UI 补 scripts/e2e.py。目标 Mac 的权限、RAID、专网与真实手机验收单独进行。
- 安装、启停、迁移和部署依 README 与 docs/mac.md 办理；仅按用户授权操作真实服务。性能检查 scripts/benchmark.py --simulated-rows 只用于模拟数据。
