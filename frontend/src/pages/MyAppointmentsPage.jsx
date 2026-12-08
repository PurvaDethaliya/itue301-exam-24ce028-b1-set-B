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

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [actionMessage, setActionMessage] = useState('');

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

  const handleCancel = async (appointmentNo) => {
    setActionMessage('');
    const target = appointments.find((item) => item.appointmentNo === appointmentNo);
    if (!target) return;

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

      // Update the cancelled appointment directly in state without refetching
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === data.appointment._id ? data.appointment : item
        )
      );
      setActionMessage(`Appointment ${appointmentNo} has been cancelled.`);
    } catch {
      setError('Network error while cancelling appointment.');
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisitType =
      visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  return (
    <section>
      <div className="page-header">
        <h1>My Appointments</h1>
        <p>View, filter, and manage your scheduled clinic visits.</p>
      </div>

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
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
