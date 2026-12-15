/**
 * 单元测试的 TypeScript 加载器
 *
 * 目的：不引入 vitest/jest，用 Node 22 的 module.register + 已有的 typescript 依赖，
 * 在进程内直接加载并执行 src 下的 .ts（只转译、不做类型检查，类型由 tsc 负责）。
 *
 * 属于哪层：测试基础设施
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

export async function resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") || specifier.startsWith("/")) {
        const parentFile = context.parentURL?.startsWith("file:")
            ? fileURLToPath(context.parentURL)
            : null;
        const base = path.resolve(parentFile ? path.dirname(parentFile) : process.cwd(), specifier);
        const candidates = path.extname(base)
            ? [base]
            : [base + ".ts", base + ".js", path.join(base, "index.ts"), path.join(base, "index.js")];
        for (const candidate of candidates) {
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
                return { url: pathToFileURL(candidate).href, shortCircuit: true };
            }
        }
    }
    return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".ts")) {
        const source = fs.readFileSync(fileURLToPath(url), "utf8");
        const output = ts.transpileModule(source, {
            fileName: fileURLToPath(url),
            compilerOptions: {
                module: ts.ModuleKind.ESNext,
                target: ts.ScriptTarget.ES2022,
                importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
            },
        }).outputText;
        return { format: "module", source: output, shortCircuit: true };
    }
    return nextLoad(url, context);
}
