// server.js - Main entry point for RecipeRecommendo application
// Initialises Express server, connects all routes, and starts
// listening on the configured port.


require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDb } = require('./database/db');

const app = express();

// --- Middleware ---
app.use(cors());              // Allow cross-origin requests
app.use(express.json());      // Parse incoming JSON request bodies
app.use(express.static(path.join(__dirname, 'public'))); // Serve static frontend files

// --- API Routes ---
app.use('/api/auth',      require('./routes/auth'));       // Register & login
app.use('/api/profile',   require('./routes/profile'));    // User dietary profile
app.use('/api/recipes',   require('./routes/recipes'));    // Recipe search & recommendations
app.use('/api/favourites',require('./routes/favourites')); // Save/remove favourites
app.use('/api/mealplan',  require('./routes/mealplan'));   // Weekly meal planner
app.use('/api/ratings',   require('./routes/ratings'));    // Recipe ratings & reviews
app.use('/api/shopping',  require('./routes/shopping'));   // Shopping list
app.use('/api/nutrition', require('./routes/nutrition'));  // Nutrition tracking

// --- HTML Page Routes ---
// Each route serves the corresponding HTML file from the public/pages folder
app.get('/',          (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'dashboard.html')));
app.get('/search',    (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'search.html')));
app.get('/recipe/:id',(req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'recipe.html')));
app.get('/favourites',(req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'favourites.html')));
app.get('/profile',   (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'profile.html')));
app.get('/mealplan',  (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'mealplan.html')));
app.get('/nutrition', (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'nutrition.html')));
app.get('/shopping',  (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'shopping.html')));
app.get('/ratings',   (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'ratings.html')));

const PORT = process.env.PORT || 3000;

// Initialise the SQLite database, then start the server
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🍽️  RecipeRecommendo running at http://localhost:${PORT}`);
    console.log(`📁  Database: database/recipe_app.db\n`);
  });
}).catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
