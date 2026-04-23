// ============================================================
// database/db.js - SQLite Database Layer
// Uses sql.js (pure JavaScript SQLite) so no native compilation
// is needed. The database is stored as a single .db file which
// can be opened visually in DB Browser for SQLite.
// Author: Reuben Agu (N1173157)
// ============================================================

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

// Path to the SQLite database file
const DB_PATH = path.join(__dirname, 'recipe_app.db');

// Holds the active database instance
let db;

// ------------------------------------------------------------
// initDb() - Initialises the database
// Loads existing .db file if it exists, otherwise creates new.
// Creates all required tables if they don't already exist.
// ------------------------------------------------------------
async function initDb() {
  const SQL = await initSqlJs();

  // Load existing database file or create a fresh one
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  // --- Create tables if they don't exist ---

  // Users table: stores account credentials
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,        -- bcrypt hashed password
    created_at TEXT DEFAULT (datetime('now'))
  );`);

  // User dietary preferences (e.g. vegetarian, vegan)
  db.run(`CREATE TABLE IF NOT EXISTS user_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    preference TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`);

  // User food allergies (e.g. dairy, nuts, eggs)
  db.run(`CREATE TABLE IF NOT EXISTS user_allergies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    allergy TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`);

  // Saved favourite recipes
  db.run(`CREATE TABLE IF NOT EXISTS favourites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    meal_id TEXT NOT NULL,         -- TheMealDB recipe ID
    meal_name TEXT NOT NULL,
    meal_thumb TEXT,               -- Thumbnail image URL
    meal_category TEXT,
    added_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, meal_id)       -- Prevent duplicate favourites
  );`);

  // Weekly meal plan entries
  db.run(`CREATE TABLE IF NOT EXISTS meal_plan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    meal_id TEXT NOT NULL,
    meal_name TEXT NOT NULL,
    meal_thumb TEXT,
    meal_category TEXT,
    day_of_week TEXT NOT NULL,     -- e.g. 'Monday', 'Tuesday'
    meal_type TEXT NOT NULL,       -- e.g. 'Breakfast', 'Lunch', 'Dinner'
    added_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`);

  // Recipe ratings and reviews
  db.run(`CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    meal_id TEXT NOT NULL,
    meal_name TEXT NOT NULL,
    meal_thumb TEXT,
    rating INTEGER NOT NULL,       -- 1 to 5 stars
    review TEXT,                   -- Optional text review
    rated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, meal_id)       -- One rating per user per recipe
  );`);

  // Shopping list items
  db.run(`CREATE TABLE IF NOT EXISTS shopping_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    ingredient TEXT NOT NULL,
    quantity TEXT,                 -- e.g. '2 cups', '100g'
    checked INTEGER DEFAULT 0,    -- 0 = unchecked, 1 = checked/bought
    source_meal TEXT,              -- Which recipe this came from
    added_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`);

  // Daily nutrition log
  db.run(`CREATE TABLE IF NOT EXISTS nutrition_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    meal_id TEXT NOT NULL,
    meal_name TEXT NOT NULL,
    calories INTEGER DEFAULT 0,
    protein INTEGER DEFAULT 0,     -- grams
    carbs INTEGER DEFAULT 0,       -- grams
    fat INTEGER DEFAULT 0,         -- grams
    logged_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`);

  saveDb(); // Write initial state to file
  console.log('✅ Database ready at', DB_PATH);
}

// ------------------------------------------------------------
// saveDb() - Writes the in-memory database back to the .db file
// Called after every write operation to persist changes
// ------------------------------------------------------------
function saveDb() {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

// ------------------------------------------------------------
// run(sql, params) - Execute a write query (INSERT/UPDATE/DELETE)
// Returns the last inserted row ID for INSERT operations
// ------------------------------------------------------------
function run(sql, params = []) {
  db.run(sql, params);
  saveDb();
  const row = db.exec('SELECT last_insert_rowid() as id');
  return { lastInsertRowid: row[0] ? row[0].values[0][0] : null };
}

// ------------------------------------------------------------
// get(sql, params) - Fetch a single row (SELECT ... LIMIT 1)
// Returns the row as an object, or null if not found
// ------------------------------------------------------------
function get(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

// ------------------------------------------------------------
// all(sql, params) - Fetch all matching rows
// Returns an array of row objects (empty array if none found)
// ------------------------------------------------------------
function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

module.exports = { initDb, run, get, all, saveDb };
