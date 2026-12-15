/**
 * 断点列表视图
 *
 * 职责：把 debuggerRules 渲染成列表；提供格式化与列表 HTML 生成。
 * 不做什么：不修改规则（增删由模态框负责）。
 * 属于哪层：adapters
 */
import { debuggerRules } from '../../../cookie-monitor/rules';
import { logger } from '../../../logger';
import type { RuleInput } from '../../../types';

/**
 * 创建断点列表视图
 * @returns 断点列表HTML字符串
 */
export function createBreakpointsView(): string {
    try {
        return `
            <div class="jscookie-breakpoints-view">
                <div class="jscookie-view-header">
                    <h3>Cookie断点规则配置</h3>
                    <p class="jscookie-description">
                        在这里配置触发断点的Cookie规则，支持字符串匹配和正则表达式。
                    </p>
                </div>
                
                <div class="jscookie-breakpoint-list">
                    ${generateBreakpointsList()}
                </div>
                
                <div class="jscookie-breakpoint-form">
                    <div class="jscookie-form-row">
                        <button class="jscookie-btn jscookie-btn-primary jscookie-add-breakpoint-btn">
                            添加新规则
                        </button>
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        logger.error('创建断点列表视图失败', error);
        return '<div class="jscookie-error">加载断点列表失败</div>';
    }
}

/**
 * 生成断点规则列表HTML
 * @returns 断点规则列表HTML字符串
 */
export function generateBreakpointsList(): string {
    if (!debuggerRules || debuggerRules.length === 0) {
        return `
            <div class="jscookie-empty-list">
                <p>暂无断点规则，点击下方按钮添加。</p>
            </div>
        `;
    }
    
    const ruleItems = debuggerRules.map((rule, index) => {
        const ruleDisplayText = formatRule(rule);
        
        return `
            <div class="jscookie-breakpoint-item" data-index="${index}">
                <div class="jscookie-breakpoint-content">
                    ${ruleDisplayText}
                </div>
                <div class="jscookie-breakpoint-actions">
                    <button class="jscookie-btn jscookie-btn-secondary jscookie-edit-rule-btn" data-index="${index}">
                        编辑
                    </button>
                    <button class="jscookie-btn jscookie-btn-secondary jscookie-delete-rule-btn" data-index="${index}">
                        删除
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    return `
        <div class="jscookie-breakpoint-items">
            ${ruleItems}
        </div>
    `;
}

/** 把匹配条件渲染成可读文本 */
function formatFilter(filter: unknown): string {
    if (typeof filter === 'string') {
        return `"${filter}"`;
    }
    if (filter instanceof RegExp) {
        return filter.toString();
    }
    return String(filter);
}

/** 把一条规则（原始输入）渲染成列表里显示的文字 */
export function formatRule(rule: RuleInput): string {
    if (typeof rule === 'string' || rule instanceof RegExp) {
        return rule instanceof RegExp
            ? `Cookie名称匹配正则: ${rule.toString()}`
            : `Cookie名称包含: "${rule}"`;
    }
    if (rule && typeof rule === 'object') {
        return formatObjectRule(rule as Record<string, unknown>);
    }
    return '无效规则';
}

/**
 * 格式化对象类型的规则为可读文本
 * @param rule 规则对象
 * @returns 格式化后的规则文本
 */
function formatObjectRule(rule: Record<string, unknown>): string {
    try {
        const parts: string[] = [];
        
        // 标准写法：events/name/value
        if ('events' in rule || 'name' in rule) {
            if (rule.events) {
                parts.push(`事件: ${String(rule.events)}`);
            }
            if (rule.name) {
                parts.push(`Cookie名称: ${formatFilter(rule.name)}`);
            }
            if (rule.value) {
                parts.push(`Cookie值: ${formatFilter(rule.value)}`);
            }
            return parts.join(', ');
        }

        // 简化写法：键即事件名
        const eventKeys = ['add', 'update', 'delete'];
        for (const key of eventKeys) {
            if (key in rule) {
                parts.push(`${key}: ${formatFilter(rule[key])}`);
            }
        }
        if (rule.value) {
            parts.push(`Cookie值: ${formatFilter(rule.value)}`);
        }

        return parts.join(', ');
    } catch (error) {
        return '无效规则';
    }
} 