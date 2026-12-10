import { z } from 'zod';

/**
 * Canonical backend catalog of supported dashboard widgets and their allowed config schemas.
 */
export const DASHBOARD_WIDGET_CATALOG = Object.freeze([
  Object.freeze({
    id: 'project-overview',
    title: 'Project Overview',
    description: 'Track active projects, milestones, and overall workspace delivery health.',
    category: 'Workspace',
    defaultConfig: Object.freeze({ showArchived: false }),
    configSchema: z
      .object({
        showArchived: z.boolean().optional(),
      })
      .strict(),
  }),
  Object.freeze({
    id: 'my-tasks',
    title: 'My Tasks',
    description: 'Focus on tasks assigned to you with quick priority and status visibility.',
    category: 'Execution',
    defaultConfig: Object.freeze({ limit: 5, showCompleted: false }),
    configSchema: z
      .object({
        limit: z.number().int().min(1).max(20).optional(),
        showCompleted: z.boolean().optional(),
      })
      .strict(),
  }),
  Object.freeze({
    id: 'recent-activities',
    title: 'Recent Activities',
    description: 'Follow recent workspace updates, task transitions, and team collaboration.',
    category: 'Collaboration',
    defaultConfig: Object.freeze({ limit: 5 }),
    configSchema: z
      .object({
        limit: z.number().int().min(1).max(20).optional(),
      })
      .strict(),
  }),
  Object.freeze({
    id: 'team-members',
    title: 'Team Members',
    description: 'View active workspace collaborators, roles, and current availability.',
    category: 'Collaboration',
    defaultConfig: Object.freeze({ limit: 6 }),
    configSchema: z
      .object({
        limit: z.number().int().min(1).max(20).optional(),
      })
      .strict(),
  }),
  Object.freeze({
    id: 'task-statistics',
    title: 'Task Statistics',
    description: 'Monitor task distribution across Todo, In Progress, and Completed states.',
    category: 'Analytics',
    defaultConfig: Object.freeze({ timeframe: '7d' }),
    configSchema: z
      .object({
        timeframe: z.enum(['7d', '30d', '90d']).optional(),
      })
      .strict(),
  }),
  Object.freeze({
    id: 'upcoming-deadlines',
    title: 'Upcoming Deadlines',
    description: 'Keep upcoming project and task due dates visible ahead of schedule.',
    category: 'Planning',
    defaultConfig: Object.freeze({ daysAhead: 14, limit: 5 }),
    configSchema: z
      .object({
        daysAhead: z.number().int().min(1).max(90).optional(),
        limit: z.number().int().min(1).max(20).optional(),
      })
      .strict(),
  }),
]);

const WIDGET_MAP = new Map(DASHBOARD_WIDGET_CATALOG.map((widget) => [widget.id, widget]));

export const DEFAULT_DASHBOARD_WIDGET_IDS = Object.freeze([
  'project-overview',
  'my-tasks',
  'task-statistics',
  'upcoming-deadlines',
]);

export function getDefaultDashboardWidgets() {
  return DEFAULT_DASHBOARD_WIDGET_IDS.map((id) => {
    const def = WIDGET_MAP.get(id);
    return {
      id: def.id,
      config: { ...def.defaultConfig },
    };
  });
}

export function getPublicWidgetCatalog() {
  return DASHBOARD_WIDGET_CATALOG.map(({ id, title, description, category, defaultConfig }) => ({
    id,
    title,
    description,
    category,
    defaultConfig: { ...defaultConfig },
  }));
}

export function normalizeWidgetConfig(widgetId, rawConfig = {}) {
  const def = WIDGET_MAP.get(widgetId);
  if (!def) {
    throw new Error(`Unsupported widget ID: ${widgetId}`);
  }
  const parsed = def.configSchema.safeParse(rawConfig ?? {});
  if (!parsed.success) {
    return { ...def.defaultConfig };
  }
  return {
    ...def.defaultConfig,
    ...parsed.data,
  };
}

/**
 * Sanitizes stored database layout JSON so unsupported or duplicate entries cannot break rendering.
 */
export function sanitizeStoredWidgets(rawLayout) {
  if (!Array.isArray(rawLayout)) {
    return getDefaultDashboardWidgets();
  }

  const seen = new Set();
  const sanitized = [];

  for (const item of rawLayout) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!WIDGET_MAP.has(id) || seen.has(id)) continue;
    seen.add(id);
    sanitized.push({
      id,
      config: normalizeWidgetConfig(id, item.config),
    });
  }

  return sanitized.length > 0 ? sanitized : getDefaultDashboardWidgets();
}

const widgetItemSchema = z.object({
  id: z.string().trim().min(1, 'Widget ID is required'),
  config: z.record(z.unknown()).optional(),
});

export const dashboardPreferencesBodySchema = z.object({
  widgets: z
    .array(widgetItemSchema)
    .min(1, 'Dashboard must include at least one widget')
    .max(DASHBOARD_WIDGET_CATALOG.length, `Dashboard cannot exceed ${DASHBOARD_WIDGET_CATALOG.length} widgets`)
    .superRefine((widgets, ctx) => {
      const seen = new Set();

      widgets.forEach((widget, index) => {
        const def = WIDGET_MAP.get(widget.id);
        if (!def) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, 'id'],
            message: `Unsupported widget ID: ${widget.id}`,
          });
          return;
        }

        if (seen.has(widget.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, 'id'],
            message: `Duplicate widget ID is not allowed: ${widget.id}`,
          });
          return;
        }
        seen.add(widget.id);

        if (widget.config !== undefined) {
          const configResult = def.configSchema.safeParse(widget.config);
          if (!configResult.success) {
            for (const issue of configResult.error.issues) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: [index, 'config', ...issue.path],
                message: issue.message,
              });
            }
          }
        }
      });
    }),
});
