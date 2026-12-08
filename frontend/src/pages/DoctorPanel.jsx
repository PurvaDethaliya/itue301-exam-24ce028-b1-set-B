import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'booked', label: 'Booked' },
  { key: 'checked-in', label: 'Checked-in' },
  { key: 'in-consultation', label: 'In-consultation' },
  { key: 'completed', label: 'Completed' }
];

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
  const [searchParams] = useSearchParams();
  const activeNavTab = searchParams.get('tab') || 'dashboard';

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [activeFilter, setActiveFilter] = useState('all');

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
        `Availability updated to ${
          res.data.doctor.isAvailable ? 'Available' : 'Unavailable'
        } (cache invalidated).`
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
  const checkedInCount = appointments.filter((a) => a.status === 'checked-in').length;
  const inConsultationCount = appointments.filter(
    (a) => a.status === 'in-consultation'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  const myDoctorProfile = doctors.find(
    (d) =>
      (user?.doctorId && d._id === user.doctorId) ||
      d.name.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const filteredAppointments = appointments.filter((appt) => {
    const apptDateStr = appt.date ? new Date(appt.date).toISOString().slice(0, 10) : '';
    if (activeFilter === 'all') return true;
    if (activeFilter === 'today') return apptDateStr === todayUTC;
    if (activeFilter === 'upcoming') {
      return apptDateStr >= todayUTC && appt.status !== 'completed' && appt.status !== 'cancelled';
    }
    return appt.status === activeFilter;
  });

  const showOverview = activeNavTab === 'dashboard';
  const showAppointments =
    activeNavTab === 'dashboard' || activeNavTab === 'appointments';
  const showAvailability =
    activeNavTab === 'dashboard' || activeNavTab === 'availability';
  const showProfile = activeNavTab === 'profile';

  return (
    <section>
      <div className="page-header-card teal-accent">
        <div>
          <h1>Doctor Dashboard</h1>
          <p>
            Signed in as <strong>{user?.name || 'Doctor'}</strong>
            {myDoctorProfile ? ` • ${myDoctorProfile.specialization}` : ''}
          </p>
        </div>
        <div className="header-actions">
          {myDoctorProfile && (
            <span
              className={`availability-pill ${
                myDoctorProfile.isAvailable ? 'available' : 'unavailable'
              }`}
            >
              {myDoctorProfile.isAvailable ? 'Available' : 'Unavailable'}
            </span>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadDoctorWorkspace}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {showOverview && (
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
          <div className="stat-card">
            <span className="stat-label">Booked</span>
            <span className="stat-value">{bookedCount}</span>
            <span className="stat-sub">Waiting check-in</span>
          </div>
          <div className="stat-card teal">
            <span className="stat-label">Checked-in</span>
            <span className="stat-value">{checkedInCount}</span>
            <span className="stat-sub">Ready for consult</span>
          </div>
          <div className="stat-card amber">
            <span className="stat-label">In-consultation</span>
            <span className="stat-value">{inConsultationCount}</span>
            <span className="stat-sub">Active visits</span>
          </div>
          <div className="stat-card green">
            <span className="stat-label">Completed</span>
            <span className="stat-value">{completedCount}</span>
            <span className="stat-sub">Finished visits</span>
          </div>
        </div>
      )}

      {showAvailability && myDoctorProfile && (
        <div className="card" style={{ marginBottom: '1.25rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap'
            }}
          >
            <div>
              <h2 className="card-title">Consultation Availability</h2>
              <p className="helper-note">
                Control whether patients can book new appointments with you (updates
                MongoDB and invalidates the <code>doctors:all</code> cache).
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${
                myDoctorProfile.isAvailable ? 'btn-outline' : 'btn-teal'
              }`}
              onClick={() => handleToggleMyAvailability(myDoctorProfile._id)}
              disabled={togglingAvailability}
            >
              {togglingAvailability
                ? 'Updating...'
                : myDoctorProfile.isAvailable
                ? 'Mark Unavailable'
                : 'Mark Available'}
            </button>
          </div>
        </div>
      )}

      {showProfile && (
        <div className="card" style={{ marginBottom: '1.25rem' }}>
          <h2 className="card-title">Doctor Profile (Read-Only)</h2>
          <p className="helper-note">
            Profile details are managed by the clinic administrator.
          </p>
          <div className="profile-grid">
            <div className="profile-field">
              <span className="detail-label">Name</span>
              <span className="detail-value">{user?.name || '-'}</span>
            </div>
            <div className="profile-field">
              <span className="detail-label">Email</span>
              <span className="detail-value" style={{ textTransform: 'none' }}>
                {user?.email || '-'}
              </span>
            </div>
            <div className="profile-field">
              <span className="detail-label">Specialization</span>
              <span className="detail-value">
                {myDoctorProfile?.specialization || '-'}
              </span>
            </div>
            <div className="profile-field">
              <span className="detail-label">Consultation Fee (In-Person / Video)</span>
              <span className="detail-value">
                {myDoctorProfile
                  ? `₹${myDoctorProfile.consultationFee} / ₹${Math.round(
                      myDoctorProfile.consultationFee * 0.8
                    )}`
                  : '-'}
              </span>
            </div>
          </div>
        </div>
      )}

      {showAppointments && (
        <div className="card">
          <h2 className="card-title">Patient Appointments Queue</h2>
          <p className="helper-note" style={{ marginBottom: '0.9rem' }}>
            Forward-only workflow: booked → checked-in → in-consultation → completed.
          </p>

          <div className="filter-pills" role="tablist" aria-label="Appointment filters">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`filter-pill ${activeFilter === tab.key ? 'active' : ''}`}
                onClick={() => setActiveFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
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
                  : 'No appointments match the selected filter.'}
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Appointment No</th>
                    <th>Patient</th>
                    <th>Contact</th>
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
                        </td>
                        <td>
                          <div>{appt.patientId?.email || '-'}</div>
                          {appt.patientId?.phone && (
                            <div className="helper-note">{appt.patientId.phone}</div>
                          )}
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
      )}
    </section>
  );
}
