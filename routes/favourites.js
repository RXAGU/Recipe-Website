// routes/favourites.js - Saved Favourites Management
// Lets users save and remove recipes from their personal favourites list.
// Recipe data (name, image, category) is stored locally so the
// favourites page loads without needing to call TheMealDB API.
const express = require('express');
const router  = express.Router();
const { run, all } = require('../database/db');
const auth = require('../middleware/auth'); // All routes require login

// GET /api/favourites - Get all saved favourites for the logged-in user
router.get('/', auth, (req, res) => {
  // Fetch all favourites ordered by most recently saved first
  const favs = all('SELECT * FROM favourites WHERE user_id = ? ORDER BY added_at DESC', [req.user.id]);
  res.json({ favourites: favs });
});

// POST /api/favourites/:mealId - Save a recipe to favourites
// Stores the recipe name, image and category alongside the meal ID
router.post('/:mealId', auth, (req, res) => {
  const { mealId } = req.params;
  const { mealName, mealThumb, mealCategory } = req.body; // Recipe display data sent from frontend
  try {
    run(
      'INSERT INTO favourites (user_id, meal_id, meal_name, meal_thumb, meal_category) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, mealId, mealName, mealThumb, mealCategory]
    );
    res.status(201).json({ message: 'Added to favourites!' });
  } catch (err) {
    // The UNIQUE constraint on (user_id, meal_id) prevents saving the same recipe twice
    if (err.message && err.message.includes('UNIQUE'))
      return res.status(409).json({ error: 'Already in favourites.' });
    res.status(500).json({ error: 'Failed to add favourite.' });
  }
});

// DELETE /api/favourites/:mealId - Remove a recipe from favourites
router.delete('/:mealId', auth, (req, res) => {
  run('DELETE FROM favourites WHERE user_id = ? AND meal_id = ?', [req.user.id, req.params.mealId]);
  res.json({ message: 'Removed from favourites.' });
});

module.exports = router;
