const STATS_BY_TIMEFRAME = {
  '7d': { todo: 8, inProgress: 5, done: 14 },
  '30d': { todo: 19, inProgress: 11, done: 48 },
  '90d': { todo: 31, inProgress: 16, done: 124 },
};

export default function TaskStatisticsWidget({ config = {} }) {
  const timeframe = STATS_BY_TIMEFRAME[config.timeframe] ? config.timeframe : '7d';
  const stats = STATS_BY_TIMEFRAME[timeframe];
  const total = stats.todo + stats.inProgress + stats.done;
  const completionRate = total > 0 ? Math.round((stats.done / total) * 100) : 0;

  return (
    <div className="widget-body">
      <div className="widget-metrics">
        <div className="metric-pill">
          <span className="metric-value">{stats.todo}</span>
          <span className="metric-label">To do</span>
        </div>
        <div className="metric-pill">
          <span className="metric-value">{stats.inProgress}</span>
          <span className="metric-label">In progress</span>
        </div>
        <div className="metric-pill">
          <span className="metric-value">{stats.done}</span>
          <span className="metric-label">Completed</span>
        </div>
      </div>
      <p className="widget-meta">
        Completion rate ({timeframe}): <strong>{completionRate}%</strong> across {total} tasks
      </p>
      <div className="progress-track" aria-label={`${completionRate}% completed`}>
        <div className="progress-fill" style={{ width: `${completionRate}%` }} />
      </div>
    </div>
  );
}
