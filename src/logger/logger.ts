/**
 * 日志模块
 *
 * 职责：把事件渲染成带样式的人类可读控制台输出（保留旧版的观感）。
 * 不做什么：不决定业务事件，不做规则匹配。
 * 属于哪层：services
 */
import { LogLevel } from "../types";
import type { LoggerConfig } from "../types";
import { genFormatArray, getCodeLocation, now } from "../utils";

/** 默认日志配置 */
const defaultConfig: LoggerConfig = {
    level: "info" as LogLevel,
    showTimestamp: true,
    showLogLevel: true,
    showCodeLocation: true,
    prefix: "JS Cookie Monitor:",
    fontSize: 12,
};

/** 当前日志配置 */
let config: LoggerConfig = { ...defaultConfig };

/** 事件类型的固定配色（与旧版一致，老用户靠颜色识别事件类型） */
const EVENT_STYLES = {
    add: { background: "#669934", normal: "#65CC66" },
    update: { background: "#FE9900", normal: "#FFCC00" },
    delete: { background: "#E50000", normal: "#FF6766" },
} as const;

/** 各日志级别的配色 */
const LEVEL_STYLES: Record<LogLevel, { background: string; textColor: string }> = {
    [LogLevel.DEBUG]: { background: "#E8F5E9", textColor: "#2E7D32" },
    [LogLevel.INFO]: { background: "#E3F2FD", textColor: "#1565C0" },
    [LogLevel.WARN]: { background: "#FFF8E1", textColor: "#F57F17" },
    [LogLevel.ERROR]: { background: "#FFEBEE", textColor: "#C62828" },
    [LogLevel.NONE]: { background: "#FFFFFF", textColor: "#000000" },
};

/** 日志级别的最低输出门槛（NONE 单独处理，不参与比较） */
const LEVEL_ORDER: readonly LogLevel[] = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];

/** 获取当前日志配置的副本 */
export function getLoggerConfig(): LoggerConfig {
    return { ...config };
}

/** 合并更新日志配置 */
export function setLoggerConfig(newConfig: Partial<LoggerConfig>): void {
    config = { ...config, ...newConfig };
}

/** 检查是否应该打印指定级别的日志 */
function shouldLog(level: LogLevel): boolean {
    if (config.level === LogLevel.NONE) {
        return false;
    }
    const current = LEVEL_ORDER.indexOf(config.level);
    const target = LEVEL_ORDER.indexOf(level);
    // 目标级别不低于当前门槛才输出
    return current !== -1 && target !== -1 && target >= current;
}

/**
 * 把消息与样式拼装成 console.log 的参数
 *
 * @param level 日志级别
 * @param messages 消息片段
 */
function buildStyledMessage(level: LogLevel, messages: readonly unknown[]): unknown[] {
    const style = LEVEL_STYLES[level];
    const baseStyle = `color: ${style.textColor}; background: ${style.background}; font-size: ${config.fontSize}px;`;
    const boldStyle = `${baseStyle} font-weight: bold;`;

    const parts: unknown[] = [];

    if (config.showTimestamp) {
        parts.push(baseStyle, now().trim());
    }
    parts.push(baseStyle, `${config.prefix} `);

    if (config.showLogLevel) {
        parts.push(boldStyle, `[${level.toUpperCase()}]`);
        parts.push(baseStyle, " ");
    }

    for (let i = 0; i < messages.length; i++) {
        const message = messages[i];
        if (typeof message === "object" && message !== null) {
            try {
                parts.push(boldStyle, JSON.stringify(message));
            } catch {
                parts.push(boldStyle, String(message));
            }
        } else {
            parts.push(i % 2 === 0 ? baseStyle : boldStyle, String(message));
        }
        if (i < messages.length - 1) {
            parts.push(baseStyle, " ");
        }
    }

    if (config.showCodeLocation) {
        const location = getCodeLocation();
        parts.push(baseStyle, `, code location = ${location}`);
    }

    return [genFormatArray(parts), ...parts];
}

/** 打印一条带级别的日志 */
export function log(level: LogLevel, ...messages: unknown[]): void {
    if (!shouldLog(level)) {
        return;
    }
    const args = buildStyledMessage(level, messages);
    const sink = level === LogLevel.ERROR ? console.error
        : level === LogLevel.WARN ? console.warn
        : console.log;
    sink.apply(console, args);
}

/**
 * 打印一条 cookie 事件日志
 *
 * 之所以单独成函数，是因为事件日志的段落顺序（时间 → 前缀 → 事件 → 名称 → 值）
 * 与普通日志不同，旧版三处重复了同一段拼装逻辑。
 */
export function logCookieEvent(
    eventName: "add" | "update" | "delete",
    cookieName: string,
    detail: { value?: string | null; oldValue?: string; newValue?: string | null; valueChanged?: boolean },
): void {
    const colors = EVENT_STYLES[eventName];
    const normal = `color: black; background: ${colors.normal}; font-size: ${config.fontSize}px;`;
    const valueStyle = `color: black; background: ${colors.background}; font-size: ${config.fontSize}px; font-weight: bold;`;

    const parts: unknown[] = [normal, now(), normal, config.prefix + " "];

    if (eventName === "delete") {
        parts.push(normal, "delete cookie, cookieName = ", valueStyle, cookieName);
        if (detail.value) {
            parts.push(normal, ", value = ", valueStyle, detail.value);
        }
    } else if (eventName === "update") {
        parts.push(normal, "update cookie, cookieName = ", valueStyle, cookieName);
        if (detail.valueChanged) {
            parts.push(
                normal, ", oldValue = ", valueStyle, String(detail.oldValue ?? ""),
                normal, ", newValue = ", valueStyle, String(detail.newValue ?? ""),
            );
        } else {
            parts.push(normal, ", value = ", valueStyle, String(detail.newValue ?? ""));
        }
        parts.push(normal, ", valueChanged = ", valueStyle, String(!!detail.valueChanged));
    } else {
        parts.push(normal, "add cookie, cookieName = ", valueStyle, cookieName,
            normal, ", cookieValue = ", valueStyle, String(detail.value ?? ""));
    }

    parts.push(normal, ", code location = " + getCodeLocation());
    console.log(genFormatArray(parts), ...parts);
}

/**
 * 打印规则配置错误的汇总日志
 *
 * 错误字号放大 1.5 倍，这是旧版有意为之的“不信你注意不到”。
 */
export function logRuleConfigErrors(errors: readonly string[]): void {
    const errorStyle = `color: black; background: #FF2121; font-size: ${Math.round(config.fontSize * 1.5)}px; font-weight: bold;`;
    let message = `${now().trim()}${config.prefix} 以下Cookie断点规则配置错误，已忽略： \n `;
    errors.forEach((error, index) => {
        message += `${index + 1}. ${error}\n`;
    });
    console.log("%c%s", errorStyle, message);
}

/**
 * 对外暴露的便捷方法
 *
 * 不用箭头函数：箭头函数在调用栈里显示为 `Object.<anonymous>`，会让 getCodeLocation 无法识别
 * 本工具自身的帧。命名函数既保持栈可读，也让“页面位置”的判定不依赖脆弱的帧名清单。
 */
function debug(...messages: unknown[]): void {
    log(LogLevel.DEBUG, ...messages);
}

function info(...messages: unknown[]): void {
    log(LogLevel.INFO, ...messages);
}

function warn(...messages: unknown[]): void {
    log(LogLevel.WARN, ...messages);
}

function error(...messages: unknown[]): void {
    log(LogLevel.ERROR, ...messages);
}

export const logger = {
    log,
    debug,
    info,
    warn,
    error,
    logCookieEvent,
    logRuleConfigErrors,
    getConfig: getLoggerConfig,
    setConfig: setLoggerConfig,
};
