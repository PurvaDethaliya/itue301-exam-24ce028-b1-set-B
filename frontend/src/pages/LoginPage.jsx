import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function LoginPage() {
  const { token, role, user, login, logout } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!/^\d{10}$/.test(phone.trim())) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const { ok, data } = await apiRequest('/auth/login', {
          method: 'POST',
          body: { email: trimmedEmail, password }
        });

        if (!ok || !data?.token) {
          setError(data?.message || 'Invalid email or password.');
          return;
        }

        login(data.user, data.token);
        navigate(data.user.role === 'doctor' ? '/doctor' : '/my-appointments');
      } else {
        const { ok, data } = await apiRequest('/auth/register', {
          method: 'POST',
          body: {
            name: name.trim(),
            email: trimmedEmail,
            phone: phone.trim(),
            password
          }
        });

        if (!ok) {
          setError(data?.message || 'Unable to register patient account.');
          return;
        }

        setSuccess('Patient account created successfully. Please sign in below.');
        setMode('login');
        setPassword('');
      }
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (token) {
    const targetPath = role === 'doctor' ? '/doctor' : '/my-appointments';
    return (
      <section style={{ maxWidth: '480px', margin: '2rem auto' }}>
        <div className="card">
          <h1 className="card-title" style={{ fontSize: '1.3rem' }}>
            Signed in as {user?.name}
          </h1>
          <p className="helper-note" style={{ marginBottom: '1.1rem' }}>
            Role: <strong style={{ textTransform: 'capitalize' }}>{role}</strong>
          </p>
          <div className="form-grid">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(targetPath)}
            >
              Go to {role === 'doctor' ? 'Doctor Dashboard' : 'Patient Dashboard'}
            </button>
            <button type="button" className="btn btn-outline" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="home-grid">
      <div className="home-overview">
        <span className="eyebrow-pill">MediSlot Healthcare Platform</span>
        <h1>Smart Clinic Appointment &amp; Consultation Management</h1>
        <p className="home-lead">
          Schedule in-person or video consultations in seconds, track live queue
          progress, and manage clinic availability from one unified portal.
        </p>

        <div className="feature-list">
          <div className="feature-item">
            <span className="feature-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
            <div>
              <h2>Patient Access &amp; Booking</h2>
              <p>
                Browse clinic specialists, compare in-person and 20%-off video fees,
                book non-conflicting slots, and manage upcoming visits.
              </p>
            </div>
          </div>

          <div className="feature-item">
            <span className="feature-icon teal" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </span>
            <div>
              <h2>Doctor Consultation Portal</h2>
              <p>
                Authenticated clinic doctors review their assigned schedule, update
                patient visit stages, and manage real-time availability.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-card">
        <h2 className="card-title" style={{ fontSize: '1.25rem' }}>
          {mode === 'login' ? 'Sign in to MediSlot' : 'Patient Registration'}
        </h2>
        <p className="helper-note">
          {mode === 'login'
            ? 'Patients and clinic doctors sign in here using their account credentials.'
            : 'Create a patient account to book and manage clinic consultations.'}
        </p>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
              setSuccess('');
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
              setSuccess('');
            }}
          >
            Patient Register
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="phone">Mobile Number (10 digits)</label>
                <input
                  id="phone"
                  type="tel"
                  className="form-control"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  pattern="\d{10}"
                  required
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={6}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
              ? 'Sign In'
              : 'Register as Patient'}
          </button>
        </form>

        <p className="auth-note">
          New patients can register directly above. Doctor accounts are provisioned by the
          clinic administrator and sign in through the standard login form.
        </p>
      </div>
    </section>
  );
}
