/**
 * 纯逻辑单元测试：解析与规则
 *
 * 这些函数不依赖浏览器，是重构中最容易回归的部分，因此优先覆盖。
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { splitKeyValue, genFormatArray } from "../../src/utils/format.ts";
import { parseSetCookie } from "../../src/events/parser.ts";
import { standardizeRules } from "../../src/rules/standardize.ts";
import { DebuggerRule } from "../../src/rules/debugger-rule.ts";

test("splitKeyValue 处理空串、多等号与非法转义", () => {
    assert.deepEqual(splitKeyValue(""), { key: "", value: "" });
    assert.deepEqual(splitKeyValue("a=b=c"), { key: "a", value: "b=c" });
    // 非法 URL 转义不应抛出，而是原样返回
    const broken = splitKeyValue("x=%E0%A4%A");
    assert.equal(broken.key, "x");
    assert.equal(broken.value, "%E0%A4%A");
});

test("genFormatArray 按参数的一半产出 %c%s", () => {
    assert.equal(genFormatArray(["s", "m"]), "%c%s");
    assert.equal(genFormatArray(["s", "m", "s", "m"]), "%c%s%c%s");
});

test("parseSetCookie 解析名称、值与 expires", () => {
    const pair = parseSetCookie("token=abc; Path=/; Expires=Wed, 26 Jul 2028 14:10:04 GMT");
    assert.equal(pair.name, "token");
    assert.equal(pair.value, "abc");
    assert.equal(pair.expires, new Date("Wed, 26 Jul 2028 14:10:04 GMT").getTime());
});

test("parseSetCookie 无 expires 时为会话 cookie", () => {
    const pair = parseSetCookie("session=xyz; Path=/");
    assert.equal(pair.expires, null);
});

test("parseSetCookie 兼容空字符串与首段缺失", () => {
    const pair = parseSetCookie("");
    assert.equal(pair.name, "");
    assert.equal(pair.value, "");
    assert.equal(pair.expires, null);
});

test("standardizeRules 支持字符串与正则", () => {
    const { rules, errors } = standardizeRules(["foo", /foo_\d+/]);
    assert.equal(errors.length, 0);
    assert.equal(rules.length, 2);
});

test("standardizeRules 展开 events 组合", () => {
    const { rules } = standardizeRules([{ events: "add | update", name: "token" }]);
    assert.equal(rules.length, 2);
});

test("standardizeRules 对简化对象按事件键展开", () => {
    const { rules } = standardizeRules([{ add: "a", update: "b", value: "v" }]);
    assert.equal(rules.length, 2);
});

test("standardizeRules 支持 {\"add|update\": name} 这种合并键写法", () => {
    const { rules, errors } = standardizeRules([{ "add|update": "foo" }]);
    assert.equal(errors.length, 0);
    assert.equal(rules.length, 2);
});

test("standardizeRules 忽略缺少 name 的规则并报告错误", () => {
    const { rules, errors } = standardizeRules([{ events: "add" }]);
    assert.equal(rules.length, 0);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /必须为此条规则/);
});

test("standardizeRules 忽略非法事件名并报告错误", () => {
    const { rules, errors } = standardizeRules([{ events: "add|olol", name: "x" }]);
    assert.equal(rules.length, 1);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /事件名字配置错误/);
});

test("DebuggerRule 按名称匹配字符串与正则", () => {
    const byName = new DebuggerRule("add", "token", null);
    assert.equal(byName.test("add", "token", "v"), true);
    assert.equal(byName.test("update", "token", "v"), false);
    assert.equal(new DebuggerRule(null, /tok/, null).test("add", "token", null), true);
});

test("DebuggerRule 名称或值任一命中即可", () => {
    const rule = new DebuggerRule(null, "token", /admin/);
    assert.equal(rule.test("update", "other", "is-admin"), true);
    assert.equal(rule.test("update", "other", "guest"), false);
});
