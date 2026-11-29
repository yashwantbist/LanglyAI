
import React, { useEffect, useState } from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import Navbar from "../Components/Navbar";
import { useAuth } from "../Context/AuthContext";
import API from "../API/api";
import LessonPreviewCard from "../Components/LessonPreviewCard";

import {
  LEVELS,
  LEVEL_CONFIG,
  normalizeLevel,
  isValidLevel,
  canAccessLevel,
} from "../config/levels";

export default function Dashboard() {
  const { user, loading: authLoading } = useAuth();

  const navigate = useNavigate();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const [subscriptionPlan, setSubscriptionPlan] =
    useState("FREE");

  const [subscriptionLoading, setSubscriptionLoading] =
    useState(true);

  const [lessonsLoading, setLessonsLoading] =
    useState(true);

  const [lessons, setLessons] = useState([]);
  const [completedDays, setCompletedDays] = useState([]);

  const [subscriptionError, setSubscriptionError] =
    useState("");

  const [lessonError, setLessonError] = useState("");
  const [progressError, setProgressError] = useState("");

  const userId = user?._id;

  const sessionId = searchParams.get("session_id");

  /*
   * Derive the selected level directly from the URL.
   * Avoid maintaining duplicate URL and React state.
   */

  const requestedLevel = normalizeLevel(
    searchParams.get("level") ||
    user?.currentLevel ||
    "A1"
  );

  const currentLevel = isValidLevel(requestedLevel)
    ? requestedLevel
    : "A1";

  /*
   * Synchronize checkout and fetch subscription.
   */

  useEffect(() => {
    if (authLoading) return;

    if (!userId) {
      setSubscriptionPlan("FREE");
      setSubscriptionLoading(false);
      return;
    }

    let cancelled = false;

    const fetchSubscription = async () => {
      setSubscriptionLoading(true);
      setSubscriptionError("");

      try {
        if (sessionId) {
          await API.get("/stripe/sync", {
            params: {
              session_id: sessionId,
            },
          });
        }

        const res = await API.get(
          `/stripe/${userId}`
        );

        const plan = normalizeLevel(
          res.data?.plan || "FREE"
        );

        if (cancelled) return;

        setSubscriptionPlan(
          LEVELS.includes(plan) ? plan : "FREE"
        );

        /*
         * Remove session_id after successful sync.
         * Preserve other URL parameters.
         */

        if (sessionId) {
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.delete("session_id");
              return next;
            },
            { replace: true }
          );
        }

      } catch (error) {
        if (cancelled) return;

        console.error(
          "Subscription error:",
          error.response?.data || error.message
        );

        setSubscriptionPlan("FREE");

        setSubscriptionError(
          "Unable to verify your subscription."
        );

      } finally {
        if (!cancelled) {
          setSubscriptionLoading(false);
        }
      }
    };

    fetchSubscription();

    return () => {
      cancelled = true;
    };

  }, [
    userId,
    authLoading,
    sessionId,
    setSearchParams,
  ]);

  /*
   * Fetch curriculum metadata.
   */

  useEffect(() => {
    let cancelled = false;

    const fetchLessons = async () => {
      setLessonsLoading(true);
      setLessonError("");
      setLessons([]);

      try {
        const res = await API.get(
          `/lessons/${currentLevel}`
        );

        if (cancelled) return;

        const data = Array.isArray(res.data)
          ? res.data
          : [];

        setLessons(
          data
            .filter(
              (lesson) =>
                normalizeLevel(lesson.level) === currentLevel
            )
            .sort(
              (a, b) => a.dayNumber - b.dayNumber
            )
        );

      } catch (error) {
        if (cancelled) return;

        console.error(
          "Lesson fetch failed:",
          error.response?.data || error.message
        );

        setLessonError(
          "Unable to load lessons. Please try again."
        );

      } finally {
        if (!cancelled) {
          setLessonsLoading(false);
        }
      }
    };

    fetchLessons();

    return () => {
      cancelled = true;
    };

  }, [currentLevel]);

  /*
   * Fetch completed lessons for selected level.
   */

  useEffect(() => {
    setCompletedDays([]);
    setProgressError("");

    if (!userId) return;

    let cancelled = false;

    const fetchProgress = async () => {
      try {
        const res = await API.get(
          `/lessons/progress/${userId}`,
          {
            params: {
              level: currentLevel,
            },
          }
        );

        if (cancelled) return;

        const data = Array.isArray(res.data)
          ? res.data
          : [];

        const completed = [
          ...new Set(
            data
              .filter((item) => item.completed)
              .map((item) => Number(item.dayNumber))
          ),
        ];

        setCompletedDays(completed);

      } catch (error) {
        if (cancelled) return;

        console.error(
          "Progress fetch failed:",
          error.response?.data || error.message
        );

        setProgressError(
          "Unable to load your saved progress."
        );
      }
    };

    fetchProgress();

    return () => {
      cancelled = true;
    };

  }, [userId, currentLevel]);

  /*
   * Calculate progress from actual curriculum lessons.
   */

  const completedCount = lessons.filter(
    (lesson) =>
      completedDays.includes(Number(lesson.dayNumber))
  ).length;

  const progressPercent = lessons.length
    ? Math.round(
        (completedCount / lessons.length) * 100
      )
    : 0;

  const isLevelLocked = !canAccessLevel(
    subscriptionPlan,
    currentLevel
  );

  /*
   * Allow users to browse locked level metadata.
   * Full lesson content remains protected by backend.
   */

  const handleLevelChange = (level) => {
    if (!isValidLevel(level)) return;

    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set("level", normalizeLevel(level));
      return next;
    });
  };

  const handleLessonAction = (lesson) => {
  if (subscriptionLoading || subscriptionError) {
    return;
  }

  if (!canAccessLevel(subscriptionPlan, lesson.level)) {
    navigate(`/pricing?level=${lesson.level}`);
    return;
  }

  navigate(
    `/lessons/${lesson.level}/${lesson.dayNumber}`
  );
};

  if (authLoading) {
    return (
      <div className="p-6 text-center">
        Loading your dashboard...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6 text-center">
        <p>Please log in to continue.</p>

        <button
          onClick={() => navigate("/login")}
          className="mt-4 bg-blue-600 text-white
                     px-4 py-2 rounded-lg"
        >
          Log in
        </button>
      </div>
    );
  }

  return (
    <>
      <Navbar />

      <main className="max-w-6xl mx-auto p-6 space-y-8">

        {/* Dashboard header */}

        <header className="flex flex-col sm:flex-row
                           sm:items-center justify-between gap-4">

          <div>
            <h1 className="text-3xl font-bold">
              Bonjour {user?.name}!
            </h1>

            <p className="text-gray-600 mt-2">
              Ready to continue your French learning journey?
            </p>
          </div>

          <div className="bg-gray-50 border rounded-xl p-4">
            <p className="text-xs text-gray-500">
              CURRENT PLAN
            </p>

            <p className="text-lg font-bold">
              {subscriptionLoading
                ? "Checking..."
                : subscriptionPlan}
            </p>
          </div>
        </header>

        {/* Subscription error */}

        {subscriptionError && (
          <div
            role="alert"
            className="p-4 bg-red-50 text-red-700 rounded-lg"
          >
            {subscriptionError}

            <button
              onClick={() => window.location.reload()}
              className="ml-3 underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Level selection */}

        <section>
          <h2 className="font-semibold mb-3">
            Choose your level
          </h2>

          <div className="grid grid-cols-3
                          sm:grid-cols-6 gap-3">

            {LEVELS.map((level) => {
              const locked =
                !subscriptionLoading &&
                !canAccessLevel(subscriptionPlan, level);

              const selected = currentLevel === level;

              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleLevelChange(level)}
                  className={`p-3 rounded-xl border
                    text-center transition
                    ${
                      selected
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white hover:bg-gray-50"
                    }
                    ${locked ? "opacity-70" : ""}`}
                >
                  <div className="font-bold text-lg">
                    {level} {locked ? "🔒" : ""}
                  </div>

                  <div className="text-xs mt-1">
                    {LEVEL_CONFIG[level].name}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Current level information */}

        <section className="border rounded-2xl p-5 bg-white">

          <h2 className="text-xl font-bold">
            {currentLevel} — {LEVEL_CONFIG[currentLevel].name}
          </h2>

          <p className="text-gray-600 mt-1">
            {LEVEL_CONFIG[currentLevel].description}
          </p>

          <p className="text-sm text-gray-500 mt-2">
            Days {LEVEL_CONFIG[currentLevel].startDay}
            {" – "}
            {LEVEL_CONFIG[currentLevel].endDay}
          </p>

          <div className="mt-5">

            <div className="flex justify-between text-sm mb-2">
              <span>
                {completedCount} of {lessons.length} completed
              </span>

              <span className="font-semibold">
                {progressPercent}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-3 bg-gray-200 rounded-full"
            >
              <div
                className="bg-green-500 h-3 rounded-full
                           transition-all duration-500"
                style={{
                  width: `${progressPercent}%`,
                }}
              />
            </div>

            {progressError && (
              <p className="text-sm text-red-600 mt-2">
                {progressError}
              </p>
            )}
          </div>
        </section>

        {/* Subscription access */}

        {subscriptionLoading ? (
          <div className="p-6 text-center text-gray-500">
            Verifying subscription...
          </div>
        ) : isLevelLocked ? (
          <div className="border border-yellow-200
                          rounded-xl p-5 bg-yellow-50">

            <h3 className="font-bold text-lg">
              🔒 Unlock {currentLevel}
            </h3>

            <p className="text-sm text-gray-700 mt-2">
              Subscribe to an eligible plan to access
              the full {currentLevel} curriculum.
            </p>

            <button
              onClick={() => navigate("/pricing")}
              className="mt-4 bg-green-600 text-white
                         px-5 py-2 rounded-lg
                         hover:bg-green-700"
            >
              View Pricing
            </button>
          </div>
        ) : null}

        {/* Lesson cards */}

        {lessonsLoading ? (
          <div className="p-6 text-center">
            Loading {currentLevel} lessons...
          </div>
        ) : lessonError ? (
          <div className="p-4 bg-red-50 text-red-700 rounded-lg">
            {lessonError}
          </div>
        ) : lessons.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No lessons available for {currentLevel}.
          </div>
        ) : (
          <section className="grid grid-cols-1
                              sm:grid-cols-2 lg:grid-cols-3 gap-5">

            {lessons.map((lesson) => {
              const completed = completedDays.includes(
                Number(lesson.dayNumber)
              );

              const locked =
                subscriptionLoading ||
                !canAccessLevel(
                  subscriptionPlan,
                  lesson.level
                );

              return (
               <LessonPreviewCard
  key={lesson._id}
  lesson={lesson}
  completed={completed}
  locked={locked}
  disabled={subscriptionLoading || Boolean(subscriptionError)}
  onAction={() => handleLessonAction(lesson)}
/>
              );
            })}
          </section>
        )}
      </main>
    </>
  );
}
