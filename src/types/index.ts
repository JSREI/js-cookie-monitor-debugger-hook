/**
 * 全局类型定义
 *
 * 职责：项目中共享的领域类型与工具类型。
 * 不做什么：不含运行时逻辑。
 * 属于哪层：shared
 */

/** Cookie 键值对，只保留本工具需要的信息（域名与路径有意忽略） */
export interface CookiePairType {
    name: string;
    /** 删除类事件中可能为 null */
    value: string | null;
    /** 毫秒时间戳；未设置 expires 时为 null（会话 Cookie） */
    expires: number | null;
}

/** Cookie 事件类型 */
export type CookieEventType = "add" | "update" | "delete" | "read";

/** 每种事件类型对应的断点开关 */
export type EventDebuggerConfig = Record<CookieEventType, boolean>;

/** 键值对拆分结果 */
export interface KeyValuePair {
    key: string;
    value: string;
}

/** Cookie 名称/值的匹配条件：字符串或正则 */
export type Filter = string | RegExp;

/**
 * 用户可写的规则配置，三种形式：
 *
 * 1. 字符串 / 正则：按 Cookie 名称匹配，事件默认匹配 add|delete|update
 * 2. 标准对象：{ events, name, value }
 * 3. 简化对象：{ add: nameFilter, update: nameFilter, ... }（键即事件名）
 */
export type RuleInput =
    | Filter
    | { events?: string; name: Filter; value?: Filter }
    | { add?: Filter; delete?: Filter; update?: Filter; value?: Filter }
    // 合并键写法：{"add|update": "foo"}，与旧版 README 一致
    | { [combinedEvents: string]: Filter | undefined };

/** 一条已标准化的规则 */
export interface DebuggerRuleType {
    test(eventName: CookieEventType, cookieName: string, cookieValue: string | null): boolean;
    testByEventName(eventName: CookieEventType): boolean;
    testByCookieNameFilter(cookieName: string): boolean;
    testByCookieValueFilter(cookieValue: string | null): boolean;
}

/**
 * 日志级别
 *
 * 用字符串联合而不是 enum：tsconfig 开了 isolatedModules，
 * 常量枚举之外不需要运行时对象，改为联合类型能让日志模块单独转译执行（单测依赖这一点）。
 */
export const LogLevel = {
    DEBUG: "debug",
    INFO: "info",
    WARN: "warn",
    ERROR: "error",
    NONE: "none",
} as const;

/** 日志级别的联合类型（由上面的常量推导，值和类型共用一个名字） */
export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

/** 日志配置 */
export interface LoggerConfig {
    /** 低于该级别的日志不输出 */
    level: LogLevel;
    showTimestamp: boolean;
    showLogLevel: boolean;
    showCodeLocation: boolean;
    /** 脚本标识前缀 */
    prefix: string;
    /** 字体大小（px） */
    fontSize: number;
}

/** 规则标准化过程中收集到的一条配置错误 */
export interface RuleConfigError {
    rule: unknown;
    message: string;
}

/** 标准化的结果：可用的规则 + 被忽略的错误 */
export interface StandardizeResult {
    rules: DebuggerRuleType[];
    errors: RuleConfigError[];
}
