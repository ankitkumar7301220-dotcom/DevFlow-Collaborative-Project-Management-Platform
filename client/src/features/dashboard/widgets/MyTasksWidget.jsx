const TASKS = [
  { id: 't1', title: 'Review JWT auth middleware PR', priority: 'HIGH', status: 'IN_PROGRESS' },
  { id: 't2', title: 'Add pagination to /api/v1/projects', priority: 'MEDIUM', status: 'TODO' },
  { id: 't3', title: 'Verify Prisma migration baseline', priority: 'HIGH', status: 'TODO' },
  { id: 't4', title: 'Update contributor guide checks', priority: 'LOW', status: 'DONE' },
  { id: 't5', title: 'Document dashboard widget registry', priority: 'MEDIUM', status: 'IN_PROGRESS' },
  { id: 't6', title: 'Audit rate limiter thresholds', priority: 'LOW', status: 'DONE' },
];

export default function MyTasksWidget({ config = {} }) {
  const limit = Number.isInteger(config.limit) ? config.limit : 5;
  const showCompleted = Boolean(config.showCompleted);
  const items = TASKS.filter((t) => showCompleted || t.status !== 'DONE').slice(0, limit);

  return (
    <div className="widget-body">
      <ul className="widget-list">
        {items.map((task) => (
          <li key={task.id} className="widget-list-item">
            <div className="widget-list-main">
              <span>{task.title}</span>
              <span className={`badge badge-${task.priority.toLowerCase()}`}>{task.priority}</span>
            </div>
            <span className="widget-meta">{task.status.replace('_', ' ')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
