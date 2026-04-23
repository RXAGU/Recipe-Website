// routes/shopping.js - Shopping List Management
// Users can build a shopping list two ways:
//   1. Manually - type an ingredient and quantity
//   2. Auto-generate - fetch all ingredients from a recipe in one click
// Items can be ticked off as purchased and cleared when done.
const express = require('express');
const router  = express.Router();
const fetch   = require('node-fetch');
const { run, get, all } = require('../database/db');
const auth = require('../middleware/auth');

const BASE = `https://www.themealdb.com/api/json/v1/1`; // TheMealDB API base URL

// GET /api/shopping - Get all shopping list items, unchecked ones shown first
router.get('/', auth, (req, res) => {
  const items = all(
    'SELECT * FROM shopping_list WHERE user_id = ? ORDER BY checked ASC, added_at DESC', // checked=0 (false) sorts before checked=1 (true)
    [req.user.id]
  );
  res.json({ items });
});

// POST /api/shopping/item - Add a single ingredient manually
// Body: { ingredient, quantity, sourceMeal }
router.post('/item', auth, (req, res) => {
  const { ingredient, quantity, sourceMeal } = req.body;
  if (!ingredient) return res.status(400).json({ error: 'Ingredient required.' });
  try {
    run('INSERT INTO shopping_list (user_id, ingredient, quantity, source_meal) VALUES (?,?,?,?)',
      [req.user.id, ingredient.trim(), quantity || '', sourceMeal || '']);
    res.status(201).json({ message: 'Item added!' });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/shopping/from-recipe/:mealId - Auto-add all ingredients from a recipe
// Fetches the recipe from TheMealDB and inserts every ingredient into the shopping list
// Tags each item with the recipe name so the user knows which recipe it came from
router.post('/from-recipe/:mealId', auth, async (req, res) => {
  try {
    const data = await fetch(`${BASE}/lookup.php?i=${req.params.mealId}`).then(r => r.json()); // Fetch full recipe data
    if (!data.meals) return res.status(404).json({ error: 'Recipe not found.' });

    const meal  = data.meals[0];
    let added = 0;

    // TheMealDB stores ingredients in 20 numbered fields - loop through all of them
    for (let i = 1; i <= 20; i++) {
      const ing  = meal[`strIngredient${i}`]; // Ingredient name
      const meas = meal[`strMeasure${i}`];    // Measurement (e.g. '2 tbsp')
      if (ing && ing.trim()) {                // Skip empty slots
        run('INSERT INTO shopping_list (user_id, ingredient, quantity, source_meal) VALUES (?,?,?,?)',
          [req.user.id, ing.trim().toLowerCase(), meas ? meas.trim() : '', meal.strMeal]); // Tag with recipe name
        added++;
      }
    }
    res.status(201).json({ message: `Added ${added} ingredients from ${meal.strMeal}!`, count: added });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/shopping/:id/toggle - Toggle an item between checked and unchecked
// checked=1 means the item has been bought, checked=0 means it still needs buying
router.put('/:id/toggle', auth, (req, res) => {
  const item = get('SELECT * FROM shopping_list WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  run('UPDATE shopping_list SET checked = ? WHERE id = ? AND user_id = ?',
    [item.checked ? 0 : 1, req.params.id, req.user.id]); // Flip the checked value
  res.json({ message: 'Updated.', checked: !item.checked });
});

// DELETE /api/shopping/:id - Remove one specific item from the list
router.delete('/:id', auth, (req, res) => {
  run('DELETE FROM shopping_list WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'Removed.' });
});

// DELETE /api/shopping/clear/checked - Remove all items that have been ticked off
router.delete('/clear/checked', auth, (req, res) => {
  run('DELETE FROM shopping_list WHERE user_id = ? AND checked = 1', [req.user.id]);
  res.json({ message: 'Cleared checked items.' });
});

// DELETE /api/shopping/clear/all - Clear the entire shopping list
router.delete('/clear/all', auth, (req, res) => {
  run('DELETE FROM shopping_list WHERE user_id = ?', [req.user.id]);
  res.json({ message: 'Shopping list cleared.' });
});

module.exports = router;
