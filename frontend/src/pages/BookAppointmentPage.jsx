import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

function getTodayInputValue() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatInputDateDDMMYYYY(dateStr) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayInputValue());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedInfo, setBookedInfo] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function fetchDoctors() {
      setLoadingDoctors(true);
      try {
        const { ok, data } = await apiRequest('/doctors');
        if (!ignore && ok && Array.isArray(data?.doctors)) {
          setDoctors(data.doctors);
          const firstAvailable =
            data.doctors.find((d) => d.isAvailable) || data.doctors[0];
          if (firstAvailable) {
            setDoctorId(firstAvailable._id);
          }
        } else if (!ignore) {
          setError('Unable to load doctors list. Please try again.');
        }
      } catch {
        if (!ignore) {
          setError('Unable to load doctors list. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoadingDoctors(false);
        }
      }
    }

    fetchDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  // Derive payable fee directly during render from selected doctor and visit type
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedInfo(null);
    setSubmitting(true);

    try {
      const { ok, status, data } = await apiRequest('/appointments', {
        method: 'POST',
        token,
        body: {
          doctorId,
          date,
          timeSlot,
          visitType
        }
      });

      if (status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (!ok) {
        setError(data?.message || 'Failed to book appointment');
        return;
      }

      setBookedInfo({
        appointmentNo: data.appointmentNo || data.appointment?.appointmentNo,
        doctorName:
          data.appointment?.doctorId?.name || selectedDoctor?.name || 'Doctor',
        date,
        timeSlot,
        visitType,
        fee: data.appointment?.fee ?? payableFee
      });
    } catch {
      setError('Network error while booking appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <div className="dashboard-banner">
        <div>
          <h1>Book Clinic Consultation</h1>
          <p>Select a specialist, choose a slot, and preview live payable fees.</p>
        </div>
        <div className="banner-actions">
          <Link to="/my-appointments" className="btn btn-banner btn-sm">
            View My Appointments
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {bookedInfo && (
        <div className="alert alert-success">
          <strong>Appointment Confirmed!</strong> Reference Number:{' '}
          <strong>{bookedInfo.appointmentNo}</strong> — {bookedInfo.doctorName} on{' '}
          {formatInputDateDDMMYYYY(bookedInfo.date)} at {bookedInfo.timeSlot} (
          {bookedInfo.visitType}, ₹{bookedInfo.fee}).
        </div>
      )}

      {loadingDoctors ? (
        <div className="state-box">
          <div className="spinner" />
          <p>Loading available doctors...</p>
        </div>
      ) : (
        <div className="booking-layout">
          <div className="card">
            <h2 className="card-title">Consultation Details</h2>
            <p className="helper-note" style={{ marginBottom: '1rem' }}>
              All time slots follow the clinic morning schedule (09:00 – 12:30).
            </p>

            <form id="booking-form" className="form-grid" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="doctor">Doctor</label>
                <select
                  id="doctor"
                  className="form-control"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  required
                >
                  <option value="" disabled>
                    Select a doctor
                  </option>
                  {doctors.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                      {!doc.isAvailable ? ' [Unavailable]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="date">Appointment Date</label>
                <input
                  id="date"
                  type="date"
                  className="form-control"
                  min={getTodayInputValue()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="timeSlot">Time Slot</label>
                <div className="slots-grid" role="group" aria-label="Time slots">
                  {ALLOWED_TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`slot-pill ${timeSlot === slot ? 'selected' : ''}`}
                      onClick={() => setTimeSlot(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Visit Type</label>
                <div className="radio-group">
                  <label
                    className={`radio-option ${visitType === 'in-person' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="in-person"
                      checked={visitType === 'in-person'}
                      onChange={(e) => setVisitType(e.target.value)}
                    />
                    In-Person Clinic Visit
                  </label>

                  <label
                    className={`radio-option ${visitType === 'video' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="video"
                      checked={visitType === 'video'}
                      onChange={(e) => setVisitType(e.target.value)}
                    />
                    Video Consultation (20% Off)
                  </label>
                </div>
              </div>
            </form>
          </div>

          <aside className="card summary-card">
            <h2 className="card-title">Live Booking Summary</h2>
            <p className="helper-note">
              Fee updates dynamically as you change doctor or consultation mode.
            </p>

            <div className="summary-rows">
              <div className="summary-row">
                <span>Doctor</span>
                <span>{selectedDoctor ? selectedDoctor.name : '-'}</span>
              </div>
              <div className="summary-row">
                <span>Specialization</span>
                <span>{selectedDoctor ? selectedDoctor.specialization : '-'}</span>
              </div>
              <div className="summary-row">
                <span>Availability</span>
                <span>
                  {selectedDoctor
                    ? selectedDoctor.isAvailable
                      ? 'Available'
                      : 'Currently Unavailable'
                    : '-'}
                </span>
              </div>
              <div className="summary-row">
                <span>Date</span>
                <span>{formatInputDateDDMMYYYY(date)}</span>
              </div>
              <div className="summary-row">
                <span>Time Slot</span>
                <span>{timeSlot}</span>
              </div>
              <div className="summary-row">
                <span>Visit Type</span>
                <span style={{ textTransform: 'capitalize' }}>{visitType}</span>
              </div>
            </div>

            <div className="fee-summary" style={{ marginBottom: '1rem' }}>
              <div>
                <strong>Payable Fee</strong>
                <div className="helper-note">
                  {visitType === 'video'
                    ? '20% video discount applied'
                    : 'Standard clinic fee'}
                </div>
              </div>
              <span className="fee-summary-amount">₹{payableFee}</span>
            </div>

            <button
              type="submit"
              form="booking-form"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || !doctorId}
            >
              {submitting ? 'Booking Appointment...' : 'Confirm Appointment'}
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
