# ChinaCiv

纯静态地图。数据说明见 DATA_NOTES.md、HISTORY.md，测试见 tests/README.md。

- 查数据先用 python3 chinaciv/scripts/query.py（若当前在 chinaciv 内则用 python3 scripts/query.py），按城市、年份、字段或历史时点筛选；避免直接展开整个网格和年度 JSON。
- 城市档案、corrections.json 校订、series.json 年度序列、industry.json 产业样本与 eras.json 历史资料各有口径。缺失值保持 null，不推算缺少来源的指标，不混用行政区与年份。
- 修改数据时保留原始来源与校订记录；生成文件通过原有管线重建。用 scripts/audit.py、scripts/build_eras.py --check data/eras.json 和 tests/regression.py 检查。浏览器回归按影响补充，站内一致性不等于史实与来源已审校。
