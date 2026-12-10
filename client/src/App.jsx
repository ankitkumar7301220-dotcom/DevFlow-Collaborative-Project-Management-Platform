import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import DashboardPage from './features/dashboard/DashboardPage.jsx';

function Home() {
  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" to="/">
          ◈ DevFlow
        </Link>
        <div className="nav-links">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/api-docs">API docs</Link>
        </div>
      </nav>
      <section className="hero">
        <p className="eyebrow">COLLABORATE · PLAN · DELIVER</p>
        <h1>
          Make teamwork
          <br />
          <span>flow naturally.</span>
        </h1>
        <p className="intro">
          A shared workspace for projects, tasks and teams. Built collaboratively by our student
          engineering team.
        </p>
        <div className="actions">
          <Link className="primary" to="/dashboard">
            Open dashboard
          </Link>
          <a
            className="secondary"
            href="https://github.com/rajan9test/DevFlow-Collaborative-Project-Management-Platform/issues"
          >
            Explore student issues
          </a>
          <Link className="secondary" to="/api-docs">
            API documentation
          </Link>
        </div>
      </section>
      <section className="cards">
        <article>
          <b>01 / PLAN</b>
          <h2>Organize projects</h2>
          <p>Bring work, people and priorities into one place.</p>
        </article>
        <article>
          <b>02 / TRACK</b>
          <h2>Move work forward</h2>
          <p>Break projects into actionable tasks and milestones.</p>
        </article>
        <article>
          <b>03 / LEARN</b>
          <h2>Build together</h2>
          <p>Practice real GitHub collaboration through student-owned issues.</p>
        </article>
      </section>
      <footer>DevFlow · Collaborative Project Management Platform</footer>
    </main>
  );
}

function ApiDocs() {
  const [health, setHealth] = useState({ state: 'loading', payload: null, error: null });

  async function checkHealth() {
    setHealth({ state: 'loading', payload: null, error: null });
    try {
      const response = await fetch('/api/v1/health');
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      setHealth({ state: 'ready', payload: data, error: null });
    } catch (error) {
      setHealth({ state: 'error', payload: null, error: error.message });
    }
  }

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" to="/">
          ◈ DevFlow
        </Link>
        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/api-docs" aria-current="page">
            API docs
          </Link>
        </div>
      </nav>
      <section className="hero">
        <p className="eyebrow">REST API · /api/v1</p>
        <h1>
          API endpoints
          <br />
          <span>&amp; health status.</span>
        </h1>
        <p className="intro">
          {health.state === 'loading' && 'Checking backend API status at /api/v1/health...'}
          {health.state === 'ready' &&
            `Backend status: ${health.payload?.data?.status || 'healthy'} (${health.payload?.message || 'OK'})`}
          {health.state === 'error' &&
            `Backend unavailable (${health.error}). Start the API server on port 5000.`}
        </p>
        <div className="actions">
          <button
            type="button"
            className="primary"
            style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            onClick={checkHealth}
          >
            Refresh API status
          </button>
          <Link className="secondary" to="/">
            Back to home
          </Link>
        </div>
      </section>
      <section className="cards">
        <article>
          <b>GET /api/v1/health</b>
          <h2>Versioned health check</h2>
          <p>Returns API health status, server timestamp, and process uptime in JSON.</p>
        </article>
        <article>
          <b>GET /api/health</b>
          <h2>Legacy health alias</h2>
          <p>Preserves backwards compatibility for clients polling the unversioned health URL.</p>
        </article>
        <article>
          <b>GET /</b>
          <h2>API root welcome</h2>
          <p>Returns a JSON welcome payload on the Express server (port 5000).</p>
        </article>
      </section>
      <footer>DevFlow · Collaborative Project Management Platform</footer>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/api-docs" element={<ApiDocs />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}