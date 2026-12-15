# 面向 Agent 的改造评估 & TypeScript 重构路线

> 评估对象：`JSREI/js-cookie-monitor-debugger-hook`（基线 `4f654dd`，v0.11）
> 评估日期：2026-12-15
> 方法：源码审查 + 无头 Chromium 130 运行时实测（`Page.addScriptToEvaluateOnNewDocument` 按 `document-start` 注入 `dist/index.js`）

---

## 0. 一句话结论

这个项目**已经是 TypeScript 工程**（`tsc --noEmit` 与 `webpack` 本次均通过），不是“需要从 JS 迁移到 TS”；
真正要做的两件事是：

1. **加一层面向 Agent 的契约**（结构化事件、可编程规则、状态诊断），而不是重写 hook；
2. **吃完 TS 的红利**（当前 `noImplicitAny: false`，`any` 与 `@ts-ignore` 恰好集中在最危险的 hook 路径）。

| 维度 | 现状 | 说明 |
|---|---|---|
| TS 工程完成度 | ~70% | 工程骨架齐全，类型约束被开关抵消，无测试/lint |
| Agent 就绪度 | ~15% | 运行时无任何可调用接口，只有 console 文本 |
| 改造性质 | 加层 + 局部改写 | hook 与解析逻辑可保留 |

---

## 1. 运行时实测（关键证据）

在无头 Chromium 中注入当前构建产物，打开本地 HTTP 页面，页面执行 add / update / delete 各一次、读取一次，并再定义自己的 `document.cookie` 访问器：

```
__cookieHookAPI = undefined；$cookie = undefined
结构化接口探测（getEvents/addRule/stats/diagnostics/...）= 全部 undefined
读取 document.cookie 前后 console 事件数 7 → 7   ← read 事件根本没发
可观察到的只有 7 条彩色 console 日志
页面自定义 setter 仍工作：afterDefineSet = 1   ← 兼容性这一项是好的
```

结论：Agent 在浏览器里目前只能拿到带 `%c` 占位符的字符串，没有事件对象、ID、过滤、规则管理、暂停/恢复。

附加发现：`data:` URL 下 `document.cookie` 直接抛 `SecurityError: Cookies are disabled inside 'data:' URLs`，
hook 代码依赖 `document.cookie`，因此工具在 `data:` 页面里是坏的，且是静默失败——应成为可诊断状态。

---

## 2. 现状问题清单

### 工程与类型

| 问题 | 证据 | 影响 |
|---|---|---|
| 配置是模块级常量 | `cookie-monitor/config.ts:5,10,16,19` | 规则/事件开关/忽略未变化/字体大小加载时固化，运行期无法修改 |
| `noImplicitAny: false` | `tsconfig.json` | `strict: true` 被抵消，隐式 any 大量存在 |
| `@ts-ignore` 掩盖缺陷 | `hooks/*.ts`、`events/*.ts` 共 10 处 | `parser.ts:14` 的“短路操作”会让空串进入解码路径，是被注释掉的 bug |
| UI 大比例占位 | `modal.ts:165,297,306,408` | 保存设置、编辑/删除/新增规则都是 TODO 或 `alert("演示版本")` |
| 无测试与 lint | 仅有 `test-ui.html`、`test_cookie/*.html` | 重构无回归保护 |
| 双构建路径 | `build.sh` vs `webpack*.js` | 缺少单一验收命令 |

### 设计层面（“面向人”的痕迹）

- 唯一输出通道是彩色 `console.log`；
- 规则要改源码常量后重新打包；
- 断点依赖 `debugger` 语句（无头环境下没有可用信号）；
- `onReadCookie` 是空函数，read 事件从未接线；
- `ui/menu/register.ts:35` 把调试开关写进 localStorage，但没有任何读取方。

---

## 3. 面向 Agent 的六条原则

1. **结构化优先**：事件对象可 `JSON.stringify`，含 event/name/value/oldValue/raw/时间戳/站点/代码位置；彩色日志保留为人类输出。
2. **一切可编程**：规则 CRUD、事件开关、暂停/恢复、清空、导出都走 API，运行期生效并持久化。
3. **断点语义重做**：`debugger` → `pauseOnMatch`（记录命中，可选挂起，并告知 Agent “暂停了、原因是什么”）；默认 capture，遵循 hook 只读。
4. **单一契约、多宿主**：页面全局 API（`__cookieHookAPI` / `$ck`）、零依赖 CDP CLI、未来 MCP 共用一套方法定义。
5. **失败不抛异常**：返回值必须可序列化，失败返回 `false/null/[]`；hook 内代码走 `guard()`。
6. **Self-documenting**：提供 `skills/js-cookie-hook/SKILL.md`，让 Agent 开场即会用。

---

## 4. 目标架构

沿用同组织 `websocket-hook` 已验证的单向分层（每个仓库约定一致，维护成本最低）：

```
adapters → agent → services → capture → domain → shared
```

| 层 | 现有代码映射 | 新增/改写 |
|---|---|---|
| `shared` | `utils/`、`logger/` | `guard()`、`Result`、`scope.ts`（unsafeWindow 暴露） |
| `domain` | `models/`、`events/parser.ts` | 事件模型、规则模型（纯数据） |
| `capture` | `hooks/` | 事件总线，把 `@ts-ignore` 换真实类型，接上 read getter |
| `services` | `rules/`、`cookie-monitor/config.ts` | 录制（有上限环形缓冲 + dropped）、规则引擎、持久化 |
| `agent` | 无 | `AgentApi` 契约 + 挂载 + 诊断 |
| `adapters` | `ui/` | UI 接真实服务；新增 `agent/cli/ck-agent.mjs` |

`src/index.ts` 只做装配。架构检查脚本直接搬 `websocket-hook/test/architecture/layers.mjs`（R1–R9）。

---

## 5. Agent API 草案（先定契约，再写实现）

| 方法 | 返回 | 用途 |
|---|---|---|
| `getEvents(filter)` | 事件数组 | 按 name/event/since/url/limit 过滤，主查询入口 |
| `getEvent(id)` | 事件或 null | 单条详情，含原始 set-cookie 与代码位置 |
| `stats()` | `{events, dropped, rules, paused}` | 判断漏采/缓冲溢出 |
| `diagnostics()` | 可诊断状态 | 是否 data:/file:、hook 是否装上、GM 能力 |
| `getRules()/addRule()/removeRule()` | 规则与结果 | 运行期管理断点 |
| `setPaused(bool)/clear()` | bool / 条数 | 控制录制 |
| `getCookieSnapshot()` | `{name: value}` | 当前 cookie 全貌 |
| `explainCookie(name)` | 来源摘要 | 第一次出现时的调用栈归类，给出“疑似由哪个脚本生成” |
| `exportJson(filter)` | JSON 字符串 | 供宿主落盘或 AI 分析 |

```js
// 典型 Agent 用法
const api = window.$ck;
api.clear();
api.addRule({ events: "add|update", name: /token|cid|sign/, pause: false });
// ……页面跑一会儿……
api.getEvents({ event: "update", limit: 20 });
api.explainCookie("token");
```

---

## 6. 分阶段实施（估算）

| 阶段 | 内容 | 工期 | 验收 |
|---|---|---|---|
| **P0** 工程验收与类型收紧 | 开 `noImplicitAny`；清 `any`/`@ts-ignore`（顺手修 `parser.ts:14`）；`npm run verify = tsc && lint && test:unit && build` | 0.5–1 天 | `verify` 通过 |
| **P1** 分层与包边界 | 六层 + `public.ts` + `test:architecture/layers.mjs` | 1–2 天 | 架构检查 0 违规，hook 行为不变 |
| **P2** 可编程状态与录制 | `ConfigStore`、`RuleEngine`、`Recording`（环形缓冲 + dropped）；接上 read getter | 2–3 天 | 单测覆盖 add/update/delete/read；规则可运行期增删 |
| **P3** Agent API 与诊断 | `AgentApi` + 依赖注入 + 挂载 `__cookieHookAPI/$ck` + 沙箱处理 | 1–2 天 | 无头 Chromium 中 `$ck.getEvents` 可查到真实事件 |
| **P4** 持久化 | GM 优先，降级 localStorage，再降级内存 | 0.5–1 天 | 刷新后规则仍在；`diagnostics()` 标注降级 |
| **P5** 宿主 UI 与 CLI | modal 接真实服务；`agent/cli/ck-agent.mjs`（stdin 逐行、单行 JSON、`{"ready":true}`） | 2–3 天 | `printf 'stats\nevents --limit 5\nquit\n' \| node …` 每行一条 JSON |
| **P6** Skill 与文档 | `skills/js-cookie-hook/SKILL.md` + README “Agent 用法” | 0.5 天 | 新会话仅凭 Skill 能完成一次抓取+定位 |

**顺序理由**：P0/P1 不需要浏览器即可验证，先把“可验证”建立起来；P5 最后做，UI/CLI 只是适配器。

---

## 7. 三个需要提前决定的问题

1. **安全边界**：hook 默认只读；Agent API 不做 cookie 注入，只改记录规则。若确需写入，单列实验性开关并默认关闭。
2. **断点口径**：`debugger` 在无头环境不产生信号。要么改 `pauseOnMatch` + 事件标记，要么明确文档化“只在交互式 DevTools 生效”，并让 `diagnostics()` 说明当前属于哪种。
3. **是否沿用 websocket-hook 的不变量**：建议直接沿用（返回值可序列化、失败不抛异常、hook 内 guard、单文件 ≤400 行），两仓约定一致。

---

## 8. 最小可验证的第一步

在 `capture/` 里把事件收口成数组，并暴露一个 `window.$ck.getEvents()`。
这一小步就能让 P3 的验收脚本跑通，把 Agent 从“读日志”提升到“查数据”，是后续所有能力的地基。
