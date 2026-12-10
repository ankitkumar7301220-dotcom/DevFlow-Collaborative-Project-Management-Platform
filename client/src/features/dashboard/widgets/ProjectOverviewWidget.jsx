const PROJECTS = [
  { id: 'p1', name: 'DevFlow Core Platform', status: 'ACTIVE', progress: 78, tasksOpen: 9 },
  { id: 'p2', name: 'Authentication & RBAC', status: 'ACTIVE', progress: 64, tasksOpen: 6 },
  { id: 'p3', name: 'CI Quality Pipeline', status: 'ACTIVE', progress: 92, tasksOpen: 2 },
  { id: 'p4', name: 'Legacy Wireframe Prototype', status: 'ARCHIVED', progress: 100, tasksOpen: 0 },
];

export default function ProjectOverviewWidget({ config = {} }) {
  const showArchived = Boolean(config.showArchived);
  const visibleProjects = PROJECTS.filter((p) => showArchived || p.status !== 'ARCHIVED');

  return (
    <div className="widget-body">
      <div className="widget-metrics">
        <div className="metric-pill">
          <span className="metric-value">{visibleProjects.length}</span>
          <span className="metric-label">Projects</span>
        </div>
        <div className="metric-pill">
          <span className="metric-value">
            {visibleProjects.reduce((sum, p) => sum + p.tasksOpen, 0)}
          </span>
          <span className="metric-label">Open tasks</span>
        </div>
      </div>
      <ul className="widget-list">
        {visibleProjects.map((project) => (
          <li key={project.id} className="widget-list-item">
            <div className="widget-list-main">
              <strong>{project.name}</strong>
              <span className="widget-meta">
                {project.status === 'ARCHIVED' ? 'Archived' : `${project.tasksOpen} open`}
              </span>
            </div>
            <div className="progress-track" aria-label={`${project.progress}% complete`}>
              <div className="progress-fill" style={{ width: `${project.progress}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
