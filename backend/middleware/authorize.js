/**
 * Role-based authorization middleware.
 * Must be used after authGuard so req.user is populated.
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: insufficient permissions for this resource'
      });
    }

    return next();
  };
}

module.exports = authorize;
