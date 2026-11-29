
export const LEVELS = Object.freeze([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

export const LEVEL_RANK = Object.freeze({
  FREE: 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
});

export const LEVEL_CONFIG = {
  A1: {
    name: "Beginner",
    description: "Learn basic French communication.",
    startDay: 1,
    endDay: 30,
  },

  A2: {
    name: "Elementary",
    description: "Develop everyday French skills.",
    startDay: 31,
    endDay: 60,
  },

  B1: {
    name: "Intermediate",
    description: "Communicate independently in French.",
    startDay: 61,
    endDay: 90,
  },

  B2: {
    name: "Upper Intermediate",
    description: "Develop fluency and complex communication.",
    startDay: 91,
    endDay: 120,
  },

  C1: {
    name: "Advanced",
    description: "Develop advanced professional and academic French.",
    startDay: 121,
    endDay: 150,
  },

  C2: {
    name: "Mastery",
    description: "Master sophisticated and nuanced French communication.",
    startDay: 151,
    endDay: 180,
  },
};

export const normalizeLevel = (value) =>
  String(value ?? "").trim().toUpperCase();

export const isValidLevel = (value) =>
  LEVELS.includes(normalizeLevel(value));

export const isValidLessonDay = (level, day) => {
  const normalizedLevel = normalizeLevel(level);

  if (!isValidLevel(normalizedLevel)) {
    return false;
  }

  const config = LEVEL_CONFIG[normalizedLevel];
  const dayNumber = Number(day);

  return (
    Number.isInteger(dayNumber) &&
    dayNumber >= config.startDay &&
    dayNumber <= config.endDay
  );
};

export const canAccessLevel = (plan, level) => {
  const normalizedPlan = normalizeLevel(plan);
  const normalizedLevel = normalizeLevel(level);

  if (
    !isValidLevel(normalizedPlan) ||
    !isValidLevel(normalizedLevel)
  ) {
    return false;
  }

  return (
    LEVEL_RANK[normalizedPlan] >=
    LEVEL_RANK[normalizedLevel]
  );
};
