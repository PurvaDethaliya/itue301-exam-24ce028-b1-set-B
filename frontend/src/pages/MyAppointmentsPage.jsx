import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const STATUS_OPTIONS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled'
];

const VISIT_TYPE_OPTIONS = ['All', 'in-person', 'video'];

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '-';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const y = parsed.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

export default function MyAppointmentsPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [actionMessage, setActionMessage] = useState('');
  const [confirmCancelNo, setConfirmCancelNo] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadAppointments() {
      setLoading(true);
      setError('');

      try {
        const { ok, status, data } = await apiRequest('/appointments/my', {
          token
        });

        if (status === 401) {
          logout();
          navigate('/');
          return;
        }

        if (!ok || !Array.isArray(data?.appointments)) {
          if (!ignore) {
            setError('Unable to load your appointments. Please try again.');
          }
          return;
        }

        if (!ignore) {
          setAppointments(data.appointments);
        }
      } catch {
        if (!ignore) {
          setError('Unable to load your appointments. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadAppointments();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  const requestCancelConfirmation = (appointmentNo) => {
    setActionMessage('');
    setConfirmCancelNo(appointmentNo);
  };

  const confirmCancelAppointment = async () => {
    if (!confirmCancelNo) return;
    const target = appointments.find((item) => item.appointmentNo === confirmCancelNo);
    if (!target) {
      setConfirmCancelNo(null);
      return;
    }

    setCancelling(true);
    setError('');
    try {
      const { ok, status, data } = await apiRequest(
        `/appointments/${target._id}/cancel`,
        {
          method: 'PATCH',
          token
        }
      );

      if (status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (!ok || !data?.appointment) {
        setError(data?.message || 'Unable to cancel appointment.');
        return;
      }

      // Update cancelled appointment in state without refetching entire list
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === data.appointment._id ? data.appointment : item
        )
      );
      setActionMessage(`Appointment ${confirmCancelNo} has been cancelled.`);
    } catch {
      setError('Network error while cancelling appointment.');
    } finally {
      setCancelling(false);
      setConfirmCancelNo(null);
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisitType =
      visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  const bookedAppointments = appointments.filter((a) => a.status === 'booked');
  const activeCount = appointments.filter(
    (a) => a.status === 'checked-in' || a.status === 'in-consultation'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const nextUpcoming = bookedAppointments[0] || null;

  return (
    <section>
      <div className="page-header-card">
        <div>
          <h1>Welcome, {user?.name || 'Patient'}</h1>
          <p>Review your upcoming consultations, filter visits, and book appointments.</p>
        </div>
        <div className="header-actions">
          <Link to="/doctors" className="btn btn-outline btn-sm">
            Find Doctors
          </Link>
          <Link to="/book" className="btn btn-primary btn-sm">
            + Book Appointment
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Appointments</span>
          <span className="stat-value">{appointments.length}</span>
          <span className="stat-sub">All recorded bookings</span>
        </div>
        <div className="stat-card teal">
          <span className="stat-label">Upcoming (Booked)</span>
          <span className="stat-value">{bookedAppointments.length}</span>
          <span className="stat-sub">Eligible to cancel</span>
        </div>
        <div className="stat-card amber">
          <span className="stat-label">In Progress</span>
          <span className="stat-value">{activeCount}</span>
          <span className="stat-sub">Checked-in / Consulting</span>
        </div>
        <div className="stat-card green">
          <span className="stat-label">Completed</span>
          <span className="stat-value">{completedCount}</span>
          <span className="stat-sub">Finished visits</span>
        </div>
      </div>

      {!loading && nextUpcoming && (
        <div className="upcoming-spotlight">
          <div>
            <span className="stat-label" style={{ color: 'var(--teal-hover)' }}>
              Next Upcoming Appointment
            </span>
            <strong>
              {nextUpcoming.doctorId?.name || 'Doctor'} —{' '}
              {formatDateDDMMYYYY(nextUpcoming.date)} at {nextUpcoming.timeSlot}
            </strong>
            <div className="helper-note">
              Ref: {nextUpcoming.appointmentNo} • {nextUpcoming.visitType} • ₹
              {nextUpcoming.fee}
            </div>
          </div>
          <Link to="/book" className="btn btn-teal btn-sm">
            Book Another Visit
          </Link>
        </div>
      )}

      <div className="filters-bar">
        <div className="form-group filter-item">
          <label htmlFor="statusFilter">Filter by Status</label>
          <select
            id="statusFilter"
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group filter-item">
          <label htmlFor="visitTypeFilter">Filter by Visit Type</label>
          <select
            id="visitTypeFilter"
            className="form-control"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            {VISIT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      {actionMessage && <div className="alert alert-success">{actionMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="state-box">
          <div className="spinner" />
          <p>Loading your appointments...</p>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="state-box">
          <p>
            {appointments.length === 0
              ? 'You have no appointments yet.'
              : 'No appointments match the selected filters.'}
          </p>
          {appointments.length === 0 && (
            <div style={{ marginTop: '1rem' }}>
              <Link to="/book" className="btn btn-primary btn-sm">
                Book Your First Appointment
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="appointments-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorId?.name || 'Assigned Doctor'}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={requestCancelConfirmation}
            />
          ))}
        </div>
      )}

      {confirmCancelNo && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cancel-dialog-title">
          <div className="modal-card">
            <h2 id="cancel-dialog-title" className="card-title">
              Cancel Appointment?
            </h2>
            <p className="helper-note" style={{ marginTop: '0.45rem' }}>
              Are you sure you want to cancel appointment{' '}
              <strong>{confirmCancelNo}</strong>? This action cannot be undone and the
              time slot will become available to other patients.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmCancelNo(null)}
                disabled={cancelling}
              >
                Keep Appointment
              </button>
              <button
                type="button"
                className="btn btn-danger-solid btn-sm"
                onClick={confirmCancelAppointment}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
