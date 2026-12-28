// 生成主题封面（preview-cover.png = 主题商店卡片 / 仓库头图那张）——「角色 + 主题名」封面版。
//
// 用法：node tools/preview-cover.mjs [输出路径]
//   node tools/preview-cover.mjs            # 默认 → preview-cover.png
//
// 尺寸：1440x810 CSS @ DPR 2 = 2880x1620。
// 配色取自主题本身：底 #ffffff、主字 #121212、次要 #696969、中间调 #8a8a8a、分隔线 #dedede。
// 角色图（preview-src/mascot.png）本身是「右边与下边被切」的构图：贴到画布右下角
// （right: -4 / bottom: -10），硬切边正好落在画布边界上，看不出被裁。
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const OUT = process.argv[2] || 'preview-cover.png'
const W = 1440, H = 810, DPR = 2
const MASCOT = 'preview-src/mascot.png'

const CHROME = [
  process.env.CHROME_PATH || '',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/google/chrome/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p)) || 'chrome'

if (!existsSync(MASCOT)) {
  throw new Error(`缺少 ${MASCOT}（角色图）。把透明 PNG 放到这个路径。`)
}

// 角色与文案的尺寸：改这里就能重新出图（与 Monitor 版封面的机位一致：头顶、可见高对齐）。
const PURE = { ch: 773, h1: 200, kicker: 18, ruleTop: 48, ruleBottom: 40, feats: 25, block: 740 }

const uri = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
:root{--ink:#121212;--mid:#696969;--soft:#8a8a8a;--line:#dedede}
*{box-sizing:border-box;margin:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#fff;color:var(--ink);
  font-family:"Segoe UI",system-ui,-apple-system,"Microsoft YaHei",sans-serif;
  -webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
body{position:relative}
.kicker{letter-spacing:.22em;color:var(--soft);text-transform:uppercase;font-size:${PURE.kicker}px}
h1{font-weight:700;letter-spacing:-.022em;line-height:1;font-size:${PURE.h1}px;margin-top:${Math.round(PURE.h1 * 0.2)}px}
.rule{height:1px;background:var(--line);width:${Math.round(PURE.h1 * 1.7)}px;margin:${PURE.ruleTop}px 0 ${PURE.ruleBottom}px}
.feats{color:var(--mid);font-size:${PURE.feats}px;line-height:1.95}
.mascot{position:absolute;right:-4px;bottom:-10px;height:${PURE.ch}px;
  filter:drop-shadow(0 18px 32px rgba(18,18,18,.10))}
.copy{position:absolute;left:96px;top:50%;transform:translateY(-50%);width:${PURE.block}px}
</style></head><body>
<img class="mascot" src="${uri(MASCOT)}">
<div class="copy">
  <div class="kicker">CF-Server-Monitor Theme</div>
  <h1>jikasei</h1>
  <div class="rule"></div>
  <div class="feats">六种卡片形态 · 节点地球 · 分组筛选<br>三网延迟 · 本月流量 · 明暗双色</div>
</div>
</body></html>`

const dir = mkdtempSync(join(tmpdir(), 'preview-cover-'))
const page = join(dir, 'cover.html')
writeFileSync(page, html)
execFileSync(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--force-device-scale-factor=${DPR}`, `--window-size=${W},${H}`,
  `--user-data-dir=${join(dir, 'prof')}`, `--screenshot=${resolve(OUT)}`, `file:///${page}`,
], { stdio: 'pipe' })

// 自检：尺寸必须对、不能是空白页（空白页体积会小得离谱）
const buf = readFileSync(OUT)
const size = `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`
if (size !== `${W * DPR}x${H * DPR}`) throw new Error(`输出尺寸 ${size}，应为 ${W * DPR}x${H * DPR}`)
if (buf.length < 20000) throw new Error(`输出只有 ${buf.length} 字节，像是空白页`)
console.log(`${OUT}  ${size}  ${(buf.length / 1024).toFixed(0)}KB`)
