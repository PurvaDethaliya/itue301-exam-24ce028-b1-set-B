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
  booked: 'Check In',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Complete'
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

function getTodayUTCString() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');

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

      if (!apptRes.ok) {
        setError(apptRes.data?.message || 'Unable to load your appointments.');
      } else if (Array.isArray(apptRes.data?.appointments)) {
        setAppointments(apptRes.data.appointments);
      }

      if (docRes.ok && Array.isArray(docRes.data?.doctors)) {
        setDoctors(docRes.data.doctors);
      }
    } catch {
      setError('Unable to load doctor dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [token, logout, navigate]);

  useEffect(() => {
    loadDoctorWorkspace();
  }, [loadDoctorWorkspace]);

  const handleAdvanceStatus = async (appointmentId) => {
    setError('');
    setFeedback('');
    setUpdatingId(appointmentId);
    try {
      const res = await apiRequest(`/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        token
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (!res.ok || !res.data?.appointment) {
        setError(res.data?.message || 'Failed to update appointment status.');
        return;
      }

      setAppointments((prev) =>
        prev.map((a) => (a._id === appointmentId ? res.data.appointment : a))
      );
      setFeedback(
        `Appointment ${res.data.appointment.appointmentNo} updated to '${res.data.appointment.status}'.`
      );
    } catch {
      setError('Network error while updating appointment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleMyAvailability = async (doctorId) => {
    setError('');
    setFeedback('');
    setTogglingAvailability(true);
    try {
      const res = await apiRequest(`/doctors/${doctorId}`, {
        method: 'PATCH',
        token
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (!res.ok || !res.data?.doctor) {
        setError(res.data?.message || 'Failed to update availability.');
        return;
      }

      setDoctors((prev) =>
        prev.map((d) => (d._id === doctorId ? res.data.doctor : d))
      );
      setFeedback(
        `Your availability is now ${
          res.data.doctor.isAvailable ? 'Available' : 'Unavailable'
        }.`
      );
    } catch {
      setError('Network error while updating availability.');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const todayUTC = getTodayUTCString();
  const totalCount = appointments.length;
  const todaysCount = appointments.filter(
    (a) => a.date && new Date(a.date).toISOString().slice(0, 10) === todayUTC
  ).length;
  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  const myDoctorProfile = doctors.find(
    (d) => d.name.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const apptDateStr = appt.date ? new Date(appt.date).toISOString().slice(0, 10) : '';
    const matchesDate = !dateFilter || apptDateStr === dateFilter;
    return matchesStatus && matchesDate;
  });

  return (
    <section>
      <div className="dashboard-banner">
        <div>
          <h1>Doctor Dashboard</h1>
          <p>
            Signed in as <strong>{user?.name || 'Doctor'}</strong>
            {myDoctorProfile ? ` • ${myDoctorProfile.specialization}` : ''}
          </p>
        </div>
        <div className="banner-actions">
          {myDoctorProfile && (
            <button
              type="button"
              className="btn btn-banner-ghost btn-sm"
              onClick={() => handleToggleMyAvailability(myDoctorProfile._id)}
              disabled={togglingAvailability}
            >
              {togglingAvailability
                ? 'Updating...'
                : myDoctorProfile.isAvailable
                ? 'Status: Available (Switch Off)'
                : 'Status: Unavailable (Switch On)'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-banner btn-sm"
            onClick={loadDoctorWorkspace}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Appointments</span>
          <span className="stat-value">{totalCount}</span>
          <span className="stat-sub">Assigned to you</span>
        </div>
        <div className="stat-card teal">
          <span className="stat-label">Today&apos;s Appointments</span>
          <span className="stat-value">{todaysCount}</span>
          <span className="stat-sub">{formatDateUTC(todayUTC)}</span>
        </div>
        <div className="stat-card amber">
          <span className="stat-label">Booked Appointments</span>
          <span className="stat-value">{bookedCount}</span>
          <span className="stat-sub">Awaiting check-in</span>
        </div>
        <div className="stat-card green">
          <span className="stat-label">Completed Appointments</span>
          <span className="stat-value">{completedCount}</span>
          <span className="stat-sub">Finished consultations</span>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="card">
        <h2 className="card-title">My Patient Appointments</h2>
        <p className="helper-note" style={{ marginBottom: '1rem' }}>
          Consultation workflow: booked → checked-in → in-consultation → completed.
        </p>

        <div className="filters-bar" style={{ padding: '0.85rem 1rem' }}>
          <div className="form-group filter-item">
            <label htmlFor="docStatusFilter">Filter by Status</label>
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
            <label htmlFor="docDateFilter">Filter by Date</label>
            <input
              id="docDateFilter"
              type="date"
              className="form-control"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          {dateFilter && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setDateFilter('')}
            >
              Clear Date
            </button>
          )}
        </div>

        {loading ? (
          <div className="state-box">
            <div className="spinner" />
            <p>Loading your appointments...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="state-box">
            <p>
              {appointments.length === 0
                ? 'You have no appointments assigned yet.'
                : 'No appointments match the selected status or date filter.'}
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Appointment No</th>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Time Slot</th>
                  <th>Visit Type</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAppointments.map((appt) => {
                  const nextStatus = NEXT_STATUS[appt.status];
                  const isUpdating = updatingId === appt._id;

                  return (
                    <tr key={appt._id}>
                      <td>
                        <strong>{appt.appointmentNo}</strong>
                      </td>
                      <td>
                        <strong>{appt.patientId?.name || 'Patient'}</strong>
                        <div className="helper-note">{appt.patientId?.email || ''}</div>
                      </td>
                      <td>{formatDateUTC(appt.date)}</td>
                      <td>{appt.timeSlot}</td>
                      <td>
                        {appt.visitType === 'video' ? (
                          <span className="video-tag">VIDEO</span>
                        ) : (
                          <span>in-person</span>
                        )}
                      </td>
                      <td>
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor:
                              STATUS_BADGE_COLORS[appt.status] || '#6b7280'
                          }}
                        >
                          {appt.status}
                        </span>
                      </td>
                      <td>
                        {nextStatus ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleAdvanceStatus(appt._id)}
                            disabled={isUpdating}
                          >
                            {isUpdating ? 'Updating...' : NEXT_ACTION_LABEL[appt.status]}
                          </button>
                        ) : (
                          <span className="helper-note">No further actions</span>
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
    </section>
  );
}
