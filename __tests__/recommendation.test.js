// tests/recommendation.test.js

// ---- FUNCTIONS (for testing) ----

const { hasAllergen, matchScore } = require("../utils/recommendation");

describe("hasAllergen()", () => {
  test("detects milk as dairy", () => {
    expect(hasAllergen(["milk", "rice"], ["dairy"])).toBe(true);
  });

  test("detects cheese as dairy", () => {
    expect(hasAllergen(["cheese", "tomato"], ["dairy"])).toBe(true);
  });

  test("detects butter as dairy", () => {
    expect(hasAllergen(["butter", "bread"], ["dairy"])).toBe(true);
  });

  test("detects yogurt as dairy", () => {
    expect(hasAllergen(["greek yogurt"], ["dairy"])).toBe(true);
  });

  test("detects gluten from bread", () => {
    expect(hasAllergen(["bread", "egg"], ["gluten"])).toBe(true);
  });

  test("detects gluten from wheat", () => {
    expect(hasAllergen(["wheat flour"], ["gluten"])).toBe(true);
  });

  test("detects nuts from almond", () => {
    expect(hasAllergen(["almond flakes"], ["nuts"])).toBe(true);
  });

  test("detects nuts from walnut", () => {
    expect(hasAllergen(["walnut pieces"], ["nuts"])).toBe(true);
  });

  test("detects peanuts correctly", () => {
    expect(hasAllergen(["peanut butter"], ["peanuts"])).toBe(true);
  });

  test("detects eggs correctly", () => {
    expect(hasAllergen(["egg"], ["eggs"])).toBe(true);
  });

  test("detects soy correctly", () => {
    expect(hasAllergen(["tofu"], ["soy"])).toBe(true);
  });

  test("detects shellfish", () => {
    expect(hasAllergen(["shrimp"], ["shellfish"])).toBe(true);
  });

  test("detects fish", () => {
    expect(hasAllergen(["salmon"], ["fish"])).toBe(true);
  });

  test("returns false when no allergens present", () => {
    expect(hasAllergen(["chicken", "rice"], ["dairy"])).toBe(false);
  });

  test("handles empty ingredient list", () => {
    expect(hasAllergen([], ["dairy"])).toBe(false);
  });

  test("handles empty allergy list", () => {
    expect(hasAllergen(["milk"], [])).toBe(false);
  });
});

describe("matchScore()", () => {
  test("returns 100 when all ingredients match", () => {
    expect(matchScore(["chicken", "rice"], ["chicken", "rice"])).toBe(100);
  });

  test("returns 50 when half match", () => {
    expect(matchScore(["chicken", "rice"], ["chicken"])).toBe(50);
  });

  test("returns 0 when no match", () => {
    expect(matchScore(["chicken"], ["beef"])).toBe(0);
  });

  test("matches partial ingredient names", () => {
    expect(matchScore(["chicken breast", "rice"], ["chicken"])).toBe(50);
  });

  test("handles empty user ingredients", () => {
    expect(matchScore(["chicken", "rice"], [])).toBe(0);
  });

  test("handles empty recipe ingredients", () => {
    expect(matchScore([], ["chicken"])).toBe(0);
  });
});