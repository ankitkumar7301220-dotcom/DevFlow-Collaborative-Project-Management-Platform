import { useMemo, useState } from 'react';
import { widgetRegistry } from './widgetCatalog.js';

export default function CustomizationPanel({
  activeWidgets,
  hasUnsavedChanges,
  isSaving,
  onAddWidget,
  onSaveLayout,
  onResetDefaults,
  onClose,
}) {
  const [query, setQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const activeIds = useMemo(
    () => new Set(activeWidgets.map((widget) => widget.id)),
    [activeWidgets]
  );

  const catalogWidgets = useMemo(() => {
    const all = widgetRegistry.list();
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return all;
    return all.filter(
      (widget) =>
        widget.title.toLowerCase().includes(normalizedQuery) ||
        widget.description.toLowerCase().includes(normalizedQuery) ||
        widget.category.toLowerCase().includes(normalizedQuery)
    );
  }, [query]);

  const availableCount = widgetRegistry
    .list()
    .filter((widget) => !activeIds.has(widget.id)).length;

  return (
    <aside className="customization-panel" aria-label="Customize dashboard widgets">
      <div className="panel-header">
        <div>
          <p className="eyebrow">WIDGET CATALOG</p>
          <h2>Customize your dashboard</h2>
          <p className="panel-subtitle">
            Add widgets, drag handles (or use arrow buttons) to reorder, then save your layout.
          </p>
        </div>
        <button type="button" className="secondary btn-compact" onClick={onClose}>
          Done
        </button>
      </div>

      <div className="panel-toolbar">
        <label className="sr-only" htmlFor="widget-catalog-search">
          Filter widgets
        </label>
        <input
          id="widget-catalog-search"
          type="search"
          className="panel-search"
          placeholder="Filter widgets by name or category..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <div className="panel-actions">
          <button
            type="button"
            className="primary btn-compact"
            onClick={onSaveLayout}
            disabled={!hasUnsavedChanges || isSaving}
          >
            {isSaving ? 'Saving...' : 'Save layout'}
          </button>
          <button
            type="button"
            className="secondary btn-compact"
            onClick={() => setConfirmReset(true)}
            disabled={isSaving}
          >
            Reset defaults
          </button>
        </div>
      </div>

      {confirmReset && (
        <div
          className="confirm-dialog"
          role="alertdialog"
          aria-labelledby="reset-confirm-title"
          aria-describedby="reset-confirm-desc"
        >
          <div>
            <strong id="reset-confirm-title">Reset dashboard to defaults?</strong>
            <p id="reset-confirm-desc" className="widget-meta">
              This will discard your custom widget selection, order, and widget settings.
            </p>
          </div>
          <div className="confirm-actions">
            <button
              type="button"
              className="btn-danger-solid btn-compact"
              onClick={() => {
                setConfirmReset(false);
                onResetDefaults();
              }}
            >
              Confirm reset
            </button>
            <button
              type="button"
              className="secondary btn-compact"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {catalogWidgets.length === 0 ? (
        <div className="catalog-empty" role="status">
          <p>No widgets match &ldquo;{query.trim()}&rdquo;.</p>
          <button type="button" className="btn-ghost" onClick={() => setQuery('')}>
            Clear filter
          </button>
        </div>
      ) : (
        <div className="catalog-grid">
          {catalogWidgets.map((widget) => {
            const isAdded = activeIds.has(widget.id);
            return (
              <div key={widget.id} className="catalog-item">
                <div className="catalog-item-header">
                  <span className="widget-eyebrow">{widget.category}</span>
                  {isAdded && <span className="badge badge-added">Added</span>}
                </div>
                <h3>{widget.title}</h3>
                <p>{widget.description}</p>
                <button
                  type="button"
                  className={isAdded ? 'btn-disabled btn-compact' : 'primary btn-compact'}
                  disabled={isAdded}
                  onClick={() => onAddWidget(widget.id)}
                >
                  {isAdded ? 'Already added' : 'Add widget'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {availableCount === 0 && catalogWidgets.length > 0 && (
        <p className="panel-note" role="status">
          All available catalog widgets are currently on your dashboard.
        </p>
      )}
    </aside>
  );
}
