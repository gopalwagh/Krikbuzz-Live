import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Mail, Shield, Calendar, LogOut, ShieldCheck } from 'lucide-react';
import { logout } from '../../features/auth/authSlice';
import { formatRelativeDate } from '../../utils/cricket.utils';
import './Profile.css';

export default function Profile() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/');
  };

  return (
    <div className="container profile-page">
      <div className="profile-card">
        <div className="profile-hero">
          <div className="profile-avatar" aria-hidden="true">
            {initials}
          </div>
          <div>
            <h1 className="profile-name">{user?.name}</h1>
            <p className="profile-email">{user?.email}</p>
          </div>
        </div>

        <div className="profile-meta-grid">
          <div className="profile-meta-item">
            <Mail size={18} className="profile-meta-icon" />
            <div>
              <p className="profile-meta-label">Email</p>
              <p className="profile-meta-value">{user?.email}</p>
            </div>
          </div>
          <div className="profile-meta-item">
            <Shield size={18} className="profile-meta-icon" />
            <div>
              <p className="profile-meta-label">Role</p>
              <p className="profile-meta-value">{user?.role}</p>
            </div>
          </div>
          {user?.createdAt && (
            <div className="profile-meta-item">
              <Calendar size={18} className="profile-meta-icon" />
              <div>
                <p className="profile-meta-label">Joined</p>
                <p className="profile-meta-value">
                  {formatRelativeDate(user.createdAt)}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="profile-actions">
          {user?.role === 'ADMIN' && (
            <Link to="/admin" className="profile-btn primary">
              <ShieldCheck size={16} />
              Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            className="profile-btn danger"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
