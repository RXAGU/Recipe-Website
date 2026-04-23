// routes/nutrition.js - Daily Nutrition Tracker
// Lets users log meals and track their daily calorie and macro intake.
// Since TheMealDB does not provide nutritional data, this module uses
// a category-based estimation table to give approximate values per serving.
const express = require('express');
const router  = express.Router();
const { run, all } = require('../database/db');
const auth = require('../middleware/auth');

// Estimated nutrition values per serving for each recipe category.
// These are average values based on typical recipes in each category.
// Used when logging a meal since TheMealDB does not include macro data.
const NUTRITION_ESTIMATES = {
  'Chicken':       { calories: 320, protein: 35, carbs: 15, fat: 12 }, // Average chicken dish
  'Beef':          { calories: 420, protein: 32, carbs: 18, fat: 22 }, // Average beef dish
  'Lamb':          { calories: 380, protein: 28, carbs: 12, fat: 24 }, // Average lamb dish
  'Pork':          { calories: 350, protein: 30, carbs: 14, fat: 18 }, // Average pork dish
  'Seafood':       { calories: 280, protein: 30, carbs: 10, fat:  8 }, // Average seafood dish
  'Vegetarian':    { calories: 250, protein: 12, carbs: 35, fat:  8 }, // Average vegetarian dish
  'Pasta':         { calories: 380, protein: 14, carbs: 62, fat: 10 }, // Average pasta dish
  'Dessert':       { calories: 450, protein:  6, carbs: 68, fat: 16 }, // Average dessert
  'Breakfast':     { calories: 300, protein: 14, carbs: 38, fat: 12 }, // Average breakfast
  'Side':          { calories: 180, protein:  5, carbs: 28, fat:  6 }, // Average side dish
  'Starter':       { calories: 200, protein:  8, carbs: 22, fat:  9 }, // Average starter
  'Miscellaneous': { calories: 300, protein: 15, carbs: 30, fat: 12 }, // Fallback for misc
  'default':       { calories: 300, protein: 15, carbs: 30, fat: 12 }  // Fallback if category not found
};

// GET /api/nutrition/today - Get today's food log and running totals
router.get('/today', auth, (req, res) => {
  const today = new Date().toISOString().split('T')[0]; // Get today's date in YYYY-MM-DD format

  // Fetch all meals logged today for this user
  const logs = all(`SELECT * FROM nutrition_log WHERE user_id = ? AND logged_at LIKE ? ORDER BY logged_at DESC`,
    [req.user.id, `${today}%`]); // LIKE 'YYYY-MM-DD%' matches any time on that date

  // Add up all macros from today's entries to get daily totals
  const totals = logs.reduce((acc, l) => ({
    calories: acc.calories + (l.calories || 0),
    protein:  acc.protein  + (l.protein  || 0),
    carbs:    acc.carbs    + (l.carbs    || 0),
    fat:      acc.fat      + (l.fat      || 0)
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 }); // Start accumulator at zero

  res.json({ logs, totals });
});

// GET /api/nutrition/week - Get daily calorie totals for the past 7 days
// Used to draw the bar chart on the nutrition tracker page
router.get('/week', auth, (req, res) => {
  const logs = all(
    `SELECT DATE(logged_at) as date,
            SUM(calories) as calories,
            SUM(protein)  as protein,
            SUM(carbs)    as carbs,
            SUM(fat)      as fat
     FROM nutrition_log
     WHERE user_id = ? AND logged_at >= datetime('now', '-7 days')
     GROUP BY DATE(logged_at)  -- Group so we get one row per day
     ORDER BY date ASC`,
    [req.user.id]
  );
  res.json({ logs });
});

// POST /api/nutrition - Log a meal to today's food diary
// If exact macro values are not provided, estimates from the category table are used
router.post('/', auth, (req, res) => {
  const { mealId, mealName, category, calories, protein, carbs, fat } = req.body;
  if (!mealId || !mealName) return res.status(400).json({ error: 'Meal ID and name required.' });

  // Use provided values if available, otherwise fall back to category estimates
  const est = NUTRITION_ESTIMATES[category] || NUTRITION_ESTIMATES['default']; // Get estimates for this category
  const logData = {
    calories: calories || est.calories, // Use real value if provided, estimate if not
    protein:  protein  || est.protein,
    carbs:    carbs    || est.carbs,
    fat:      fat      || est.fat
  };

  run('INSERT INTO nutrition_log (user_id, meal_id, meal_name, calories, protein, carbs, fat) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, mealId, mealName, logData.calories, logData.protein, logData.carbs, logData.fat]);

  res.status(201).json({ message: 'Meal logged!', nutrition: logData });
});

// DELETE /api/nutrition/:id - Remove a single log entry
router.delete('/:id', auth, (req, res) => {
  run('DELETE FROM nutrition_log WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'Entry removed.' });
});

// GET /api/nutrition/estimates - Return the full estimates table to the frontend
// The frontend uses this to show estimated nutrition before the user logs a meal
router.get('/estimates', auth, (req, res) => {
  res.json({ estimates: NUTRITION_ESTIMATES });
});

module.exports = router;