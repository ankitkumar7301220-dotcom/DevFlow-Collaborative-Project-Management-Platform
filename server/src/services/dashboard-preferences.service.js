import { prisma as defaultPrisma } from '../config/database.js';
import {
  getDefaultDashboardWidgets,
  getPublicWidgetCatalog,
  normalizeWidgetConfig,
  sanitizeStoredWidgets,
} from '../config/dashboard-widgets.js';

/**
 * Service managing per-user dashboard widget layout preferences.
 */
export function createDashboardPreferencesService({ db = defaultPrisma } = {}) {
  return {
    getCatalog() {
      return getPublicWidgetCatalog();
    },

    async getPreferencesForUser(userId) {
      const record = await db.dashboardPreference.findUnique({
        where: { userId },
        select: { layout: true, updatedAt: true },
      });

      if (!record) {
        return {
          widgets: getDefaultDashboardWidgets(),
          isDefault: true,
          updatedAt: null,
        };
      }

      return {
        widgets: sanitizeStoredWidgets(record.layout),
        isDefault: false,
        updatedAt: record.updatedAt,
      };
    },

    async savePreferencesForUser(userId, widgets) {
      const normalizedWidgets = widgets.map((widget) => ({
        id: widget.id,
        config: normalizeWidgetConfig(widget.id, widget.config),
      }));

      const saved = await db.dashboardPreference.upsert({
        where: { userId },
        create: {
          userId,
          layout: normalizedWidgets,
        },
        update: {
          layout: normalizedWidgets,
        },
        select: { layout: true, updatedAt: true },
      });

      return {
        widgets: sanitizeStoredWidgets(saved.layout),
        isDefault: false,
        updatedAt: saved.updatedAt,
      };
    },

    async resetPreferencesForUser(userId) {
      await db.dashboardPreference.deleteMany({
        where: { userId },
      });

      return {
        widgets: getDefaultDashboardWidgets(),
        isDefault: true,
        updatedAt: null,
      };
    },
  };
}

export const dashboardPreferencesService = createDashboardPreferencesService();
