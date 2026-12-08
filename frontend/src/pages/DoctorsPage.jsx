import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');

  useEffect(() => {
    let ignore = false;

    async function loadDoctors() {
      setLoading(true);
      setError('');
      try {
        const { ok, data } = await apiRequest('/doctors');
        if (!ignore) {
          if (ok && Array.isArray(data?.doctors)) {
            setDoctors(data.doctors);
          } else {
            setError('Unable to load clinic doctors. Please try again.');
          }
        }
      } catch {
        if (!ignore) {
          setError('Unable to load clinic doctors. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  const specializations = [
    'All',
    ...Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean)))
  ];

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSpec =
      specializationFilter === 'All' || doc.specialization === specializationFilter;
    const matchesAvail =
      availabilityFilter === 'All' ||
      (availabilityFilter === 'Available' && doc.isAvailable) ||
      (availabilityFilter === 'Unavailable' && !doc.isAvailable);
    return matchesSpec && matchesAvail;
  });

  return (
    <section>
      <div className="page-header-card">
        <div>
          <h1>Find Doctors</h1>
          <p>Browse verified clinic specialists, consultation fees, and live availability.</p>
        </div>
        <div className="header-actions">
          <Link to="/my-appointments" className="btn btn-outline btn-sm">
            My Appointments
          </Link>
        </div>
      </div>

      <div className="filters-bar">
        <div className="form-group filter-item">
          <label htmlFor="specFilter">Specialization</label>
          <select
            id="specFilter"
            className="form-control"
            value={specializationFilter}
            onChange={(e) => setSpecializationFilter(e.target.value)}
          >
            {specializations.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group filter-item">
          <label htmlFor="availFilter">Availability</label>
          <select
            id="availFilter"
            className="form-control"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
          >
            <option value="All">All Doctors</option>
            <option value="Available">Available Only</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="state-box">
          <div className="spinner" />
          <p>Loading clinic doctors...</p>
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="state-box">
          <p>No doctors match the selected criteria.</p>
        </div>
      ) : (
        <div className="doctors-grid">
          {filteredDoctors.map((doc) => (
            <article key={doc._id} className="doctor-card">
              <div className="doctor-card-top">
                <div>
                  <h2 className="card-title" style={{ marginBottom: '0.15rem' }}>
                    {doc.name}
                  </h2>
                  <p className="helper-note">{doc.specialization}</p>
                </div>
                <span
                  className={`availability-pill ${
                    doc.isAvailable ? 'available' : 'unavailable'
                  }`}
                >
                  {doc.isAvailable ? 'Available' : 'Unavailable'}
                </span>
              </div>

              <div className="fee-row">
                <div>
                  <span className="detail-label">In-Person Fee</span>
                  <span className="detail-value">₹{doc.consultationFee}</span>
                </div>
                <div>
                  <span className="detail-label">Video Fee (20% off)</span>
                  <span className="detail-value">
                    ₹{Math.round(doc.consultationFee * 0.8)}
                  </span>
                </div>
              </div>

              {doc.isAvailable ? (
                <Link
                  to={`/book?doctorId=${doc._id}`}
                  className="btn btn-primary btn-sm"
                >
                  Book Appointment
                </Link>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" disabled>
                  Currently Unavailable
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
