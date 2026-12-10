import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { widgetRegistry } from './widgetCatalog.js';
import UnsupportedWidgetFallback from './widgets/UnsupportedWidgetFallback.jsx';
import { resolveWidgetComponent } from './widgets/widgetComponents.jsx';

export default function WidgetCard({
  widget,
  index,
  total,
  isCustomizing,
  canRemove,
  onRemove,
  onMove,
  onUpdateConfig,
}) {
  const definition = widgetRegistry.get(widget.id);
  const WidgetComponent = resolveWidgetComponent(widget.id);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widget.id,
    disabled: !isCustomizing,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const spanClass = definition?.defaultSpan === 'wide' ? 'widget-card-wide' : '';
  const draggingClass = isDragging ? 'widget-card-dragging' : '';

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`widget-card ${spanClass} ${draggingClass}`.trim()}
      aria-label={definition ? definition.title : `Unsupported widget ${widget.id}`}
    >
      <header className="widget-header">
        <div className="widget-title-group">
          <span className="widget-eyebrow">{definition?.category || 'Unknown'}</span>
          <h2>{definition ? definition.title : `Unsupported (${widget.id})`}</h2>
        </div>

        {isCustomizing && (
          <div className="widget-controls" role="group" aria-label="Widget layout controls">
            <button
              type="button"
              className="icon-btn drag-handle"
              aria-label={`Drag to reorder ${definition?.title || widget.id}`}
              title="Drag to reorder"
              {...attributes}
              {...listeners}
            >
              ⋮⋮
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onMove(widget.id, -1)}
              disabled={index === 0}
              aria-label={`Move ${definition?.title || widget.id} earlier`}
              title="Move earlier"
            >
              ←
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onMove(widget.id, 1)}
              disabled={index === total - 1}
              aria-label={`Move ${definition?.title || widget.id} later`}
              title="Move later"
            >
              →
            </button>
            <button
              type="button"
              className="icon-btn btn-danger"
              onClick={() => onRemove(widget.id)}
              disabled={!canRemove}
              aria-label={`Remove ${definition?.title || widget.id}`}
              title={
                canRemove
                  ? 'Remove widget'
                  : 'Dashboard must keep at least one widget'
              }
            >
              ✕
            </button>
          </div>
        )}
      </header>

      {definition && WidgetComponent ? (
        <WidgetComponent config={widget.config} />
      ) : (
        <UnsupportedWidgetFallback widgetId={widget.id} canRemove={canRemove} onRemove={onRemove} />
      )}

      {isCustomizing && definition && Object.keys(definition.supportedConfig).length > 0 && (
        <div className="widget-config-bar">
          {Object.entries(definition.supportedConfig).map(([key, rule]) => {
            const currentValue = widget.config?.[key] ?? definition.defaultConfig[key];
            if (rule.type === 'boolean') {
              return (
                <label key={key} className="config-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(currentValue)}
                    onChange={(event) => onUpdateConfig(widget.id, { [key]: event.target.checked })}
                  />
                  <span>{rule.label}</span>
                </label>
              );
            }
            if (rule.type === 'enum') {
              return (
                <label key={key} className="config-select">
                  <span>{rule.label}</span>
                  <select
                    value={String(currentValue)}
                    onChange={(event) => onUpdateConfig(widget.id, { [key]: event.target.value })}
                  >
                    {rule.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              );
            }
            if (rule.type === 'number') {
              const choices = [3, 5, 6, 10, 14, 20, 30].filter(
                (num) => num >= (rule.min ?? 1) && num <= (rule.max ?? 100)
              );
              if (!choices.includes(currentValue)) {
                choices.unshift(currentValue);
              }
              return (
                <label key={key} className="config-select">
                  <span>{rule.label}</span>
                  <select
                    value={Number(currentValue)}
                    onChange={(event) =>
                      onUpdateConfig(widget.id, { [key]: Number(event.target.value) })
                    }
                  >
                    {choices
                      .sort((a, b) => a - b)
                      .map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                  </select>
                </label>
              );
            }
            return null;
          })}
        </div>
      )}
    </article>
  );
}
