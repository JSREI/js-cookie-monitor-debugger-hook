/**
 * 单元测试的跨平台入口
 *
 * 显式列出目录下的 *.test.mjs 依次执行，避免 Windows 上 shell 通配符不展开的问题。
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { spawn } from "node:child_process";

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const REGISTER = path.join(HERE, "register.mjs");

const files = fs.readdirSync(HERE)
    .filter(name => name.endsWith(".test.mjs"))
    .sort()
    .map(name => path.join(HERE, name));

if (files.length === 0) {
    console.error("没有找到任何 *.test.mjs");
    process.exit(1);
}

const child = spawn(process.execPath, ["--import", REGISTER, "--test", ...files], { stdio: "inherit" });
child.on("exit", code => process.exit(code ?? 1));
