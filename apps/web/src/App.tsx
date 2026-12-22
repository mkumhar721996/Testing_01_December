import { Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import HomePage from './pages/HomePage';
import ProfilePage from './pages/ProfilePage';
import StubPage from './pages/StubPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="leave" element={<StubPage title="Leave" epic="leave" />} />
        <Route path="attendance" element={<StubPage title="Attendance" epic="attendance" />} />
        <Route path="payslips" element={<StubPage title="Payslips" epic="payslip" />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  );
}
