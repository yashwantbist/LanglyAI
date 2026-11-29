
import React from "react";

import {
  LEVEL_CONFIG,
  normalizeLevel,
} from "../config/levels";

export default function LessonPreviewCard({
  lesson,
  completed = false,
  locked = false,
  disabled = false,
  onAction,
}) {
  if (!lesson) return null;

  const level = normalizeLevel(lesson.level);
  const config = LEVEL_CONFIG[level];

  const dayNumber = Number(lesson.dayNumber);

  const lessonNumber = config
    ? dayNumber - config.startDay + 1
    : dayNumber;

  const label = disabled
    ? "Please wait..."
    : locked
      ? "🔒 Unlock Lesson"
      : completed
        ? "↻ Review Lesson"
        : "▶ Start Lesson";

  return (
    <article
      className={`relative flex flex-col h-full
        border rounded-2xl p-5 shadow-sm
        transition-all duration-200
        hover:shadow-md
        ${
          completed && !locked
            ? "border-green-200 bg-green-50"
            : "border-gray-200 bg-white"
        }`}
    >
      {/* Level and status */}

      <div className="flex items-center
                      justify-between mb-4">

        <span
          className={`px-3 py-1 rounded-full
            text-xs font-bold
            ${
              ["C1", "C2"].includes(level)
                ? "bg-purple-100 text-purple-700"
                : "bg-blue-100 text-blue-700"
            }`}
        >
          {level}
        </span>

        {locked ? (
          <span className="text-gray-500 text-xs">
            🔒 Locked
          </span>
        ) : completed ? (
          <span className="text-green-700
                           text-xs font-semibold">
            ✓ Completed
          </span>
        ) : (
          <span className="text-gray-500 text-xs">
            Not started
          </span>
        )}
      </div>

      {/* Lesson information */}

      <p className="text-xs font-semibold
                    tracking-wide text-gray-500 mb-2">
        LESSON {lessonNumber} OF 30
      </p>

      <h3 className="text-lg font-bold
                     text-gray-900 mb-2">
        {lesson.title}
      </h3>

      <p className="text-sm text-gray-500 mb-5">
        Curriculum Day {dayNumber}
      </p>

      {/* Progress indicator */}

      <div className="w-full h-1.5
                      bg-gray-200 rounded-full mb-5">
        <div
          className="h-1.5 bg-green-500 rounded-full"
          style={{
            width: completed ? "100%" : "0%",
          }}
        />
      </div>

      {/* Action */}

      <button
        type="button"
        disabled={disabled}
        onClick={onAction}
        className={`mt-auto w-full px-4 py-3
          rounded-xl text-sm font-semibold
          transition disabled:opacity-50
          disabled:cursor-not-allowed
          ${
            locked
              ? "bg-gray-100 text-gray-700 hover:bg-gray-200"
              : completed
                ? "bg-green-600 text-white hover:bg-green-700"
                : "bg-blue-600 text-white hover:bg-blue-700"
          }`}
      >
        {label}
      </button>
    </article>
  );
}
