# RDK Hardware for DeepSeek Harness

Connect RDK boards over SSH or serial, inspect CPU and BPU metrics, transfer development files and run the first object detection example. The package embeds the local Node.js hardware server and connects separately to the public read-only RDK knowledge service. No board or camera is required to validate the package.

适用于 Node.js 22+，内置 [rdk-hardware-mcp](https://github.com/xuguosheng110/rdk-hardware-mcp/tree/b50df81ab00a0f0c48e4a831a2953c4876e7afc2) 的 ESM 单文件。硬件服务 rdk-hardware 使用 stdio 提供 11 个工具。rdk-knowledge 通过免密只读 Streamable HTTP 连接 https://rdk.d-robotics.cc/mcp ，基线 v0.4.1，提供 7 个工具。

## 本地连接

macOS 和 Linux 串口需要 python3，同一文件描述符完成配置与采集。默认只读。仅确认控制台空闲且不在密码或引导界面时，省略 command 并传 wake:true 发送单个回车。检查 login_prompt 和 password_prompt。USB 的 ERR_USB_SUBNET_MISMATCH 仅指 IPv4，优先检查 IPv6 probes 并保留作用域。配置建议不会自动执行。

## 安装与配置

本包使用 Cordis 的 dsh.bundle.patch 插入 dsh-plugin-rdk。先确认需要的是桌面环境还是 CLI Web Profile。二者的配置、插件和依赖可能相互隔离。在本地仓库执行 `npm pack`，再由用户在目标目录运行以下 dsh plugin add 操作。当前 CLI 要求 --profile 在 add 之前。

```sh
dsh plugin --profile web add ./dsh-plugin-rdk-1.0.0.tgz
```

仅验证时可选一个全新的独立名称，先执行 `dsh --profile rdk-verify --from-default-profile headless --dump-config`。此命令会覆盖同名配置，仅可用于尚不存在的名称。随后执行 `dsh plugin --profile rdk-verify add "$PWD"` 与 `dsh --profile rdk-verify --dump-config` 确认 bundle 和最终挂载。直接安装目录会产生链接，保留源目录。

桌面端需在对应插件管理器选取同一包。检查 Profile 的 bundle 列表已引用该包，检查宿主提供了 package.json 中的四个对等依赖。更新后按宿主提示重开会话，必要时经用户同意重启对应实例，不要把桌面和 CLI 配置互相覆盖。

### 工具与配置

注册原名的 11 个硬件工具，首个本地调用才启动 stdio 子进程。四步系统提示由 systemPrompt.section 注入，销毁时使用 dispose 事件和 Cordis effect 双重回收。知识工具为 rdk_kb_get_status、rdk_kb_list_manuals、rdk_kb_list_toc、rdk_kb_search_docs、rdk_kb_get_page、rdk_kb_search_skills、rdk_kb_get_skill。knowledgeUrl 默认为下述官方 HTTPS 地址，只使用可信无凭据的终端。commandTimeoutMs 默认 90000，超时后先核查操作状态。allowFlash 默认 false，拒绝所有刷写调用。即使由用户显式启用，核心仍要求同进程的两阶段确认。禁止自动复用令牌。

普通 npm test 用测试加载器代替宿主包，加载真实入口，调用真实核心与知识服务。另在隔离项目提供四个真实依赖及 yaml 后，运行 `RDK_REAL_DSH=1 npm test`。此模式使用真实 Cordis Context、Schemastery、defineTool 和 YAML 解析，工具注册与提示收集接口由测试注入，未运行桌面 UI。

## 验证与使用

在仓库根目录运行 `npm test` 或 `node scripts/validate.mjs`。测试临时隔离 HOME，核对来源和摘要，启动随包服务并握手、列出 11 项工具、读取空配置、只读检查系统盘拦截。远端测试需要联网，会调用 tools/list 和 get_status 并核对版本与七个工具。测试输入中的危险命令只作为字符串传入检查器，不会执行。

首次使用先用 rdk-connect 限定 profiles 范围并核对板型，接着用 rdk-dev 获取指标。选择 rdk-first-run 的 offline 模式，确认真实 BPU 结果及标注图。相机使用须先取得许可，用完释放本次预览与转发。rdk-flash 涉及数据损失，按下方要求操作。

## 安全与隐私

DSH 默认不允许刷写。 首选只做 rdk_flash_list_targets。确需申请时，由用户在受信任的独立本地 MCP 客户端中启动 CORE.json 指向的原始核心入口，保持同一条 stdio 会话。不得由 Agent 自动改配宿主或关闭 Hook。先核对可移动介质、备份和独立来源的 SHA256，首次调用省略令牌、优先 dry_run。收到 ERR_CONFIRM_TOKEN_REQUIRED 后只展示磁盘、容量、摘要与操作，等待明确二次确认。获准后同一进程原参数加有效令牌重试，令牌有效期 90 秒且只能使用一次。真实写入需要另一次授权。禁止伪造、打印、跨进程传送令牌或用 shell 直接写盘。

只允许可信本地用户与授权板卡。危险命令检查不能替代人工审查。登录口令只使用环境引用。硬件数据在本地及指定设备处理，知识服务接收查询内容，切勿提交内部资料、日志、照片、密钥或个人信息。日志、缓存、主机指纹及本地配置的管理见 [SECURITY.md](SECURITY.md)。本插件不提供远端数据保留保证。

## 排错和兼容性

- 工具缺失时检查宿主支持的插件格式、启用状态、插件目录、Node 版本和 PATH。宿主可能为工具加命名空间。
- SSH 先区分端口连通、认证和板型匹配。指纹发生变化时停止并独立核对。BPU 不可用时检查驱动、Python 和板载匹配模型。
- 远端失败时检查 HTTPS、代理和服务版本。版本变化需复核 schema 后再更新。离线不影响本地硬件服务。
- 面向 macOS arm64、Windows x64、Linux x64 与 Linux ARM64。验证环境为 macOS arm64，未覆盖其他宿主系统、桌面端全流程、真实刷写或本轮实板操作。

## 核心同步与许可

在同级准备 CORE.json 锁定提交的核心仓，运行 `node scripts/sync-core.mjs`，也可向脚本传入核心仓路径。脚本先核对 Git 提交、产物与许可摘要，再复制并逐字节复查。插件代码遵循 [MIT](LICENSE)，随附组件保留 [第三方声明](THIRD_PARTY_NOTICES.md)。
