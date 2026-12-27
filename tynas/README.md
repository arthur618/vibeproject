# TyNAS · 家庭存储

把 Mac mini 内置 SSD 用于索引和预览，把外接 RAID 上的普通文件作为原件。用浏览器打开自己的家庭图库，按拍摄时间看照片、拖动视频、搜索文件，或把手机上的一批照片上传到指定相册。Android、iPhone、iPad 和桌面使用同一个可添加到主屏幕的 Web 应用。

## 在 Mac mini 上开始

1. 用硬盘盒厂商的工具确认 RAID 已就绪，在访达中确认阵列实际挂载路径。选择一个**已经存在的专用资料目录**，例如 `/Volumes/RAID/Family`。可以直接使用里面的普通照片和视频。不要选择整个系统盘、Time Machine 目录或 Apple 照片的 `.photoslibrary` 包。请先从「照片」导出未修改的原片。
2. 从仓库取出项目，或解压源码包后进入 `tynas` 目录。请把程序和虚拟环境留在内置 SSD。部署不需要 Node.js 或 Docker。
3. 准备 [Homebrew](https://brew.sh/)，将下方路径替换成你确认过的路径。首次运行会提示设置至少 12 个字符的家庭密码。密码只在终端中输入。

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/arthur618/vibeproject.git
cd vibeproject
git sparse-checkout set tynas
cd tynas
brew install python@3.12 ffmpeg
./scripts/setup.sh "/Volumes/RAID/Family"
./scripts/service.sh install
./scripts/service.sh status
```

在 Mac mini 上访问 <http://127.0.0.1:8787/>。启动项会在当前用户登录时运行。断电重启后需要该用户登录，长时间使用请关闭主机自动睡眠。遇到问题先执行 `./scripts/service.sh doctor` 和 `./scripts/service.sh logs`。

[Mac 安装、启停、密码与更新](docs/mac.md) · [视频、HEIC 与缓存](docs/media.md) · [验收记录](docs/acceptance.md) · [架构和二期百度网盘](docs/architecture.md)

## 手机、内网与外网

**推荐一套地址走家庭专网。** Mac mini、手机和平板分别安装 [Tailscale](https://tailscale.com/download)，加入同一受信任的网络，限制只有家庭成员能访问 Mac mini 的 HTTPS 服务。在 Mac mini 上使用已登录的 Tailscale CLI 执行下面的命令。若使用图形客户端，先按客户端说明启用命令行工具。

```bash
tailscale serve --bg http://127.0.0.1:8787
tailscale serve status
```

按提示为专网启用 HTTPS，复制命令返回的 `https://…ts.net/` 地址。家里 Wi-Fi 和外面的蜂窝网络都用这个地址。手机要保持 Tailscale 连接。首次使用时请确认没有其他服务占用该专网地址的根路径。参见 [Serve 文档](https://tailscale.com/kb/1312/serve)。不要开启 Funnel，也不要把路由器的公网端口转发给 TyNAS。

- **iOS / iPadOS** 在 Safari 打开，点「分享 → 添加到主屏幕」。
- **Android** 在 Chrome 打开，点菜单中的「添加到主屏幕」或「安装应用」。
- **局域网直连** 若已有局域网域名与设备信任的证书，可按 [局域网 HTTPS 配置](docs/mac.md#可选的局域网-https) 直接绑定 Mac mini 的固定内网地址。默认回环端口只供本机或本机上的反向代理使用。
- **其他反向代理** 需要独立域名根路径、HTTPS、保留 Cookie 和 Range、允许每次至少 8 MiB 的请求体、长视频转码超时。把上游指向本机回环，转发正确的 `X-Forwarded-Proto`，不要缓存登录后的资料。

## 使用资料库

| 功能 | 用法 |
| --- | --- |
| 照片和视频 | 首次启动分批建索引，之后约每 5 分钟检查变更。可在设置中手动扫描。相册按文件夹划分，子文件夹单独成册。根目录的照片显示在时间线。 |
| 文件管理 | 「所有文件」可以新建文件夹、查找文件、预览文本、下载和改名。点击勾选图标可批量移动文件。移动操作改变真实目录，同名文件自动添加序号。 |
| 上传 | 先进入相册或文件夹再点上传，也可从电脑拖入。其他页面默认上传到根目录。队列最多同时传 3 个文件，每片 4 MiB。中断后回到原目录重新选择同一文件，客户端会逐块核验已保存部分。 |
| 预览 | 支持双指缩放、左右滑动、键盘切换、收藏、查看详情和下载原件。无法直接播放的视频可以尝试兼容播放。 |
| 删除和还原 | 删除会把原件移入同卷隐藏回收站。手机从设置进入回收站。首期不自动清空，也没有网页永久删除功能，回收站仍占用空间。 |
| 会话 | 家庭成员共用同一密码和资料库，所有登录设备均可改动文件。会话最长 7 天，服务重启后重新登录。离开共享设备时请退出登录。 |

手机上传需要保持页面在前台。浏览器可能在锁屏或切换应用时暂停传输。通过系统选图器上传的是系统提供给浏览器的文件，需要完整保留原始格式和配套文件时请使用系统文件选择器。首期不包含后台自动备份、独立原生客户端、家庭成员分权或百度网盘同步。

## 数据安全

- TyNAS 不设置 RAID，不分区，也不格式化。请在操作硬盘盒前阅读厂商说明，切换 RAID 模式可能清空已有内容。优先使用支持所需文件语义的 APFS 卷。请保留独立的离线或异地备份，定期演练恢复。
- 卷内 `.tynas-volume` 用于核对挂载位置，`.tynas/uploads` 保存待续传内容，`.tynas/trash` 保存可还原的原件。不要移动或单独修改这些目录。掉盘或标识不符时会拒绝读写，恢复原挂载位置后可重新扫描。
- 本机 `~/Library/Application Support/TyNAS/` 保存密码派生值、索引、收藏、回收站映射和缓存。**停服后将此目录和资料卷一起备份**，可跳过 `media-v1` 缓存。仅重建照片索引无法还原收藏和回收站原路径。
- 应用只读取普通文件，忽略点开头的项目和符号链接。不要把程序仓库作为资料卷，不要向 GitHub 提交任何个人照片、证书、密钥、配置或数据库。
- 请在可信家庭网络或受控专网内使用。应用按单进程部署，适合共享资料库，不提供公网匿名分享和多租户隔离。
