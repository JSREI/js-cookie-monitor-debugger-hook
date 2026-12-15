/**
 * 时间工具
 *
 * 职责：格式化当前时间 / Date。
 * 不做什么：不读取页面状态。
 * 属于哪层：shared
 */

/**
 * 与旧版本一致的默认时间格式：「[YYYY-MM-DD HH:mm:ss.SSS] 」
 *
 * 旧实现刻意固定为东八区（+08:00）并输出到毫秒，这是 v0.6 之后控制台日志的既有外观，
 * 为避免用户对日志格式的肌肉记忆失效，这里保持同样的输出，而不是改用本机时区。
 */
export function now(): string {
    const date = new Date(new Date().getTime() + 1000 * 60 * 60 * 8);
    const iso = date.toISOString(); // 2026-12-15T12:21:11.699Z
    return `[${iso.replace("T", " ").slice(0, 23)}] `;
}

/** 本机时区偏移（分钟） */
export function getTimezoneOffset(): number {
    return new Date().getTimezoneOffset();
}

/** 本机时区名称，Intl 不可用时退化为 UTC±h */
export function getTimezoneName(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        const offset = -getTimezoneOffset() / 60;
        return `UTC${offset >= 0 ? "+" : ""}${offset}`;
    }
}
