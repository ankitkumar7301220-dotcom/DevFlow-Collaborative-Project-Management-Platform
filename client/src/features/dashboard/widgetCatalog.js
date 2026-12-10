export const BUILTIN_WIDGET_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: 'project-overview',
    title: 'Project Overview',
    description: 'Track active projects, milestones, and overall workspace delivery health.',
    category: 'Workspace',
    defaultSpan: 'wide',
    defaultConfig: Object.freeze({ showArchived: false }),
    supportedConfig: Object.freeze({
      showArchived: Object.freeze({ type: 'boolean', label: 'Include archived projects' }),
    }),
  }),
  Object.freeze({
    id: 'my-tasks',
    title: 'My Tasks',
    description: 'Focus on tasks assigned to you with quick priority and status visibility.',
    category: 'Execution',
    defaultSpan: 'standard',
    defaultConfig: Object.freeze({ limit: 5, showCompleted: false }),
    supportedConfig: Object.freeze({
      limit: Object.freeze({ type: 'number', label: 'Visible tasks', min: 1, max: 20 }),
      showCompleted: Object.freeze({ type: 'boolean', label: 'Show completed tasks' }),
    }),
  }),
  Object.freeze({
    id: 'recent-activities',
    title: 'Recent Activities',
    description: 'Follow recent workspace updates, task transitions, and team collaboration.',
    category: 'Collaboration',
    defaultSpan: 'standard',
    defaultConfig: Object.freeze({ limit: 5 }),
    supportedConfig: Object.freeze({
      limit: Object.freeze({ type: 'number', label: 'Activity items', min: 1, max: 20 }),
    }),
  }),
  Object.freeze({
    id: 'team-members',
    title: 'Team Members',
    description: 'View active workspace collaborators, roles, and current availability.',
    category: 'Collaboration',
    defaultSpan: 'standard',
    defaultConfig: Object.freeze({ limit: 6 }),
    supportedConfig: Object.freeze({
      limit: Object.freeze({ type: 'number', label: 'Members shown', min: 1, max: 20 }),
    }),
  }),
  Object.freeze({
    id: 'task-statistics',
    title: 'Task Statistics',
    description: 'Monitor task distribution across Todo, In Progress, and Completed states.',
    category: 'Analytics',
    defaultSpan: 'standard',
    defaultConfig: Object.freeze({ timeframe: '7d' }),
    supportedConfig: Object.freeze({
      timeframe: Object.freeze({
        type: 'enum',
        label: 'Timeframe',
        options: Object.freeze(['7d', '30d', '90d']),
      }),
    }),
  }),
  Object.freeze({
    id: 'upcoming-deadlines',
    title: 'Upcoming Deadlines',
    description: 'Keep upcoming project and task due dates visible ahead of schedule.',
    category: 'Planning',
    defaultSpan: 'standard',
    defaultConfig: Object.freeze({ daysAhead: 14, limit: 5 }),
    supportedConfig: Object.freeze({
      daysAhead: Object.freeze({ type: 'number', label: 'Days ahead', min: 1, max: 90 }),
      limit: Object.freeze({ type: 'number', label: 'Deadlines shown', min: 1, max: 20 }),
    }),
  }),
]);

export const DEFAULT_DASHBOARD_WIDGET_IDS = Object.freeze([
  'project-overview',
  'my-tasks',
  'task-statistics',
  'upcoming-deadlines',
]);

export function validateWidgetDefinition(definition) {
  if (!definition || typeof definition !== 'object') {
    throw new Error('Widget definition must be an object');
  }
  const id = typeof definition.id === 'string' ? definition.id.trim() : '';
  if (!id || !/^[a-z0-9-]+$/.test(id)) {
    throw new Error('Widget definition requires a lowercase alphanumeric/hyphen id');
  }
  if (typeof definition.title !== 'string' || definition.title.trim().length === 0) {
    throw new Error(`Widget "${id}" requires a non-empty title`);
  }
  if (typeof definition.description !== 'string' || definition.description.trim().length === 0) {
    throw new Error(`Widget "${id}" requires a non-empty description`);
  }
  if (
    definition.defaultConfig !== undefined &&
    (definition.defaultConfig === null ||
      typeof definition.defaultConfig !== 'object' ||
      Array.isArray(definition.defaultConfig))
  ) {
    throw new Error(`Widget "${id}" defaultConfig must be an object`);
  }
  if (
    definition.supportedConfig !== undefined &&
    (definition.supportedConfig === null ||
      typeof definition.supportedConfig !== 'object' ||
      Array.isArray(definition.supportedConfig))
  ) {
    throw new Error(`Widget "${id}" supportedConfig must be an object`);
  }

  return Object.freeze({
    id,
    title: definition.title.trim(),
    description: definition.description.trim(),
    category:
      typeof definition.category === 'string' && definition.category.trim().length > 0
        ? definition.category.trim()
        : 'General',
    defaultSpan: definition.defaultSpan === 'wide' ? 'wide' : 'standard',
    defaultConfig: Object.freeze({ ...(definition.defaultConfig || {}) }),
    supportedConfig: Object.freeze({ ...(definition.supportedConfig || {}) }),
  });
}

/**
 * Extensible widget registry that validates definitions and rejects duplicates.
 */
export function createWidgetRegistry(initialDefinitions = BUILTIN_WIDGET_DEFINITIONS) {
  const registryMap = new Map();

  function register(definition) {
    const validated = validateWidgetDefinition(definition);
    if (registryMap.has(validated.id)) {
      throw new Error(`Duplicate widget registration is not allowed: "${validated.id}"`);
    }
    registryMap.set(validated.id, validated);
    return validated;
  }

  for (const def of initialDefinitions) {
    register(def);
  }

  return {
    register,
    has(id) {
      return typeof id === 'string' && registryMap.has(id);
    },
    get(id) {
      return typeof id === 'string' ? registryMap.get(id) || null : null;
    },
    list() {
      return Array.from(registryMap.values());
    },
  };
}

export const widgetRegistry = createWidgetRegistry();

export function normalizeWidgetConfig(widgetId, rawConfig = {}, registry = widgetRegistry) {
  const def = registry.get(widgetId);
  if (!def) return {};

  const next = { ...def.defaultConfig };
  if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
    return next;
  }

  for (const [key, rule] of Object.entries(def.supportedConfig)) {
    if (!(key in rawConfig)) continue;
    const value = rawConfig[key];
    if (rule.type === 'boolean' && typeof value === 'boolean') {
      next[key] = value;
    } else if (
      rule.type === 'number' &&
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= (rule.min ?? 1) &&
      value <= (rule.max ?? 100)
    ) {
      next[key] = value;
    } else if (
      rule.type === 'enum' &&
      typeof value === 'string' &&
      Array.isArray(rule.options) &&
      rule.options.includes(value)
    ) {
      next[key] = value;
    }
  }

  return next;
}

export function getDefaultDashboardLayout(registry = widgetRegistry) {
  return DEFAULT_DASHBOARD_WIDGET_IDS.filter((id) => registry.has(id)).map((id) => ({
    id,
    config: { ...registry.get(id).defaultConfig },
  }));
}

export function validateLayoutWidgets(widgets, registry = widgetRegistry) {
  const errors = [];
  const unsupportedIds = [];
  const normalized = [];
  const seen = new Set();

  if (!Array.isArray(widgets) || widgets.length === 0) {
    return {
      valid: false,
      errors: ['Dashboard must contain at least one widget.'],
      unsupportedIds,
      normalized,
    };
  }

  for (const item of widgets) {
    const id = typeof item?.id === 'string' ? item.id.trim() : '';
    if (!id || !registry.has(id)) {
      const badId = id || '(empty)';
      unsupportedIds.push(badId);
      errors.push(`Unsupported widget: ${badId}`);
      continue;
    }
    if (seen.has(id)) {
      errors.push(`Duplicate widget is not allowed: ${id}`);
      continue;
    }
    seen.add(id);
    normalized.push({
      id,
      config: normalizeWidgetConfig(id, item.config, registry),
    });
  }

  return {
    valid: errors.length === 0 && normalized.length > 0,
    errors,
    unsupportedIds,
    normalized,
  };
}

export function addWidgetToLayout(widgets, widgetId, registry = widgetRegistry) {
  const def = registry.get(widgetId);
  if (!def) {
    return { widgets, error: `Unsupported widget: ${widgetId}` };
  }
  if (widgets.some((item) => item.id === widgetId)) {
    return { widgets, error: `"${def.title}" is already on your dashboard.` };
  }
  return {
    widgets: [...widgets, { id: def.id, config: { ...def.defaultConfig } }],
    error: null,
  };
}

export function removeWidgetFromLayout(widgets, widgetId) {
  if (!Array.isArray(widgets) || widgets.length <= 1) {
    return {
      widgets,
      error: 'Your dashboard must keep at least one widget.',
    };
  }
  const next = widgets.filter((item) => item.id !== widgetId);
  if (next.length === widgets.length) {
    return { widgets, error: `Widget "${widgetId}" is not on the dashboard.` };
  }
  return { widgets: next, error: null };
}

export function reorderWidgets(widgets, activeId, overId) {
  if (!activeId || !overId || activeId === overId) {
    return widgets;
  }
  const oldIndex = widgets.findIndex((item) => item.id === activeId);
  const newIndex = widgets.findIndex((item) => item.id === overId);
  if (oldIndex === -1 || newIndex === -1) {
    return widgets;
  }
  const next = [...widgets];
  const [moved] = next.splice(oldIndex, 1);
  next.splice(newIndex, 0, moved);
  return next;
}

export function moveWidgetByOffset(widgets, widgetId, offset) {
  const currentIndex = widgets.findIndex((item) => item.id === widgetId);
  if (currentIndex === -1) return widgets;
  const targetIndex = currentIndex + offset;
  if (targetIndex < 0 || targetIndex >= widgets.length) return widgets;
  const next = [...widgets];
  const [moved] = next.splice(currentIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function updateWidgetConfigInLayout(widgets, widgetId, partialConfig, registry = widgetRegistry) {
  return widgets.map((item) => {
    if (item.id !== widgetId) return item;
    return {
      ...item,
      config: normalizeWidgetConfig(widgetId, { ...item.config, ...partialConfig }, registry),
    };
  });
}

export function areLayoutsEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((item, index) => {
    const other = b[index];
    if (!other || item.id !== other.id) return false;
    const keysA = Object.keys(item.config || {}).sort();
    const keysB = Object.keys(other.config || {}).sort();
    if (keysA.length !== keysB.length) return false;
    return keysA.every((key, i) => key === keysB[i] && item.config[key] === other.config[key]);
  });
}
