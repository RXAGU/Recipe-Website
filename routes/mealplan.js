// routes/mealplan.js - Weekly Meal Planner
// Stores which recipes are assigned to which day and meal slot.
// Also integrates with the shopping list - all ingredients from
// planned meals can be exported to the shopping list in one click.
const express = require('express');
const router  = express.Router();
const { run, all } = require('../database/db');
const auth = require('../middleware/auth');

// GET /api/mealplan - Get all meal plan entries for the current user
router.get('/', auth, (req, res) => {
  const plan = all('SELECT * FROM meal_plan WHERE user_id = ? ORDER BY added_at DESC', [req.user.id]);
  res.json({ plan });
});

// POST /api/mealplan - Add a recipe to a specific day and meal slot
// Body must include: mealId, mealName, dayOfWeek (e.g. 'Monday'), mealType (e.g. 'Dinner')
router.post('/', auth, (req, res) => {
  const { mealId, mealName, mealThumb, mealCategory, dayOfWeek, mealType } = req.body;

  if (!mealId || !dayOfWeek || !mealType) // All three fields are required to place the meal correctly in the grid
    return res.status(400).json({ error: 'Missing required fields.' });

  try {
    const result = run(
      'INSERT INTO meal_plan (user_id, meal_id, meal_name, meal_thumb, meal_category, day_of_week, meal_type) VALUES (?,?,?,?,?,?,?)',
      [req.user.id, mealId, mealName, mealThumb || '', mealCategory || '', dayOfWeek, mealType]
    );
    res.status(201).json({ message: 'Added to meal plan!', id: result.lastInsertRowid });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/mealplan/:id - Remove one specific entry from the meal plan
router.delete('/:id', auth, (req, res) => {
  run('DELETE FROM meal_plan WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'Removed from meal plan.' });
});

// DELETE /api/mealplan - Clear the entire meal plan for this user
router.delete('/', auth, (req, res) => {
  run('DELETE FROM meal_plan WHERE user_id = ?', [req.user.id]);
  res.json({ message: 'Meal plan cleared.' });
});

module.exports = router;
