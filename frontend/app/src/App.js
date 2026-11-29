
import React from "react";

import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useParams,
} from "react-router-dom";

import "./App.css";

import {
  AuthProvider,
  useAuth,
} from "./Context/AuthContext";

// Pages
import Dashboard from "./Pages/Dashboard";
import Pricing from "./Pages/Pricing";
import LoginPage from "./Pages/LoginPage";
import OAuthSuccess from "./Pages/OAuthSuccess";

// Components
import LessonCard from "./Components/LessonCard";
import ForgotPassword from "./Components/Home/ForgotPassword";
import ResetPassword from "./Components/Home/ResetPassword";

// Configuration
import {
  normalizeLevel,
  isValidLevel,
  isValidLessonDay,
} from "./config/levels";

// ==============================
// Loading screen
// ==============================

function LoadingScreen() {
  return (
    <div
      role="status"
      className="min-h-screen flex flex-col
                 items-center justify-center gap-4"
    >
      <div
        aria-hidden="true"
        className="w-10 h-10 border-4
                   border-blue-200
                   border-t-blue-600
                   rounded-full animate-spin"
      />

      <p className="text-gray-600 font-medium">
        Loading LanglyAI...
      </p>
    </div>
  );
}

// ==============================
// Protected routes
// ==============================

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
        replace
      />
    );
  }

  return children;
}

// ==============================
// Public-only routes
// ==============================

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (user) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return children;
}

// ==============================
// Level redirect
// ==============================

function LevelRedirect() {
  const { level } = useParams();

  const normalizedLevel = normalizeLevel(level);

  if (!isValidLevel(normalizedLevel)) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return (
    <Navigate
      to={`/dashboard?level=${normalizedLevel}`}
      replace
    />
  );
}

// ==============================
// Lesson validation
// ==============================

function LessonRoute() {
  const { level, dayNumber } = useParams();
  const location = useLocation();

  const normalizedLevel = normalizeLevel(level);

  if (!isValidLevel(normalizedLevel)) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  // Reject decimals, scientific notation,
  // hexadecimal values and invalid parameters.
  if (!/^\d+$/.test(dayNumber || "")) {
    return (
      <Navigate
        to={`/dashboard?level=${normalizedLevel}`}
        replace
      />
    );
  }

  const day = Number(dayNumber);

  if (!isValidLessonDay(normalizedLevel, day)) {
    return (
      <Navigate
        to={`/dashboard?level=${normalizedLevel}`}
        replace
      />
    );
  }

  // Normalize lowercase levels and leading zeros.
  if (
    level !== normalizedLevel ||
    dayNumber !== String(day)
  ) {
    return (
      <Navigate
        to={{
          pathname:
            `/lessons/${normalizedLevel}/${day}`,
          search: location.search,
          hash: location.hash,
        }}
        replace
      />
    );
  }

  return (
    <LessonCard
      key={`${normalizedLevel}-${day}`}
    />
  );
}

// ==============================
// Unknown routes
// ==============================

function FallbackRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Navigate
      to={user ? "/dashboard" : "/login"}
      replace
    />
  );
}

// ==============================
// Application routes
// ==============================

function AppRoutes() {
  return (
    <Routes>

      {/* Authentication */}

      <Route
        path="/"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/oauth-success"
        element={<OAuthSuccess />}
      />

      {/* Password recovery */}

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password/:token"
        element={<ResetPassword />}
      />

      {/* Public pricing */}

      <Route
        path="/pricing"
        element={<Pricing />}
      />

      {/* Dashboard */}

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />

      {/* Level-only route */}

      <Route
        path="/lessons/:level"
        element={
          <ProtectedRoute>
            <LevelRedirect />
          </ProtectedRoute>
        }
      />

      {/* Individual lesson */}

      <Route
        path="/lessons/:level/:dayNumber"
        element={
          <ProtectedRoute>
            <LessonRoute />
          </ProtectedRoute>
        }
      />

      {/* Fallback */}

      <Route
        path="*"
        element={<FallbackRoute />}
      />

    </Routes>
  );
}

// ==============================
// Root application
// ==============================

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}
