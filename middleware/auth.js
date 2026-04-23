// middleware/auth.js - JWT Authentication Middleware
// This runs before any protected route to check the user is logged in
const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];    // Get the Authorization header from the request
  const token = authHeader && authHeader.split(' ')[1]; // Extract token - header format is "Bearer <token>"

  // If no token was provided, block the request
  if (!token)
    return res.status(401).json({ error: 'Access denied. Please log in.' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET); // Verify the token is valid and not expired
    req.user = decoded; // Attach the decoded user info (id, name, email) to the request object
    next();             // Token is valid - allow the request to continue to the route handler
  } catch (err) {
    // Token is expired or has been tampered with
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

module.exports = authMiddleware;
