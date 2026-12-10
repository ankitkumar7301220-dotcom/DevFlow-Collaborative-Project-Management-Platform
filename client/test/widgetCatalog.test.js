import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILTIN_WIDGET_DEFINITIONS,
  addWidgetToLayout,
  createWidgetRegistry,
  getDefaultDashboardLayout,
  moveWidgetByOffset,
  normalizeWidgetConfig,
  removeWidgetFromLayout,
  reorderWidgets,
  updateWidgetConfigInLayout,
  validateLayoutWidgets,
} from '../src/features/dashboard/widgetCatalog.js';

test('widget registry exposes all 6 built-in widgets with unique IDs and default layout', () => {
  const registry = createWidgetRegistry();
  const list = registry.list();
  assert.equal(list.length, 6);
  assert.deepEqual(
    list.map((w) => w.id),
    [
      'project-overview',
      'my-tasks',
      'recent-activities',
      'team-members',
      'task-statistics',
      'upcoming-deadlines',
    ]
  );

  const defaults = getDefaultDashboardLayout(registry);
  assert.equal(defaults.length, 4);
  assert.deepEqual(
    defaults.map((w) => w.id),
    ['project-overview', 'my-tasks', 'task-statistics', 'upcoming-deadlines']
  );
});

test('widget registry is extensible and rejects duplicate or invalid widget definitions', () => {
  const registry = createWidgetRegistry(BUILTIN_WIDGET_DEFINITIONS);
  const custom = registry.register({
    id: 'sprint-velocity',
    title: 'Sprint Velocity',
    description: 'Tracks story points completed per sprint.',
    category: 'Analytics',
    defaultConfig: { sprints: 4 },
    supportedConfig: { sprints: { type: 'number', label: 'Sprints', min: 1, max: 12 } },
  });

  assert.equal(custom.id, 'sprint-velocity');
  assert.equal(registry.has('sprint-velocity'), true);

  assert.throws(
    () =>
      registry.register({
        id: 'sprint-velocity',
        title: 'Duplicate',
        description: 'Duplicate ID should fail',
      }),
    /Duplicate widget registration/
  );

  assert.throws(
    () => registry.register({ id: 'Invalid ID!', title: 'Bad', description: 'Bad id' }),
    /lowercase alphanumeric/
  );
});

test('addWidgetToLayout adds supported widgets and prevents duplicate or unsupported widgets', () => {
  const initial = getDefaultDashboardLayout();
  const added = addWidgetToLayout(initial, 'recent-activities');
  assert.equal(added.error, null);
  assert.equal(added.widgets.length, 5);
  assert.equal(added.widgets.at(-1).id, 'recent-activities');

  const duplicate = addWidgetToLayout(added.widgets, 'recent-activities');
  assert.match(duplicate.error, /already on your dashboard/i);
  assert.equal(duplicate.widgets.length, 5);

  const unsupported = addWidgetToLayout(added.widgets, 'unknown-widget');
  assert.match(unsupported.error, /Unsupported widget/);
  assert.equal(unsupported.widgets.length, 5);
});

test('removeWidgetFromLayout removes widgets and blocks removing the last widget', () => {
  const initial = getDefaultDashboardLayout();
  const step1 = removeWidgetFromLayout(initial, 'upcoming-deadlines');
  assert.equal(step1.error, null);
  assert.equal(step1.widgets.length, 3);

  const single = [{ id: 'project-overview', config: { showArchived: false } }];
  const blocked = removeWidgetFromLayout(single, 'project-overview');
  assert.match(blocked.error, /at least one widget/i);
  assert.equal(blocked.widgets.length, 1);
});

test('reorderWidgets and moveWidgetByOffset update widget positions accurately', () => {
  const initial = getDefaultDashboardLayout();
  const dragged = reorderWidgets(initial, 'upcoming-deadlines', 'project-overview');
  assert.deepEqual(
    dragged.map((w) => w.id),
    ['upcoming-deadlines', 'project-overview', 'my-tasks', 'task-statistics']
  );

  const movedRight = moveWidgetByOffset(dragged, 'upcoming-deadlines', 2);
  assert.deepEqual(
    movedRight.map((w) => w.id),
    ['project-overview', 'my-tasks', 'upcoming-deadlines', 'task-statistics']
  );

  // Out-of-bounds moves are no-ops.
  assert.equal(moveWidgetByOffset(movedRight, 'project-overview', -1), movedRight);
  assert.equal(moveWidgetByOffset(movedRight, 'task-statistics', 1), movedRight);
});

test('validateLayoutWidgets rejects empty, duplicate, and unsupported widgets and normalizes config', () => {
  const emptyCheck = validateLayoutWidgets([]);
  assert.equal(emptyCheck.valid, false);

  const invalidCheck = validateLayoutWidgets([
    { id: 'project-overview', config: { showArchived: true } },
    { id: 'project-overview' },
    { id: 'not-real' },
  ]);
  assert.equal(invalidCheck.valid, false);
  assert.deepEqual(invalidCheck.unsupportedIds, ['not-real']);
  assert.equal(invalidCheck.normalized.length, 1);
  assert.equal(invalidCheck.normalized[0].config.showArchived, true);

  const updated = updateWidgetConfigInLayout(
    [{ id: 'my-tasks', config: { limit: 5, showCompleted: false } }],
    'my-tasks',
    { limit: 10, showCompleted: true }
  );
  assert.deepEqual(updated[0].config, { limit: 10, showCompleted: true });

  // Invalid config fields fall back safely to defaults.
  assert.deepEqual(normalizeWidgetConfig('my-tasks', { limit: 999, showCompleted: 'yes' }), {
    limit: 5,
    showCompleted: false,
  });
});
