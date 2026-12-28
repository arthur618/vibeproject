# 合集开发与用量优化

一个仓库，独立项目目录，不改现有站点导航及发布方式。Python 3.10+ 即可使用公共工具，项目测试仍按各自 README 安装依赖。

## 快速开始

在仓库根目录：

```sh
python3 scripts/dev.py list
python3 scripts/dev.py inspect honeyguard
python3 scripts/dev.py changed
python3 scripts/dev.py assets odyssey --type image --limit 15
python3 scripts/dev.py test odyssey --list
python3 scripts/dev.py test odyssey --suite venus
python3 scripts/dev.py test honeyguard --full
python3 scripts/dev.py test chinaciv --full --verbose
```

`inspect` 返回入口、关键文件、推荐模型和少量源码路径；`assets` 仅查看本地文件元数据，不读取图像、音频或模型内容。输出有数量限制；忽略依赖、构建目录和符号链接。`changed` 读取 Git 的真实状态。测试命令完整保留退出码，默认展示摘要和失败日志尾部；`--verbose` 直接输出全部日志。未登记测试时明确返回非零状态，而不是报告成功。

`--full` 表示项目登记的扩展测试集合，不保证覆盖全部场景。Odyssey 的 full 是离线测试；浏览器测试、实际设备、第三方数据和视觉验收按项目说明补齐。可用 `--list` 查看测试套件。新增项目编辑 projects.json，由项目目录设定相对命令。无需依赖新的包管理器。

## 山河志数据查询

```sh
python3 chinaciv/scripts/query.py schema cities
python3 chinaciv/scripts/query.py city 深圳 --fields gdp,population
python3 chinaciv/scripts/query.py city 深圳 --year 2025 --fields gdp,population
python3 chinaciv/scripts/query.py era tang --detail --limit 5
python3 chinaciv/scripts/query.py missing --field gdp --year 2025 --limit 10
python3 chinaciv/scripts/query.py search 长安 --limit 10
python3 chinaciv/scripts/query.py summary
```

仅查询现有文件，不修改数据。无 year 的城市查询应用 corrections.json 并标明被使用的校订；有 year 的查询读取 series.json 及对应年份来源，缺失保持 null。搜索支持名称、编码、历史地点及事件，不承诺拼音或简繁体转换。

## 模型与会话

默认推荐：趣味游戏 Terra Light/Medium，NAS Sol Light，复杂设计 Sol Medium/High，确有困难时 Astra。模型配置仍由实际使用者在客户端选择，本工具不改变 Codex 的账户或模型设置。小任务优先单 Agent，独立任务使用独立会话；同一功能继续沿用已有上下文。必要交接记录已确认根因、文件位置、测试、待办。重要知识沉淀进 README/AGENTS.md，避免重复长日志。

功能实现先按影响运行相关测试，正式发布或真实环境验收独立进行。TyNAS 的测试不使用家庭资料卷；墨阅仍遵循其独立仓库已有的 AGENTS.md 和 RELEASING.md。

## 工具自身测试

```sh
python3 -m unittest discover -s scripts -p 'test_dev.py'
python3 -m unittest discover -s chinaciv/scripts -p 'test_query.py'
```

第二组测试要求实际 ChinaCiv 数据存在。对比用量时记录模型、推理档位、成功交付、返工、耗时和客户端可见额度；不把 API token 折扣直接当作订阅额度比例。
