/**
 * Cookie 键值对模型
 *
 * 职责：在本脚本内部表示一条 cookie。
 * 不做什么：不解析字符串（解析在 domain/parser），不访问浏览器。
 * 属于哪层：domain
 *
 * 这里只取了对判断事件类型有用的信息，有意忽略域名与路径。
 */
import type { CookiePairType } from "../types";

export class CookiePair implements CookiePairType {
    name: string;

    value: string | null;

    expires: number | null;

    /**
     * @param name Cookie 的名字
     * @param value Cookie 的值
     * @param expires Cookie 的过期时间（毫秒时间戳），未设置为 null
     */
    constructor(name: string, value: string | null, expires: number | null = null) {
        this.name = name;
        this.value = value;
        this.expires = expires;
    }
}
