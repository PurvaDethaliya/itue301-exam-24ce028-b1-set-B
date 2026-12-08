import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadDoctorWorkspace() {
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

        if (!ignore) {
          if (docRes.ok && Array.isArray(docRes.data?.doctors)) {
            setDoctors(docRes.data.doctors);
          }
          if (apptRes.ok && Array.isArray(apptRes.data?.appointments)) {
            setAppointments(apptRes.data.appointments);
          }
        }
      } catch {
        if (!ignore) {
          setError('Unable to load doctor panel data.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadDoctorWorkspace();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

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
      `${res.data.doctor.name} availability set to ${
        res.data.doctor.isAvailable ? 'Available' : 'Unavailable'
      } (cache invalidated).`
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
      `Appointment ${res.data.appointment.appointmentNo} moved to ${res.data.appointment.status}.`
    );
  };

  return (
    <section>
      <div className="page-header">
        <h1>Doctor Panel</h1>
        <p>Manage consultation queue status updates and clinic availability.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="panel-grid">
        <div className="card">
          <h2 style={{ marginBottom: '0.75rem', fontSize: '1.15rem' }}>
            Appointment Status Updates
          </h2>
          <p className="helper-note" style={{ marginBottom: '1rem' }}>
            Forward-only workflow: booked → checked-in → in-consultation → completed.
          </p>

          {loading ? (
            <div className="state-box">
              <div className="spinner" />
              <p>Loading clinic appointments...</p>
            </div>
          ) : appointments.length === 0 ? (
            <div className="state-box">
              <p>
                Status update queue placeholder: no active patient appointments yet.
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Appointment No</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Slot</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((appt) => {
                    const nextStatus = NEXT_STATUS[appt.status];
                    return (
                      <tr key={appt._id}>
                        <td>{appt.appointmentNo}</td>
                        <td>{appt.patientId?.name || 'Patient'}</td>
                        <td>{appt.doctorId?.name || 'Doctor'}</td>
                        <td>
                          {new Date(appt.date).toLocaleDateString('en-GB', {
                            timeZone: 'UTC'
                          })}{' '}
                          {appt.timeSlot}
                        </td>
                        <td>{appt.status}</td>
                        <td>
                          {nextStatus ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAdvanceStatus(appt._id)}
                            >
                              Move to {nextStatus}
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
          <h2 style={{ marginBottom: '0.75rem', fontSize: '1.15rem' }}>
            Doctor Availability Controls
          </h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialization</th>
                  <th>Fee</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc._id}>
                    <td>{doc.name}</td>
                    <td>{doc.specialization}</td>
                    <td>₹{doc.consultationFee}</td>
                    <td>{doc.isAvailable ? 'Available' : 'Unavailable'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleToggleAvailability(doc._id)}
                      >
                        Toggle Availability
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
