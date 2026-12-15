/**
 * 断点规则存储
 *
 * 职责：持有用户配置的原始规则，以及标准化后真正参与匹配的规则。
 * 不做什么：不做匹配（匹配在 rules/debugger-rule），不解析用户输入（解析在 rules/standardize）。
 * 属于哪层：services
 */
import type { DebuggerRuleType, RuleInput } from "../types";

/**
 * 用户规则列表。
 *
 * 与旧版一致，三种写法都允许：
 *   - 字符串 / 正则：按 Cookie 名称匹配
 *   - 标准对象：{ events, name, value }
 *   - 简化对象：{ add: ..., update: ..., delete: ... }
 *
 * 装配时 `standardizingRules()` 会读取本数组并把结果放进 effectiveRules；
 * 数组本身保持用户原始输入，便于界面展示与运行期编辑。
 */
export const debuggerRules: RuleInput[] = [];

/** 标准化之后实际参与匹配的规则 */
let effectiveRules: DebuggerRuleType[] = [];

/** 由标准化流程调用，整体替换生效中的规则集合 */
export function setEffectiveRules(rules: DebuggerRuleType[]): void {
    effectiveRules = rules;
}

/** 读取生效中的规则集合 */
export function getEffectiveRules(): readonly DebuggerRuleType[] {
    return effectiveRules;
}

/** 运行期追加一条已标准化的规则 */
export function appendEffectiveRule(rule: DebuggerRuleType): void {
    effectiveRules.push(rule);
}

/** 运行期移除一条规则，返回是否真的移除 */
export function removeEffectiveRule(rule: DebuggerRuleType): boolean {
    const index = effectiveRules.indexOf(rule);
    if (index === -1) {
        return false;
    }
    effectiveRules.splice(index, 1);
    return true;
}
