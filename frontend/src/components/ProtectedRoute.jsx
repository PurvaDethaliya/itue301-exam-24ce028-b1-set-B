import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requiredRole }) {
  const { token, role } = useAuth();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole === 'doctor' && role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  if (requiredRole === 'patient' && role === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }

  return children;
}
