# Mac mini 安装与日常维护

以日常登录的普通用户操作，无需 `sudo`。建议把仓库放在内置 SSD 上的固定位置，如 `~/Code/vibeproject`。以下命令都从 `tynas/` 目录运行。

## 首次安装

先在访达中确认阵列已挂载，找到卷内已存在的专用资料文件夹。把示例路径替换为实际路径，保留引号。安装脚本会检查挂载点，不会创建资料目录、格式化或配置阵列。

```bash
brew install python@3.12 ffmpeg
./scripts/setup.sh "/Volumes/RAID/Family"
./scripts/service.sh install
./scripts/service.sh status
```

需要预先安装 [Homebrew](https://brew.sh/)。安装脚本使用 Homebrew 的 Python 3.12 或更高版本，在项目内建立 `.venv`，安装依赖，提示设置至少 12 个字符的家庭密码，并在资料目录写入 `.tynas-volume` 标识。已有照片和视频会在启动后分批建立索引。

在 Mac 上打开 <http://127.0.0.1:8787/> 验证登录。默认仅本机可连，手机访问见 [README](../README.md)。LaunchAgent 安装后立即启动，以后在该用户登录时启动。注销用户或 Mac 睡眠时服务不可用。长期开机可在系统设置中让显示器熄灭时电脑保持唤醒。

## 服务管理

```bash
./scripts/service.sh doctor     # 检查 Python、FFmpeg、资料卷标识、可用空间和启动项
./scripts/service.sh status     # 查看运行状态、进程号和上次退出码
./scripts/service.sh logs       # 最近 80 行日志
./scripts/service.sh stop       # 停止至下次手动启动或登录
./scripts/service.sh start
./scripts/service.sh restart
./scripts/service.sh uninstall  # 停止并移除登录启动项，保留数据和配置
```

- 修改密码时先停止服务，执行 `.venv/bin/python -m server passwd`，然后重新启动。
- 更新版本时先停止服务，更新代码，执行不带路径的 `./scripts/setup.sh` 更新依赖，再启动。移动项目目录前先卸载启动项，搬迁后重建虚拟环境并重新安装启动项。
- 启动项位于 `~/Library/LaunchAgents/local.tynas.server.plist`。配置、索引、预览缓存及 `server.log` 位于 `~/Library/Application Support/TyNAS/`。请备份配置和索引，并另行备份外接卷原件与隐藏目录。
- 卷离线时先运行 `doctor`，核对实际挂载路径和原卷标识。避免手动创建同名挂载目录或重做初始化。重新挂载后可在网页触发扫描。如果终端可读而服务不能读，请查看日志及系统设置中的「隐私与安全性 → 文件与文件夹」和「登录项与扩展」，确认可移动宗卷和后台运行权限。

## 可选的局域网 HTTPS

若已有受访问设备信任、与访问地址匹配的证书，可在首次安装启动项时指定监听地址。私钥须能非交互读取，并限制为仅当前用户可读。已有启动项时，先执行 `uninstall` 再用新参数安装。证书续期后执行 `restart`。

```bash
./scripts/service.sh install --host 192.168.1.10 --port 8787 \
  --cert "$HOME/certs/fullchain.pem" --key "$HOME/certs/privkey.pem"
```

可把命令中的 `install` 换成 `plist`，仅在终端预览配置。请勿将服务端口直接映射到公网。
