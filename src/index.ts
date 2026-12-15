/**
 * 装配入口
 *
 * 职责：唯一有副作用的文件——按固定顺序初始化日志、安装钩子、标准化规则、挂载 UI。
 * 不做什么：不实现任何业务逻辑，只调用各层公开出口。
 *
 * 属于哪层：入口
 */
import type { RuleInput } from "./types";
import { initCookieMonitor } from "./cookie-monitor";
import { initUI } from "./ui";

/**
 * 启动监控
 *
 * @param rules 初始断点规则；默认使用内置的 debuggerRules（默认空）
 */
export function start(rules?: readonly RuleInput[]): void {
    // 先装钩子：页面脚本可能在本脚本之前/同时执行，越早越好
    initCookieMonitor(rules);

    // UI 是宿主适配，放在钩子之后，避免 UI 初始化失败影响监控
    initUI();
}

// 作为油猴脚本时自动启动
start();

export { debuggerRules } from "./cookie-monitor/rules";
