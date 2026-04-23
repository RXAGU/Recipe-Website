// =================================================================
// app.js - Shared Frontend JavaScript Utilities
// This file is loaded by every page in the application.
// It provides shared functions for:
//   - API communication (JWT-authenticated HTTP requests)
//   - Authentication state management (sessionStorage)
//   - Navigation bar initialisation
//   - Alert/notification display
//   - Loading spinner control
//   - Recipe card HTML generation
//   - Favourite toggling
// Author: Reuben Agu (N1173157)
// =================================================================

// -----------------------------------------------------------------
// API OBJECT
// Central object for all communication with the Express back-end.
// Handles JWT token storage and attaches it to every request.
// All methods return Promises and throw errors on non-2xx responses.
// -----------------------------------------------------------------
const API = {
  baseURL: '/api',

  // Get the stored JWT token from sessionStorage
  getToken() { return sessionStorage.getItem('token'); },

  // Get the stored user object from sessionStorage
  getUser() {
    const u = sessionStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  },

  // Save JWT token and user object after login/register
  setAuth(token, user) {
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(user));
  },

  // Remove auth data on logout
  clearAuth() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
  },

  // Check if user is currently authenticated
  isLoggedIn() { return !!this.getToken(); },

  // -----------------------------------------------------------------
  // request(method, path, body)
  // Core HTTP request function used by all API methods below.
  // Automatically attaches JWT token to Authorization header.
  // Throws an error if the server returns a non-2xx status code.
  // -----------------------------------------------------------------
  async request(method, path, body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };

    // Attach JWT token if available
    const token = this.getToken();
    if (token) opts.headers['Authorization'] = `Bearer ${token}`;

    // Attach request body for POST/PUT requests
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(this.baseURL + path, opts);
    const data = await res.json();

    // Throw error so callers can handle it with try/catch
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  },

  // Shorthand methods for common HTTP verbs
  get(path)        { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body)  { return this.request('PUT', path, body); },
  delete(path)     { return this.request('DELETE', path); }
};


// requireAuth()
// Called at the top of every protected page.
// Redirects to the login page if no valid token is found.
// This prevents unauthenticated users from accessing any page
// other than the login/register page.

function requireAuth() {
  if (!API.isLoggedIn()) window.location.href = '/';
}


// initNav()
// Initialises the navigation bar on every authenticated page.
// - Displays the logged-in user's name in the top right
// - Sets up the logout button to clear auth and redirect
// - Highlights the current page's nav link as active

function initNav() {
  const user = API.getUser();
  if (!user) return;

  // Display username in nav
  const nameEl = document.getElementById('nav-user-name');
  if (nameEl) nameEl.textContent = user.name;

  // Set up logout button
  const logoutBtn = document.getElementById('btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      API.clearAuth();
      window.location.href = '/';
    });
  }

  // Highlight the active nav link based on current URL
  const links = document.querySelectorAll('.nav-links a');
  links.forEach(l => {
    if (window.location.pathname === new URL(l.href).pathname) {
      l.classList.add('active');
    }
  });
}


// showAlert(id, message, type)
// Displays a styled alert message in the element with the given ID.
// type: 'error' (red) or 'success' (green)
// Alert automatically hides after 4 seconds.

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type} show`;
  el.textContent = message;
  setTimeout(() => el.classList.remove('show'), 4000);
}


// setLoading(id, show)
// Shows or hides a loading spinner element.
// Used while waiting for API responses to improve perceived performance.

function setLoading(id, show) {
  const el = document.getElementById(id);
  if (el) el.className = `spinner${show ? ' show' : ''}`;
}


// recipeCard(meal, showScore)
// Generates the HTML string for a recipe card component.
// Used on dashboard, search, and favourites pages.
// showScore: if true, displays the ingredient match percentage badge
// Clicking the card navigates to the recipe detail page.
// The heart button calls toggleFav() to save/remove from favourites.

function recipeCard(meal, showScore = false) {
  const score = meal.matchScore;
  return `
    <div class="recipe-card" onclick="window.location.href='/recipe/${meal.idMeal}'">
      <img src="${meal.strMealThumb || ''}" alt="${meal.strMeal}" loading="lazy">
      <div class="recipe-card-body">
        <div class="recipe-card-title">${meal.strMeal}</div>
        <div class="recipe-card-meta">
          ${meal.strCategory ? `<span class="tag accent">${meal.strCategory}</span>` : ''}
          ${meal.strArea    ? `<span class="tag">${meal.strArea}</span>` : ''}
          ${showScore && score > 0 ? `<span class="match-badge">${score}% match</span>` : ''}
        </div>
        <div class="recipe-card-actions">
          <button class="btn btn-secondary btn-sm" style="flex:1"
            onclick="event.stopPropagation();window.location.href='/recipe/${meal.idMeal}'">
            View Recipe
          </button>
          <button class="btn btn-outline btn-sm fav-btn"
            data-id="${meal.idMeal}"
            data-name="${meal.strMeal.replace(/"/g,'&quot;')}"
            data-thumb="${meal.strMealThumb}"
            data-cat="${meal.strCategory || ''}"
            onclick="event.stopPropagation();toggleFav(this)"
            title="Save to favourites">
            &#9825;
          </button>
        </div>
      </div>
    </div>`;
}


// toggleFav(btn)
// Handles saving and removing recipes from the favourites list.
// Reads the recipe data from the button's data attributes.
// Toggles between the hollow heart (not saved) and filled heart
// (saved) icon to give visual feedback to the user.
// Makes API calls to POST or DELETE /api/favourites/:id

async function toggleFav(btn) {
  const { id, name, thumb, cat } = btn.dataset;
  const isFav = btn.innerHTML.includes('9829'); // ♥ = saved

  try {
    if (isFav) {
      // Remove from favourites
      await API.delete(`/favourites/${id}`);
      btn.innerHTML = '&#9825;'; // hollow heart
      btn.title = 'Save to favourites';
    } else {
      // Add to favourites
      await API.post(`/favourites/${id}`, {
        mealName: name,
        mealThumb: thumb,
        mealCategory: cat
      });
      btn.innerHTML = '&#9829;'; // filled heart
      btn.style.color = 'var(--accent)';
      btn.title = 'Remove from favourites';
    }
  } catch (e) {
    alert(e.message);
  }
}
