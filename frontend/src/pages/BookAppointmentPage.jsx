import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  const [searchParams] = useSearchParams();
  const preselectedDoctorId = searchParams.get('doctorId') || '';

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState(preselectedDoctorId);
  const [date, setDate] = useState(getTodayInputValue());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');
  const [bookedSlots, setBookedSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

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
          const matchedPreselect = data.doctors.find(
            (d) => d._id === preselectedDoctorId
          );
          if (matchedPreselect) {
            setDoctorId(matchedPreselect._id);
          } else {
            const firstAvailable =
              data.doctors.find((d) => d.isAvailable) || data.doctors[0];
            if (firstAvailable) {
              setDoctorId(firstAvailable._id);
            }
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
  }, [preselectedDoctorId]);

  useEffect(() => {
    let ignore = false;

    async function fetchBookedSlots() {
      if (!doctorId || !date || !token) {
        setBookedSlots([]);
        return;
      }
      setLoadingSlots(true);
      try {
        const { ok, status, data } = await apiRequest(
          `/appointments/booked-slots?doctorId=${encodeURIComponent(
            doctorId
          )}&date=${encodeURIComponent(date)}`,
          { token }
        );
        if (status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!ignore && ok && Array.isArray(data?.bookedSlots)) {
          setBookedSlots(data.bookedSlots);
          setTimeSlot((prev) => {
            if (!data.bookedSlots.includes(prev)) return prev;
            const firstOpen = ALLOWED_TIME_SLOTS.find(
              (s) => !data.bookedSlots.includes(s)
            );
            return firstOpen || prev;
          });
        }
      } catch {
        if (!ignore) {
          setBookedSlots([]);
        }
      } finally {
        if (!ignore) {
          setLoadingSlots(false);
        }
      }
    }

    fetchBookedSlots();
    return () => {
      ignore = true;
    };
  }, [doctorId, date, token, logout, navigate]);

  // Derive payable fee directly during render from selected doctor and visit type
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const isDoctorUnavailable = Boolean(selectedDoctor && !selectedDoctor.isAvailable);
  const isSelectedSlotBooked = bookedSlots.includes(timeSlot);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedInfo(null);

    if (!doctorId || !date || !timeSlot) {
      setError('Please select a doctor, date, and time slot.');
      return;
    }

    if (isDoctorUnavailable) {
      setError('The selected doctor is currently unavailable. Please choose another doctor.');
      return;
    }

    if (isSelectedSlotBooked) {
      setError('This time slot is already booked. Please choose another available slot.');
      return;
    }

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
        setError(data?.message || 'Failed to book appointment.');
        return;
      }

      setBookedSlots((prev) => [...prev, timeSlot]);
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
      <div className="page-header-card">
        <div>
          <h1>Book Appointment</h1>
          <p>Select a specialist, choose an available time slot, and confirm your booking.</p>
        </div>
        <div className="header-actions">
          <Link to="/doctors" className="btn btn-outline btn-sm">
            Browse Doctors
          </Link>
          <Link to="/my-appointments" className="btn btn-primary btn-sm">
            My Appointments
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {bookedInfo && (
        <div className="alert alert-success">
          <strong>Appointment Confirmed!</strong> Reference Number:{' '}
          <strong>{bookedInfo.appointmentNo}</strong> — {bookedInfo.doctorName} on{' '}
          {formatInputDateDDMMYYYY(bookedInfo.date)} at {bookedInfo.timeSlot} (
          {bookedInfo.visitType}, ₹{bookedInfo.fee}).{' '}
          <Link to="/my-appointments" style={{ fontWeight: 700, color: 'inherit' }}>
            View in My Appointments
          </Link>
        </div>
      )}

      {loadingDoctors ? (
        <div className="state-box">
          <div className="spinner" />
          <p>Loading clinic doctors...</p>
        </div>
      ) : (
        <div className="booking-layout">
          <div className="card">
            <h2 className="card-title">Consultation Details</h2>
            <p className="helper-note" style={{ marginBottom: '1rem' }}>
              Morning clinic slots run from 09:00 to 12:30. Already booked slots are disabled.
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
                {isDoctorUnavailable && (
                  <span className="helper-note" style={{ color: 'var(--danger)' }}>
                    This doctor is currently unavailable for new appointments.
                  </span>
                )}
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
                <label htmlFor="timeSlot">
                  Time Slot {loadingSlots ? '(Checking availability...)' : ''}
                </label>
                <div className="slots-grid" role="group" aria-label="Available time slots">
                  {ALLOWED_TIME_SLOTS.map((slot) => {
                    const isBooked = bookedSlots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isBooked || isDoctorUnavailable}
                        className={`slot-pill ${
                          timeSlot === slot && !isBooked ? 'selected' : ''
                        }`}
                        onClick={() => setTimeSlot(slot)}
                        title={isBooked ? 'Slot already booked' : `Select ${slot}`}
                      >
                        {slot} {isBooked ? '(Booked)' : ''}
                      </button>
                    );
                  })}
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
            <h2 className="card-title">Appointment Summary</h2>
            <p className="helper-note">
              Fee updates automatically from the selected doctor and visit type.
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
                <span>Status</span>
                <span>
                  {selectedDoctor
                    ? selectedDoctor.isAvailable
                      ? 'Available'
                      : 'Unavailable'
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
                    : 'Standard clinic consultation'}
                </div>
              </div>
              <span className="fee-summary-amount">₹{payableFee}</span>
            </div>

            <button
              type="submit"
              form="booking-form"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={
                submitting || !doctorId || isDoctorUnavailable || isSelectedSlotBooked
              }
            >
              {submitting ? 'Confirming Booking...' : 'Confirm Appointment'}
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
