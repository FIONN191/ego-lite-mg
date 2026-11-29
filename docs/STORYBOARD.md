# ego(lite) MG — 分镜脚本（对齐时间码）

**规格**：1080×1080（1:1，匹配参考片）· 60 fps · H.264 高码率 MP4 · 54.0 s（52.5 s 音乐 + 1.5 s 尾声）
**配乐**：Don Toliver《No Pole》，截取音频 `126.048s → 178.548s`（28 小节）
**节拍图**：精确 **128.000 BPM**（1 拍 0.46875 s · 1 小节 1.875 s · 1/16 音符 0.1172 s）
**美术语言**：官网原生色板（blue-0…10）、Mona Sans、玻璃透镜 logo（三个圆盘 = 同一个圆盘旋转的三个瞬间）、真实 UI 截图

## 音乐结构 → 视频结构

```
音频  126.05s   133.55s (D1)                 156.05s   163.55s (D2)                      178.55s
视频  0 ─────── 7.5 ──────────────────────── 30.0 ───── 37.5 ──────────────────────────── 52.5 (+1.5 尾)
      │ 4 小节   │ 12 小节 808 重低音            │ 4 小节   │ 8 小节 808 重低音（最大 drop）   │
      │ 安静铺垫 │ 每个 808 起音 = 视觉脉冲      │ 低频被抽空│                                  │
      光亮珍珠世界 → 深蓝玻璃世界              → 光亮珍珠世界(呼吸) → 电光蓝世界 → 官网地平线
```

- 808 的"门控"节奏（每 4 小节循环：`KKkKKKK...k.KKKK` / `.Kk......KKK.KKK` / …）直接驱动：每次 808 起音 → 色差 + 泛光 + 微震；每小节第 3 拍军鼓 → 大字 slam + 冲击波。
- 低频缺口（门控 off）= 画面"吸气"，重新进入 = "呼气"。

## 镜头表

| # | 时间 | 小节 | 内容 | 卡点 / 关键动作 | 信息点 |
|---|------|------|------|-----------------|--------|
| S0 | 0.00–7.50 | 0–3 | **登录墙**（光亮珍珠世界）。agent 光标不停撞上登录/验证/验证码窗口，窗口堆成山，计数器 `RE-LOGINS` 一路飙红 | 窗口生成节奏：每拍 → 每 8 分 → 每 16 分（对应 bar3 军鼓滚奏）；7.38 s 吸气变暗 | 痛点：每次都要重新登录 |
| S1 | 7.50–11.25 | 4–5 | **D1**：登录墙碎成 616 片 3D 碎片；玻璃圆盘 logo 从镜头前砸入，随 808 连击（7.5–8.2 s 七下）逐级展开；"ego(lite)" 真实矢量字标；`YOUR AGENT` / `INHERITS` | D1 闪白+冲击波；每个 808 = 一档展开；8.44 / 10.31 军鼓 = 两个 slam | 你的 agent 继承你的登录态 |
| S2 | 11.25–15.00 | 6–7 | **签到墙**：12 个站点（官网列出的 Gmail / Notion / LinkedIn / Stripe / Salesforce / Intercom / Shopify / Confluence / Sales Navigator / PACER / X / Internal tools）从 "Sign in required" 翻成 "Signed in" | 前 12 个强 808 各翻一张；13.125 `NO RE-LOGINS.` | 不用再登录，甚至登录墙后的复杂网站 |
| S3 | 15.00–22.50 | 8–11 | **独立 Space**（官网 3× 实拍 UI）：Space 网格 → 俯冲进 checkout 标签页（agent 真实填表）→ 拉回，ego 窗口里是**你**的光标 | 每小节一句：ITS OWN SPACE. / NOT YOUR TABS. / NOT YOUR CURSOR. / SIDE BY SIDE. | 独立 Space、不抢你的屏幕/光标 |
| S4 | 22.50–26.25 | 12–13 | **一键导入**：点击玻璃圆盘 → bookmarks / passwords / cookies / history 芯片从 Chrome 窗口流入透镜；进度环转绿 100% | 23.44 点击；25.35 完成爆发 | 从 Chrome 一键导入、数据留在本机 |
| S5 | 26.25–30.00 | 14–15 | **零配置**：打字 `/ego-browser` → **Tab** 键帽砸下 → "test the checkout"；SDK / REMOTE DEBUGGING 被划掉；Claude Code · Codex · Cursor · Kiro · Hermes Agent · OpenClaw 逐个滑入 | 27.19 Tab = 军鼓；28.125 发送；29.06 `JUST ASK.` | 零配置：无 SDK、无远程调试 |
| S6 | 30.00–37.50 | 16–19 | **深层穿越**（抽空段，回到光亮世界）：page → `<iframe>` → cross-origin iframe → `#shadow-root` → Stripe / Salesforce / Intercom widget → React portal，无限俯冲且越来越快，最后白场 | 上升音(riser)35.6→37.5；每过一层一声 blip；37.5 白场 | 穿透 iframe / shadow DOM / 第三方控件 |
| S7 | 37.50–41.25 | 20–21 | **D2（最大 drop）**：白场炸开，真实 Space 页面窗口组成隧道，镜头冲刺；`UNLIMITED TASKS.` → `AT ONCE.` | D2 全屏冲击波+碎光；每个强 808 点亮若干窗口 | 海量并行 |
| S8 | 41.25–45.00 | 22–23 | **数据**：一张条形图依次重排成 速度 → 成功率 → 成本，大数字 slam：**47–63% FASTER**、**93.5% SUCCESS RATE**、**$1.64 PER TASK**（全部取自官网） | 三个数字各落在强 808 上 | 更快、更稳、更省 |
| S9 | 45.00–48.75 | 24–25 | **ALWAYS FREE.**：巨型文字被两片扫过的玻璃圆盘折射；`Zero cost. Zero config.` | 46.875 起 808 密集段；47.81 军鼓爆发 | 永久免费 |
| S10 | 48.75–54.00 | 26–27+ | **收尾**：官网同款 navy→blue→white 地平线 + 玻璃透镜弧；圆盘 logo、**真实矢量字标 ego(lite)**、深色药丸 `lite.ego.app`；**52.5 s 最后一击**（第 28 小节downbeat）后停留 1.5 s | 49.69 字标；50.625 URL；52.5 终击 | 品牌收尾 |

## 转场清单（刻意各不相同）

| 位置 | 类型 | 说明 |
|------|------|------|
| S0→S1 7.5s | **Shatter** | 径向裂纹 616 个三角碎片 3D 翻飞，露出新世界 |
| S1→S2 11.25 | Zoom-through | 径向模糊穿越，抵达前瞬间闪光 |
| S2→S3 15.0 | Whip pan | 方向模糊 + 色散 |
| S3→S4 22.5 | Glitch | 切片位移 + RGB 分离 + 块噪声 |
| S4→S5 26.25 | Disc iris | 玻璃环折射的圆形虹膜擦除 |
| S5→S6 30.0 | Liquid | 域扭曲噪声溶解（珍珠液体） |
| S6→S7 37.5 | Hard cut + 白场 | 白场在 D2 上炸开 |
| S7→S8 41.25 | Vertical whip | |
| S8→S9 45.0 | Flash cut | |
| S9→S10 48.75 | Disc iris | 圆盘生长，露出地平线世界 |

## 后期与"丝滑"

- 8 倍子帧累积（180° 快门）= 真运动模糊；所有动效都是时间的纯函数，任意帧可重现
- 泛光（双滤波）、径向色差、冲击波折射、故障切片、颗粒/抖动、暗角全部在 float16 管线内完成
- 参考片的"丝滑"→ 全片尽量用连续变形（缩放穿越、圆盘虹膜、液体溶解）而不是硬切；只在 D1 / D2 两个 drop 用硬冲击

## 事实来源（lite.ego.app）

logo / 字标矢量路径、Mona Sans 变量字体、配色 `--blue-0…10`、界面实拍（Space 网格 / "Agent is in control · Take over · Stop" / ego 窗口 / checkout 页面）、
文案（Faster runs, fewer failures, fewer tokens · All the hard parts, already handled · Zero cost, zero config · Download for macOS 等）、
数据（398s vs 587/605/615/648s；93.50% vs 77.40/71.00/62.90/61.30%；$1.64 vs $2.43/2.66/3.42/4.95；GitHub 25k★）。
**未使用任何官网没有的功能或数字。**
