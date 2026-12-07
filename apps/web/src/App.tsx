import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './AppShell';
import { getProjects } from './api/client';
import DefectDetailPage from './features/defects/DefectDetailPage';
import DefectListPage from './features/defects/DefectListPage';

// Opens the first project's defect list; shows an empty notice when the person has no project.
function Home() {
  const [target, setTarget] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    getProjects().then(
      (projects) => setTarget(projects.length ? `/projects/${projects[0].id}/defects` : null),
      () => setTarget(null),
    );
  }, []);

  if (target === undefined) {
    return (
      <div aria-busy="true">
        <h1 className="page-title">Boards</h1>
        <p className="text-muted" role="status">
          Loading…
        </p>
      </div>
    );
  }
  if (target === null) {
    return (
      <div className="empty-state">
        <h1>No projects yet</h1>
        <p className="text-muted">Projects you are a member of appear here with their defects.</p>
      </div>
    );
  }
  return <Navigate to={target} replace />;
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/projects/:projectId/defects" element={<DefectListPage />} />
        <Route path="/defects/:defectId" element={<DefectDetailPage />} />
      </Routes>
    </AppShell>
  );
}
