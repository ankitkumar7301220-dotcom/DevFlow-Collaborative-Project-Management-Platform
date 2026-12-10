const MEMBERS = [
  { id: 'm1', name: 'Ankit K.', role: 'OWNER', focus: 'Full-stack & DevOps' },
  { id: 'm2', name: 'Meera S.', role: 'ADMIN', focus: 'Auth & Security' },
  { id: 'm3', name: 'Aarav P.', role: 'MEMBER', focus: 'CI & Quality' },
  { id: 'm4', name: 'Riya D.', role: 'MEMBER', focus: 'API & Pagination' },
  { id: 'm5', name: 'Kabir N.', role: 'MEMBER', focus: 'Prisma & Migrations' },
];

export default function TeamMembersWidget({ config = {} }) {
  const limit = Number.isInteger(config.limit) ? config.limit : 6;
  const items = MEMBERS.slice(0, limit);

  return (
    <div className="widget-body">
      <ul className="widget-list">
        {items.map((member) => (
          <li key={member.id} className="widget-list-item">
            <div className="widget-list-main">
              <strong>{member.name}</strong>
              <span className="badge badge-role">{member.role}</span>
            </div>
            <span className="widget-meta">{member.focus}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
