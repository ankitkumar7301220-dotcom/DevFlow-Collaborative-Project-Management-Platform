import { dashboardPreferencesService } from '../services/dashboard-preferences.service.js';

export function createDashboardPreferencesController({ service = dashboardPreferencesService } = {}) {
  return {
    getDashboardWidgets(_req, res) {
      return res.status(200).json({
        success: true,
        message: 'Dashboard widget catalog fetched successfully',
        data: {
          widgets: service.getCatalog(),
        },
      });
    },

    async getDashboardPreferences(req, res, next) {
      try {
        const preferences = await service.getPreferencesForUser(req.user.id);
        return res.status(200).json({
          success: true,
          message: 'Dashboard preferences fetched successfully',
          data: preferences,
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateDashboardPreferences(req, res, next) {
      try {
        const { widgets } = req.validated.body;
        const preferences = await service.savePreferencesForUser(req.user.id, widgets);
        return res.status(200).json({
          success: true,
          message: 'Dashboard preferences saved successfully',
          data: preferences,
        });
      } catch (error) {
        return next(error);
      }
    },

    async resetDashboardPreferences(req, res, next) {
      try {
        const preferences = await service.resetPreferencesForUser(req.user.id);
        return res.status(200).json({
          success: true,
          message: 'Dashboard preferences reset to defaults',
          data: preferences,
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

export const dashboardPreferencesController = createDashboardPreferencesController();
