import { apiRequest } from '../../api/client.js';
import { validateLayoutWidgets } from './widgetCatalog.js';

export async function fetchWidgetCatalog(options = {}) {
  const response = await apiRequest('/dashboard/widgets', options);
  return response?.data?.widgets || [];
}

export async function fetchDashboardPreferences(options = {}) {
  const response = await apiRequest('/dashboard/preferences', options);
  const rawWidgets = response?.data?.widgets;
  const validation = validateLayoutWidgets(rawWidgets);
  return {
    widgets: validation.normalized.length > 0 ? validation.normalized : rawWidgets || [],
    unsupportedIds: validation.unsupportedIds,
    isDefault: Boolean(response?.data?.isDefault),
    updatedAt: response?.data?.updatedAt || null,
  };
}

export async function saveDashboardPreferences(widgets, options = {}) {
  const validation = validateLayoutWidgets(widgets);
  if (!validation.valid) {
    throw new Error(validation.errors[0] || 'Invalid dashboard layout');
  }

  const response = await apiRequest('/dashboard/preferences', {
    ...options,
    method: 'PUT',
    body: { widgets: validation.normalized },
  });

  return {
    widgets: response?.data?.widgets || validation.normalized,
    isDefault: Boolean(response?.data?.isDefault),
    updatedAt: response?.data?.updatedAt || null,
  };
}

export async function resetDashboardPreferences(options = {}) {
  const response = await apiRequest('/dashboard/preferences', {
    ...options,
    method: 'DELETE',
  });

  return {
    widgets: response?.data?.widgets || [],
    isDefault: true,
    updatedAt: null,
  };
}
