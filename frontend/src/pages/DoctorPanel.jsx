import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const WORKFLOW_STEPS = ['booked', 'checked-in', 'in-consultation', 'completed'];

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

const NEXT_ACTION_LABEL = {
  booked: 'Check In Patient',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Complete Visit'
};

const STATUS_BADGE_COLORS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280'
};

function formatDateUTC(rawDate) {
  if (!rawDate) return '-';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const y = parsed.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDoctorWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [docRes, apptRes] = await Promise.all([
        apiRequest('/doctors'),
        apiRequest('/appointments', { token })
      ]);

      if (apptRes.status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (docRes.ok && Array.isArray(docRes.data?.doctors)) {
        setDoctors(docRes.data.doctors);
      }
      if (apptRes.ok && Array.isArray(apptRes.data?.appointments)) {
        setAppointments(apptRes.data.appointments);
      }
    } catch {
      setError('Unable to load doctor dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [token, logout, navigate]);

  useEffect(() => {
    loadDoctorWorkspace();
  }, [loadDoctorWorkspace]);

  const handleToggleAvailability = async (doctorId) => {
    setError('');
    setFeedback('');
    const res = await apiRequest(`/doctors/${doctorId}`, {
      method: 'PATCH',
      token
    });
    if (res.status === 401) {
      logout();
      navigate('/');
      return;
    }
    if (!res.ok) {
      setError(res.data?.message || 'Failed to update doctor availability');
      return;
    }
    setDoctors((prev) =>
      prev.map((d) => (d._id === doctorId ? res.data.doctor : d))
    );
    setFeedback(
      `${res.data.doctor.name} marked ${
        res.data.doctor.isAvailable ? 'Available' : 'Unavailable'
      } (doctors:all cache invalidated).`
    );
  };

  const handleAdvanceStatus = async (appointmentId) => {
    setError('');
    setFeedback('');
    const res = await apiRequest(`/appointments/${appointmentId}/status`, {
      method: 'PATCH',
      token
    });
    if (res.status === 401) {
      logout();
      navigate('/');
      return;
    }
    if (!res.ok) {
      setError(res.data?.message || 'Failed to update appointment status');
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a._id === appointmentId ? res.data.appointment : a))
    );
    setFeedback(
      `Appointment ${res.data.appointment.appointmentNo} advanced to '${res.data.appointment.status}'.`
    );
  };

  // Dashboard metrics
  const pendingCount = appointments.filter((a) => a.status === 'booked').length;
  const activeCount = appointments.filter(
    (a) => a.status === 'checked-in' || a.status === 'in-consultation'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const totalRevenue = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + (a.fee || 0), 0);
  const availableDoctorsCount = doctors.filter((d) => d.isAvailable).length;

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisit =
      visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (appt.appointmentNo || '').toLowerCase().includes(q) ||
      (appt.patientId?.name || '').toLowerCase().includes(q) ||
      (appt.doctorId?.name || '').toLowerCase().includes(q);
    return matchesStatus && matchesVisit && matchesSearch;
  });

  return (
    <section>
      <div className="dashboard-banner">
        <div>
          <h1>Doctor Panel — Clinic Operations Dashboard</h1>
          <p>
            Signed in as {user?.name || 'Doctor'} • Manage patient queues, consultation
            transitions, and doctor availability.
          </p>
        </div>
        <div className="banner-actions">
          <button
            type="button"
            className="btn btn-banner btn-sm"
            onClick={loadDoctorWorkspace}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Queue'}
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Waiting Check-In</span>
          <span className="stat-value">{pendingCount}</span>
          <span className="stat-sub">Status: booked</span>
        </div>
        <div className="stat-card amber">
          <span className="stat-label">In Consultation Flow</span>
          <span className="stat-value">{activeCount}</span>
          <span className="stat-sub">Checked-in / Consulting</span>
        </div>
        <div className="stat-card green">
          <span className="stat-label">Completed Visits</span>
          <span className="stat-value">{completedCount}</span>
          <span className="stat-sub">Active revenue: ₹{totalRevenue}</span>
        </div>
        <div className="stat-card teal">
          <span className="stat-label">Doctors On Duty</span>
          <span className="stat-value">
            {availableDoctorsCount} / {doctors.length}
          </span>
          <span className="stat-sub">Cached via node-cache</span>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="panel-grid">
        <div className="card">
          <h2 className="card-title">Appointment Status Updates</h2>
          <p className="helper-note" style={{ marginBottom: '1rem' }}>
            Forward-only progression: booked → checked-in → in-consultation → completed.
          </p>

          <div className="filters-bar" style={{ padding: '0.85rem 1rem' }}>
            <div className="form-group filter-item">
              <label htmlFor="docSearch">Search Queue</label>
              <input
                id="docSearch"
                type="text"
                className="form-control"
                placeholder="Appointment #, patient, or doctor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="form-group filter-item">
              <label htmlFor="docStatusFilter">Status</label>
              <select
                id="docStatusFilter"
                className="form-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {['All', ...WORKFLOW_STEPS, 'cancelled'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group filter-item">
              <label htmlFor="docVisitFilter">Visit Type</label>
              <select
                id="docVisitFilter"
                className="form-control"
                value={visitTypeFilter}
                onChange={(e) => setVisitTypeFilter(e.target.value)}
              >
                {['All', 'in-person', 'video'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="state-box">
              <div className="spinner" />
              <p>Loading clinic appointments...</p>
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="state-box">
              <p>
                {appointments.length === 0
                  ? 'Status update queue placeholder: no patient appointments booked yet.'
                  : 'No clinic appointments match the current filter.'}
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference &amp; Type</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Schedule</th>
                    <th>Workflow Progress</th>
                    <th>Next Step</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((appt) => {
                    const nextStatus = NEXT_STATUS[appt.status];
                    const currentIdx = WORKFLOW_STEPS.indexOf(appt.status);

                    return (
                      <tr key={appt._id}>
                        <td>
                          <strong>{appt.appointmentNo}</strong>
                          <div className="badges-row" style={{ marginTop: '0.25rem' }}>
                            {appt.visitType === 'video' && (
                              <span className="video-tag">VIDEO</span>
                            )}
                            <span
                              className="status-badge"
                              style={{
                                backgroundColor:
                                  STATUS_BADGE_COLORS[appt.status] || '#6b7280'
                              }}
                            >
                              {appt.status}
                            </span>
                          </div>
                        </td>
                        <td>
                          <strong>{appt.patientId?.name || 'Patient'}</strong>
                          <div className="helper-note">{appt.patientId?.email || ''}</div>
                        </td>
                        <td>
                          <strong>{appt.doctorId?.name || 'Doctor'}</strong>
                          <div className="helper-note">
                            {appt.doctorId?.specialization || ''} • ₹{appt.fee}
                          </div>
                        </td>
                        <td>
                          {formatDateUTC(appt.date)}
                          <div className="helper-note">{appt.timeSlot}</div>
                        </td>
                        <td>
                          {appt.status === 'cancelled' ? (
                            <span className="helper-note">Cancelled by patient</span>
                          ) : (
                            <div className="workflow-track">
                              {WORKFLOW_STEPS.map((step, idx) => {
                                let cls = 'workflow-step';
                                if (idx < currentIdx) cls += ' done';
                                else if (idx === currentIdx) cls += ' current';
                                return (
                                  <span key={step} className={cls}>
                                    {step}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td>
                          {nextStatus ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAdvanceStatus(appt._id)}
                            >
                              {NEXT_ACTION_LABEL[appt.status]}
                            </button>
                          ) : (
                            <span className="helper-note">No further transitions</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-title">Doctor Availability &amp; Cache Controls</h2>
          <p className="helper-note">
            Toggling availability updates MongoDB and invalidates the <code>doctors:all</code>{' '}
            node-cache entry immediately.
          </p>

          <div className="doctors-card-grid">
            {doctors.map((doc) => (
              <div key={doc._id} className="doctor-status-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.5rem'
                  }}
                >
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="helper-note">{doc.specialization}</div>
                  </div>
                  <span
                    className={`availability-pill ${
                      doc.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>

                <div className="helper-note">
                  In-person: <strong>₹{doc.consultationFee}</strong> • Video:{' '}
                  <strong>₹{Math.round(doc.consultationFee * 0.8)}</strong>
                </div>

                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleToggleAvailability(doc._id)}
                >
                  {doc.isAvailable ? 'Set Unavailable' : 'Set Available'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
