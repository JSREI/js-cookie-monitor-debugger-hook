/**
 * 字符串工具
 *
 * 职责：与应用无关的纯函数。
 * 不做什么：不访问浏览器 API，不打印日志。
 * 属于哪层：shared
 */
import type { KeyValuePair } from "../types";

/**
 * 生成控制台样式替换用的格式化串
 *
 * console.log 的 %c%s 必须成对出现，参数数组长度除以 2 即为对数。
 *
 * @param messageAndStyleArray 样式与消息交替排列的数组
 * @returns 由 "%c%s" 重复拼接成的格式化串
 */
export function genFormatArray(messageAndStyleArray: readonly unknown[]): string {
    const formatArray: string[] = [];
    for (let i = 0, end = messageAndStyleArray.length / 2; i < end; i++) {
        formatArray.push("%c%s");
    }
    return formatArray.join("");
}

/**
 * 安全地做 URL 解码：页面可能写入非法转义的 Cookie 值，
 * 原实现会因此抛出 URIError 并中断后续处理，这里退化为原样返回。
 */
function safeDecode(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

/**
 * 把按等号拼接的 key、value 字符串切分开
 *
 * 注意：空字符串必须返回空键值对，而不能进入解码路径
 * （原 JS 版本用 `s || ""` 的短路写法隐式依赖了这一点，这里显式处理）。
 *
 * @param s 形如 "a=b=c" 的字符串
 */
export function splitKeyValue(s: string): KeyValuePair {
    if (!s) {
        return { key: "", value: "" };
    }
    const keyValueArray = s.split("=");

    const key = safeDecode(keyValueArray[0]?.trim() ?? "");
    const value = keyValueArray.length > 1
        ? safeDecode(keyValueArray.slice(1).join("=").trim())
        : "";

    return { key, value };
}
