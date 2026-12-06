import { Navigate, Outlet, useLocation } from 'react-router';
import { ConnectionError, FullPageLoader } from '../components/layout/StatusScreens.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/** Login and register pages: an already logged-in user is sent on to the app. */
export default function PublicOnlyRoute() {
  const { status, error, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (status === 'error') return <ConnectionError error={error} onRetry={retry} />;
  if (status === 'authenticated') {
    const from = location.state?.from;
    const destination = from ? `${from.pathname}${from.search ?? ''}` : '/dashboard';
    return <Navigate to={destination} replace />;
  }
  return <Outlet />;
}
