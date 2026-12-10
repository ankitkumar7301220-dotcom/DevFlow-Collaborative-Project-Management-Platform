export default function UnsupportedWidgetFallback({ widgetId, canRemove, onRemove }) {
  return (
    <div className="widget-body widget-fallback" role="alert">
      <p className="widget-meta">
        Widget <code>{widgetId}</code> is not supported or failed validation.
      </p>
      {canRemove && typeof onRemove === 'function' && (
        <button type="button" className="btn-ghost" onClick={() => onRemove(widgetId)}>
          Remove unsupported widget
        </button>
      )}
    </div>
  );
}
