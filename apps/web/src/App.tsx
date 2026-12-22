import { useEffect, useState } from 'react';
import CustomerMenuPage from './customer/CustomerMenuPage';
import { NAVIGATE_EVENT } from './navigate';
import StaffMenuPage from './staff/StaffMenuPage';

export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const sync = () => setPath(window.location.pathname);
    window.addEventListener(NAVIGATE_EVENT, sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener(NAVIGATE_EVENT, sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  return path === '/staff/menu' ? <StaffMenuPage /> : <CustomerMenuPage />;
}
