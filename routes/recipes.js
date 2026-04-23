// routes/recipes.js - Recipe Search and Recommendation Engine
// This is the core of the application - it handles all recipe fetching,
// searching, and the 3-stage personalised recommendation algorithm
const express = require('express');
const router  = express.Router();
const fetch   = require('node-fetch');           // Used to make HTTP calls to TheMealDB API
const { all, get } = require('../database/db'); // Database helpers to get user allergies/preferences
const auth = require('../middleware/auth');       // JWT middleware to protect all routes

const API_KEY = process.env.MEALDB_API_KEY || '1';               // TheMealDB free developer key
const BASE    = `https://www.themealdb.com/api/json/v1/${API_KEY}`; // Base URL for all API calls

// ── ALLERGEN SYNONYM MAPPING ──
// Maps each allergy to every possible ingredient name it could appear as.
// For example dairy could appear as 'milk', 'cream', 'butter', 'whey' etc.
// This was built up during testing whenever a new variant was discovered.
// Without this, a recipe with 'buttermilk' would not be caught by a 'dairy' allergy.
const ALLERGEN_SYNONYMS = {
  dairy:    ['milk','cream','cheese','butter','yoghurt','yogurt','lactose','whey','casein','ghee','buttermilk','creme fraiche'],
  gluten:   ['flour','wheat','bread','pasta','barley','rye','oats','semolina','spelt','breadcrumbs','couscous'],
  nuts:     ['almond','cashew','walnut','pecan','pistachio','hazelnut','macadamia','brazil nut','pine nut','chestnut'],
  peanuts:  ['peanut','groundnut','arachis'],
  eggs:     ['egg','albumin','mayonnaise','mayo'],
  soy:      ['soy','soya','tofu','edamame','miso','tempeh'],
  shellfish:['prawn','shrimp','crab','lobster','crayfish','scallop','mussel','clam','oyster'],
  fish:     ['salmon','cod','tuna','haddock','anchovy','sardine','mackerel','tilapia','bass','trout','halibut']
};

// ── STAGE 1: ALLERGEN CHECK ─
// Checks if a recipe contains any ingredient the user is allergic to.
// Returns TRUE if an allergen is found (recipe should be excluded).
// This is an absolute filter - if an allergen is detected the recipe
// is removed no matter how good its match score is in later stages.
function hasAllergen(ingredients, userAllergies) {
  const ingredientStr = ingredients.join(' ').toLowerCase(); // Join all ingredients into one string for easy searching

  for (const allergy of userAllergies) {                                                  // Loop through each of the user's allergies
    const synonyms = ALLERGEN_SYNONYMS[allergy.toLowerCase()] || [allergy.toLowerCase()]; // Get all name variants for this allergy

    for (const synonym of synonyms) {
      if (ingredientStr.includes(synonym)) return true; // Found an allergen - this recipe must be excluded
    }
  }
  return false; // No allergens found - recipe is safe for this user
}

// ── INGREDIENT PARSER ──
// TheMealDB stores ingredients in 20 separate numbered fields
// (strIngredient1, strIngredient2... strIngredient20) instead of an array.
// This function converts those fields into a clean array of objects.
function extractIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {                          // Loop through all 20 possible ingredient slots
    const ing  = meal[`strIngredient${i}`];                 // Get ingredient name
    const meas = meal[`strMeasure${i}`];                    // Get ingredient measurement (e.g. "2 cups")
    if (ing && ing.trim()) {                                // Only add if the slot is not empty
      list.push({ name: ing.trim().toLowerCase(), measure: meas ? meas.trim() : '' });
    }
  }
  return list;
}

// ── STAGE 3: INGREDIENT MATCH SCORE ───
// Calculates what percentage of a recipe's ingredients the user already has.
// Score of 100 means the user has every ingredient needed.
// Score of 0 means the user has none of the required ingredients.
// Uses contains-matching so 'chicken' matches 'chicken breast', 'chicken thigh' etc.
function matchScore(mealIngredients, userIngredients) {
  if (!userIngredients || userIngredients.length === 0) return 0; // No ingredients entered - skip scoring

  const userList = userIngredients.map(i => i.toLowerCase()); // Normalise user's ingredients to lowercase
  let matches = 0;

  for (const ing of mealIngredients) {
    // Check if any of the user's ingredients matches this recipe ingredient
    if (userList.some(u => ing.name.includes(u) || u.includes(ing.name))) matches++;
  }

  return Math.round((matches / mealIngredients.length) * 100); // Return percentage as whole number
}

// ── SEARCH BY KEYWORD ───
// GET /api/recipes/search?q=chicken
// Searches TheMealDB for recipes matching the keyword.
// Filters out any results that contain the user's allergens.
router.get('/search', auth, async (req, res) => {
  const { q } = req.query;
  if (!q) return res.status(400).json({ error: 'Search query required.' });

  try {
    const data = await fetch(`${BASE}/search.php?s=${encodeURIComponent(q)}`).then(r => r.json()); // Call TheMealDB search endpoint

    if (!data.meals) return res.json({ meals: [] }); // No results found - return empty array

    // Get this user's allergies from the database
    const allergies = all('SELECT allergy FROM user_allergies WHERE user_id = ?', [req.user.id]).map(r => r.allergy);

    // Remove any recipes that contain the user's allergens
    const filtered = data.meals.filter(m => !hasAllergen(extractIngredients(m).map(i => i.name), allergies));

    res.json({ meals: filtered });
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch recipes. Please try again.' });
  }
});

// ── BROWSE BY CATEGORY ───
// GET /api/recipes/category/Chicken
// Returns a list of all recipes in a given category
router.get('/category/:cat', auth, async (req, res) => {
  try {
    const data = await fetch(`${BASE}/filter.php?c=${encodeURIComponent(req.params.cat)}`).then(r => r.json());
    res.json({ meals: data.meals || [] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch category.' });
  }
});

// ── GET ALL CATEGORIES ───
// GET /api/recipes/categories
// Returns the full list of recipe categories from TheMealDB
// No auth required - used to populate the search page category buttons
router.get('/categories', async (req, res) => {
  try {
    const data = await fetch(`${BASE}/categories.php`).then(r => r.json());
    res.json({ categories: data.categories || [] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

// ── PERSONALISED RECOMMENDATION ENGINE ───
// GET /api/recipes/recommend?ingredients=chicken,onion,garlic
// The core feature of the app. Runs the full 3-stage pipeline:
//   Stage 1 - Remove recipes containing user allergens
//   Stage 2 - Select recipe categories based on dietary preferences
//   Stage 3 - Score and rank recipes by ingredient match percentage
router.get('/recommend', auth, async (req, res) => {
  const { ingredients } = req.query;

  // Load user's personalisation data from the database
  const allergies   = all('SELECT allergy FROM user_allergies WHERE user_id = ?',     [req.user.id]).map(r => r.allergy);
  const preferences = all('SELECT preference FROM user_preferences WHERE user_id = ?',[req.user.id]).map(r => r.preference);
  const userIngs    = ingredients ? ingredients.split(',').map(i => i.trim()) : []; // Convert comma-separated string to array

  try {
    // STAGE 2 - Select categories based on dietary preferences
    // Vegetarian/vegan users only get plant-based categories
    let cats = ['Chicken','Beef','Seafood','Pasta','Miscellaneous','Side','Starter']; // Default categories
    if (preferences.some(p => ['vegetarian','vegan'].includes(p))) {
      cats = ['Vegetarian','Side','Pasta','Miscellaneous']; // Plant-based categories only
    }

    // Fetch recipes from the first 4 categories (limit API calls)
    let allMeals = [];
    for (const cat of cats.slice(0, 4)) {
      const d = await fetch(`${BASE}/filter.php?c=${cat}`).then(r => r.json());
      if (d.meals) allMeals.push(...d.meals.slice(0, 10)); // Take up to 10 from each category
    }

    // Shuffle the results for variety and limit to 30 to avoid too many API calls
    allMeals = allMeals.sort(() => Math.random() - 0.5).slice(0, 30);

    // Fetch full recipe details for each candidate (needed for ingredient lists)
    const detailed = [];
    for (const m of allMeals) {
      const d = await fetch(`${BASE}/lookup.php?i=${m.idMeal}`).then(r => r.json());
      if (d.meals && d.meals[0]) detailed.push(d.meals[0]); // Only add if data was returned
    }

    // STAGE 1 - Remove any recipes containing the user's allergens
    const safe = detailed.filter(m => !hasAllergen(extractIngredients(m).map(i => i.name), allergies));

    // STAGE 3 - Score each recipe based on how many ingredients the user already has
    const scored = safe.map(m => ({
      ...m,
      matchScore: matchScore(extractIngredients(m), userIngs) // Add matchScore property to each recipe
    }));

    // Sort by match score if ingredients were provided, otherwise randomise order
    if (userIngs.length > 0) {
      scored.sort((a, b) => b.matchScore - a.matchScore); // Highest match first
    } else {
      scored.sort(() => Math.random() - 0.5); // Random order when no ingredients given
    }

    res.json({ meals: scored.slice(0, 12) }); // Return top 12 results
  } catch (e) {
    res.status(500).json({ error: 'Failed to get recommendations.' });
  }
});

// ── GET SINGLE RECIPE ───
// GET /api/recipes/52772
// Returns full details for one recipe including a parsed ingredient list.
// Also checks if this recipe is in the user's favourites list.
router.get('/:id', auth, async (req, res) => {
  try {
    const data = await fetch(`${BASE}/lookup.php?i=${req.params.id}`).then(r => r.json()); // Fetch recipe by ID
    if (!data.meals) return res.status(404).json({ error: 'Recipe not found.' });

    const meal  = data.meals[0];
    const isFav = !!get('SELECT id FROM favourites WHERE user_id = ? AND meal_id = ?', [req.user.id, req.params.id]); // Check favourites table

    res.json({
      meal: { ...meal, ingredientsList: extractIngredients(meal) }, // Include parsed ingredients alongside raw meal data
      isFavourite: isFav // Tell the frontend whether to show filled or empty heart
    });
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch recipe.' });
  }
});

module.exports = router;
