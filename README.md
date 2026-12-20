# 山手线游戏（Yamanote Line Game）

多人实时联机轮流答题网页游戏：房主创建房间，其他玩家用 6 位房间号加入，按座位顺序轮流说出主题里的标准答案；答错、答案重复、超时或中途离开都会立即淘汰，最后存活的玩家获胜。

**核心原则：所有规则判定都在 Supabase 服务端（PostgreSQL 事务 + SECURITY DEFINER RPC + RLS）完成，前端只负责展示与发送请求。标准答案库不会以任何形式返回给客户端。**

## 技术栈

- 前端：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + React Router 7
- 后端：Supabase（PostgreSQL / RPC / Row Level Security / Realtime Broadcast / Anonymous Auth）
- 定时任务：pg_cron（处理到期回合与过期房间清理）
- 部署：Vercel（`vercel.json` 已配置 SPA 重写）

## 已确认的规则设定

1. 游戏进行中允许主动离开：离开的玩家按 `left_game` 淘汰，离开后可再创建/加入新房间。
2. 超时淘汰不展示答案判定结果。
3. 房间人数上限默认 4（可选 2–12）。
4. 每回合时限可选 10–60 秒，默认 20 秒。
5. 答案匹配支持人工维护的别名（简体中文、罗马字、站名后缀等），另有「世界国家」「日本都道府县」主题可选。
6. 玩家加入时自行填写昵称（同一房间内不区分大小写唯一，1–16 个字符）。
7. 结算后房主可「再来一局」：房间回到 `waiting` 状态并递增 `round_number`，保留现有座位。

## 目录结构

```
├─ supabase/
│  ├─ migrations/
│  │  ├─ 0001_extensions_enums.sql     枚举与扩展
│  │  ├─ 0002_tables.sql               数据表与约束
│  │  ├─ 0003_indexes_constraints.sql  索引与部分唯一约束（并发保护）
│  │  ├─ 0004_normalize_answer.sql     答案归一化、精确别名匹配、主题列表 RPC
│  │  ├─ 0005_rpc_room.sql             房间类 RPC（创建/加入/离开/设置/开始/重开/心跳）
│  │  ├─ 0006_rpc_game.sql             答题提交与超时处理 RPC
│  │  ├─ 0007_rls_policies.sql         启用 RLS、收回直接表权限、仅授权 RPC
│  │  ├─ 0008_realtime_and_triggers.sql 私有 Realtime 频道读取策略
│  │  └─ 0009_cron_cleanup.sql         pg_cron 定时超时结算与过期清理
│  └─ seed.sql                         测试主题与标准答案（3 个主题）
├─ src/
│  ├─ components/    LoopLine（山手线线路图）、Countdown、SeatList、AnswerLog、Notice、
│  │                 LobbyView、GameView、ResultView
│  ├─ pages/         HomePage、RoomPage、SetupNeeded
│  ├─ hooks/         useAuth（匿名登录）、useRoom（状态同步/心跳/超时驱动）
│  ├─ services/      RPC 封装（rpc.ts / game.ts / auth.ts）
│  ├─ lib/           supabase 客户端、格式化、本地存储
│  ├─ i18n/          错误码与文案映射
│  ├─ data/          30 个山手线车站（座位徽章）
│  └─ types/         前后端共享类型
├─ .env.example
├─ vercel.json
└─ index.html
```

## 你需要在 Supabase 后台完成的操作

1. 在 [supabase.com/dashboard](https://supabase.com/dashboard) 新建一个项目（记下数据库密码，等待项目就绪）。
2. 打开 **SQL Editor**，**严格按编号顺序**执行 `supabase/migrations/` 下的 9 个文件（每个文件的内容整段粘贴执行），然后再执行 `supabase/seed.sql`。
   - 种子数据包含 3 个主题：山手线车站（30 站）、世界国家、日本都道府县，均带别名。
   - 若 `0008_realtime_and_triggers.sql` 因 `realtime.messages` 权限问题执行失败，可以跳过：客户端还有 4 秒轮询兜底，不影响游戏正确性。
   - 若 `0009_cron_cleanup.sql` 提示无法创建 `pg_cron`，请到 **Database → Extensions** 启用 `pg_cron` 后重跑该文件；即使暂时没有启用，只要有玩家在线，客户端会在截止后调用 `process_timeout` 完成服务端超时结算。
3. 打开 **Authentication → Providers**（或 Sign In / Providers），启用 **Anonymous Sign-Ins**。建议在 Authentication → Settings 中确认匿名登录开关已开启。
4. 打开 **Project Settings → API**，复制：
   - Project URL → `VITE_SUPABASE_URL`
   - `anon` / `publishable` key → `VITE_SUPABASE_ANON_KEY`

> 绝对不要把 `service_role` key 写进 `.env.local`、前端代码或提交到 GitHub。前端只使用匿名会话 + 公开 anon key。

## 本地运行

```powershell
npm install
Copy-Item .env.example .env.local   # 然后填入上面两个变量
npm run dev
```

打开终端提示的地址（默认 http://localhost:5173）。没有配置环境变量时页面会显示配置指引。

其他命令：

```powershell
npm run typecheck   # 仅类型检查
npm run build       # 类型检查 + 生产构建（产物在 dist/）
npm run preview     # 本地预览生产构建
```

## 部署到 Vercel

1. 把本目录推送到 GitHub 仓库（`.gitignore` 已忽略 `.env`、`.env.local` 与 `node_modules`、`dist`）。
   ```powershell
   git init
   git add .
   git commit -m "feat: yamanote line game mvp"
   git branch -M main
   git remote add origin https://github.com/<your-name>/<repo>.git
   git push -u origin main
   ```
2. 在 [vercel.com](https://vercel.com) 选择 **Add New → Project**，导入该 GitHub 仓库（Framework 自动识别为 Vite，`vercel.json` 已指定构建命令与 SPA 重写）。
3. 在项目 **Settings → Environment Variables** 添加：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. 点击 Deploy。完成后把线上地址发给朋友即可跨网络联机（Supabase 侧无需额外配置 CORS，匿名会话与 Realtime 均由 anon key 直接访问）。

## 部署到阿里云服务器（Nginx 静态托管）

本项目前端构建产物是纯静态文件，可放在任意云服务器上用 Nginx 托管（8081 端口，避免与中国大陆备案/常见服务冲突）。

1. 本地打包：`npm run build`，把 `dist/` 打成 `yamanote-dist.tar.gz`。
2. 上传 `yamanote-dist.tar.gz`、`deploy/deploy.sh`、`deploy/nginx-yamanote.conf` 到服务器 `/tmp/`。
3. 以 root 执行：`bash /tmp/deploy.sh /tmp/yamanote-dist.tar.gz`（脚本会安装 nginx、解压到 `/var/www/yamanote`、安装配置并启动服务）。
4. 在轻量应用服务器控制台的「防火墙」中放行入方向 **TCP 8081**，来源 `0.0.0.0/0`。
5. 访问 `http://<服务器公网IP>:8081/`。`.env.local` 里的 Supabase 配置在构建时已内联进产物，无需在服务器上再次配置。

## 部署到 GitHub Pages（免费临时入口）

线上地址：<https://wumingmumei.github.io/yamanote-line-game/>

- Pages 的发布源是 `gh-pages` 分支（Settings → Pages → Source: Deploy from a branch → `gh-pages` / root），`main` 分支只存源码。
- 重新发布：先确保本地 `.env.local` 有 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY`，然后运行：
  ```powershell
  npm run build          # 需要子路径时: $env:BASE_PATH='/yamanote-line-game/'; npm run build
  Copy-Item dist\index.html dist\404.html -Force; New-Item -ItemType File -Force dist\.nojekyll | Out-Null
  ```
  再把 `dist` 推到远端 `gh-pages` 分支（脚本 `deploy/pages.sh` 已封装上述步骤，需要 bash）。
- `vite.config.ts` 通过 `BASE_PATH` 环境变量切换部署前缀：不设置时是 `/`（阿里云 / 本地），设为 `/yamanote-line-game/` 时适配 GitHub Pages 子路径。
- `dist/404.html` 是 `index.html` 的副本，用于让 `/room/<id>` 深链接刷新后仍能回到单页应用。

## 服务端接口（RPC）

| RPC | 说明 |
| --- | --- |
| `list_topics()` | 列出可用主题（不含答案） |
| `create_room(p_nickname, p_topic_id, p_turn_duration, p_max_players)` | 创建房间并成为房主 |
| `join_room(p_room_code, p_nickname)` | 通过房间号加入（同一用户重复调用幂等） |
| `leave_room(p_room_id)` | 离开房间（等待中自动转交房主；游戏中视为淘汰） |
| `update_room_settings(p_room_id, p_topic_id, p_turn_duration, p_max_players)` | 仅房主、仅等待中可调用 |
| `start_game(p_room_id)` | 仅房主，至少 2 人，随机首位并开始第一回合 |
| `submit_answer(p_room_id, p_answer)` | 仅当前回合玩家，校验超时/归一化/别名库/重复后原子结算 |
| `process_timeout(p_room_id)` | 幂等处理超时，客户端倒计时到达后请求，服务端重新校验 |
| `get_game_state(p_room_id)` | 仅房间成员可读取（答案库永不返回） |
| `restart_game(p_room_id)` | 仅房主、仅结算后，房间回到 `waiting` |
| `heartbeat(p_room_id)` | 在线状态与服务器时钟校准 |

## 安全与并发设计要点

- 游戏表全部启用 RLS，且对 `anon` / `authenticated` 收回直接读写权限；所有访问都必须经过 SECURITY DEFINER RPC，内部再校验 `auth.uid()` 身份与权限。
- `topic_answers` / `topic_answer_aliases` 对客户端完全不可见；答案比对只在服务端通过 `normalize_answer`（NFKC + 去空白 + 小写）与别名表精确匹配完成，不做模糊匹配。
- 每个写操作先 `SELECT ... FOR UPDATE` 锁住房间行，以 `clock_timestamp()` 判定是否超时，避免并发提交与伪造超时。
- `game_answers(room_id, round_number, turn_number)` 唯一约束 + 部分唯一索引 `game_answers_one_correct_answer` 是超时幂等与重复答案检测的最后防线。
- 创建/加入操作带数据库级频率限制（`rate_limits` 表）。
- Realtime 使用私有广播频道 `room:<room_id>`，只发送「状态已变化」的通知；客户端收到通知后重新调用 `get_game_state` 拉取权威状态，断线重连自动恢复当前回合与倒计时。
- `useRoom` 内置 4 秒轮询兜底、页面重新可见/窗口聚焦/网络恢复时刷新、15 秒心跳，即使 Realtime 不可用游戏依旧正确运行。

## 常见问题

- **页面显示「先连接你的 Supabase 项目」**：`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 未配置，按上文创建 `.env.local` 后重启 `npm run dev`。
- **提交时返回 `NOT_YOUR_TURN` / `PLAYER_ELIMINATED` / `GAME_NOT_PLAYING`**：状态已变化，页面会自动刷新到最新回合。
- **倒计时与本地时间有偏差**：倒计时以服务端 `server_now` 与每回合 `deadline_at` 为准，客户端仅做展示。
- **修改了 SQL 迁移文件**：Supabase 不会自动同步本仓库文件，需要在 SQL Editor 中重新执行对应脚本。