/**
 * 规则标准化
 *
 * 职责：把用户书写的三种规则形式（字符串/正则、标准对象、按事件名展开的简化对象）统一为 DebuggerRule。
 * 不做什么：不做匹配，不持久化。
 * 属于哪层：services
 *
 * 旧实现直接原地 pop/push 改写用户的 debuggerRules 数组；这里改为纯函数返回结果，
 * 由装配处决定如何落地——纯函数才能被单元测试直接覆盖。
 */
import { DebuggerRule } from "../rules/debugger-rule";
import { logRuleConfigErrors } from "../logger";
import type { CookieEventType, DebuggerRuleType, Filter, RuleInput } from "../types";

/** 合法的可断点事件（read 不在旧版规则语法的允许范围内） */
const VALID_EVENTS: readonly CookieEventType[] = ["add", "delete", "update"];

/** 简化对象里除事件名外不当作事件处理的键 */
const NON_EVENT_KEYS = new Set(["name", "value", "events"]);

function isFilter(value: unknown): value is Filter {
    return typeof value === "string" || value instanceof RegExp;
}

/** 判断某事件名是否合法 */
function isValidEvent(eventName: string): eventName is CookieEventType {
    return (VALID_EVENTS as readonly string[]).includes(eventName);
}

/**
 * 把单条规则展开成 0..n 条标准规则
 *
 * @param rule 用户写法
 * @param errors 收集到的错误信息
 */
function expandRule(rule: RuleInput, errors: string[]): DebuggerRule[] {
    // 字符串 / 正则：按名称匹配，事件不限（受事件总开关约束）
    if (isFilter(rule)) {
        return [new DebuggerRule(null, rule, null)];
    }

    if (typeof rule !== "object" || rule === null) {
        errors.push(`无法识别的规则类型 ${JSON.stringify(rule)}，已忽略`);
        return [];
    }

    const record = rule as Record<string, unknown>;
    const rules: DebuggerRule[] = [];

    // 标准写法：events/name/value 三个固定键
    if ("events" in record || "name" in record) {
        const eventsRaw = typeof record.events === "string" ? record.events : "";
        const name = record.name;
        const value = record.value;

        if (!isFilter(name)) {
            errors.push(`必须为此条规则 ${JSON.stringify(rule)} 配置一个Cookie Name匹配条件`);
            return [];
        }
        if (value !== undefined && !isFilter(value)) {
            errors.push(`此条规则 ${JSON.stringify(rule)} 的 value 必须是字符串或正则，已忽略 value`);
        }

        const eventNames = splitEvents(eventsRaw, rule, errors);
        for (const eventName of eventNames) {
            rules.push(new DebuggerRule(eventName, name, isFilter(value) ? value : null));
        }
        return rules;
    }

    // 简化写法：键为事件名，值为名称匹配条件；value 为可选的全局值条件
    const sharedValue = record.value;
    const sharedValueFilter = isFilter(sharedValue) ? sharedValue : null;
    if (sharedValue !== undefined && !isFilter(sharedValue)) {
        errors.push(`此条规则 ${JSON.stringify(rule)} 的 value 必须是字符串或正则，已忽略 value`);
    }

    for (const key of Object.keys(record)) {
        if (NON_EVENT_KEYS.has(key)) {
            continue;
        }
        // 简化写法允许把多个事件拼在一个键上，如 {"add|update": "foo"}
        if (key.includes("|")) {
            const names = record[key];
            if (!isFilter(names)) {
                errors.push(`必须为此条规则 ${JSON.stringify(rule)} 配置一个Cookie Name匹配条件`);
                continue;
            }
            for (const eventName of splitEvents(key, rule, errors)) {
                rules.push(new DebuggerRule(eventName, names, sharedValueFilter));
            }
            continue;
        }
        if (!isValidEvent(key)) {
            errors.push(`此条规则 ${JSON.stringify(rule)} 的Cookie事件名字配置错误，必须为 add、delete、update 三种之一或者|分隔的组合，您配置的是 ${key}，仅忽略此无效事件`);
            continue;
        }
        const name = record[key];
        if (!isFilter(name)) {
            errors.push(`必须为此条规则 ${JSON.stringify(rule)} 配置一个Cookie Name匹配条件`);
            continue;
        }
        rules.push(new DebuggerRule(key, name, sharedValueFilter));
    }

    // 对象上没有可识别的事件键时，同样给出提示，而不是静默丢弃
    if (rules.length === 0 && !("events" in record)) {
        errors.push(`此条规则 ${JSON.stringify(rule)} 没有可识别的配置，已忽略`);
    }
    return rules;
}

/** 把 "add | update" 之类的字符串拆成合法事件名；非法项记入错误 */
function splitEvents(eventsRaw: string, rule: RuleInput, errors: string[]): CookieEventType[] {
    const names = eventsRaw.trim() === "" ? [...VALID_EVENTS] : eventsRaw.split("|");
    const result: CookieEventType[] = [];
    for (const raw of names) {
        const eventName = raw.trim();
        if (eventName === "") {
            continue;
        }
        if (!isValidEvent(eventName)) {
            errors.push(`此条规则 ${JSON.stringify(rule)} 的Cookie事件名字配置错误，必须为 add、delete、update 三种之一或者|分隔的组合，您配置的是 ${eventName}，仅忽略此无效事件`);
            continue;
        }
        result.push(eventName);
    }
    return result;
}

/**
 * 将规则整理为标准规则
 *
 * 配置错误的规则被忽略，其它规则照常生效；所有错误汇总后一次打印。
 *
 * @param inputs 用户规则
 * @returns 标准规则集合与错误清单
 */
export function standardizeRules(inputs: readonly RuleInput[]): { rules: DebuggerRuleType[]; errors: string[] } {
    const errors: string[] = [];
    const rules: DebuggerRuleType[] = [];
    for (const input of inputs) {
        rules.push(...expandRule(input, errors));
    }
    return { rules, errors };
}

/**
 * 标准化并打印错误
 *
 * 这是装配入口使用的版本：错误以旧版同样的醒目样式汇总输出。
 */
export function standardizingRules(inputs: readonly RuleInput[]): DebuggerRuleType[] {
    const { rules, errors } = standardizeRules(inputs);
    if (errors.length) {
        // 保持旧版观感：错误字号放大 1.5 倍（由日志模块负责）
        logRuleConfigErrors(errors);
    }
    return rules;
}
