const DEADLINES = [
  { id: 'd1', title: 'Auth API contract review', project: 'Authentication & RBAC', daysLeft: 2 },
  { id: 'd2', title: 'Sprint 2 Kanban milestone', project: 'DevFlow Core Platform', daysLeft: 5 },
  { id: 'd3', title: 'Prisma migration freeze', project: 'CI Quality Pipeline', daysLeft: 9 },
  { id: 'd4', title: 'Accessibility audit pass', project: 'DevFlow Core Platform', daysLeft: 13 },
  { id: 'd5', title: 'Release candidate sign-off', project: 'DevFlow Core Platform', daysLeft: 21 },
];

export default function UpcomingDeadlinesWidget({ config = {} }) {
  const daysAhead = Number.isInteger(config.daysAhead) ? config.daysAhead : 14;
  const limit = Number.isInteger(config.limit) ? config.limit : 5;
  const items = DEADLINES.filter((d) => d.daysLeft <= daysAhead).slice(0, limit);

  return (
    <div className="widget-body">
      {items.length === 0 ? (
        <p className="widget-meta">No deadlines within the next {daysAhead} days.</p>
      ) : (
        <ul className="widget-list">
          {items.map((item) => (
            <li key={item.id} className="widget-list-item">
              <div className="widget-list-main">
                <strong>{item.title}</strong>
                <span className="badge badge-due">In {item.daysLeft}d</span>
              </div>
              <span className="widget-meta">{item.project}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
