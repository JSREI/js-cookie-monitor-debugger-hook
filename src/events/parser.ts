/**
 * Cookie 解析
 *
 * 职责：把页面写入的 cookie 字符串、以及当前 cookie 全量，解析成领域对象。
 * 不做什么：不判断事件类型（那是 events/handlers），不打印日志。
 * 属于哪层：domain
 */
import { CookiePair } from "../models";
import type { CookiePairType } from "../types";
import { splitKeyValue } from "../utils";

/**
 * 将本次设置 cookie 的字符串解析为容易处理的形式
 *
 * 入参形如：
 *   `uuid_tt_dd=10_37476713480-1609821005397-659114; Expires=Thu, 01 Jan 1025 00:00:00 GMT; Path=/; Domain=.csdn.net;`
 */
export function parseSetCookie(cookieString: string): CookiePair {
    const cookieStringSplit = (cookieString ?? "").split(";");
    const { key, value } = splitKeyValue(cookieStringSplit[0] ?? "");

    const attributes = new Map<string, string>();
    for (let i = 1; i < cookieStringSplit.length; i++) {
        const pair = splitKeyValue(cookieStringSplit[i]);
        if (pair.key) {
            attributes.set(pair.key.toLowerCase(), pair.value);
        }
    }

    // 不设置 expires 时为会话 Cookie，关闭浏览器即过期
    const expires = attributes.get("expires");
    const expiresTime = expires ? new Date(expires).getTime() : null;
    return new CookiePair(key, value, Number.isNaN(expiresTime) ? null : expiresTime);
}

/**
 * 获取当前所有已经设置的 cookie
 *
 * 注意：这里通过原生 document.cookie 读取（hook 的 getter 会临时下掉自身再调用本函数），
 * 因此不会递归触发本工具。
 */
export function getCurrentCookieMap(): Map<string, CookiePairType> {
    const cookieMap = new Map<string, CookiePairType>();
    const raw = document.cookie;
    if (!raw) {
        return cookieMap;
    }
    raw.split(";").forEach(part => {
        const { key, value } = splitKeyValue(part);
        if (key) {
            cookieMap.set(key, new CookiePair(key, value));
        }
    });
    return cookieMap;
}
