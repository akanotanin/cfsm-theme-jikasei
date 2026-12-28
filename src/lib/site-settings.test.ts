// 站点设置的取值与迁移：旧版本存过的值必须还能读出来。
// 跑法同另外几个：`npm test`（Node 自己剥类型，不需要 runner）。没有任何东西 import 它，不进 bundle。
//
// 重点在三处容易静默出错的迁移：
//   1. cardStyle：≤1.2.9 的 "detail" 现在叫 "latency"，1.9.0 起多了 "compact";
//   2. listTop：≤1.4.0 是两个布尔开关（showSummary / showGroupTabs），1.5.0 合成四选一；
//   3. farmUrl / showFarmEntry：1.25.0 起**连设置项一起删了**（顶栏入口改成自动探测本站
//      `/chicken/`），这里断的是「老键一律不再读、也不冒出多余字段」。
// 下面双向断「theme.json 声明了没 / DEFAULTS 兜底了没」——半截状态（字段删了、对话框还画着一格）
// 最难发现。备注不在这一层：它由 hub 按节点下发（公开备注给访客、私有备注只给管理员，见
// notes.test.ts），主题设置里那份「服务器备注」清单已删（试过一版又删掉），所以这里反过来断「它不许回来」。
// 读不出来的表现不是报错，而是「站长开着的那一项自己关了」。
import { CARD_STYLES, DEFAULTS, cardStyleOf, cardStyleOrNull, hasGroupTabs, hasSummary, isBudgetLayout, listTopOf, normalizeConfig, remarksOnCards, remarksOnDetail } from "./site-settings.ts"

let failed = 0
function eq(got: unknown, want: unknown, what: string) {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)]
  if (a !== b) {
    failed++
    console.error(`✗ ${what}\n    得到 ${a}\n    期望 ${b}`)
  }
}

// ── cardStyle：旧名迁移 ───────────────────────────────────────────────
eq(cardStyleOf("detail"), "latency", '旧值 "detail" 迁到 "latency"')
for (const v of ["classic", "latency", "detailed", "plain", "wide", "compact"]) eq(cardStyleOf(v), v, `cardStyle 保留 ${v}`)
eq(cardStyleOf("nope"), "detailed", "cardStyle 认不出的值回落 DEFAULTS.cardStyle（现为「详细」）")
eq(cardStyleOf(undefined), "detailed", "cardStyle 没存过回落 DEFAULTS.cardStyle（现为「详细」）")

// ── cardStyleOrNull：访客自己挑的那一档（认不出来是 null = 没挑过，不是回落默认）──
eq(CARD_STYLES, ["classic", "plain", "latency", "detailed", "wide", "compact"], "六档的顺序（顶栏菜单按它排）")
for (const v of CARD_STYLES) eq(cardStyleOrNull(v), v, `cardStyleOrNull 保留 ${v}`)
eq(cardStyleOrNull("detail"), "latency", "访客存过旧名 detail 也要迁到 latency")
// ★ 差别就在这一条：站点设置读坏了要退回一个能用的值（cardStyleOf → plain），
//   访客的偏好读坏了必须视为"没选过"（null），否则站长的默认档会被一个野值顶掉。
eq(cardStyleOrNull("nope"), null, "认不出的值 → null（跟着站长的设置走）")
eq(cardStyleOrNull(null), null, "没存过 → null")
eq(cardStyleOrNull(""), null, "空串 → null")
eq(cardStyleOrNull(3), null, "数字 → null（localStorage 里什么字符串都可能）")
eq(cardStyleOf(undefined), cardStyleOrNull(undefined) ?? DEFAULTS.cardStyle, "cardStyleOf 与 cardStyleOrNull 是同一套判据")
eq(CARD_STYLES.length, 6, "就是六种形态")
eq(DEFAULTS.cardStyle, "detailed", "默认档是「详细」")
eq(DEFAULTS.listTop, "bothBudget", "列表页顶部默认「两个都显示·概览卡片价值版」")
// ★「老站明确把两行都关掉」与「从没配过」必须是两种结果——否则改默认值会把老站的两行悄悄打开。
eq(listTopOf(undefined, { showSummary: false, showGroupTabs: false }), "none", "老配置：两个都关 ≠ 从没配过（仍是 none）")

// ── listTop：六选一本身就认 ───────────────────────────────────────────
const TOPS = ["none", "groups", "summary", "budget", "both", "bothBudget"] as const
for (const v of TOPS) eq(listTopOf(v), v, `listTop 保留 ${v}`)

// ── listTop：老的两个布尔开关按组合迁过来 ─────────────────────────────
eq(listTopOf(undefined, { showSummary: true, showGroupTabs: true }), "both", "老配置：两个都开 → both")
eq(listTopOf(undefined, { showSummary: true, showGroupTabs: false }), "summary", "老配置：只开概览 → summary")
eq(listTopOf(undefined, { showSummary: false, showGroupTabs: true }), "groups", "老配置：只开分组标签 → groups")
eq(listTopOf(undefined, { showSummary: false, showGroupTabs: false }), "none", "老配置：两个都关 → none")
eq(listTopOf(undefined, {}), "bothBudget", "没存过任何一项 → 跟随默认档（两个都显示·价值版）")
eq(listTopOf(undefined), "bothBudget", "连配置对象都没有 → 跟随默认档")
// 只存了其中一个（另一个键根本不存在）也要按「关」算，不能当成缺失而回落整个默认值。
eq(listTopOf(undefined, { showGroupTabs: true }), "groups", "只存了分组标签一个键 → groups")
// 不认识的 listTop（手改、别的版本）当没存过，继续按老开关迁，而不是直接掉回默认。
eq(listTopOf("weird", { showSummary: true }), "summary", "listTop 认不出时仍按老开关迁")

// ── 三个布尔是六选一的投影 ───────────────────────────────────────────
// 1.10.0 多出的 budget / bothBudget 只在「概览卡片长什么样」上有别：前两个布尔与 summary / both 一致。
eq(TOPS.map((t) => [t, hasSummary(t), hasGroupTabs(t), isBudgetLayout(t)]),
  [["none", false, false, false], ["groups", false, true, false], ["summary", true, false, false],
    ["budget", true, false, true], ["both", true, true, false], ["bothBudget", true, true, true]],
  "六档 → 三个布尔")

// ── normalizeConfig：逐项收窄 ────────────────────────────────────────
// 整对象比较按 key 排序，免得属性书写顺序不同被当成不一致。
const sorted = (o: unknown) => JSON.stringify(Object.fromEntries(Object.entries(o as Record<string, unknown>).sort()))
eq(sorted(normalizeConfig(null)), sorted(DEFAULTS), "什么都没存 → 全默认")
eq(sorted(normalizeConfig({})), sorted(DEFAULTS), "空对象 → 全默认")
// 站点图标 1.25.0 起由 hub 的面板设置管，主题侧不再有这个键 —— 老配置里留着也不该冒出多余字段。
eq(Object.keys(normalizeConfig({ siteIcon: "/x.png" })).includes("siteIcon"), false, "老配置里的 siteIcon 不再进主题配置")
// 顶栏入口（农场）1.25.0 起没有设置项了：主题一律自动探测本站 `/chicken/`。
// 老配置里那几个键（farmUrl / showFarmEntry）**一律不再读**——面板上已经没有那一格，
// 页面要是还听它的，就成了「看不见的开关」（站长想关也关不掉）。与 siteIcon 同一条口径：
// 断「老键不再冒出多余字段」，而不是断它读到什么值。
for (const old of [{ farmUrl: "" }, { farmUrl: "off" }, { farmUrl: "/farm/" }, { showFarmEntry: false }, { showFarmEntry: true }]) {
  eq(Object.keys(normalizeConfig(old)).includes("farmUrl"), false, `老配置里的 ${Object.keys(old)[0]} 不再进主题配置`)
}
eq(Object.keys(DEFAULTS).includes("farmUrl"), false, "DEFAULTS 里也没有 farmUrl 了")
eq(normalizeConfig({ pingLines: "" }).pingLines, "", "延迟线路空串保留")
eq(normalizeConfig({ cardStyle: "detail" }).cardStyle, "latency", "normalizeConfig 也走 cardStyle 迁移")
eq(normalizeConfig({ showSummary: true }).listTop, "summary", "normalizeConfig 也走 listTop 迁移")
eq(normalizeConfig({ listTop: "both" }).listTop, "both", "新值优先")

// ── 护栏：设置项数别失控 ────────────────────────────────────────────
// Hub 的「主题设置」对话框在非标题字段 > 6 时会把布局换成**左导航 + 右侧两列**
// （hub 1.4.0 源码：`const large = fields.length > 6`，再 `paged = large && sections.length > 1`）。
// 两列里每格只有半宽，说明文字容易折成四五行 —— 1.5.0 就是为此把两个顶部开关并成一个四选一的。
//
// theme.json（Monitor 面板的动态表单声明）已不在这个仓库：CFSM 版的字段表搬到了
// src/cfsm/settings.ts，那边有一份同源的对照测试（src/cfsm/settings.test.ts：
// 5 个字段、下拉档位、默认值与 DEFAULTS 逐项对上）。这一层只保留 DEFAULTS 自己的
// 迁移与兜底断言 —— 两边都跑在 `npm test` 里。
// 「服务器备注」（serverNotes）：1.15.x 起、1.16.0 删过、1.17.0 请回来、1.18.0 删掉、1.19.0 试过又删掉
// ——备注只读 hub 后台按节点填的「公开备注」与「私有备注」（见 @/lib/notes）。两个方向都断：manifest
// 不许再声明、DEFAULTS 不许再有兜底值。只断一边会漏掉「字段删了、对话框还画着一格」这种半截状态。
eq(Object.keys(DEFAULTS).includes("serverNotes"), false, "DEFAULTS 里也没有 serverNotes 的兜底值")

// 「备注显示位置」（1.19.0 新增，用户拍板）：给「备注」那一节配一个真实设置项——说明才有地方挂
// （hub 只画「后面跟着字段」的标题）。三档取值 + 两个判据函数都要断，且**卡片侧 + 详情侧合起来
// 必须恰好覆盖三档**（漏一档就会出现「选了只在卡片、详情页还摊着」这种半截状态）。
// remarkPlacement 仍是共享 UI 的设置项（Monitor 版用；CFSM 版由 themeConfigForUi 强制 none）。
eq(DEFAULTS.remarkPlacement, "both", "默认两边都摊")
eq(normalizeConfig({ remarkPlacement: "card" }).remarkPlacement, "card", "只在卡片：原样读回")
eq(normalizeConfig({ remarkPlacement: "detail" }).remarkPlacement, "detail", "只在详情页：原样读回")
eq(normalizeConfig({ remarkPlacement: "everywhere" }).remarkPlacement, "both", "不认识的取值 → 回落两边都摊")
eq(normalizeConfig({}).remarkPlacement, "both", "老站点配置里没这个键 → 两边都摊")
eq([remarksOnCards("both"), remarksOnDetail("both")], [true, true], "both：卡片 + 详情都摊")
eq([remarksOnCards("card"), remarksOnDetail("card")], [true, false], "card：卡片摊、详情页不摊")
eq([remarksOnCards("detail"), remarksOnDetail("detail")], [false, true], "detail：卡片不摊、详情页摊")
eq(normalizeConfig({ remarkPlacement: "none" }).remarkPlacement, "none", "都不显示：原样读回")
eq([remarksOnCards("none"), remarksOnDetail("none")], [false, false], "none：两处都不摊（备注整个关掉）")

if (failed) {
  console.error(`\n站点设置：${failed} 条不通过`)
  process.exit(1)
}
console.log("站点设置：全部通过")
