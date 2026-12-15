/**
 * 运行期配置
 *
 * 职责：集中保存运行期可变的配置（事件断点开关、日志字体大小、未变化更新策略、页面自定义 cookie 访问器）。
 * 不做什么：不做规则匹配，不安装 hook。
 * 属于哪层：services
 *
 * 旧版把这些写成模块内 `const`，任何修改都必须改源码重新打包；这里改为持有可变状态的访问器。
 */
import type { EventDebuggerConfig } from "../types";
import { LogLevel, setLoggerConfig } from "../logger";

/** 本插件标记，用于区分自己调用 defineProperty 还是页面外部调用 */
export const definePropertyIsMe = "CC11001100-js-cookie-monitor-debugger-hook";

/**
 * 设置事件断点是否开启，一般保持默认即可
 *
 * 开关优先级最高：某类事件关闭后，不会再去尝试匹配任何规则（但控制台日志照常打印）。
 */
const enableEventDebugger: Record<string, boolean> = {
    add: true,
    update: true,
    delete: true,
    // read 断点默认关闭：旧版的 getter 从未接入事件处理，等价于“读取不触发断点”。
    // 这里保留该语义，避免第一次读 cookie 就停在断点上；需要时可显式开启。
    read: false,
};

/**
 * 在控制台打印日志时字体大小，根据自己喜好调整
 * 众所周知，12px 是宇宙通用大小
 */
let consoleLogFontSize = 12;

/**
 * 使用 document.cookie 更新 cookie，但新的值和原来的值一样，此时要不要忽略这个事件
 */
let ignoreUpdateButNotChanged = false;

/**
 * 页面开发者也可能使用 Object.defineProperty 定义自己的 cookie 访问器，这会与工具内置的冲突。
 * 这个变量持有页面开发者自己设置的那个描述符，在需要时使其真正生效，从而不影响原有逻辑。
 */
let realDocumentCookieProperty: PropertyDescriptor | null = null;

/** 初始化日志配置（由装配入口调用一次） */
export function initLoggerConfig(): void {
    setLoggerConfig({
        fontSize: consoleLogFontSize,
        prefix: "JS Cookie Monitor:",
        level: LogLevel.INFO,
        showTimestamp: true,
        showLogLevel: true,
        showCodeLocation: true,
    });
}

/** 读取事件断点开关 */
export function getEventDebuggerConfig(): EventDebuggerConfig {
    return enableEventDebugger as EventDebuggerConfig;
}

/** 设置某类事件的断点开关 */
export function setEventDebuggerEnabled(eventName: "add" | "update" | "delete" | "read", enabled: boolean): void {
    enableEventDebugger[eventName] = enabled;
}

/** 控制台日志字体大小 */
export function getConsoleLogFontSize(): number {
    return consoleLogFontSize;
}

/** 设置字体大小，同时同步给日志模块 */
export function setConsoleLogFontSize(size: number): void {
    if (Number.isFinite(size) && size > 0) {
        consoleLogFontSize = size;
        setLoggerConfig({ fontSize: size });
    }
}

/** 更新值未变化时是否忽略该事件 */
export function getIgnoreUpdateButNotChanged(): boolean {
    return ignoreUpdateButNotChanged;
}

export function setIgnoreUpdateButNotChanged(ignore: boolean): void {
    ignoreUpdateButNotChanged = ignore;
}

/** 页面自定义的 cookie 访问器 */
export function getRealDocumentCookieProperty(): PropertyDescriptor | null {
    return realDocumentCookieProperty;
}

export function setRealDocumentCookieProperty(property: PropertyDescriptor | null): void {
    realDocumentCookieProperty = property;
}

/** 供诊断使用：配置快照 */
export function getConfigSnapshot(): Record<string, unknown> {
    return {
        eventDebugger: { ...enableEventDebugger },
        consoleLogFontSize,
        ignoreUpdateButNotChanged,
    };
}
