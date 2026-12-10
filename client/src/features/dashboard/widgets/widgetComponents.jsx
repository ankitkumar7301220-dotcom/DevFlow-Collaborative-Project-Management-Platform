import ProjectOverviewWidget from './ProjectOverviewWidget.jsx';
import MyTasksWidget from './MyTasksWidget.jsx';
import RecentActivitiesWidget from './RecentActivitiesWidget.jsx';
import TeamMembersWidget from './TeamMembersWidget.jsx';
import TaskStatisticsWidget from './TaskStatisticsWidget.jsx';
import UpcomingDeadlinesWidget from './UpcomingDeadlinesWidget.jsx';
import { widgetRegistry } from '../widgetCatalog.js';

const COMPONENT_MAP = new Map([
  ['project-overview', ProjectOverviewWidget],
  ['my-tasks', MyTasksWidget],
  ['recent-activities', RecentActivitiesWidget],
  ['team-members', TeamMembersWidget],
  ['task-statistics', TaskStatisticsWidget],
  ['upcoming-deadlines', UpcomingDeadlinesWidget],
]);

/**
 * Resolves and validates a widget component before rendering.
 * Returns null when the widget is unsupported or unregistered.
 */
export function resolveWidgetComponent(widgetId) {
  if (!widgetRegistry.has(widgetId)) return null;
  const Component = COMPONENT_MAP.get(widgetId);
  return typeof Component === 'function' ? Component : null;
}
