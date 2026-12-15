/**
 * 油猴菜单
 *
 * 职责：注册油猴菜单项，提供打开面板与日志级别切换。
 * 不做什么：不实现面板与业务逻辑。
 * 属于哪层：adapters（宿主适配）
 */
import { showModal } from "../modal";
import { getLoggerConfig, logger, setLoggerConfig } from "../../logger";
import type { LogLevel } from "../../types";

/** localStorage 键：调试日志开关 */
const DEBUG_MODE_KEY = "jscookie-debug-mode";

/** 日志级别循环顺序 */
const LEVEL_CYCLE: readonly LogLevel[] = ["error", "warn", "info", "debug"];

/**
 * 注册油猴菜单
 */
export function registerMenu(): void {
    try {
        if (typeof GM_registerMenuCommand !== "undefined") {
            GM_registerMenuCommand("打开配置面板", showModal);
            GM_registerMenuCommand("切换日志级别", toggleDebugMode);
            logger.info("油猴菜单注册成功");
        } else {
            // 无油猴能力时退化为键盘快捷键
            addKeyboardShortcut();
            logger.warn("当前环境不支持GM_registerMenuCommand，已改用键盘快捷键");
        }
    } catch (error) {
        logger.error("注册油猴菜单失败", error);
    }
}

/**
 * 切换日志级别
 *
 * 旧实现只往 localStorage 写一个布尔值，却没有任何读取方，菜单看上去“生效”了实际没有。
 * 现在直接改写日志模块的配置，让开关真正生效。
 */
function toggleDebugMode(): void {
    const current = getLoggerConfig().level;
    const index = LEVEL_CYCLE.indexOf(current);
    const next = LEVEL_CYCLE[(index + 1) % LEVEL_CYCLE.length];

    setLoggerConfig({ level: next });
    try {
        localStorage.setItem(DEBUG_MODE_KEY, next);
    } catch {
        // 存储不可用不影响本次切换
    }
    logger.info(`日志级别已切换为 ${next}`);
}

/**
 * 添加键盘快捷键
 * 在不支持 GM_registerMenuCommand 的环境下使用
 */
function addKeyboardShortcut(): void {
    document.addEventListener("keydown", event => {
        // Ctrl/Cmd + Shift + J 打开配置面板
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "j") {
            showModal();
            event.preventDefault();
        }
    });
    logger.info("已添加键盘快捷键: Ctrl/Cmd + Shift + J 打开配置面板");
}

/**
 * 恢复上次的日志级别
 *
 * 与旧版不同：旧版只写不读；这里在装配时读取，让设置真正跨页面生效。
 */
export function restoreLoggerLevel(): void {
    try {
        const saved = localStorage.getItem(DEBUG_MODE_KEY) as LogLevel | null;
        if (saved && LEVEL_CYCLE.includes(saved)) {
            setLoggerConfig({ level: saved });
        }
    } catch {
        // 忽略：存储不可用时使用默认级别
    }
}
