/**
 * 设置视图
 *
 * 职责：渲染全局设置表单（字体大小、日志级别、忽略未变化更新、read 断点开关）。
 * 不做什么：不读写配置，表单值由模态框保存时收集。
 * 属于哪层：adapters
 */
import { logger } from '../../../logger';
import { getConsoleLogFontSize, getIgnoreUpdateButNotChanged, getEventDebuggerConfig } from '../../../cookie-monitor/config';
import { getLoggerConfig } from '../../../logger';

/**
 * 创建设置视图
 * @returns 设置视图HTML字符串
 */
export function createSettingsView(): string {
    try {
        const fontSize = getConsoleLogFontSize();
        const ignoreUnchanged = getIgnoreUpdateButNotChanged();
        const logLevel = getLoggerConfig().level;
        const readBreakpointEnabled = getEventDebuggerConfig().read;
        
        return `
            <div class="jscookie-settings-view">
                <div class="jscookie-view-header">
                    <h3>全局设置</h3>
                    <p class="jscookie-description">
                        配置JS Cookie Monitor的全局设置。
                    </p>
                </div>
                
                <form class="jscookie-settings-form">
                    <div class="jscookie-form-section">
                        <h4>日志设置</h4>
                        
                        <div class="jscookie-form-row">
                            <label for="console-font-size">控制台日志字体大小</label>
                            <input type="number" id="console-font-size" name="fontSize" min="8" max="24" value="${fontSize}" />
                            <span class="jscookie-form-hint">px</span>
                        </div>
                        
                        <div class="jscookie-form-row">
                            <label for="log-level">日志级别</label>
                            <select id="log-level" name="logLevel">
                                ${["debug", "info", "warn", "error", "none"].map(level =>
                                    `<option value="${level}" ${level === logLevel ? "selected" : ""}>${
                                        ({ debug: "调试 (DEBUG)", info: "信息 (INFO)", warn: "警告 (WARN)", error: "错误 (ERROR)", none: "关闭 (NONE)" } as Record<string, string>)[level]
                                    }</option>`
                                ).join("")}
                            </select>
                        </div>
                    </div>
                    
                    <div class="jscookie-form-section">
                        <h4>Cookie监控设置</h4>
                        
                        <div class="jscookie-form-row checkbox-row">
                            <input type="checkbox" id="ignore-unchanged" name="ignoreUnchanged" ${ignoreUnchanged ? 'checked' : ''} />
                            <label for="ignore-unchanged">忽略值未变化的Cookie更新</label>
                        </div>
                        
                        <div class="jscookie-form-row checkbox-row">
                            <input type="checkbox" id="monitor-read" name="monitorRead" ${readBreakpointEnabled ? 'checked' : ''} />
                            <label for="monitor-read">读取Cookie时触发read断点（无头/自动化环境建议关闭）</label>
                        </div>
                    </div>
                </form>
            </div>
        `;
    } catch (error) {
        logger.error('创建设置视图失败', error);
        return '<div class="jscookie-error">加载设置失败</div>';
    }
} 