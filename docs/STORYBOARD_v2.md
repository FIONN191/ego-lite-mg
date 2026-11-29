# ego(lite) MG v2 — 参考片结构版（26 s，带歌词）

**规格**：1080×1080（1:1）· 60 fps · H.264 · **26.0 s**
**BGM**：直接取自参考视频 `5c486f50-…mp4` 的音轨（149 BPM），**未做任何替换或加音效**，仅在结尾补静音到 26.0 s。
成片音轨与参考文件音频的相关系数 0.9999、延迟 0 ms。

## 结构对照（参考片 → 本版）

| 时间 | 参考片 | 本版（ego(lite)） | 对齐的音频点 |
|------|--------|--------------------|--------------|
| 0.0–0.5 | 蓝色笔触扫入 | 同款蓝色笔触（发光、渐细）扫入 | 0.175 s 首个鼓点 |
| 0.5–2.2 | 问句逐词模糊打出，最后一个词是蓝色 | **"Why does your agent keep logging in?"** 逐词模糊打出，`logging in?` 蓝色 | 0.67 / 2.15 s |
| 2.2–3.7 | 停留 | 停留（珍珠大理石缓慢流动） | |
| 3.7–4.45 | 词语散开 → 变成一排圆点 | 7 个词滑到同一排，缩成 7 个圆点 | **4.196 s** |
| 4.45–6.0 | 模糊淡入的 Dock，图标放大 | 官网站点的真实 Dock（ego(lite) / Claude / Terminal / ChatGPT），指针扫过，ego 图标放大并弹跳；邻居被挤开 | |
| 6.0–6.6 | 推进 + 径向模糊，图标炸成大圆 | 镜头穿进 ego 图标（官网 logo 矢量重绘，推多近都锐利），闪白 | **6.612 s** |
| 6.6–7.9 | 蓝色同心涟漪 + 3D 图标变形 | 全屏蓝色涟漪，**玻璃圆盘 logo 展开 + 旋转**（三个圆盘 = 同一个圆盘的三个瞬间） | |
| 7.9–10.9 | "Listening ●●●" 圆形按钮脉动 | 圆形按钮脉动，**"Connecting your agent ●●●"** | **8.004 s（全片最大鼓点）** |
| 10.9–12.0 | 白色方块弹出 → 专辑卡片 → 放大虚化成背景 | 白色 app 图标弹出 → 玻璃 logo "封面" + 矢量字标 `ego(lite)` + `agent browser` → 放大虚化成背景 | 10.9 s |
| 12.0–23.2 | Apple Music 式同步歌词，3D 倾斜漂移 + 旋涡，道具（面具/刀）出现 | **Apple Music 式同步歌词**：当前行大字逐词亮起，前后行变暗虚化，边缘卷成旋涡；官网真实 UI 卡片压暗后作为"道具"出现在后面 | 行起点 12.02 / 13.45 / 15.05 / 16.87 / 18.27 / 19.89 / 21.50（人声起音） |
| 22.5–23.3 | 蓝色信号故障 → 闪白 | 蓝色块状故障 → 闪白 | 23.28 s |
| 23.3–24.3 | 关键词放大倾斜 + 缩放拖影 | **ALWAYS FREE.** 放大倾斜 + 缩放拖影 | |
| 24.3–26.0 | 黑场 | **终击**：玻璃 logo + 官网**真实矢量字标** + `lite.ego.app` | **24.275 s（全片最强一击）** |

## 歌词说明（重要）

- 这首 BGM 的**原歌词没有被使用**：歌词受版权保护，我不会把原歌词抄进视频（即使被要求也不行）。
- 为了不"违和"，屏幕上的词按这首歌的**气质和节奏**重写成原创短句（冷静、克制、有点"潜入"的感觉，内容全部来自官网信息），并且：
  - 字更大、更紧、全白，去掉亮色强调；前后行变暗虚化
  - 背景整体压暗，加颗粒、暗角，并加入参考片那种**边缘卷曲的旋涡**
  - 官网真实 UI 卡片被压成暗色"道具"
- 当前文案（`src/v2/lyrics.json`）：
  1. Already inside,
  2. past every login.
  3. In its own Space, / right beside you
  4. never your tabs, / never your cursor
  5. No SDK, / no remote debugging
  6. One click, / your Chrome comes along
  7. Local, quiet, / all at once
  → 大字 **ALWAYS FREE.**
- 每个词的亮起时间吸附到音频里检测出的**人声起音**（`analysis_v2/beatmap.json` 的 `voice`），高亮节奏跟着真人演唱走。
- **想换文字**：只改 `src/v2/lyrics.json`（`t` 起点秒、`e` 终点秒、`text` 文案，`\n` 换行），不用动代码，重新渲染即可。

## 道具（对应参考片里的面具 / 刀）

| 行 | 道具（均为官网真实素材） |
|----|--------------------------|
| 1–2 | "Already logged in" 应用团块（X / Notion / Gmail / LinkedIn / Booking / Chromium） |
| 3–4 | Space 网格 + ego 窗口 |
| 5 | `/ego-browser` 提示行 + Tab 键 |
| 6 | 从 Chrome 导入的 bookmarks / passwords / cookies / history 芯片 |
| 7 | 多个并行页面（Stripe / GA / Meta / X / checkout）+ 本地数据保险箱 |

## 复现

```bash
python3 analysis/analyze_audio.py "<参考视频.mp4>" analysis_v2
python3 analysis/make_beatmap_free.py analysis_v2 26.0
ffmpeg -i "<参考视频.mp4>" -vn -ac 2 -ar 48000 analysis_v2/ref_audio.wav
ffmpeg -i analysis_v2/ref_audio.wav -af apad=whole_dur=26 out/v2_audio_26s.wav
node render/render.mjs video --cut v2 --out out/ego-lite_v2_1080p60.mp4 --size 1080 --fps 60 --from 0 --to 26 --samples 8 --shutter 0.6 --crf 15 --preset slow --audio out/v2_audio_26s.wav
```
