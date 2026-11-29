<h1 align="center">ego(lite) · Beat-synced Motion Graphics</h1>

<p align="center">
  <img src="media/posters/banner_end_card.jpg" width="420" alt="ego(lite) end card">
</p>

<p align="center">
为 <a href="https://lite.ego.app">ego(lite)</a>（给人和 AI agent 共用的浏览器）制作的两支 <b>1080×1080 · 60 fps</b> 动态图形视频，<br>
以及全部源码：WebGL / three.js 逐帧渲染引擎、音频节拍分析、分镜脚本。<br>
<sub>Two 1080p60 motion-graphics cuts for ego(lite) + the frame-accurate WebGL renderer, beat analysis and storyboards behind them.</sub>
</p>

## ▶ 视频

### v1 · 54 s · 卡点版（128 BPM，Don Toliver《No Pole》）

<video src="https://github.com/FIONN191/ego-lite-mg/raw/main/media/ego-lite_v1_54s.mp4" poster="media/posters/v1.jpg" controls muted playsinline width="540"></video>

[▶ 直接打开 v1（mp4）](media/ego-lite_v1_54s.mp4) · 分镜：[docs/STORYBOARD.md](docs/STORYBOARD.md)

登录墙 → D1 玻璃 logo 爆开 → 继承登录态 → 独立 Space（官网真实界面）→ 一键导入 → 零配置 → 深层穿越 → D2 并行隧道 → 官网真实数据 → ALWAYS FREE → 字标收尾。每一次闪白、冲击波、翻牌都落在真实的鼓点上。

### v2 · 26 s · 参考片结构版（Shazam 式流程 + 同步歌词形式）

<video src="https://github.com/FIONN191/ego-lite-mg/raw/main/media/ego-lite_v2_26s.mp4" poster="media/posters/v2.jpg" controls muted playsinline width="540"></video>

[▶ 直接打开 v2（mp4）](media/ego-lite_v2_26s.mp4) · 分镜：[docs/STORYBOARD_v2.md](docs/STORYBOARD_v2.md)

问句 → 圆点 → Dock → 穿进图标 → "Connecting your agent" → 结果卡 → Apple Music 式逐词高亮歌词 → 大字 → 品牌页；视觉节点对齐原音轨的能量点。

> 这里是网页版（约 6–7 Mbps）。全码率母版（v1 ≈ 98 MB、v2 ≈ 43 MB）在本地，未放进仓库。

## 说明与版权

- 视频中的音乐版权属于原权利人（v1：Don Toliver《No Pole》；v2：参考视频自带音轨），**仅作技术演示**。
- ego(lite) 的 logo、界面截图与第三方应用图标来自 [lite.ego.app](https://lite.ego.app)，归各自权利人所有；字体 Mona Sans 为 SIL OFL。
- v2 屏幕上的"歌词"是**原创文案**，不是原歌词（文案在 [`src/v2/lyrics.json`](src/v2/lyrics.json)，可自行修改后重新渲染）。
- 产品信息和数据全部取自官网（398s vs 587–648s、93.50% vs 61.30–77.40%、$1.64 vs $2.43–$4.95 等），没有编造任何功能或数字。

---

## 项目说明


## 目录

```
analysis/   音轨分析：analyze_audio.py（节拍/段落）、make_beatmap.py（精确鼓点/808 门控/鼓谱）、
            beatmap.json（视频时间制节拍图）、drumtab.txt（28 小节鼓谱）、overview.png（频谱+能量+drop 总览）
assets/     官网真实素材：site/（logo 矢量路径、UI 3× 实拍、Space/checkout 等截图、插画）、fonts/（Mona Sans 变量字体）
src/        渲染引擎与 11 个镜头（WebGL2 / three.js），每个效果都是时间的纯函数
  lib/      gl 管线 · post（泛光/色差/冲击波/故障/子帧累积）· text（SDF 矢量字体）· lens（玻璃透镜 logo）·
            shatter · sparks · panel · bg · timeline（转场）· events（FX 事件）· beat · ease · ui · logo
  shots/    s0_login … s10_end（v1）
  v2/       v0_question … v6_finale（v2：问句 / Dock / 涟漪按钮 / 同步歌词 / 大字与品牌页）· main_v2.js 为 v2 入口（页面参数 ?cut=v2）
render/     render.mjs（无头 Chrome 逐帧抓取→ffmpeg）· make_audio.py（音乐+程序化音效混音）· capture_*.mjs（抓官网素材）
docs/       STORYBOARD.md（分镜脚本，对齐时间码）
out/        预览、静帧、音频混音、最终成片
```

## 复现

```bash
npm install                                                  # three + puppeteer-core（使用本机 Google Chrome）
python3 analysis/analyze_audio.py "<No Pole.mp3>" analysis   # 节拍/段落分析
python3 analysis/make_beatmap.py analysis 133.52 163.50 4 28 # 精确节拍图（两处 drop，4 小节前奏，共 28 小节）
node render/render.mjs sfx --out out/sfx.json                # 导出各镜头声明的音效时间轴
python3 render/make_audio.py "<No Pole.mp3>" analysis/beatmap.json out/sfx.json out/audio_mix.wav 54.0
node render/render.mjs video --out out/final.mp4 --size 1080 --fps 60 --from 0 --to 54 --samples 8 --shutter 0.6 --crf 15 --preset slow --audio out/audio_mix.wav
# 调试：单帧 / 接触表
node render/render.mjs stills --at 7.5,37.5 --size 1080 --dir out/stills
node render/render.mjs sheet --from 0 --to 8 --step 0.25 --cols 6 --size 540 --out out/sheet.png
```

换歌只需重跑前两步：节拍图由音频自动生成，所有视觉卡点都读取 `beatmap.json`。
