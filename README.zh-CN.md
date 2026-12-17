# ai-review

[English](README.md) · **简体中文**

一个[智能体技能](skills/ai-review/SKILL.md)涵盖本地多视角审查、根因修复和 GitHub 拉取请求跟进。可审查代码、规格、策划文档和资产。报告问题要能指出可达的触发路径与实际后果，或与明确要求的冲突。完成核查后允许零发现。

## 安装

克隆本仓库，运行 Shell 或 PowerShell 安装脚本即可离线安装。编排器、命令行执行器和 [PR 状态查询脚本](skills/ai-review/scripts/pr-state.mjs) 使用 Node.js 20 或更新版本，无需安装 npm 包。跟进 GitHub 拉取请求还需要 Git 和已登录的 [GitHub CLI](https://cli.github.com/)。

```sh
git clone https://github.com/zhing2006/ai-review.git
cd ai-review
./install.sh --tool all --scope project --project-dir /path/to/project
./install.sh --tool codex,pi,agents --scope user
```

```powershell
git clone https://github.com/zhing2006/ai-review.git
Set-Location ai-review
.\install.ps1 -Tool all -Scope project -ProjectDir 'C:\work\project'
.\install.ps1 -Tool claude,agy -Scope user
```

| 参数 | 含义 |
| --- | --- |
| `--tool` / `-Tool` | 必填。可选 `claude`、`codex`、`agy`、`pi`、`agents` 或 `all`。多个工具可用逗号分隔，也可重复传参。`claude-code` 与 `.agents` 是对应工具的别名。 |
| `--scope` / `-Scope` | 必填。项目级用 `project` 或 `local`，用户级用 `user` 或 `global`。 |
| `--project-dir` / `-ProjectDir` | 已存在的项目根目录，默认为调用脚本时的当前目录。 |
| `--user-dir` / `-UserDir` | 用户级安装的根目录，默认使用系统用户主目录。可指定临时目录测试安装。 |
| `--dry-run` / `-DryRun` | 预览目标位置和操作，不写文件。 |
| `--replace` / `-Replace` | 允许替换内容不同的已安装技能。使用前请检查本地改动。 |

每个选中的目标目录都会收到完整技能。识别同一目录的工具共享一份文件，重复安装相同版本不会改写文件。更新时拉取本仓库，检查差异后使用相同参数并加上 `--replace`。卸载时删除对应位置的 `ai-review` 文件夹，删除共享副本会影响读取它的所有工具。

### 各工具的技能目录

表中列出技能的父目录，安装后的入口为该目录下的 `ai-review/SKILL.md`。`agents` 代表明确选择通用共享目录。

| 工具 | 项目级目录 | 用户级目录 | 官方说明 |
| --- | --- | --- | --- |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` | [Claude Code 技能](https://code.claude.com/docs/en/skills#where-skills-live) |
| OpenAI Codex | `.agents/skills/` | `~/.agents/skills/` | [Codex 技能发现](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) |
| Google Antigravity CLI（`agy`） | `.agents/skills/` | `~/.gemini/config/skills/` | [Antigravity 技能目录](https://antigravity.google/docs/skills/#cli-skill-locations) |
| Pi 编程智能体 | `.agents/skills/` | `~/.agents/skills/` | [Pi 技能](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) |
| 通用 `agents` | `.agents/skills/` | `~/.agents/skills/` | [智能体技能包格式](https://agentskills.io/specification) |

用户级 `agy` 安装使用其命令行工具和应用共同支持的官方目录。安装过程无需修改清单或创建符号链接。Pi 需要信任项目才能加载项目级技能。安装后可重新加载技能或开启新会话。

## 使用

可以直接描述任务，也可以显式调用技能。Claude Code 和 AGY 使用 `/ai-review`，Codex 可用 `$ai-review`，Pi 可用 `/skill:ai-review`。

- “对照验收要求审查暂存的改动，只报告能证实的问题。”
- “查明为什么重试会丢失上次有效配置，从根因修复，并验证新旧输入。”
- “跟进 GitHub PR #42，处理成立的意见，盯到 CI 完成，告诉我什么时候可以合并。”
- “用对抗视角审查这个策划案，列出会影响用户决策或下游制作的问题。”

本地审查默认使用 `lite`，由一名独立审查员同时核对需求意图和首要专业视角。如果当前 Agent 只负责审查、没有参与开发，就由它直接审查，不另开 Agent。需要更多视角独立审查时，可指定 `standard` 或 `adversarial`。

需要另派审查员时，本地审查按以下顺序选择首个可用的后端：

1. [Cindy 协同](skills/ai-review/references/orchestration/executor-cindy.md)为本次审查创建审查员，重试与确认轮可复用。选型覆盖已连接位置和可用插件引擎，优先选择不同家族的旗舰，再尝试其他不同家族模型，最后才用实现者的原模型。同家族回退会记入报告。
2. [Orca 多窗口](skills/ai-review/references/orchestration/executor-orca.md)向审查窗格派发任务，核对任务和派发回执。
3. [通用子智能体](skills/ai-review/references/orchestration/executor-subagent.md)通过宿主接口启动独立的 SubAgent。

[编排器](skills/ai-review/references/orchestration/orchestrator.md)记录绑定版本的任务、重试、决议和确认轮。[执行器](skills/ai-review/references/orchestration/executor.md)生成宿主任务提示词，或调用已获授权的命令行审查者。PR 跟进可在授权范围内修复、回复、解决讨论、同步目标分支并监控 CI。提交批准或执行合并需要单独授权。

[MIT 许可证](LICENSE)。
