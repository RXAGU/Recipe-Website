function hasAllergen(recipeIngredients, userAllergies) {
  const allergenMap = {
    dairy: ["milk", "cheese", "cream", "butter", "yogurt"],
    gluten: ["flour", "bread", "pasta", "wheat"],
    nuts: ["almond", "walnut", "cashew", "hazelnut"],
    peanuts: ["peanut"],
    eggs: ["egg"],
    soy: ["soy", "tofu"],
    shellfish: ["shrimp", "prawn", "crab", "lobster"],
    fish: ["fish", "salmon", "tuna", "cod"]
  };

  const ingredients = recipeIngredients.map(i => i.toLowerCase());

  return userAllergies.some(allergy => {
    const terms = allergenMap[allergy.toLowerCase()] || [allergy.toLowerCase()];
    return terms.some(term =>
      ingredients.some(ingredient => ingredient.includes(term))
    );
  });
}

function matchScore(recipeIngredients, userIngredients) {
  if (recipeIngredients.length === 0) return 0;

  const recipe = recipeIngredients.map(i => i.toLowerCase());
  const user = userIngredients.map(i => i.toLowerCase());

  const matched = recipe.filter(ingredient =>
    user.some(userIngredient => ingredient.includes(userIngredient))
  ).length;

  return Math.round((matched / recipe.length) * 100);
}

module.exports = {
  hasAllergen,
  matchScore
};