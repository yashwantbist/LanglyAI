import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../Context/AuthContext";
import API from "../API/api";
import Navbar from "../Components/Navbar";

import { LEVELS, LEVEL_CONFIG, LEVEL_RANK } from "../config/levels";

export default function Pricing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [subscribingPlan, setSubscribingPlan] = useState(null);

  const [error, setError] = useState("");
  const [openingPortal, setOpeningPortal] = useState(false);

  const handleSubscribe = async (plan) => {
    if (subscribingPlan) return;

    setError("");

    if (!user?._id) {
      navigate("/login");
      return;
    }

    if (!LEVELS.includes(plan)) {
      setError("Invalid subscription plan.");
      return;
    }

    setSubscribingPlan(plan);

    try {
      const res = await API.post("/stripe/create-checkout-session", {
        userId: user._id,
        planName: plan,
      });

      if (!res.data?.url) {
        throw new Error("Checkout URL was not returned.");
      }

      window.location.assign(res.data.url);
    } catch (err) {
      console.error("Checkout failed:", err.response?.data || err.message);

      setError(
        err.response?.data?.message ||
          "Unable to start checkout. Please try again.",
      );

      setSubscribingPlan(null);
    }
  };
  //handle cancellation
  const handleCancelledSubscription = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    setError("");
    setOpeningPortal(true);

    try {
      const { data } = await API.post(
        "/stripe/customer-portal",
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!data?.url) throw new Error("Stripe portal URL was missing.");

      window.location.assign(data.url);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to open subscription settings. Please try again.",
      );
      setOpeningPortal(false);
    }
  };
  if (loading) {
    return <div className="p-6 text-center">Loading plans...</div>;
  }

  return (
    <>
      <Navbar />

      <main className="max-w-6xl mx-auto px-6 py-12">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-3">
            Choose Your French Learning Plan
          </h1>

          <p className="text-gray-600">
            From beginner to advanced French. Learn at your own pace.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-lg bg-red-50
                       text-red-700 border border-red-200"
          >
            {error}
          </div>
        )}

        <div
          className="grid grid-cols-1 sm:grid-cols-2
                        lg:grid-cols-3 gap-6"
        >
          {LEVELS.map((plan) => {
            const config = LEVEL_CONFIG[plan];
            const advanced = ["C1", "C2"].includes(plan);

            const accessibleLessons = LEVEL_RANK[plan] * 30;

            return (
              <article
                key={plan}
                className={`rounded-2xl border p-6 shadow-sm
                  flex flex-col transition hover:shadow-lg
                  ${
                    advanced
                      ? "border-purple-300 bg-purple-50"
                      : "border-gray-200 bg-white"
                  }`}
              >
                <p
                  className="text-sm font-semibold
                              text-gray-500"
                >
                  {config.name}
                </p>

                <h2 className="text-4xl font-bold mt-2">{plan}</h2>

                <p className="text-gray-600 mt-3">{config.description}</p>

                <ul className="space-y-3 my-6 text-sm">
                  <li>✓ 30 level-specific lessons</li>
                  <li>✓ {accessibleLessons} accessible lessons</li>
                  <li>✓ AI-powered French lessons</li>
                  <li>✓ French and English explanations</li>
                  <li>✓ Exercises and quizzes</li>
                  <li>✓ Speaking and listening practice</li>
                  <li>✓ Progress tracking</li>
                </ul>

                <button
                  type="button"
                  onClick={() => handleSubscribe(plan)}
                  disabled={subscribingPlan !== null}
                  className={`mt-auto w-full rounded-xl
                    px-4 py-3 font-semibold text-white
                    disabled:opacity-50
                    ${
                      advanced
                        ? "bg-purple-600 hover:bg-purple-700"
                        : "bg-green-600 hover:bg-green-700"
                    }`}
                >
                  {subscribingPlan === plan
                    ? "Processing..."
                    : `Subscribe to ${plan}`}
                </button>
                {/*cancellation button */}
                {user?._id && (
                  <button
                    type="button"
                    onClick={handleCancelledSubscription}
                    disabled={openingPortal || subscribingPlan !== null}
                    className="mb-6 rounded-xl border px-4 py-2 font-semibold disabled:opacity-50"
                  >
                    {openingPortal ? "Opening billing…" : "Manage subscription"}
                  </button>
                )}
                <p
                  className="text-xs text-gray-500
                              text-center mt-3"
                >
                  Secure checkout powered by Stripe
                </p>
              </article>
            );
          })}
        </div>
      </main>
    </>
  );
}
