import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Activity,
  Home,
  Trophy,
  User,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { logout } from '../../features/auth/authSlice';
import './Navbar.css';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'ADMIN';

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    closeMenu();
    await dispatch(logout());
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            <Activity size={17} />
          </span>
          <span>
            Krikbuzz <span className="brand-accent">Live</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Home size={15} />
            Matches
          </NavLink>
          <NavLink
            to="/leaderboard"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Trophy size={15} />
            Leaderboard
          </NavLink>
          {isAuthenticated && (
            <NavLink
              to="/profile"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <User size={15} />
              Profile
            </NavLink>
          )}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <ShieldCheck size={15} />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="nav-user-pill">
                <span className="nav-user-name">{user?.name}</span>
                {isAdmin && <span className="nav-role-tag">Admin</span>}
              </Link>
              <button
                type="button"
                className="nav-btn ghost"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-btn ghost">
                Login
              </Link>
              <Link to="/signup" className="nav-btn primary">
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <nav className="mobile-drawer" aria-label="Mobile navigation">
          <NavLink
            to="/"
            end
            onClick={closeMenu}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'active' : ''}`
            }
          >
            <Home size={18} />
            Matches
          </NavLink>
          <NavLink
            to="/leaderboard"
            onClick={closeMenu}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'active' : ''}`
            }
          >
            <Trophy size={18} />
            Leaderboard
          </NavLink>
          {isAuthenticated && (
            <NavLink
              to="/profile"
              onClick={closeMenu}
              className={({ isActive }) =>
                `mobile-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <User size={18} />
              Profile ({user?.name})
            </NavLink>
          )}
          {isAdmin && (
            <NavLink
              to="/admin"
              onClick={closeMenu}
              className={({ isActive }) =>
                `mobile-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <ShieldCheck size={18} />
              Admin Dashboard
            </NavLink>
          )}
          <div className="mobile-divider" />
          {isAuthenticated ? (
            <button
              type="button"
              className="mobile-nav-link"
              onClick={handleLogout}
            >
              <LogOut size={18} />
              Logout
            </button>
          ) : (
            <div className="mobile-auth-row">
              <Link to="/login" className="nav-btn ghost" onClick={closeMenu}>
                Login
              </Link>
              <Link to="/signup" className="nav-btn primary" onClick={closeMenu}>
                Sign Up
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
