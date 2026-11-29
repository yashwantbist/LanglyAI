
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

export const isValidLevel = (level) =>
  LEVELS.includes(level);

export const isValidLessonDay = (level, day) => {
  if (!isValidLevel(level)) {
    return false;
  }

  const config = LEVEL_CONFIG[level];

  return (
    Number.isInteger(day) &&
    day >= config.startDay &&
    day <= config.endDay
  );
};
