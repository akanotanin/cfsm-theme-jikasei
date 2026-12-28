# JIKASEI · CF-Server-Monitor 主题

![预览](preview.png)

CF-Server-Monitor 的极简风格监控主题：纯静态前端（React 19 + Vite + Tailwind），
只读 CF-Server-Monitor 的公开接口，实时数据走 WebSocket，不轮询。

## 特性

- **六种卡片形态**：经典 / 简约 / 延迟 / 详细（默认）/ 宽卡 / 紧凑；访客可在顶栏自行切换，站长设默认档。
- **节点地球**：列表页顶部那颗正射投影地球；海岸线数据自带、不连外部服务，可拖拽旋转、无人触碰缓慢自转，
  地区行与针双向联动；点针或地区行打开对应机器详情。
- **概览卡片**：月度预算 / 剩余价值 / 节点 / 最忙节点 / 本月流量 / 实时网速，原版与「价值版」两种排法；
  窄屏为横向滑动条带。悬停或点一下可摊出节点明细（本月流量明细直接来自节点字段，零请求）。
- **详情页**：资源 / 网络延迟两个页签；时间范围按站点配置生成（未登录 1 / 6 / 24 小时，登录后含 7 天）；
  折线图可滚轮缩放、拖动平移、双击还原。
- **状态与离线**：离线 / 已过期用珊瑚红、7 天内到期用琥珀，其余保持黑白灰；离线保留历史读数快照。
- **搜索与快捷键**：按名称 / 地区 / 系统搜索；`/` 聚焦、`↑` `↓` 移动、`Enter` 打开、`Esc` 收起。
- **实时连接**：`/api/ws` 增量样本合并（每秒最多渲染一次），断线按 1s → 30s 指数退避重连，
  超过站点设定的 `frontend_ws_timeout_minutes` 后主动断开并询问是否继续；页面隐藏时断开、回前台补一次 REST 再重连。
- **明暗**：默认跟随站点外观（`preferred_theme`），可选随系统 / 按北京时间自动切换 / 强制亮色 / 强制暗色；
  访客可在顶栏自行覆盖。
- **响应式**：桌面 3 列 → 平板 2 列 → 手机单列，窄屏无横向溢出。

![详情页](preview-detail.png)

![手机](preview-mobile.png)

## 主题设置

登录后在顶栏最右出现一枚齿轮（匿名访客看不到）。弹窗三组、五个设置项：

| 分组 | 字段 | 说明 |
| --- | --- | --- |
| 列表与卡片 | 节点地球 | 列表页顶部地球整块显示 / 隐藏；关掉时顶栏那枚开关一起收起 |
| 列表与卡片 | 列表页顶部 | 都不显示 / 只显示分组标签 / 只显示概览卡片（原版 · 价值版）/ 两个都显示（原版 · 价值版） |
| 列表与卡片 | 卡片形态 | 访客默认看到的档位：经典 / 简约 / 延迟 / 详细 / 宽卡 / 紧凑 |
| 节点信息 | 显示的延迟线路 | 每行一条探测线路的名称（电信 / 联通 / 移动 / BGP / Node 1–4 的自定义名），最多三条；留空取前三条 |
| 外观 | 主题模式 | 跟随站点设置（默认）/ 随系统 / 随北京时间自动 / 亮色 / 暗色 |

设置保存在站点的 `theme_options.jikasei`（随 `/api/config` 下发）；保存走
`POST /api/theme_options`，写入前与现有 `theme_options` 合并，不会动内置主题的其它键。
保存后页面立即生效，不需要刷新，也不会重拉 `/api/config`。

## 构建

```bash
npm ci
npm run build      # 产物 dist/：index.html + assets/（只这两个）
npm test           # Node 直接跑 .ts 单测
npm run lint
npm run check      # 发布产物注释门禁
npm run verify     # 端到端验收：本地 CFSM 桩 + 无头 Chrome（需要本机装了 Chrome）
```

`npm run verify` 自带一个最小 CF-Server-Monitor 桩（HTTP + WebSocket），逐项验证：
只请求 6 个白名单接口、无 REST 轮询、WS `subscribe` 语义（列表 `all` + ids / 详情单台）、
`batchUpdate` 合并、深链直开不拉列表、`/api/history/all` 只在详情页请求、主题设置弹窗保存与
合并写、私有站跳转 `/admin#/admin`、`preferred_theme` 跟随、Turnstile 自动验证与凭证复用、
手机视口无溢出。

## 部署

### 主题商店（默认）

- 仓库根是源码，构建产物推到 **`build` 分支**（CI `Publish build branch` 自动做：`npm ci && npm run build` → 强制推送 `dist/` 到 `build`）。
- 主题商店条目：`branch: build`，封面用本仓库 `preview.png` 的 raw 地址。
- 产物里 `index.html` 与 `assets/` 用相对路径引用；Worker 会把它改写成站点根下的 `/assets/...`。
- 站点标题、图标、背景、自定义 head 由 Worker 在服务端注入，主题不写死；国旗走默认皮肤的
  `/flags/<code>.svg`（不打包进主题）。

### 纯静态托管

```bash
API_BASE=https://your-worker.example.com npm run build
```

构建时注入 `<meta name="apiBase" content="...">`（多个地址用逗号分隔，本主题取第一个）；
同时需要在 Worker 的 `CORS_ALLOWED_ORIGINS` 里加入主题所在域名。纯静态部署时站点图标只能
用包内自带的两枚（后台自定义图标、标题注入不生效），国旗仍需 Worker 的 `/flags/` 可访问。

## 数据口径与限制

- 只调用 CF-Server-Monitor 的公开接口：`/api/config`、`/api/servers`、`/api/server?id=`、
  `/api/history/all?id=&hours=`、`/api/ws`、`POST /api/theme_options`。
- **本月流量**：CF-Server-Monitor 不提供「今日流量」，概览与详情页展示「本月流量」
  （`net_rx_monthly / net_tx_monthly`，按站点的流量计算口径汇总）；列表页不逐台查历史。
- **卡面三网延迟**：来自 `/api/servers` 里 `ping[] / loss[]` 窗口数组（最多 20 点）；
  站点关闭「三网详情」或还没采到时该块不显示（不发额外请求）。
- **节点备注**：公开接口不下发备注，因此没有备注显示位置这项设置。
- **历史范围**：按站点的登录状态与权限，未登录只能查 ≤24 小时，登录后可查更长的窗口
  （历史接口若返回 401 会清掉本地 token 并跳转 `/admin#/admin`）。
- **在线判定**：距上次上报 5 分钟内为在线（与 CF-Server-Monitor 口径一致）。
- **汇率**：月度预算 / 剩余价值折成人民币时，优先用 `open.er-api.com` 的每日汇率（失败时用内置汇率表）；
  该域名在 CF-Server-Monitor 的默认 CSP `connect-src` 白名单里。汇率请求失败不影响页面任何功能。

## 许可

MIT（见 [LICENSE](LICENSE)）
