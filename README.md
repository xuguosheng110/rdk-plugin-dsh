# DeepSeek Harness 的 RDK 硬件插件

用 Cordis 注册 18 个工具和四步系统提示，本地 stdio 在首次使用时启动。支持串口与 USB 网络发现、SSH 调试、指标采样、SFTP、回环转发、BPU 首次检测及受保护的介质校验。

[下载 v1.0.1](https://github.com/xuguosheng110/rdk-plugin-dsh/releases/tag/v1.0.1) · [rdk-hardware-mcp v1.0.1 基线](https://github.com/xuguosheng110/rdk-hardware-mcp/releases/tag/v1.0.1) · [官方只读知识服务](https://rdk.d-robotics.cc/mcp)

本地 11 项工具，独立知识端 7 项。核心单文件 SHA256 为 `ee2a9e8ed0d52440ba8775c38b06d2694563cff736f9eb919e3bed26dd291dd0`。

[使用手册](docs/USER_GUIDE.md) · [应用开发与版本管理](docs/DEV_MANAGEMENT.md) · [变更记录](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md) · [安全规则](SECURITY.md)

## 五分钟安装

准备 Node.js >=22、对应宿主、Git、curl、shasum 及解包工具。macOS/Linux 串口需 Python 3。先备份目标配置和启用状态。需 DSH、pnpm（验证版本 11.28.5）及全新 profile 名。下例只初始化尚不存在的 rdk-release。模板命令会覆盖同名配置，已有同名时请换全新名称并同步修改后续命令。在新终端选下面一条路径，成功后留在当前目录继续启用。

### A · Release 下载与校验

逐项核对 Release 说明中的 SHA256 和下列命令的 OK 结果，失败立即停下。

```sh
set -e
mkdir rdk-plugin-dsh-v1.0.1
cd rdk-plugin-dsh-v1.0.1
url=https://github.com/xuguosheng110/rdk-plugin-dsh/releases/download/v1.0.1
for file in dsh-plugin-rdk-1.0.1.tgz SHA256SUMS.txt; do
  curl -fLsS "$url/$file" -o "$file"
done
shasum -a 256 -c SHA256SUMS.txt
test ! -e "${DSH_HOME:-$HOME/.dsh}/profiles/rdk-release" || exit 1
dsh --profile rdk-release --from-default-profile headless --dump-config >/dev/null
```

### B · 从 Git 标签安装

```sh
git clone --branch v1.0.1 --depth 1 https://github.com/xuguosheng110/rdk-plugin-dsh.git
cd rdk-plugin-dsh
npm test
npm pack
test ! -e "${DSH_HOME:-$HOME/.dsh}/profiles/rdk-release" || exit 1
dsh --profile rdk-release --from-default-profile headless --dump-config >/dev/null
```

### 启用并验证

```sh
dsh plugin --profile rdk-release add "$PWD/dsh-plugin-rdk-1.0.1.tgz"
dsh --profile rdk-release --dump-config
```

核对 `dsh-plugin-rdk`、tools、systemPrompt 挂载各一份。`--profile` 放在 add 前。确认宿主能解析四项 peerDependencies。按宿主提示重开目标会话，需要重启实例时先取得用户同意。

DSH 0.3.0-rc.5 · 独立 headless profile 实测 Cordis 4.2.1 注册与调用、提示组装，未验证桌面或 Web profile。以上是已验证版本，不代表宿主最低要求。

先用 `mkdir inspect && tar -xzf dsh-plugin-rdk-1.0.1.tgz -C inspect && cd inspect/package` 检查包内容。在该目录运行以下只读检查。第一行应输出 `11`，第二行联网成功时应列出 7 个工具和版本 `0.4.1`。进入新会话另查服务加载和四份技能 rdk-connect、rdk-dev、rdk-first-run、rdk-flash，详见手册。文件自检不能证明宿主已启用。

```sh
node --input-type=module -e "import {tools} from './lib/rdk-hardware-mcp.mjs'; console.log(tools.length)"
node lib/rdk-hardware-mcp.mjs --knowledge-check
```

## 安全与隐私

只处理已授权板卡。凭据仅通过环境引用，知识查询只用公开资料。未获拍摄许可请指定 `mode:offline`。刷写须人工二次确认，保留所有 Hook 和系统盘保护。X5 的 115200 已实测英文登录和密码提示，多串口及串口认证未测。USB IPv6 直连仅验证 TCP 22 可达，未认证。六块板经独立 SSH 路径做过 BPU 短测，USB 摄像头预览仅覆盖 X5、S100、S100P。Linux x86_64 普通用户实测无参发现、串口登录提示、空刷写列表、SSH 到 X5 离线推理和知识服务。未做 Linux USB 直连实板、GUI 对话、真实写盘、配网、Windows 或 Linux ARM64 开发机验收。

分发时保留[第三方声明](THIRD_PARTY_NOTICES.md)。
