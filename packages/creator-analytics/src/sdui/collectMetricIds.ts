import type { AnalyticsSduiNode } from './types';

/**
 * Collects all metric IDs referenced within an SDUI subtree (excluding nested
 * `GroupScope` boundaries unless `includeNestedScopes` is set) so a scope can
 * automatically infer retention bounds and supported granularities.
 */
export const collectMetricIdsFromSduiNode = (
  node: AnalyticsSduiNode,
  includeNestedScopes = false,
  onMetric?: (id: string, type: AnalyticsSduiNode['type']) => void,
): string[] => {
  const seen = new Set<string>();

  const visit = (current: AnalyticsSduiNode): void => {
    const collect = (id: string) => {
      seen.add(id);
      onMetric?.(id, current.type);
    };
    switch (current.type) {
      case 'Chart':
        collect(current.metricId);
        if (current.secondaryMetricId) {
          collect(current.secondaryMetricId);
        }
        break;
      case 'TimeComparatorChart':
        collect(current.metricId);
        break;
      case 'TabbedTimeComparatorChart':
        for (const tab of current.tabs) {
          collect(tab.metricId);
        }
        break;
      case 'TabbedChart':
        for (const tab of current.tabs) {
          collect(tab.metricId);
        }
        break;
      case 'Table':
        collect(current.metricId);
        break;
      case 'TabbedTable':
        for (const tab of current.tabs) {
          if (tab.table) {
            collect(tab.table.metricId);
          }
          if (tab.control) {
            for (const opt of tab.control.options) {
              collect(opt.table.metricId);
            }
          }
        }
        break;
      case 'SummaryCard':
      case 'SummaryItem':
        collect(current.metricId);
        break;
      case 'ChartGrid':
        for (const item of current.items) {
          visit(item.child);
        }
        break;
      case 'SpecialLayout':
        if (current.layoutType === 'VerticalPriorityLayout') {
          for (const item of current.firstColumn) {
            visit(item);
          }
          for (const item of current.secondColumn) {
            visit(item);
          }
        } else if (current.layoutType === 'DropdownSelectorLayout') {
          for (const item of current.items) {
            visit(item.child);
          }
        } else if (current.layoutType !== 'SectionTitle') {
          for (const item of current.items) {
            visit(item);
          }
        }
        break;
      case 'ControlledSubcontext':
        visit(current.body);
        break;
      case 'SurfaceLayout':
        if (current.tabs) {
          for (const tab of current.tabs) {
            visit(tab.content);
          }
        }
        if (current.children) {
          for (const child of current.children) {
            visit(child);
          }
        }
        break;
      case 'GroupScope':
        if (includeNestedScopes) {
          for (const child of current.children) {
            visit(child);
          }
        }
        break;
      case 'ControlBar':
      case 'FilterChips':
      case 'SectionHeader':
      case 'ChartPlaceholder':
      case 'Custom':
        break;
      default: {
        const exhaustiveCheck: never = current;
        throw new Error(`Unhandled SDUI node type: ${String(exhaustiveCheck)}`);
      }
    }
  };

  visit(node);
  return Array.from(seen);
};
