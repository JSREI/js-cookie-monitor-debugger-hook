/**
 * 调用栈位置
 *
 * 职责：从 Error().stack 里找出“页面代码中触发本次 cookie 操作的位置”。
 * 不做什么：不打印日志。
 * 属于哪层：shared
 */

/** 判定“这一帧属于本工具”的特征（函数名保留了 cc11001100 前缀作为命名空间） */
const SELF_MARKER = "cc11001100";

/**
 * 本工具自身的帧特征
 *
 * 构建产物不压缩函数名，因此可以按名字识别自己的帧；比数帧更稳，
 * 增删中间层也不会把内部帧误报成页面位置。
 */
const SELF_FRAME_NAMES = [
    "getCodeLocation",
    "buildStyledMessage",
    "shouldLog",
    "log",
    "debug",
    "info",
    "warn",
    "error",
    "logCookieEvent",
    "logRuleConfigErrors",
    "testDebuggerRules",
    "onAddCookie",
    "onUpdateCookie",
    "onDeleteCookie",
    "onReadCookie",
    "cc11001100_onSetCookie",
    "installCookieHooks",
    "addCookieHook",
    // 用户可能在菜单/UI 里调用日志，这些也是本工具自身的帧
    "registerMenu",
    "toggleDebugMode",
    "showModal",
    "hideModal",
    "saveSettings",
    "initUI",
];

/**
 * 取出调用栈中“页面触发点”的位置
 *
 * 旧实现：在栈里找包含 "cc11001100" 的帧，再固定跳两帧取页面位置。
 * 固定跳帧依赖当时的栈结构，一旦中间多/少一层（打包器会影响函数名，hook 与 handler 之间也会增删帧）
 * 就会把工具内部的帧当成页面位置，甚至取到 "Error" 栈头。
 *
 * 现在的做法：不数帧，直接找“第一帧不属于本工具、也不是浏览器包装帧”的帧。
 * 对 cookie 事件而言，栈形如：
 *   Error
 *     at Object.getCodeLocation        ← 本工具
 *     at Object.<anonymous>            ← 本工具
 *     at cc11001100_onSetCookie        ← 本工具（锚点）
 *     at HTMLDocument.set              ← 浏览器包装
 *     at http://127.0.0.1/:3:17        ← 页面代码 ← 目标
 */
export function getCodeLocation(): string {
    try {
        const callstack = (new Error().stack || "").split("\n");

        // 栈头是 "Error" 字样，不是帧
        const frames = callstack
            .map(line => line.trim())
            .filter(line => line.startsWith("at "));

        const isSelf = (frame: string): boolean =>
            frame.indexOf(SELF_MARKER) !== -1
            || frame.indexOf("JS Cookie Monitor") !== -1
            // 兼容两种呈现：顶层函数 `at log (`，以及 logger 对象上的 `at Object.log (`
            || SELF_FRAME_NAMES.some(name => frame.indexOf(`at ${name} (`) !== -1
                || frame.indexOf(`at Object.${name} (`) !== -1);

        // 浏览器包装帧，如 "at HTMLDocument.set (<anonymous>:…)" / "at Object.warn (…)"。
        // 注意不能只看"点号+方法名"：构建产物里 `logger` 对象的便捷方法也是这种形状，
        // 这里只处理真正由访问器触发的 get/set/define* 包装帧。
        const isBrowserWrapper = (frame: string): boolean =>
            /^\s*at (HTMLDocument|Document|Window|Object)\.(get|set|defineProperty|defineProperties)\s/.test(frame);

        for (const frame of frames) {
            // 本工具自身的帧与浏览器包装帧直接跳过，继续往下找页面代码
            if (isSelf(frame) || isBrowserWrapper(frame)) {
                continue;
            }
            // 不以页面 URL 开头的帧来自匿名脚本/工具自身，不作为“页面位置”
            if (/<anonymous>:(\d+):\d+\)?$/.test(frame)) {
                return "";
            }
            return frame;
        }

        // 全部帧都属于本工具/浏览器（如启动期的菜单注册日志）时返回空串，
        // 由调用方显示“未知位置”，避免把工具内部位置误报成页面位置。

        // 全部帧都属于本工具/浏览器时返回空串，由调用方显示“未知位置”
        return "";
    } catch {
        return "";
    }
}
