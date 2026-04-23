// routes/ratings.js - Recipe Ratings and Reviews
// Users can give recipes a star rating (1-5) and write an optional review.
// The system also calculates community averages across all users which
// could be used to improve recommendations in future versions.
const express = require('express');
const router  = express.Router();
const { run, get, all } = require('../database/db');
const auth = require('../middleware/auth');

// GET /api/ratings - Get all ratings submitted by the current user
router.get('/', auth, (req, res) => {
  const ratings = all('SELECT * FROM ratings WHERE user_id = ? ORDER BY rated_at DESC', [req.user.id]);
  res.json({ ratings });
});

// GET /api/ratings/:mealId - Get this user's rating for one specific recipe
router.get('/:mealId', auth, (req, res) => {
  const rating = get('SELECT * FROM ratings WHERE user_id = ? AND meal_id = ?', [req.user.id, req.params.mealId]);
  res.json({ rating: rating || null }); // Return null if user hasn't rated this recipe yet
});

// GET /api/ratings/:mealId/average - Get the average rating from ALL users for one recipe
// This community data could power collaborative filtering recommendations in a future version
router.get('/:mealId/average', auth, (req, res) => {
  const rows = all('SELECT rating FROM ratings WHERE meal_id = ?', [req.params.mealId]); // Get every rating for this recipe
  if (rows.length === 0) return res.json({ average: 0, count: 0 }); // Nobody has rated it yet
  const avg = rows.reduce((sum, r) => sum + r.rating, 0) / rows.length; // Calculate mean rating
  res.json({ average: Math.round(avg * 10) / 10, count: rows.length }); // Round to 1 decimal place
});

// POST /api/ratings/:mealId - Save or update a star rating and optional review
// If the user has already rated this recipe it updates their existing rating
router.post('/:mealId', auth, (req, res) => {
  const { mealId } = req.params;
  const { rating, review, mealName, mealThumb } = req.body;

  if (!rating || rating < 1 || rating > 5) // Rating must be between 1 and 5 stars
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });

  try {
    const existing = get('SELECT id FROM ratings WHERE user_id = ? AND meal_id = ?', [req.user.id, mealId]); // Check if already rated

    if (existing) {
      // Update the existing rating instead of creating a duplicate
      run('UPDATE ratings SET rating = ?, review = ?, rated_at = datetime("now") WHERE user_id = ? AND meal_id = ?',
        [rating, review || '', req.user.id, mealId]);
      res.json({ message: 'Rating updated!' });
    } else {
      // First time rating this recipe - insert a new record
      run('INSERT INTO ratings (user_id, meal_id, meal_name, meal_thumb, rating, review) VALUES (?,?,?,?,?,?)',
        [req.user.id, mealId, mealName || '', mealThumb || '', rating, review || '']);
      res.status(201).json({ message: 'Rating saved!' });
    }
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/ratings/:mealId - Remove a rating
router.delete('/:mealId', auth, (req, res) => {
  run('DELETE FROM ratings WHERE user_id = ? AND meal_id = ?', [req.user.id, req.params.mealId]);
  res.json({ message: 'Rating removed.' });
});

module.exports = router;
