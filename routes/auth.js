// routes/auth.js - Handles user registration and login
const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');  // Used to hash passwords before storing
const jwt     = require('jsonwebtoken'); // Used to create session tokens
const { run, get } = require('../database/db'); // Database helper functions

// ── REGISTER ─
// POST /api/auth/register
// Creates a new user account with a hashed password
// Returns a JWT token so the user is logged in immediately
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body; // Pull fields from request body

  // Check all fields were provided
  if (!name || !email || !password)
    return res.status(400).json({ error: 'All fields are required.' });

  // Passwords must be at least 8 characters for basic security
  if (password.length < 8)
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  // Check if someone already has this email address
  if (get('SELECT id FROM users WHERE email = ?', [email]))
    return res.status(409).json({ error: 'An account with this email already exists.' });

  const hash = await bcrypt.hash(password, 10); // Hash the password - salt factor 10 makes it very hard to crack

  // Save the new user to the database (storing hash not plain text password)
  const result = run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', [name, email, hash]);

  // Create a JWT token that expires in 24 hours - this keeps the user logged in
  const token = jwt.sign(
    { id: result.lastInsertRowid, name, email }, // Data stored inside the token
    process.env.JWT_SECRET,                       // Secret key used to sign the token
    { expiresIn: '24h' }                          // Token becomes invalid after 24 hours
  );

  res.status(201).json({ message: 'Account created!', token, user: { id: result.lastInsertRowid, name, email } });
});

// ── LOGIN ───
// POST /api/auth/login
// Checks the users email and password and returns a JWT token
router.post('/login', async (req, res) => {
  const { email, password } = req.body; // Pull email and password from request

  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required.' });

  const user = get('SELECT * FROM users WHERE email = ?', [email]); // Look up user by email

  // Use the same error message whether email or password is wrong
  // This stops attackers from knowing which one is incorrect
  if (!user)
    return res.status(401).json({ error: 'Invalid email or password.' });

  const match = await bcrypt.compare(password, user.password); // Compare entered password against stored hash

  if (!match)
    return res.status(401).json({ error: 'Invalid email or password.' }); // Same generic error message

  // Password is correct - create a new JWT token for this session
  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email }, // Embed user details in token
    process.env.JWT_SECRET,                               // Sign with secret key
    { expiresIn: '24h' }                                  // Expires in 24 hours
  );

  res.json({ message: 'Login successful!', token, user: { id: user.id, name: user.name, email: user.email } });
});

module.exports = router;
