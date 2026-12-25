# Munch! 怪兽小餐厅

[打开餐厅](https://arthur618.github.io/vibeproject/munch/) · 适合 8～9 岁孩子的英语听读游戏

来森林里当小店长。Momo 一开口就说 “Can I have an apple, please?”。点「听一听」，试着跟读，再把苹果拖进它嘴里。也可以直接点击食物，或用 Tab 键选中食物后按回车。

## 六次营业

| 关卡 | 客人 | 练习 | 举例 |
| --- | --- | --- | --- |
| 1 森林早餐 | Momo | 水果、牛奶和面包 | Some grapes, please! |
| 2 暖暖午饭 | Pip | 常见主食和配菜 | I'd like an egg. |
| 3 甜点派对 | Lulu | 零食、水果和饮料 | Can I have some juice? |
| 4 双拼套餐 | Bobo | 听清 and 前后的两种食物 | I want bread and cheese. |
| 5 数一数 | Kiwi | 听数量，重复喂相同食物 | Can I have three strawberries? |
| 6 猜猜我是谁 | Sky | 综合颜色、动作等线索 | I'm white. You can drink me. |

每次营业有 5 份订单。接完单就交换角色，孩子拼出英文点餐句，听示范、大声跟读，收集一张魔法料理贴纸。点顶部的天数可以自由选关。

## 和孩子一起玩

- 第一次可以边看边听。在设置里开启慢速朗读，遇到生词再点提示。
- 再玩时打开「听力挑战」，藏起英文。打开单词本，可以听全部 15 个词的读音，复习选错或看过提示的词。每轮最多练 5 个，第一次就认对的词会从待复习列表移除。
- 收好屏幕后，家长故意拿错一样食物，让孩子说出想要的那一样。也可以让孩子用颜色、数量或动作出一道新谜语。

## 运行和存档

纯 HTML、CSS 和 JavaScript，无需安装依赖。从仓库根目录运行 `python3 -m http.server 8765`，打开 <http://localhost:8765/munch/>。

进度、贴纸和设置保存在本机浏览器的 localStorage。清除网站数据会清空存档。游戏不申请麦克风权限，跟读由孩子自己完成，不录音、不评分。首次进店可点「听一听」开始播放。

- `content.js` 包含 30 份订单、词义和每关的拼句。每条订单对应 `audio/01.mp3` 至 `audio/30.mp3`，单词用英文名命名。
- 插画和英语语音为本项目生成，分别保存在 `art/` 和 `audio/`。语音由 Sound 生成。
- `fonts/` 包含 Fredoka 700 和 Nunito 900 的拉丁字符子集及各自的 SIL Open Font License 1.1，来自 Fontsource。中文使用设备字体。
