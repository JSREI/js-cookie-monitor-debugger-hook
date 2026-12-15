/**
 * 断点触发
 *
 * 职责：在规则命中处停下，让使用者在 DevTools 里查看本次事件的各参数。
 * 不做什么：不做匹配。
 * 属于哪层：services
 */
import { getEffectiveRules } from "../cookie-monitor/rules";
import type { CookieEventType } from "../types";

/**
 * 当断点停在这里时，查看本方法各参数的值即可大致了解断点情况
 *
 *   鼠标悬停在变量上可以查看值
 *
 * @param setCookieOriginalValue 页面赋给 document.cookie 的原始值（未 URL decode）
 * @param eventName 本次事件类型
 * @param cookieName 解析出的 cookie 名（已 URL decode）
 * @param cookieValue 解析出的 cookie 值（已 URL decode）
 * @param cookieValueChanged 仅 update 事件有值，表示本次更新是否真的改变了值
 */
export function testDebuggerRules(
    setCookieOriginalValue: string,
    eventName: CookieEventType,
    cookieName: string,
    cookieValue: string | null,
    cookieValueChanged?: boolean,
): void {
    // 每次事件都重新读取规则集合，保证运行期增删规则立即生效
    for (const rule of getEffectiveRules()) {
        // 命中时 rule 变量就指向命中的规则，悬停可查看
        if (rule.test(eventName, cookieName, cookieValue)) {
            debugger;
        }
    }
}
