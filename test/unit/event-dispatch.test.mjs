
import { test } from "node:test";
import assert from "node:assert/strict";

// 提供一个最小 document 桩：记录当前 cookie，供 parser 读取
const jars = new Map();
globalThis.document = {
    get cookie() {
        return [...jars.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(value) {
        const first = String(value).split(";")[0];
        const [k, v] = first.split("=");
        if (value.includes("Thu, 01 Jan 1970")) jars.delete(k); else jars.set(k, v);
    },
};
globalThis.console = { log() {}, warn() {}, error() {} };

const { cc11001100_onSetCookie } = await import("../../src/events/handlers.ts");

test("首次写入判定为新增", () => {
    jars.clear();
    document.cookie = "a=1; path=/";
    cc11001100_onSetCookie("a=1; path=/");
    assert.equal(jars.get("a"), "1");
});

test("已存在再写判定为更新", () => {
    jars.clear();
    document.cookie = "b=1";
    cc11001100_onSetCookie("b=1");
    document.cookie = "b=2";
    cc11001100_onSetCookie("b=2");
    assert.equal(jars.get("b"), "2");
});

test("过期时间早于当前判定为删除", () => {
    jars.clear();
    document.cookie = "c=1";
    cc11001100_onSetCookie("c=1");
    document.cookie = "c=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    cc11001100_onSetCookie("c=; expires=Thu, 01 Jan 1970 00:00:00 GMT");
    assert.equal(jars.has("c"), false);
});
