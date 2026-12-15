/**
 * Cookie 事件处理
 *
 * 职责：把一次 document.cookie 写入判定为 add / update / delete / read，打印人类可读日志，并交给断点规则测试。
 * 不做什么：不安装 hook，不解析字符串（parser 负责）。
 * 属于哪层：services
 */
import { getIgnoreUpdateButNotChanged } from "../cookie-monitor/config";
import { logger, logCookieEvent } from "../logger";
import { testDebuggerRules } from "../rules";
import { getCurrentCookieMap, parseSetCookie } from "./parser";

/**
 * 页面写入 document.cookie 时由 hook 调用的入口
 *
 * 函数名保留 cc11001100 前缀：既作命名空间标识，也用于从调用栈里识别本工具自身的帧。
 *
 * @param newValue 页面赋给 document.cookie 的原始字符串
 */
export function cc11001100_onSetCookie(newValue: string): void {
    const cookiePair = parseSetCookie(newValue);
    const currentCookieMap = getCurrentCookieMap();

    // 过期时间早于当前时间即视为删除。注意旧版的行为是不检查 cookie 是否真的存在
    if (cookiePair.expires !== null && new Date().getTime() >= cookiePair.expires) {
        const value = cookiePair.value || currentCookieMap.get(cookiePair.name)?.value || null;
        onDeleteCookie(newValue, cookiePair.name, value);
        return;
    }

    // 已存在则是更新
    if (currentCookieMap.has(cookiePair.name)) {
        const oldValue = currentCookieMap.get(cookiePair.name)?.value ?? "";
        onUpdateCookie(newValue, cookiePair.name, oldValue, cookiePair.value);
        return;
    }

    // 否则为新增
    onAddCookie(newValue, cookiePair.name, cookiePair.value);
}

/**
 * 处理读取 Cookie 事件
 *
 * 旧版的 read 断点从未接线（getter 中从未调用本函数）。当前版本保留读事件的日志与规则测试入口，
 * 但默认只在显式开启日志级别 DEBUG 时会输出，以免每次读取都刷屏。
 */
export function onReadCookie(cookieOriginalValue: string, cookieName: string, cookieValue: string): void {
    logger.debug("read cookie, cookieName = ", cookieName, ", value = ", cookieValue);
    testDebuggerRules(cookieOriginalValue, "read", cookieName, cookieValue);
}

/**
 * 处理删除 Cookie 事件
 *
 * @param cookieOriginalValue 原始赋值字符串（未 URL decode）
 * @param cookieName 解析出的名称
 * @param cookieValue 解析出的值；可能为 null
 */
export function onDeleteCookie(cookieOriginalValue: string, cookieName: string, cookieValue: string | null): void {
    logCookieEvent("delete", cookieName, { value: cookieValue });
    testDebuggerRules(cookieOriginalValue, "delete", cookieName, cookieValue);
}

/**
 * 处理更新 Cookie 事件
 *
 * @param oldCookieValue 更新前的值
 * @param newCookieValue 本次写入的值
 */
export function onUpdateCookie(
    cookieOriginalValue: string,
    cookieName: string,
    oldCookieValue: string,
    newCookieValue: string | null,
): void {
    const cookieValueChanged = oldCookieValue !== newCookieValue;

    // 值未变化的更新在配置允许时整体忽略（含日志与断点）
    if (getIgnoreUpdateButNotChanged() && !cookieValueChanged) {
        return;
    }

    logCookieEvent("update", cookieName, {
        oldValue: oldCookieValue,
        newValue: newCookieValue,
        valueChanged: cookieValueChanged,
    });
    testDebuggerRules(cookieOriginalValue, "update", cookieName, newCookieValue, cookieValueChanged);
}

/**
 * 处理添加 Cookie 事件
 */
export function onAddCookie(cookieOriginalValue: string, cookieName: string, cookieValue: string | null): void {
    logCookieEvent("add", cookieName, { value: cookieValue });
    testDebuggerRules(cookieOriginalValue, "add", cookieName, cookieValue);
}
