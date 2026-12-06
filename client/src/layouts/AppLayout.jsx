import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import Sidebar from '../components/layout/Sidebar.jsx';
import { ServerWakingBanner } from '../components/layout/StatusScreens.jsx';
import Topbar from '../components/layout/Topbar.jsx';

/** Shell for every logged-in page: sidebar + top bar + the current page (<Outlet />). */
export default function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const closeNav = useCallback(() => setNavOpen(false), []);

  // Close the mobile drawer after navigating.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen">
      <Sidebar open={navOpen} onClose={closeNav} />
      <div className="lg:pl-64">
        <Topbar onMenuClick={() => setNavOpen(true)} />
        <ServerWakingBanner />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
