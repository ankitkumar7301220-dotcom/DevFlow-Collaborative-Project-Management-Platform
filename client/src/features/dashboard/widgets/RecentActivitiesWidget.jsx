const ACTIVITIES = [
  { id: 'a1', actor: 'Aarav', action: 'merged PR #187 on CI workflow', time: '18m ago' },
  { id: 'a2', actor: 'Meera', action: 'moved "Role middleware" to Done', time: '1h ago' },
  { id: 'a3', actor: 'Ankit', action: 'configured Vite /api proxy', time: '2h ago' },
  { id: 'a4', actor: 'Riya', action: 'added pagination unit tests', time: '4h ago' },
  { id: 'a5', actor: 'Kabir', action: 'updated environment schema docs', time: '1d ago' },
];

export default function RecentActivitiesWidget({ config = {} }) {
  const limit = Number.isInteger(config.limit) ? config.limit : 5;
  const items = ACTIVITIES.slice(0, limit);

  return (
    <div className="widget-body">
      <ul className="widget-list">
        {items.map((activity) => (
          <li key={activity.id} className="widget-list-item">
            <div className="widget-list-main">
              <span>
                <strong>{activity.actor}</strong> {activity.action}
              </span>
              <span className="widget-meta">{activity.time}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
