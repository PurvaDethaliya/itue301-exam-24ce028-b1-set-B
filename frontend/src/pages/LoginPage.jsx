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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { ok, data } = await apiRequest('/auth/login', {
          method: 'POST',
          body: { email, password }
        });

        if (!ok || !data?.token) {
          setError(data?.message || 'Invalid email or password');
          return;
        }

        login(data.user, data.token);
        navigate(data.user.role === 'doctor' ? '/doctor' : '/my-appointments');
      } else {
        const { ok, data } = await apiRequest('/auth/register', {
          method: 'POST',
          body: { name, email, phone, password }
        });

        if (!ok) {
          setError(data?.message || 'Unable to register patient account');
          return;
        }

        setSuccess('Registration successful. Please sign in with your credentials.');
        setMode('login');
        setPassword('');
      }
    } catch {
      setError('Network error while contacting server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (token) {
    const dashboardPath = role === 'doctor' ? '/doctor' : '/my-appointments';
    return (
      <section className="auth-wrapper">
        <div className="card">
          <div className="page-header">
            <h1>Welcome back, {user?.name}</h1>
            <p>You are currently signed in as {role}.</p>
          </div>
          <div className="form-grid">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(dashboardPath)}
            >
              Go to {role === 'doctor' ? 'Doctor Panel' : 'My Appointments'}
            </button>
            <button type="button" className="btn btn-outline" onClick={logout}>
              Switch Account (Logout)
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-wrapper">
      <div className="card">
        <div className="page-header">
          <h1>MediSlot Clinic Portal</h1>
          <p>Sign in to manage clinic consultations or register as a new patient.</p>
        </div>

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

        <form className="form-grid" onSubmit={handleSubmit}>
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
                <label htmlFor="phone">Phone Number (10 digits)</label>
                <input
                  id="phone"
                  type="tel"
                  className="form-control"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  pattern="\d{10}"
                  title="Enter a 10-digit phone number"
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
              placeholder="name@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Login'
              : 'Create Patient Account'}
          </button>
        </form>
      </div>
    </section>
  );
}
