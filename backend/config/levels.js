export const LEVELS = Object.freeze([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

export const LEVEL_CONFIG = Object.freeze({
  A1: {
    name: "Beginner",
    startDay: 1,
    endDay: 30,
  },

  A2: {
    name: "Elementary",
    startDay: 31,
    endDay: 60,
  },

  B1: {
    name: "Intermediate",
    startDay: 61,
    endDay: 90,
  },

  B2: {
    name: "Upper Intermediate",
    startDay: 91,
    endDay: 120,
  },

  C1: {
    name: "Advanced",
    startDay: 121,
    endDay: 150,
  },

  C2: {
    name: "Mastery",
    startDay: 151,
    endDay: 180,
  },
});

// Normalize incoming level values
export const normalizeLevel = (level) => {
  return String(level ?? "").trim().toUpperCase();
};

// Validate CEFR level
export const isValidLevel = (level) => {
  return LEVELS.includes(normalizeLevel(level));
};

// Validate curriculum day against its CEFR level
export const isValidLessonDay = (level, day) => {
  const normalizedLevel = normalizeLevel(level);

  if (!isValidLevel(normalizedLevel)) {
    return false;
  }

  const config = LEVEL_CONFIG[normalizedLevel];

  return (
    Number.isInteger(day) &&
    day >= config.startDay &&
    day <= config.endDay
  );
};

// Get subscription ranking
export const getLevelRank = (level) => {
  return LEVELS.indexOf(normalizeLevel(level)) + 1;
};

// Check whether a subscription includes a level
export const hasLevelAccess = (plan, level) => {
  if (!isValidLevel(plan) || !isValidLevel(level)) {
    return false;
  }

  return getLevelRank(plan) >= getLevelRank(level);
};

// Convert curriculum day to lesson number within a level
export const getLessonNumber = (level, day) => {
  const normalizedLevel = normalizeLevel(level);

  if (!isValidLessonDay(normalizedLevel, day)) {
    return null;
  }

  return day - LEVEL_CONFIG[normalizedLevel].startDay + 1;
};
