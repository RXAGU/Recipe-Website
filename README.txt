=============================================
  RecipeMatch - Personalised Recipe App
  Student ID: N1173157 - Reuben Agu
=============================================

HOW TO RUN THE APP
------------------

Step 1: Open VS Code
  - Open this folder in VS Code (File > Open Folder)

Step 2: Open the Terminal inside VS Code
  - Press Ctrl + ` (backtick key, top left of keyboard)
  - OR go to Terminal > New Terminal

Step 3: Install dependencies (only needed ONCE)
  Type this and press Enter:
    npm install

Step 4: Start the app
  Type this and press Enter:
    node server.js

Step 5: Open in browser
  Go to: http://localhost:3000

  You should see the RecipeMatch login page!

Step 6: To STOP the app
  Press Ctrl + C in the terminal


VIEWING THE DATABASE
--------------------
- The database file is at: database/recipe_app.db
- Open DB Browser for SQLite
- Click "Open Database" and select the recipe_app.db file
- You can see all your users, favourites etc.


FEATURES
--------
- Register / Login with secure password hashing
- Set dietary preferences (vegetarian, vegan, gluten-free etc.)
- Set food allergies (dairy, nuts, eggs etc.) - NEVER shown unsafe recipes
- Get personalised recipe recommendations on your dashboard
- Search recipes by name or browse by category
- Search by ingredients you have at home
- Save recipes to favourites
- View full recipe details with ingredients and instructions


TECH STACK
----------
- Frontend:  HTML5, CSS3, JavaScript
- Backend:   Node.js + Express.js
- Database:  SQLite (via sql.js) - viewable in DB Browser
- Recipe API: TheMealDB (free, no API key needed)
- Auth:      bcryptjs (password hashing) + JWT (sessions)
=============================================
