# TyNAS 一期验收

## 可复现检查

在项目目录使用 Python 3.12 和当前版本的 FFmpeg。下面的测试使用临时目录，不读取家庭资料库。浏览器用例需单独安装 Playwright 和 Chromium，可通过环境变量 `CHROMIUM` 指向已有浏览器。

```bash
python3.12 -m venv .venv-test
source .venv-test/bin/activate
python -m pip install -r requirements-dev.txt playwright
python -m playwright install chromium
python -m pytest -q
python scripts/e2e.py
python scripts/benchmark.py --simulated-rows
```

| 项目 | 本次结果 |
| --- | --- |
| 服务端 | 30 项测试通过。覆盖会话、跨站写入拒绝、掉盘、路径、SQLite 索引、并发上传、冲突与中断恢复、回收站、HEIC、视频转码、Range 和缓存淘汰。 |
| 浏览器 | Chromium 在 1280、820、390 和 320 像素宽度验证核心操作。真实 HTTP 服务收发 8 MiB + 35 字节随机文件，字节一致。刷新后重选完成件、下载、改名、还原、搜索、移动和退出均通过。 |
| 隐私 | Service Worker 的 Cache Storage 只保留断网提示页和图标。离线重开显示重连提示。应用不把相册或 API 数据加入离线缓存。 |
| TLS | 使用临时自签证书和显式信任该证书的客户端，在回环地址验证 HTTPS、Secure / HttpOnly Cookie 和登录后的读取。 |
| macOS 启动项 | 已检查 Shell 语法、plist 生成、证书参数、无效挂载路径、模拟 launchctl 的启停流程。实际 macOS 权限和服务运行需要在目标 Mac 验收。 |

## 性能样本

Linux x86_64 云容器，4 vCPU 配额、16 GiB 内存上限，Python 3.12.14，SQLite 3.53.1，临时目录位于 overlay 文件系统。Uvicorn 单进程，HTTP 回环，未经过 TLS、Wi-Fi、专网或真实 RAID。每个延迟项目采样 30 次。吞吐量是单次 64 MiB 测量，结果随负载变化。

| 测量项 | 中位数 | P95 |
| --- | ---: | ---: |
| 命中缓存的 JPEG 缩略图 | 5.34 ms | 10.87 ms |
| 96 张样片中取前 80 条 | 7.06 ms | 10.17 ms |
| 增加 100,000 条模拟索引后取前 80 条 | 18.96 ms | 26.59 ms |
| 同一大索引的容量与数量统计 | 17.08 ms | 30.53 ms |

- 16 个 4 MiB 分片串行上传，含创建和完成任务，耗时 0.514 秒，约 124.5 MiB/s。
- 原件下载与 SHA-256 校验耗时 0.154 秒，约 415.2 MiB/s。跨分片位置的 206 范围读取内容正确。
- 上述结果用于对比服务端开销。页面还需要加载相册、图片并解码。Mac 实际吞吐量取决于磁盘阵列、硬盘盒、连接方式、网络和客户端。

## 在目标设备上复核

1. 备份数据。创建独立的小型测试目录，放入 HEIC、JPEG、HEVC MOV 和普通文件，首次启动查看照片方向、日期、缩略图和视频拖动。
2. 从两部手机分别添加到主屏幕。家庭 Wi-Fi 和蜂窝网络各验证登录、检索、上传、暂停、重新选择续传和下载。对比下载文件与原件的 `shasum -a 256`。
3. 用测试文件验证重命名、同名避让、跨相册移动、移入回收站和还原。用硬盘盒管理工具观察阵列健康和温度。
4. 停止上传并按系统提示安全推出卷，确认页面拒绝读写。重新挂载同一卷，检查服务状态后重新扫描。请勿带写入拔盘。
5. 重启并登录 Mac，验证 LaunchAgent、可移动宗卷权限、睡眠策略和专网可达性。确认家庭以外的设备不能访问。
