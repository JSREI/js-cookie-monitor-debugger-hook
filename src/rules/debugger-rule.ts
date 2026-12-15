/**
 * 规则模型
 *
 * 职责：表示一条已标准化的断点规则，并实现匹配。
 * 不做什么：不解析用户输入（那是规则标准化的事），不触发断点。
 * 属于哪层：domain
 */
import { getEventDebuggerConfig } from "../cookie-monitor/config";
import type { CookieEventType, DebuggerRuleType, Filter } from "../types";

/** 匹配字符串或正则 */
function matches(filter: Filter | null, value: string | null): boolean {
    if (value === null || value === "" || filter === null) {
        return false;
    }
    if (typeof filter === "string") {
        return filter === value;
    }
    return filter.test(value);
}

export class DebuggerRule implements DebuggerRuleType {
    readonly eventName: CookieEventType | null;

    readonly cookieNameFilter: Filter | null;

    readonly cookieValueFilter: Filter | null;

    /**
     * @param eventName 为空表示匹配所有事件
     * @param cookieNameFilter Cookie 名称匹配条件
     * @param cookieValueFilter Cookie 值匹配条件
     */
    constructor(
        eventName: CookieEventType | null,
        cookieNameFilter: Filter | null,
        cookieValueFilter: Filter | null,
    ) {
        this.eventName = eventName;
        this.cookieNameFilter = cookieNameFilter;
        this.cookieValueFilter = cookieValueFilter;
    }

    /** 名称或值任一匹配即可，同时受事件开关约束 */
    test(eventName: CookieEventType, cookieName: string, cookieValue: string | null): boolean {
        return this.testByEventName(eventName)
            && (this.testByCookieNameFilter(cookieName) || this.testByCookieValueFilter(cookieValue));
    }

    testByEventName(eventName: CookieEventType): boolean {
        // 对应事件类型的断点总开关优先级最高，关闭时直接忽略
        if (!getEventDebuggerConfig()[eventName]) {
            return false;
        }
        if (this.eventName === null) {
            return true;
        }
        return this.eventName === eventName;
    }

    testByCookieNameFilter(cookieName: string): boolean {
        return matches(this.cookieNameFilter, cookieName);
    }

    testByCookieValueFilter(cookieValue: string | null): boolean {
        return matches(this.cookieValueFilter, cookieValue);
    }
}
