import { Navigate, Outlet, useLocation } from 'react-router';
import { ConnectionError, FullPageLoader } from '../components/layout/StatusScreens.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Wraps every private page. Not logged in → redirect to /login, remembering
 * where the user was headed (state.from) so login can send them back there.
 *
 * This only controls what the UI shows. The real protection is on the server:
 * every private API route checks the session cookie itself.
 */
export default function ProtectedRoute() {
  const { status, error, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (status === 'error') return <ConnectionError error={error} onRetry={retry} />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
