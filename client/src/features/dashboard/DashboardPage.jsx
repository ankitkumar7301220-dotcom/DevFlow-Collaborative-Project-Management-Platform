import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Link } from 'react-router-dom';
import {
  fetchDashboardPreferences,
  resetDashboardPreferences,
  saveDashboardPreferences,
} from './dashboard.api.js';
import {
  addWidgetToLayout,
  areLayoutsEqual,
  getDefaultDashboardLayout,
  moveWidgetByOffset,
  removeWidgetFromLayout,
  reorderWidgets,
  updateWidgetConfigInLayout,
  widgetRegistry,
} from './widgetCatalog.js';
import CustomizationPanel from './CustomizationPanel.jsx';
import WidgetCard from './WidgetCard.jsx';

export default function DashboardPage() {
  const [savedWidgets, setSavedWidgets] = useState(() => getDefaultDashboardLayout());
  const [widgets, setWidgets] = useState(() => getDefaultDashboardLayout());
  const [loading, setLoading] = useState(true);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeDragId, setActiveDragId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loadWarning, setLoadWarning] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setLoadWarning(null);
    try {
      const result = await fetchDashboardPreferences();
      const loaded = result.widgets.length > 0 ? result.widgets : getDefaultDashboardLayout();
      setSavedWidgets(loaded);
      setWidgets(loaded);
      if (result.unsupportedIds.length > 0) {
        setLoadWarning(
          `Skipped unsupported stored widgets: ${result.unsupportedIds.join(', ')}.`
        );
      }
    } catch (error) {
      const fallback = getDefaultDashboardLayout();
      setSavedWidgets(fallback);
      setWidgets(fallback);
      if (error?.status === 401) {
        setLoadWarning(
          'Sign in to sync dashboard preferences with your account. Showing default workspace layout.'
        );
      } else {
        setLoadWarning(
          `Could not load saved dashboard preferences (${error?.message || 'API unavailable'}). Showing defaults.`
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const hasUnsavedChanges = useMemo(
    () => !areLayoutsEqual(savedWidgets, widgets),
    [savedWidgets, widgets]
  );

  function handleAddWidget(widgetId) {
    const result = addWidgetToLayout(widgets, widgetId);
    if (result.error) {
      setFeedback({ type: 'error', message: result.error });
      return;
    }
    setWidgets(result.widgets);
    setFeedback({
      type: 'info',
      message: `Added "${widgetRegistry.get(widgetId)?.title || widgetId}". Save layout to persist changes.`,
    });
  }

  function handleRemoveWidget(widgetId) {
    const result = removeWidgetFromLayout(widgets, widgetId);
    if (result.error) {
      setFeedback({ type: 'error', message: result.error });
      return;
    }
    setWidgets(result.widgets);
    setFeedback({
      type: 'info',
      message: `Removed "${widgetRegistry.get(widgetId)?.title || widgetId}". Save layout to persist changes.`,
    });
  }

  function handleMoveWidget(widgetId, offset) {
    const reordered = moveWidgetByOffset(widgets, widgetId, offset);
    if (reordered !== widgets) {
      setWidgets(reordered);
      setFeedback(null);
    }
  }

  function handleUpdateConfig(widgetId, partialConfig) {
    setWidgets((current) => updateWidgetConfigInLayout(current, widgetId, partialConfig));
    setFeedback(null);
  }

  function handleDragStart(event) {
    setActiveDragId(String(event.active.id));
  }

  function handleDragEnd(event) {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || active.id === over.id) return;
    setWidgets((current) => reorderWidgets(current, String(active.id), String(over.id)));
    setFeedback(null);
  }

  function handleDragCancel() {
    setActiveDragId(null);
  }

  async function handleSaveLayout() {
    setIsSaving(true);
    setFeedback(null);
    try {
      const saved = await saveDashboardPreferences(widgets);
      setSavedWidgets(saved.widgets);
      setWidgets(saved.widgets);
      setFeedback({ type: 'success', message: 'Dashboard layout saved to your account.' });
    } catch (error) {
      setFeedback({
        type: 'error',
        recoverable: true,
        message:
          error?.status === 401
            ? 'Authentication required to save preferences on the server. Your local edits remain intact below.'
            : `Failed to save dashboard layout: ${error?.message || 'Unexpected error'}`,
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleResetDefaults() {
    setIsSaving(true);
    setFeedback(null);
    try {
      const reset = await resetDashboardPreferences();
      const next = reset.widgets.length > 0 ? reset.widgets : getDefaultDashboardLayout();
      setSavedWidgets(next);
      setWidgets(next);
      setFeedback({ type: 'success', message: 'Dashboard restored to default widgets.' });
    } catch (error) {
      const defaults = getDefaultDashboardLayout();
      setWidgets(defaults);
      setFeedback({
        type: 'error',
        message:
          error?.status === 401
            ? 'Restored default widgets locally (server reset requires an authenticated session).'
            : `Server reset failed (${error?.message || 'API error'}); default widgets restored locally.`,
      });
    } finally {
      setIsSaving(false);
    }
  }

  function handleDiscardChanges() {
    setWidgets(savedWidgets);
    setFeedback({ type: 'info', message: 'Reverted unsaved dashboard changes.' });
  }

  const activeDragDefinition = activeDragId ? widgetRegistry.get(activeDragId) : null;

  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" to="/">
          ◈ DevFlow
        </Link>
        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/dashboard" aria-current="page">
            Dashboard
          </Link>
          <Link to="/api-docs">API docs</Link>
        </div>
      </nav>

      <section className="dashboard-header">
        <div>
          <p className="eyebrow">WORKSPACE DASHBOARD</p>
          <h1>Your team overview</h1>
          <p className="dashboard-subtitle">
            Monitor active projects, tasks, team activity, and upcoming deadlines in one view.
          </p>
        </div>
        <div className="dashboard-header-actions">
          <button
            type="button"
            className={isCustomizing ? 'secondary btn-compact' : 'primary btn-compact'}
            onClick={() => setIsCustomizing((open) => !open)}
            aria-expanded={isCustomizing}
          >
            {isCustomizing ? 'Close customization' : 'Customize dashboard'}
          </button>
        </div>
      </section>

      {loadWarning && (
        <div className="banner banner-warning" role="status">
          <span>{loadWarning}</span>
          <button type="button" className="btn-ghost" onClick={loadPreferences} disabled={loading}>
            Retry
          </button>
        </div>
      )}

      {feedback && (
        <div className={`banner banner-${feedback.type}`} role="status">
          <span>{feedback.message}</span>
          {feedback.recoverable && (
            <div className="banner-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={handleSaveLayout}
                disabled={isSaving}
              >
                Retry save
              </button>
              <button type="button" className="btn-ghost" onClick={handleDiscardChanges}>
                Discard changes
              </button>
            </div>
          )}
        </div>
      )}

      {isCustomizing && (
        <CustomizationPanel
          activeWidgets={widgets}
          hasUnsavedChanges={hasUnsavedChanges}
          isSaving={isSaving}
          onAddWidget={handleAddWidget}
          onSaveLayout={handleSaveLayout}
          onResetDefaults={handleResetDefaults}
          onClose={() => setIsCustomizing(false)}
        />
      )}

      {loading ? (
        <section className="dashboard-grid" aria-label="Loading dashboard">
          {[1, 2, 3, 4].map((slot) => (
            <div key={slot} className="widget-card skeleton-card" aria-hidden="true">
              <div className="skeleton-line skeleton-short" />
              <div className="skeleton-line skeleton-title" />
              <div className="skeleton-line" />
              <div className="skeleton-line" />
            </div>
          ))}
        </section>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext
            items={widgets.map((widget) => widget.id)}
            strategy={rectSortingStrategy}
          >
            <section className="dashboard-grid" aria-label="Dashboard widgets">
              {widgets.map((widget, index) => (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  index={index}
                  total={widgets.length}
                  isCustomizing={isCustomizing}
                  canRemove={widgets.length > 1}
                  onRemove={handleRemoveWidget}
                  onMove={handleMoveWidget}
                  onUpdateConfig={handleUpdateConfig}
                />
              ))}
            </section>
          </SortableContext>

          <DragOverlay>
            {activeDragDefinition ? (
              <div className="widget-card widget-drag-overlay">
                <header className="widget-header">
                  <div className="widget-title-group">
                    <span className="widget-eyebrow">{activeDragDefinition.category}</span>
                    <h2>{activeDragDefinition.title}</h2>
                  </div>
                </header>
                <p className="widget-meta">{activeDragDefinition.description}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <footer>DevFlow · Collaborative Project Management Platform</footer>
    </main>
  );
}
