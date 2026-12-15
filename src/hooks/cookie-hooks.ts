/**
 * Cookie 钩子
 *
 * 职责：拦截 document.cookie 的读取与写入，并在读取/写入时还原页面的真实访问器。
 * 不做什么：不判定事件类型（events/handlers 负责），不做规则匹配。
 * 属于哪层：capture
 *
 * 不变量：
 * - getter/setter 必须在 finally 里重新安装 hook，否则页面异常会让监控永久失效；
 * - 页面自己的访问器优先，本工具只在旁边观察，不改变页面语义。
 */
import { definePropertyIsMe, getRealDocumentCookieProperty, setRealDocumentCookieProperty } from "../cookie-monitor/config";
import { cc11001100_onSetCookie } from "../events";

/** document 上可能存在的自定义 cookie 访问器（仅用于类型表达） */
type CookieAccessorDescriptor = PropertyDescriptor & {
    get?: (this: Document) => string;
    set?: (this: Document, value: string) => void;
};

/**
 * 安装 cookie 钩子
 *
 * 这里刻意保持“反复 hook”的旧实现：
 * getter/setter 执行前先删除自己、执行后即使抛异常也在 finally 里重新安装。
 * 这样页面自己的访问器可以在不带本工具干扰的情况下完成读写，本工具只负责在旁边观察。
 */
export function installCookieHooks(): void {
    const addCookieHook = () => {
        const handler: PropertyDescriptor = {
            get: function (this: Document): string {
                // 先恢复原状，让后面的读取走页面/原生逻辑
                delete (document as unknown as Record<string, unknown>).cookie;

                try {
                    const realProperty = getRealDocumentCookieProperty() as CookieAccessorDescriptor | null;
                    if (realProperty && typeof realProperty.get === "function") {
                        // 页面自定义访问器执行期间，本工具的 hook 是下掉的，不会互相干扰
                        // fix #13：this 必须绑定为 document
                        return realProperty.get.call(document);
                    }
                    // 页面没有自定义访问器时，直接读原生 cookie；
                    // 此时 hook 已下掉，读取得到的是真实值
                    return document.cookie;
                } finally {
                    addCookieHook();
                }
            },
            set: function (this: Document, newValue: string): void {
                // 先触发事件判定，再真正写入
                cc11001100_onSetCookie(newValue);

                // 恢复原状
                delete (document as unknown as Record<string, unknown>).cookie;

                try {
                    const realProperty = getRealDocumentCookieProperty() as CookieAccessorDescriptor | null;
                    if (realProperty && typeof realProperty.set === "function") {
                        // 页面自定义 setter 生效时，其内部对 cookie 的操作同样会再次经过本工具的 setter，
                        // 因此事件不会丢；旧版注释里担心的盲区在反复 hook 方案下并不存在
                        realProperty.set.call(document, newValue);
                    } else {
                        document.cookie = newValue;
                    }
                } finally {
                    addCookieHook();
                }
            },
            configurable: true,
            enumerable: false,
        };
        // 打上标记，供 Object.defineProperty 的拦截器识别“这是本工具自己调的”
        (handler as Record<string, unknown>)[definePropertyIsMe] = true;
        Object.defineProperty(document, "cookie", handler);
    };

    addCookieHook();
}

/**
 * 解除 hook（主要供测试与诊断使用）
 *
 * 注意：解除后不再观察任何事件；若页面之后自己定义访问器，本工具也不会再记录。
 */
export function uninstallCookieHooks(): void {
    const descriptor = Object.getOwnPropertyDescriptor(document, "cookie");
    if (descriptor && (descriptor as Record<string, unknown>)[definePropertyIsMe]) {
        delete (document as unknown as Record<string, unknown>).cookie;
    }
    setRealDocumentCookieProperty(null);
}
