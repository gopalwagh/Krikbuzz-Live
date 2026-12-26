import { Navigate, useLocation, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ShieldAlert } from 'lucide-react';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';

export default function AdminRoute({ children }) {
  const { isAuthenticated, initialized, user } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return <Loader fullPage label="Checking authorization..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role !== 'ADMIN') {
    return (
      <div className="container" style={{ maxWidth: 520, paddingTop: 40 }}>
        <EmptyState
          icon={ShieldAlert}
          title="Admin access required"
          description="You do not have permission to view this page. Backend authorization also enforces admin-only actions."
          action={
            <Link
              to="/"
              style={{
                display: 'inline-block',
                padding: '9px 18px',
                borderRadius: 8,
                background: 'var(--accent-primary)',
                color: '#04130d',
                fontWeight: 600,
                fontSize: '0.875rem',
              }}
            >
              Back to Matches
            </Link>
          }
        />
      </div>
    );
  }

  return children;
}
