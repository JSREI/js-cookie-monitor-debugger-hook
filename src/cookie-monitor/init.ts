/**
 * 监控器装配
 *
 * 职责：按固定顺序初始化日志、安装属性与 cookie 钩子、标准化规则。
 * 不做什么：不定义规则、不做匹配、不提供外部入口（外部入口在 index.ts）。
 * 属于哪层：services
 */
import { installCookieHooks, installPropertyHooks } from "../hooks";
import { standardizingRules } from "../rules";
import { initLoggerConfig } from "./config";
import { debuggerRules, setEffectiveRules } from "./rules";
import type { RuleInput } from "../types";

/**
 * 初始化 Cookie 监控器
 *
 * @param rules 初始规则；缺省使用已写入 debuggerRules 的规则
 */
export function initCookieMonitor(rules: readonly RuleInput[] = debuggerRules): void {
    // 先初始化日志：后续规则错误与事件日志都依赖它
    initLoggerConfig();

    // 先装属性钩子，再装 cookie 钩子：前者负责识别页面自定义访问器
    installPropertyHooks();
    installCookieHooks();

    // 规则标准化：配置错误的规则被忽略并汇总提示，其余规则生效
    setEffectiveRules(standardizingRules(rules));
}
