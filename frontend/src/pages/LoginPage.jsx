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

  const [selectedDoctorEmail, setSelectedDoctorEmail] = useState('doctor@medislot.com');

  const fillDoctorDemo = (chosenEmail = selectedDoctorEmail) => {
    setMode('login');
    setEmail(chosenEmail);
    setPassword('Doctor@123');
    setError('');
    setSuccess(`Filled credentials for ${chosenEmail}. Click Login to open the Doctor Dashboard.`);
  };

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
            <div>
              <h1>Welcome back, {user?.name}</h1>
              <p>You are currently signed in as {role}.</p>
            </div>
          </div>
          <div className="form-grid">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(dashboardPath)}
            >
              Open {role === 'doctor' ? 'Doctor Dashboard' : 'My Appointments Dashboard'}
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
    <section className="auth-split">
      <div className="auth-hero">
        <h1>MediSlot Smart Clinic Portal</h1>
        <p>
          Unified consultation booking and clinic queue management for patients and doctors.
        </p>

        <div className="portal-highlights">
          <div className="highlight-box">
            <strong>Patient Dashboard (/book &amp; /my-appointments)</strong>
            <span>
              Browse doctors with live in-person &amp; 20%-off video pricing, book non-clashing
              slots, filter visits, and cancel upcoming bookings.
            </span>
          </div>
          <div className="highlight-box">
            <strong>Doctor Dashboard (/doctor — Lazy Loaded)</strong>
            <span>
              Track clinic consultation queues, advance visits forward (booked → checked-in →
              in-consultation → completed), and toggle doctor availability with cache invalidation.
            </span>
          </div>
        </div>

        <div className="demo-access-box">
          <h3>Want to inspect the Doctor Perspective?</h3>
          <div className="demo-creds">
            Choose any clinic doctor account (Password: <strong>Doctor@123</strong>):
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              aria-label="Select demo doctor account"
              className="form-control"
              style={{ flex: '1 1 200px', padding: '0.45rem 0.6rem', fontSize: '0.86rem' }}
              value={selectedDoctorEmail}
              onChange={(e) => setSelectedDoctorEmail(e.target.value)}
            >
              <option value="doctor@medislot.com">Dr. Ananya Sharma (doctor@medislot.com)</option>
              <option value="rohan@medislot.com">Dr. Rohan Mehta (rohan@medislot.com)</option>
              <option value="kavita@medislot.com">Dr. Kavita Nair (kavita@medislot.com)</option>
              <option value="vikram@medislot.com">Dr. Vikram Joshi (vikram@medislot.com)</option>
            </select>
            <button
              type="button"
              className="btn btn-banner btn-sm"
              onClick={() => fillDoctorDemo(selectedDoctorEmail)}
            >
              Fill Doctor Credentials
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="page-header">
          <div>
            <h1>Account Access</h1>
            <p>Sign in as a Patient or Doctor, or register a new patient account.</p>
          </div>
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
