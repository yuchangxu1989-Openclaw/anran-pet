# 安燃：单一产品安装与连接约定

“安燃”是唯一产品插件。Kimi 中的安燃桌宠、运行器和其他 Agent 的连接器都由它管理；不要要求用户另装 MCP 插件、解压独立运行器 ZIP 或维护第二套产品。这里的安燃与 Kimi 官方自带桌宠不是同一实现。

用户说“安装安燃”“把安燃放到桌面”或“打开安燃”时，Kimi 优先使用插件市场；插件已安装则直接进入实例发现，无需仓库，也不要重复安装。GitHub 承担公开源程序、版本证据及市场不可用时的备用安装。

## Kimi 主流程

1. 已安装插件直接进入实例发现。未安装时优先走插件市场的官方安装入口；市场不可用且改用 GitHub 备用安装时，才在源目录运行 `skills/anran-pet/scripts/install_plugin.py --id anran-pet`，由官方接口安装并回读状态；不得直接写入受管插件目录。
2. 用官方 `Widget.list/read` 发现正式实例并读取 `pet.json`。唯一且身份匹配时运行 `stage --existing-root` 复用；确认没有才普通 `stage` 后调用一次 `Widget.installPet`。多个候选、身份不明或读取失败时停止。
3. 按技能说明完成 `finalize` 和哈希回读，不覆盖用户已有页面。官方接口不支持指定 Widget 更新原生素材时如实报告，不新建实例冒充更新。
4. 隔离测试只能运行 `stage --preview`，随后 `record-preview`；测试后精确删除登记的测试实例，回读不存在并 `confirm-cleanup`，最终 `pending` 不得有遗留。

## 连接其他 Agent

1. 从当前已加载技能的位置解析插件根，不写死开发机路径。运行 `install_anran.py connect --host workbuddy|vbuddy|qwen|doubao`，委托随插件分发的原生 `anran install`。
2. 原生入口先把运行器和资源安装到 `~/Library/Application Support/Anran/versions/<版本-哈希>/`，回读后切换 `current`；宿主配置只引用 `current/anran`。安装后不再依赖 Kimi 安装目录或源插件目录，上一代保留用于失败回滚。
3. 宿主保存并重连后，由原生 MCP 的 `RuntimeSupervisor` 自动复用或启动共享运行器，前台回读 `ready` 后即退出。不得用 Bash 后台任务卡片承载 `anran run --shared`，也不为常驻进程另建监工 Automation；健康检查用 `current/anran status --host <宿主>`，启动或连接失败直接报错。
4. WorkBuddy 可加 `--apply`，由同一原生入口只更新官方 `mcp.json` 中唯一的安燃项和官方用户设置里的安燃任务事件 hooks，保留其他连接器、hooks 与配置，并在重连后验收。vBuddy 可加 `--apply` 生成官方 Qoder 套件 ZIP，再由 Agent 引导用户经“技能 · 扩展 → 专家套件 → 添加 → 上传套件”安装，并配置官方连接器；只生成 ZIP 不算已注册。千问用 `--host qwen --apply` 生成含 `.mcp.json` 的官方专家套件 ZIP，用户只需上传并启用，不再粘贴 JSON 或配置连接器；桌面日志是唯一建卡来源，套件不携带 command Hooks。豆包由公开安装命令生成 `doubao.archivePath`，用户在最新版“设置 → 插件·技能·连接器 → 添加 → 上传插件”选择该 ZIP；已有 Anran Pet 先核版本与启用状态，不使用自定义连接器表单，不猜私有配置路径。豆包标题优先取当前会话唯一显式 main Agent；没有显式 main 时，只允许唯一可读取 assignment 的 Agent 受限回退，再从 assignment 最新需求与 trajectory 最新用户记录中按较新的文件写入选择。多 Agent 无显式 main、多个显式 main 或 assignment 缺失时不猜题，也不靠旧 trajectory 继承上一回合标题；输入框草稿和无会话 ID 的历史标题不参与。活跃任务独立轮询补更新，不等下一条生命周期日志。所有宿主标题都同时验收最终正确与首次正确耗时；真实格式变化必须与测试夹具逐字段对照并进入主解析器和参数化夹具，豆包必须有“无 Role assignment 在生命周期先到且无后续生命周期事件”的用例及多候选不猜题负例；真实宿主速度单独计时，不用离线结果替代。
5. Kimi 插件“更新”只更新 Kimi 自己的插件副本，不是 WorkBuddy 或其他宿主的前置步骤。所有宿主安装与升级都使用同一个原生入口。
6. 连接器是同一安燃产品的注册，不是第二个插件。配置重复、运行器缺失或保存失败时必须停止并报错。
7. 真实验收必须覆盖：对应 Agent 客户端开着时安燃常驻，任务结束或 stdio 断开不关闭；对应 Agent 退出后安燃关闭；右键可打开对应 Agent 或关闭桌宠；拖动后位置保持，不自动回中央；拖拽、追视、眼周渲染和任务片段气泡与 Kimi 体验一致。未实际观察的宿主和项目明确标为未验收。连接器绿色、识别到七个工具、宠物可见或离线调用都不等于真实任务气泡通过。vBuddy 固定“【M4安全】vivo企业专属模型”验收官方 Hooks；千问个人版验收只读桌面生命周期适配，不能再把 OpenCode 不执行 command Hooks 泛化为“千问没有任务事件入口”。公开安装指令只维护在 `public-install.json`，README 与官网由统一发布器同步，禁止单端修改。

## 异常与保护

只登记未安装、只安装未创建桌宠、只创建未发布页面、只生成连接配置未保存，都属于未完成。安装或配置写入失败时恢复旧配置与旧 `current`。需要重启或重新加载时如实报告，不擅自重启。不得修改 `.app`、ASAR、Framework、可执行文件、签名或权限。
