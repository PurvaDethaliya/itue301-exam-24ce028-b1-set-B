import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isDoctor = role === 'doctor';
  const currentTab = new URLSearchParams(location.search).get('tab');

  const isPathActive = (path) =>
    location.pathname === path ? 'nav-link active' : 'nav-link';

  const isDoctorTabActive = (tab) => {
    if (location.pathname !== '/doctor') return 'nav-link';
    if (!tab && (!currentTab || currentTab === 'dashboard')) return 'nav-link active';
    return currentTab === tab ? 'nav-link active' : 'nav-link';
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          to={token ? (isDoctor ? '/doctor' : '/my-appointments') : '/'}
          className="brand"
        >
          <span className="brand-mark">+</span>
          <span>
            MediSlot
            <span className="brand-sub">Clinic Management</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {!token && (
            <Link to="/" className={isPathActive('/')}>
              Sign In
            </Link>
          )}

          {token && !isDoctor && (
            <>
              <Link to="/my-appointments" className={isPathActive('/my-appointments')}>
                Dashboard
              </Link>
              <Link to="/doctors" className={isPathActive('/doctors')}>
                Find Doctors
              </Link>
              <Link to="/book" className={isPathActive('/book')}>
                Book Appointment
              </Link>
              <Link to="/my-appointments" className={isPathActive('/my-appointments')}>
                My Appointments
              </Link>
            </>
          )}

          {token && isDoctor && (
            <>
              <Link to="/doctor" className={isDoctorTabActive(null)}>
                Dashboard
              </Link>
              <Link
                to="/doctor?tab=appointments"
                className={isDoctorTabActive('appointments')}
              >
                My Appointments
              </Link>
              <Link
                to="/doctor?tab=availability"
                className={isDoctorTabActive('availability')}
              >
                Availability
              </Link>
              <Link
                to="/doctor?tab=profile"
                className={isDoctorTabActive('profile')}
              >
                Profile
              </Link>
            </>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <span>{user?.name}</span>
            <span className="role-pill">{role}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
