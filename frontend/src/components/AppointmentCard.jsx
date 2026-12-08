const STATUS_COLOR_MAP = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280'
};

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '-';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel
}) {
  const badgeColor = STATUS_COLOR_MAP[status] || '#6b7280';

  return (
    <article className="appointment-card">
      <div className="appointment-card-header">
        <div>
          <div className="appointment-no">{appointmentNo}</div>
          <h3 className="doctor-name">{doctorName}</h3>
        </div>

        <div className="badges-row">
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
          <span
            className="status-badge"
            style={{ backgroundColor: badgeColor }}
          >
            {status}
          </span>
        </div>
      </div>

      <div className="appointment-details">
        <div>
          <span className="detail-label">Date</span>
          <span className="detail-value">{formatDateDDMMYYYY(date)}</span>
        </div>
        <div>
          <span className="detail-label">Time Slot</span>
          <span className="detail-value">{timeSlot}</span>
        </div>
        <div>
          <span className="detail-label">Visit Type</span>
          <span className="detail-value">{visitType}</span>
        </div>
        <div>
          <span className="detail-label">Fee</span>
          <span className="detail-value">₹{fee}</span>
        </div>
      </div>

      {status === 'booked' && (
        <div className="appointment-card-footer">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel Appointment
          </button>
        </div>
      )}
    </article>
  );
}
