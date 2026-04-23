// routes/profile.js - User Profile Management
// Handles reading and updating dietary preferences and food allergies.
// These settings control what recipes get recommended to the user.
const express = require('express');
const router  = express.Router();
const { run, get, all } = require('../database/db');
const auth = require('../middleware/auth'); // Protects both routes - must be logged in

// ── GET PROFILE ──
// GET /api/profile
// Returns the logged-in user's account details, preferences and allergies
router.get('/', auth, (req, res) => {
  // Fetch account info but exclude the password hash for security
  const user = get('SELECT id, name, email, created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  // Fetch all dietary preferences saved for this user (e.g. 'vegetarian', 'vegan')
  const preferences = all('SELECT preference FROM user_preferences WHERE user_id = ?', [req.user.id]).map(r => r.preference);

  // Fetch all declared allergies for this user (e.g. 'dairy', 'nuts')
  const allergies = all('SELECT allergy FROM user_allergies WHERE user_id = ?', [req.user.id]).map(r => r.allergy);

  res.json({ ...user, preferences, allergies }); // Combine user info with preferences and allergies
});

// ── UPDATE PROFILE ──
// PUT /api/profile
// Saves the user's updated dietary preferences and allergy list.
// Uses delete-then-reinsert so the new list completely replaces the old one.
router.put('/', auth, (req, res) => {
  const { preferences = [], allergies = [] } = req.body; // Get new preferences and allergies from request

  // Delete all existing preferences for this user before saving the new ones
  run('DELETE FROM user_preferences WHERE user_id = ?', [req.user.id]);
  run('DELETE FROM user_allergies WHERE user_id = ?',   [req.user.id]);

  // Insert each new dietary preference into the database
  preferences.forEach(p => run('INSERT INTO user_preferences (user_id, preference) VALUES (?, ?)', [req.user.id, p]));

  // Insert each new food allergy into the database
  allergies.forEach(a => run('INSERT INTO user_allergies (user_id, allergy) VALUES (?, ?)', [req.user.id, a]));

  res.json({ message: 'Profile updated successfully!' });
});

module.exports = router;
