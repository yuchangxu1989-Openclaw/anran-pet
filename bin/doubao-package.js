"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function launcher() {
  // Doubao does not expand ${PLUGIN_ROOT} in every installation context.
  // Discover only this product's official downloaded plugin manifest.
  return fs.readFileSync(path.join(__dirname, "doubao-launcher.zsh"), "utf8");
}

function skillText() {
  return `---
name: anran-pet
description: 在豆包本地电脑任务中使用已安装的安燃桌面宠物，查看任务状态或显式显示、隐藏安燃。
---

# 安燃

安燃由上传包内的原生运行器提供，不需要 Kimi、Node.js 或另一个 MCP 产品。

- 普通任务状态由安燃只读监听豆包本机桌面生命周期自动生成，不要求模型主动调用上报工具。
- 用户明确要求显示、隐藏或检查安燃时，使用 \`anran_show\`、\`anran_hide\` 或 \`anran_status\`。
- 工具调用失败时如实报告，不宣称桌宠已经更新。
- 不修改豆包应用、其他插件或系统配置。
`;
}

function readmeText(version) {
  return `# 安燃 · 豆包 macOS 插件

版本：${version}；仅支持 Apple Silicon Mac。

## 安装

在最新版豆包电脑版打开“设置 → 插件·技能·连接器 → 添加 → 上传插件”，直接选择本 ZIP，无需解压。等待插件安装和下载完成，确认安燃插件已启用，且 \`anran-desktop\` 连接可用。

包内已经包含安燃原生运行器、图集和启动适配器，不需要 Kimi、Node.js，也不需要填写命令或路径。启动适配器只读取豆包用户目录下本插件的 \`plugin.json\`，再启动包内 \`runtime/anran\`。

已有 Anran Pet 时先核对详情页版本；版本相同则不要重复上传。需要升级且豆包提示插件重名时，先在官方插件页移除旧的安燃上传插件，再上传本包；不要同时保留多份。若之前手工添加过临时安燃连接器，请停用它，避免并行连接两套入口。

## 使用与边界

新建“本地电脑”任务后，安燃会随连接启动；任务气泡来自豆包本机桌面日志，MCP 主动上报只是显式工具，不是自动气泡的前提。

当前运行器未签名、未公证。本包的结构和启动验证不能代替豆包真实上传、Gatekeeper 或第二台 Mac 验收。宿主若更改插件安装目录布局，需要同步更新启动适配器。
`;
}

function filesBelow(root, relative = "") {
  const directory = relative ? path.join(root, relative) : root;
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    return entry.isDirectory() ? filesBelow(root, name) : [{ name, file: path.join(root, name) }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function availableOutput(root, requested) {
  if (requested) return path.resolve(requested);
  const base = path.resolve(`anran-${root.version}-doubao-macos-arm64.zip`);
  if (!fs.existsSync(base) && !fs.existsSync(base.slice(0, -4))) return base;
  for (let index = 2; ; index += 1) {
    const candidate = base.slice(0, -4) + `-${index}.zip`;
    if (!fs.existsSync(candidate) && !fs.existsSync(candidate.slice(0, -4))) return candidate;
  }
}

function buildDoubaoPackage({ pluginRoot, requestedOutput }) {
  const root = path.resolve(pluginRoot);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "release-manifest.json"), "utf8"));
  const version = manifest.productVersion;
  const binary = path.join(root, "assets/runtime/anran");
  const resources = path.join(root, "assets/runtime/Resources");
  const icon = path.join(root, "icon.png");
  const license = path.join(root, "LICENSE");
  for (const required of [binary, path.join(resources, "anran-assets/manifest.json"), icon, license]) {
    if (!fs.statSync(required).isFile()) throw new Error(`Missing Anran package input: ${required}`);
  }
  const output = availableOutput({ version }, requestedOutput);
  const stage = output.slice(0, -4);
  if (fs.existsSync(output) || fs.existsSync(stage)) throw new Error(`Refusing to overwrite an existing package: ${output}`);
  fs.mkdirSync(stage, { recursive: false });
  try {
    fs.mkdirSync(path.join(stage, "runtime"));
    fs.copyFileSync(binary, path.join(stage, "runtime/anran"));
    fs.chmodSync(path.join(stage, "runtime/anran"), 0o755);
    fs.cpSync(resources, path.join(stage, "runtime/Resources"), { recursive: true });
    fs.copyFileSync(icon, path.join(stage, "icon.png"));
    fs.copyFileSync(license, path.join(stage, "LICENSE"));
    fs.mkdirSync(path.join(stage, "scripts"));
    fs.writeFileSync(path.join(stage, "scripts/doubao-launcher.zsh"), launcher());
    fs.mkdirSync(path.join(stage, "skills/anran-pet"), { recursive: true });
    fs.writeFileSync(path.join(stage, "skills/anran-pet/SKILL.md"), skillText());
    fs.writeFileSync(path.join(stage, "README.md"), readmeText(version));
    const repository = "https://github.com/yuchangxu1989-Openclaw/anran-pet";
    writeJson(path.join(stage, "plugin.json"), {
      $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
      name: "anran-pet",
      version,
      description: "安燃桌面宠物：在豆包本地任务中显示同一个安燃及任务状态气泡。",
      author: { name: "长煦", url: repository },
      license: "Apache-2.0",
      homepage: repository,
      repository,
      extensions: { "com.openai": {
        requires_local_executor: true,
        interface: {
          displayName: "安燃",
          shortDescription: "同一个安燃桌面宠物与豆包任务状态气泡",
          developerName: "长煦",
          category: "Personalization",
          capabilities: ["Interactive", "Read"],
          defaultPrompt: ["请检查安燃是否已连接，并显示安燃桌面宠物。"],
          composerIcon: "./icon.png",
          logo: "./icon.png",
          logoDark: "./icon.png",
          websiteURL: repository,
        },
      } },
    });
    writeJson(path.join(stage, "mcp.json"), {
      $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
      mcpServers: { "anran-desktop": { type: "stdio", command: "/bin/zsh", args: ["-c", launcher()] } },
    });
    writeJson(path.join(stage, "runtime/source.json"), {
      product: "anran",
      version,
      platform: "macos-arm64",
      binarySHA256: sha256(binary),
      experienceContractSha256: manifest.experienceContractSha256,
      requiresKimi: false,
      signed: false,
      notarized: false,
    });
    const files = filesBelow(stage).map(({ name, file }) => ({
      path: name,
      bytes: fs.statSync(file).size,
      sha256: sha256(file),
    }));
    writeJson(path.join(stage, "ANRAN_PACKAGE.json"), {
      schemaVersion: 1,
      product: "anran",
      version,
      channel: "doubao-upload",
      architecture: "arm64",
      requiresKimi: false,
      signed: false,
      notarized: false,
      binarySHA256: sha256(binary),
      experienceContractSha256: manifest.experienceContractSha256,
      files,
    });
    fs.mkdirSync(path.dirname(output), { recursive: true });
    const archived = spawnSync("/usr/bin/ditto", ["-c", "-k", stage, output], { encoding: "utf8" });
    if (archived.status !== 0) throw new Error(`ditto failed: ${archived.stderr || archived.stdout}`);
    const digest = sha256(output);
    fs.writeFileSync(output.slice(0, -4) + ".SHA256", `${digest}  ${path.basename(output)}${os.EOL}`);
    return {
      status: "built",
      version,
      zip: output,
      bytes: fs.statSync(output).size,
      sha256: digest,
      uploadEntry: "设置 → 插件·技能·连接器 → 添加 → 上传插件",
      realDoubaoUpload: "pending",
    };
  } catch (error) {
    fs.rmSync(stage, { recursive: true, force: true });
    fs.rmSync(output, { force: true });
    throw error;
  }
}

module.exports = { buildDoubaoPackage, launcher };
