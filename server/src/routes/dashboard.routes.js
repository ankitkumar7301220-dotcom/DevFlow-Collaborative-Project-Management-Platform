import { Router } from 'express';
import { dashboardPreferencesBodySchema } from '../config/dashboard-widgets.js';
import { createDashboardPreferencesController } from '../controllers/dashboard-preferences.controller.js';
import { requireAuth as defaultRequireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { createDashboardPreferencesService } from '../services/dashboard-preferences.service.js';

export function createDashboardRouter({
  db,
  authMiddleware = defaultRequireAuth,
  service = db ? createDashboardPreferencesService({ db }) : undefined,
} = {}) {
  const router = Router();
  const controller = createDashboardPreferencesController({ service });

  router.get('/widgets', controller.getDashboardWidgets);
  router.get('/preferences', authMiddleware, controller.getDashboardPreferences);
  router.put(
    '/preferences',
    authMiddleware,
    validateRequest({ body: dashboardPreferencesBodySchema }),
    controller.updateDashboardPreferences
  );
  router.delete('/preferences', authMiddleware, controller.resetDashboardPreferences);

  return router;
}

export default createDashboardRouter();
