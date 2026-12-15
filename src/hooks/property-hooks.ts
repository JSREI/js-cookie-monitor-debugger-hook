/**
 * 属性钩子
 *
 * 职责：拦截 Object.defineProperty / Object.defineProperties，捕获页面为 document.cookie 自定义的访问器。
 * 不做什么：不处理其它属性（保持原样转发给原生实现）。
 * 属于哪层：capture
 *
 * 为什么需要：页面可能用 defineProperty 给 document.cookie 装上自己的 getter/setter。
 * 本工具必须记下这个访问器，并在自己的 getter/setter 里优先调用它，否则会破坏页面原逻辑。
 */
import { definePropertyIsMe, setRealDocumentCookieProperty } from "../cookie-monitor/config";

/** 带标记的描述符 */
type MarkedDescriptor = PropertyDescriptor & Record<string, unknown>;

/** 替换后仍保持 "native code" 外观，避免被页面的完整性检测识别 */
function disguiseAsNative(fn: Function, name: string): void {
    Object.defineProperty(fn, "toString", {
        value: () => `function ${name}() { [native code] }`,
        configurable: true,
        writable: true,
    });
}

/**
 * 安装属性钩子
 */
export function installPropertyHooks(): void {
    // 页面内部的 Object.defineProperty 需要能够劫持一下
    const originalDefineProperty = Object.defineProperty;
    Object.defineProperty = new Proxy(originalDefineProperty, {
        apply: function (target, thisArg, argArray: unknown[]) {
            const descriptor = argArray[2] as MarkedDescriptor | undefined;
            // 检查是否是自己调用的：本工具安装 hook 时会给描述符打标记
            const isMe = Boolean(descriptor && definePropertyIsMe in descriptor);
            // 检查是否在定义 document.cookie
            const isDocumentCookie = argArray[0] === document && argArray[1] === "cookie";

            if (!isMe && isDocumentCookie && descriptor) {
                // 记下页面自己的访问器，之后由本工具的 getter/setter 代为调用；
                // 不真正执行 defineProperty，保证 document.cookie 只有本工具这一层 hook
                setRealDocumentCookieProperty(descriptor);
                return;
            }
            // eslint-disable-next-line prefer-spread
            return target.apply(thisArg, argArray as [object, PropertyKey, PropertyDescriptor]);
        },
    });
    disguiseAsNative(Object.defineProperty, "defineProperty");

    // 把 Object.defineProperties 也给拦截了
    const originalDefineProperties = Object.defineProperties;
    Object.defineProperties = new Proxy(originalDefineProperties, {
        apply: function (target, thisArg, argArray: unknown[]) {
            // 可能是 Object.defineProperties(document, {"cookie": {...}})
            const descriptors = argArray[1] as Record<string, MarkedDescriptor> | undefined;
            const isDocumentCookie = argArray[0] === document && Boolean(descriptors && "cookie" in descriptors);

            if (isDocumentCookie && descriptors) {
                setRealDocumentCookieProperty(descriptors.cookie);
                // cookie 的 define 由本工具接管，从参数里摘掉；
                // 若还剩其它属性，则原样继续执行
                delete descriptors.cookie;
                if (Object.keys(descriptors).length === 0) {
                    return;
                }
            }
            // eslint-disable-next-line prefer-spread
            return target.apply(thisArg, argArray as [object, PropertyDescriptorMap]);
        },
    });
    disguiseAsNative(Object.defineProperties, "defineProperties");
}
