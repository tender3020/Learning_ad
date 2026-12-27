# 弈智 AI 学习成长系统

> 基于 DeepSeek 的自适应学习平台：自动判定学习类型，为每位学习者生成个性化大纲、每日内容与配图。

## 项目概览

弈智是一个全栈 AI 驱动的学习平台，通过 DeepSeek 大模型实现智能课程生成、流式授课、交互式答题和掌握度追踪。系统内置 **7 类学习引擎**，根据学习目标自动选择内容模板；支持万相 AI 插画与 Mermaid 图表混合配图、TTS 朗读、阅读模式与按天隔离的 AI 问答。

> **功能需求链路文档**：[docs/functional-requirements.md](docs/functional-requirements.md) — 按用户旅程与系统模块整理的完整实现链路（页面、API、数据流、配图与掌握度等）。
>
> **架构通读与评估**：[docs/architecture-review.md](docs/architecture-review.md) — UI、后端、数据库、性能与架构债的完整评估报告。

## 核心功能

| 模块 | 功能描述 |
|------|----------|
| **7 类学习引擎** | 自动判定抽象逻辑 / 操作逻辑 / 语言 / 网络关联 / 模型应用 / 感知表达 / 实践技艺，各有独立大纲与内容模板（`shared/typeEngine.ts`） |
| **Onboarding 引导** | 输入目标 → AI 类型判定 → 确认或改选类型 → 能力评估（L1–L5）→ 生成 N 天学习大纲 |
| **DeepSeek 流式授课** | SSE 实时生成 Markdown 学习内容，含公式（KaTeX）、代码、Mermaid 图表与 embedded quiz |
| **阅读模式** | 按 H2 章节卡片展示，支持目录、字号/行距/首行缩进调节、专注模式、阅读进度 |
| **智能配图** | 保存内容后异步生成 2–3 张/天：场景用阿里云万相；概念/流程图插入 ` ```mermaid ` 代码块由客户端渲染 |
| **TTS 朗读** | 火山引擎豆包语音，按句流水线播放当日学习内容 |
| **能力评估系统** | 5 级能力评测（L1–L5），影响内容生成难度 |
| **交互式答题** | 学习内容嵌入 `<!-- quiz -->` 选择题，答完即时反馈并计入掌握度 |
| **AI 问答辅导** | 按天隔离上下文，SSE 流式回答，结合当日全文 |
| **掌握度分析** | 四维加权算法实时计算知识点掌握程度 |
| **多计划管理** | 最多 7 个并行学习计划，支持切换 / 暂停 / 完成 |
| **学习历史** | 问答与答题记录回顾（`/progress?tab=records`） |
| **用户数据隔离** | localStorage 按用户 ID 隔离，切换账户不串数据 |
| **浏览器通知** | Settings 中可选开启学习提醒（需用户授权） |

### 7 类学习引擎

| 类型 | 英文名 | 适用场景 |
|------|--------|----------|
| 抽象逻辑型 | `abstract_logic` | 数学、物理、统计等需推导的理论 |
| 操作逻辑型 | `operation_logic` | 编程、软件、命令行等动手操作 |
| 语言学习型 | `language` | 英语、日语等自然语言 |
| 网络关联型 | `network_assoc` | 历史、法律、政治等叙事因果 |
| 模型应用型 | `model_apply` | 金融、经济、管理等模型套用 |
| 感知表达型 | `perception` | 绘画、摄影、写作等审美创作 |
| 实践技艺型 | `practical` | 烹饪、驾驶、急救等操作流程 |

### 网络关联型的 7 个子类

人物、事件、历史、地理、法律、政治、文学（`shared/genres.ts`）。带子类的计划按「一本书」来规划，分两步：

1. **全书规划**：按目标从该子类的几种推进方式里选一种（`shared/bookPlan.ts`），定下全书要回答的问题、贯穿线索、分部，以及每部必须讲到的内容。例如《红楼梦》按文本顺序，唐诗史按时间；民法按学科体系，租房纠纷按办事过程。
2. **列章节**：每章写明在主线上的位置、承接前面哪一章的什么、写法、内容范围和悬念，正文照着写。按时间推进的书会检查年份，倒退的章重写一次。

规划失败时改用 `shared/genres.ts` 里的固定分段。哲学、生物、医学等没有子类，使用通用写法。子类在创建计划时识别，用户可以改选。

### 操作逻辑型的 5 个子类

编程语言、项目实战、数据处理、软件操作、命令行与工具（`shared/tracks.ts`）。生成流程与网络关联型相同，都从 `shared/subtypes.ts` 取子类；学法按子类分开，编程语言练的是写出能运行的程序，项目实战练的是每天让项目多做成一件事：

1. **课程规划**：按目标选一种推进方式（`shared/bookPlan.ts` 的 `TRACK_ORDERS`），定下课程目标、贯穿主线、阶段和每阶段必须讲到的内容。例如「Python 入门」按语法依赖，「写一个记账程序」按功能逐步加，「SQL 入门」按数据处理流程。
2. **排每天的课**：每天写明结束时的成果、承接前面哪一天做出的什么、上课方式、今天做什么、留给明天的问题。今天用到的东西前面必须已经学过。
3. **正文**：像老师带着做，先动手再讲道理，每一步都能检查，最后有动手练习。

`book_frameworks` 表里也收录了每类 3 份优秀教程或课程的编排方式。规划失败时改用 `shared/tracks.ts` 里的固定分段；选「通用」时仍用原来的写法。

### 抽象逻辑型的 4 个子类

数学、理论物理、概率统计、逻辑与算法理论（`shared/fields.ts`）。生成流程仍走同一套子类入口，学法按学科分开：数学靠定义和证明，物理靠模型和带单位的计算，统计靠前提和可核对的数据，逻辑靠规则、反例和证明：

1. **课程规划**：按目标选一种推进方式（`shared/bookPlan.ts` 的 `FIELD_ORDERS`），定下学完能推导和解决什么、贯穿主线、阶段和每阶段必须讲到的内容。例如「微积分入门」按概念依赖，「怎样判断级数收敛」按要解决的问题，「实分析入门」按定理的证明链条。
2. **排每天的课**：每天写明结束时能说清或推出什么、承接前面哪一天讲过的什么、讲法、今天讲什么、留给明天的问题。今天用到的定义和定理前面必须已经讲过。
3. **正文**：先给例子再给定义，证明写全步骤和依据，条件去掉后能举反例就举。公式用 KaTeX；函数图像用 Mermaid 的 `xychart-beta`，推导关系用流程图。几何、受力这类示意图可以带必要的符号和短标签。

规划失败时改用 `shared/fields.ts` 里的固定分段；选「通用」时仍用原来的写法。

`book_frameworks` 表收录各子类代表书的编排框架：`structure`（全书怎样搭）拼进大纲 prompt，`craft`（一章怎样写）拼进正文 prompt，每类最多取 6 本。加一本书只需插入一行，60 秒内生效；把 `is_active` 改成 `false` 可以停用。

```sql
INSERT INTO book_frameworks (genre, title, author, kind, pattern, structure, craft)
VALUES ('person', '书名', '作者', 'trade', 'chronological', '全书怎样安排', '一章怎样写');

-- 统计每类书的编排方式
SELECT genre, pattern, COUNT(*) FROM book_frameworks GROUP BY genre, pattern;
```

### Markdown 增强

- **Mermaid**：在代码块中使用 ` ```mermaid ` 标记，支持 flowchart、graph、sequenceDiagram 等，自动适配暗色主题
- **KaTeX**：行内 `$...$` 与块级 `$$...$$` 数学公式
- **配图意图标记**（内容生成时预埋）：`<!-- illustration: {"anchor":"...","intent":"...","medium":"wanxiang\|mermaid"} -->`

## 技术架构

### 开发态请求流

```mermaid
flowchart LR
  Browser --> ViteDev[Vite_port_3000]
  ViteDev -->|"/api/*"| Hono[api_boot_ts]
  ViteDev -->|"/uploads/*"| Static[data_uploads]
  Hono --> tRPC[tRPC_routers]
  Hono --> Stream["/api/ai/stream"]
  Hono --> TTS["/api/tts/speak"]
  Stream --> DeepSeek[DeepSeek_API]
```

开发模式下，Vite 与 Hono 通过 `@hono/vite-dev-server` 一体运行：前端页面与 `/api/*`、`/uploads/*` 均走 **同一端口 3000**。

### 前端

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19.2 | UI 框架 |
| React Router | 7.6 | 路由 |
| TypeScript | 5.9 | 类型安全 |
| Vite | 7.2 | 构建与 dev server |
| Tailwind CSS + shadcn/ui | - | 样式与组件 |
| Framer Motion | 12.40 | 动画 |
| Three.js (@react-three/fiber) | 9.6 | 3D 背景 |
| React Markdown + KaTeX + Mermaid | - | 内容渲染 |
| TanStack Query + tRPC Client | 11.8 | 数据获取 |
| Zustand | 5.0 | 状态管理 |
| Recharts | 2.15 | 图表 |

### 后端

| 技术 | 版本 | 用途 |
|------|------|------|
| Hono | 4.8 | HTTP 框架 |
| tRPC Server | 11.8 | 类型安全 API |
| Drizzle ORM + MySQL2 | - | 数据库 |
| DeepSeek API | - | 文本生成（大纲、内容、评估、问答、配图 prompt） |
| 阿里云百炼万相 | - | 场景插画（可选） |
| 火山引擎 TTS | - | 语音朗读（可选） |
| qwen-vl | - | 配图视觉校验（可选，可关闭） |
| JWT (jose) | - | 身份认证 |

### 共享层

| 路径 | 用途 |
|------|------|
| `shared/typeEngine.ts` | 7 类学习类型定义、类型判定结果解析、配图 prompt |
| `db/seed-prompts.ts` / `db/seed-content-phases.ts` | 判定、评估、大纲、正文的 prompt 源文件，用 `npx tsx db/seed-prompts.ts` 写入数据库 |
| `shared/bookPlan.ts` | 各子类的推进方式、全书或课程结构和年份顺序检查 |
| `shared/tracks.ts` / `shared/fields.ts` / `shared/subtypes.ts` | 操作逻辑型、抽象逻辑型子类的固定分段和讲法；三类子类的统一入口 |
| `db/seed-track-prompts.ts` / `db/seed-field-prompts.ts` | 操作逻辑型、抽象逻辑型子类的课程规划、大纲和正文 prompt |
| `shared/genres.ts` | 网络关联型子类的固定分段（规划失败时用）和章节写法 |
| `db/seed-genre-prompts.ts` / `db/seed-book-frameworks.ts` | 子类的全书规划、大纲、正文 prompt 和书籍框架，由 `db/seed-prompts.ts` 一并写入 |
| `shared/markdownSections.ts` | Markdown H2 章节切分（前后端共用） |
| `contracts/` | 共享类型与错误码 |

## 数据库 Schema

### 核心表

- `users` / `verification_codes` — 手机号登录与验证码
- `learning_plans` — 学习计划（含 `learningType`、子类 `genre`（三类共用）、全书或课程结构 `bookPlan`、`currentDay`、状态）
- `learning_outline` — 每日大纲（标题、目标、关键词；带子类的计划另有主线位置、承接、写法、内容范围、悬念）
- `learning_contents` — 每日 Markdown 内容

### 学习追踪表

- `study_sessions` — 学习时长
- `quiz_results` — 答题记录（含 attempt 权重）
- `qa_history` — 问答历史（按 plan + day 隔离）
- `mastery_scores` — 掌握度评分

### 评估与任务

- `assessments` / `assessment_answers` — 能力评估
- `generation_tasks` — AI 生成任务状态

## 掌握度分析算法

四维加权模型（实现于 `api/services/masteryService.ts`）：

```
MasteryScore = min(100, round(
  StudyTimeScore   × 0.25 +   -- 学习时长 (25%)
  QAScore          × 0.20 +   -- 问答互动 (20%)
  QuizScore        × 0.40 +   -- 练习正确率 (40%)
  FrequencyScore   × 0.15     -- 学习频率 (15%)
))
```

| 维度 | 计算方式 |
|------|----------|
| 学习时长 | `studyMinutes / targetMinutes × 100`，上限 100 |
| 问答互动 | `questionsAsked × 20 + correctAnswers × 10`，上限 100 |
| 练习正确率 | 加权正确率（见下表），上限 100 |
| 学习频率 | `consecutiveDays × 14.3`，7 天连续 = 100；按计划统计学习、问答、答题的日期 |

### 答题权重衰减

次数按题目计算，同一课的不同题目互不影响。

| 答题次数 | 权重 |
|----------|------|
| 第 1 次 | 1.0 |
| 第 2 次 | 0.7 |
| 第 3 次 | 0.5 |
| 第 4 次+ | 0.3 |

## 能力评估等级

| 等级 | 说明 |
|------|------|
| L1 | 零基础，从最基础概念讲起 |
| L2 | 入门，简要回顾基础 |
| L3 | 中级，进阶内容 + 实战 |
| L4 | 进阶，深入高级主题 |
| L5 | 高级，专家级内容 |

## 多计划管理

- 最多 **7 个** `active` 计划（`shared/plans.ts`，服务端 `createPlan` 校验）；`completed` 不计入上限
- 进度 `currentDay` 只前进不回退，且最多比已生成的课程数多一天
- 支持 `paused` 暂停与恢复
- localStorage 键名：`yizhi_learning_state_${userId}`，登出 / 切换用户时自动隔离

## 交互式答题格式

AI 生成内容时，练习题使用 HTML 注释嵌入：

```markdown
<!-- quiz
question: 以下哪个是 React 的核心特性？
A: 双向数据绑定
B: 虚拟 DOM
C: 依赖注入
D: 模板引擎
correct: B
explanation: React 使用虚拟 DOM 来提高渲染性能。
-->
```

前端 `QuizRenderer` 解析并渲染为交互卡片，结果写入 `quiz_results` 并触发掌握度重算。

## 智能配图管线

内容保存（`saveLesson`）后，后台异步执行 `runIllustrationJob`：

```
Markdown 全文
  → 解析 <!-- illustration --> 标记（优先）或按 H2 分段
  → DeepSeek 提取 sceneBrief（主体、场景、uniqueIdentifiers）
  → 分流：wanxiang（场景插画）/ mermaid（概念流程图）
  → 万相 2K + thinking_mode；mermaid 经 sanitize 后以 ```mermaid 代码块插入正文
  → 可选 qwen-vl 视觉校验 + 一次 retry（仅万相）
  → 按 anchorText 插入 markdown
  → 万相图存储于 data/uploads/content-images/；Mermaid 由前端 MermaidDiagram 渲染
```

- 每日 **2–3 张**（万相 + 内嵌 Mermaid 合计），不配置 `DASHSCOPE_API_KEY` 时跳过万相，Mermaid 仍可插入

## 快速开始

### 环境要求

- Node.js 20+
- MySQL 8.0+
- DeepSeek API Key（必填）

### 安装与配置

```bash
npm install
cp .env.example .env   # Windows: copy .env.example .env
# 编辑 .env，至少填写 DATABASE_URL、DEEPSEEK_API_KEY、JWT_SECRET
npm run db:migrate     # 仅限全新的空库；已有数据的库见下方「数据库变更」
npx tsx db/seed-prompts.ts   # 写入 prompt；改动 prompt 源文件后也要重跑，会覆盖库里手工改过的内容
npm run dev            # http://localhost:3000
```

### 数据库变更

- **全新空库**：`npm run db:migrate`，按 `db/migrations/` 依次建表。
- **已有数据的库**（之前用 `db:push` 建的）：不要跑 `db:migrate`，基线迁移会因为表已存在而失败；继续用 `npm run db:push`，执行前先备份并核对它打印的变更。
- **改了 `db/schema.ts`**：运行 `npm run db:generate`，把生成的 SQL 和 `meta/` 一起提交。

> **注意**：开发必须运行 `npm run dev`，访问 **http://localhost:3000**（非 5173）。Vite 与 Hono API 在同一进程。

### 开发模式登录

手机号验证码在开发环境固定为 **123456**（见 `api/phone-auth-router.ts`）。

### 环境变量

| 分组 | 必填 | 说明 |
|------|------|------|
| `DATABASE_URL` | 是 | MySQL 连接串 |
| `DEEPSEEK_API_KEY` | 是 | 大纲、内容、评估、问答、配图 prompt |
| `DEEPSEEK_API_BASE` / `DEEPSEEK_MODEL` | 否 | 默认 `https://api.deepseek.com`、`deepseek-chat` |
| `JWT_SECRET` | 是 | JWT 签名 |
| `VOLCENGINE_TTS_*` | 否 | 未配置则 TTS 不可用 |
| `DASHSCOPE_API_KEY` | 否 | 未配置则跳过万相插画 |
| `DASHSCOPE_IMAGE_MODEL` | 否 | 默认 `wan2.7-image` |
| `DASHSCOPE_IMAGE_SIZE` | 否 | 默认 `2K` |
| `DASHSCOPE_VISION_MODEL` | 否 | 配图校验，默认 `qwen-vl-plus` |
| `IMAGE_VALIDATION_ENABLED` | 否 | 默认 `true`，设 `false` 可降 API 成本 |

完整示例见 [`.env.example`](.env.example)。

### 生产部署

```bash
npm run build
npm start              # NODE_ENV=production，默认 PORT=3000
```

**切勿在生产环境长期运行 `npm run dev`。** 开发模式会启用 Vite HMR，对外暴露时任意无效路径（如扫描器探测的 `/.aws/config`）都可能触发读盘错误 overlay。生产进程应为 `node dist/boot.js`，可用以下命令确认：

```bash
# Linux：应看到 node dist/boot.js，不应有 vite 进程
ps aux | grep -E 'node dist/boot|vite'
```

若当前误用 dev 模式对外，改为 `npm run build && npm start` 后重启服务即可消除此类 overlay。

### Android App（Capacitor 套壳）

将现有网站打包为安卓 APK（WebView 打开你的服务器 IP/域名）。详见 [`mobile/README.md`](mobile/README.md)。

```bash
cp .env.capacitor.example .env.capacitor   # 填写 CAPACITOR_SERVER_URL
npm run cap:sync
npm run cap:open                           # Android Studio 打包 APK
```

### 代码检查

```bash
npm run check          # TypeScript
npm run lint           # ESLint
npm run format         # Prettier
npm run test           # Vitest
```

## 页面路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/login` | Login | 手机号登录 |
| `/onboarding` | Onboarding | 新建计划（类型判定 + 评估 + 大纲） |
| `/today` | Study | 每日学习、问答、配图、TTS（`/`、`/study` 会跳转到这里） |
| `/plans` | Dashboard | 计划看板与进度 |
| `/progress` | Progress | 掌握度分析与问答记录（`/mastery`、`/history` 会跳转到这里） |
| `/settings` | Settings | 用户设置与通知 |

## 核心流程

### 1. 计划创建

```
用户输入学习目标（Onboarding）
  → detectLearningType（DeepSeek）
  → 能力评估 quiz
  → generateOutline → 用户确认
  → createPlan → saveOutline
  → 跳转 Dashboard
```

### 2. 每日内容生成

```
Study 页点击生成
  → POST /api/ai/stream（DeepSeek SSE，typeEngine 系统 prompt）
  → 流式展示 Markdown
  → 服务端读完上游后 saveLesson 写入 learning_contents（浏览器断开也会保存）
  → 后台 runIllustrationJob 生成配图
  → 前端轮询 getContent 刷新
```

### 3. 掌握度更新

```
学习 / 答题 / 提问
  → 写入 study_sessions / quiz_results / qa_history
  → computeMasteryScore 重算
  → 更新 mastery_scores
  → Dashboard / Progress 展示
```

## 项目结构

```
.
├── api/
│   ├── boot.ts                 # Hono 入口：tRPC、/api/ai/stream、TTS、/uploads
│   ├── router.ts               # tRPC 路由聚合
│   ├── *-router.ts             # 业务路由（learning、content、qa、mastery…）
│   ├── services/
│   │   ├── aiService.ts        # DeepSeek 调用（大纲、流式内容、评估）
│   │   ├── contentService.ts   # 课程保存、生成占用、配图任务
│   │   ├── contentImageService.ts  # 配图提取与生成
│   │   ├── qaService.ts        # 问答上下文与保存
│   │   └── masteryService.ts   # 掌握度算法
│   └── lib/
│       ├── deepseek.ts         # DeepSeek HTTP 客户端
│       ├── wanxiang-image.ts   # 万相文生图
│       ├── mermaid-sanitize.ts # Mermaid 语法修复与校验
│       ├── volcengine-tts.ts   # TTS
│       └── env.ts              # 环境变量
├── shared/
│   ├── typeEngine.ts           # 7 类学习引擎与 prompt
│   └── markdownSections.ts     # H2 章节切分
├── db/
│   ├── schema.ts               # Drizzle schema
│   └── migrations/
├── src/
│   ├── pages/                  # Login, Onboarding, Dashboard, Study, …
│   ├── components/
│   │   ├── reading/            # 阅读模式（SectionCard、TOC、Toolbar）
│   │   ├── markdown/           # MarkdownRenderer、MermaidDiagram
│   │   ├── quiz/               # QuizRenderer、QuizCard
│   │   ├── layout/             # AppLayout
│   │   └── ui/                 # shadcn/ui 组件
│   ├── services/
│   │   ├── aiService.ts        # 客户端 fetch 封装（stream、tRPC 代理）
│   │   └── ttsService.ts
│   ├── stores/useLearningStore.ts
│   └── providers/trpc.tsx
├── data/uploads/               # 配图静态资源（gitignore）
├── contracts/
├── .env.example
├── vite.config.ts
└── README.md
```

## 响应式设计

- **桌面端（≥ 768px）**：Study 页左侧大纲 + 主内容区 + 可选 QA 面板
- **移动端（< 768px）**：底部大纲抽屉、紧凑顶栏、Tab 导航

## 安全特性

- JWT Bearer 认证（`/api/ai/stream` 等需登录）
- Drizzle ORM 参数化查询
- 敏感配置通过 `.env` 管理，勿提交密钥

## 常见问题

### Q: 生成内容报「Failed to fetch」或「无法连接服务器」？

确认已在项目目录运行 `npm run dev`，并访问 **http://localhost:3000**。若 dev 未启动，浏览器无法连接 `/api/ai/stream`。

### Q: 配图不显示？

1. 检查 `.env` 中 `DASHSCOPE_API_KEY` 是否配置（万相插画需要）
2. 保存内容后等待后台生成（约 1–3 分钟）
3. 确认图片在项目根目录的 `data/uploads/` 下，且运行服务的用户对该目录有写权限
4. 抽象/操作类内容可能使用 Mermaid 图表，存于 `/uploads/content-diagrams/`

### Q: 如何降低配图 API 成本？

在 `.env` 设置 `IMAGE_VALIDATION_ENABLED=false`，关闭 qwen-vl 视觉校验；或使用 `DASHSCOPE_IMAGE_MODEL=wan2.7-image` 标准版。

### Q: TTS 不可用？

配置 `VOLCENGINE_TTS_API_KEY` 等变量，见 `.env.example`。

### Q: 如何更换 LLM？

修改服务端 [`api/lib/deepseek.ts`](api/lib/deepseek.ts) 与 [`api/services/aiService.ts`](api/services/aiService.ts)。客户端 [`src/services/aiService.ts`](src/services/aiService.ts) 仅负责 fetch 转发。

### Q: 如何重置本地学习状态？

删除 localStorage 中 `yizhi_learning_state_${userId}` 与 `yizhi_token`（需重新登录）。

## 开发规范

- 遵循 ESLint / Prettier 配置
- 提交前运行 `npm run check` 与 `npm run lint`；PR 会在 GitHub Actions 里跑类型检查、lint、迁移、测试和构建
- TypeScript 严格模式，避免 `any`

## 贡献指南

1. Fork 本仓库
2. 创建特性分支（`git checkout -b feature/xxx`）
3. 提交更改并推送
4. 开启 Pull Request

## 许可证

MIT

---

**最后更新**：2026 年 6 月
