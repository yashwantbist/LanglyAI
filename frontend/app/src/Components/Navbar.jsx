
import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../Context/AuthContext";
import Langly from "../Assets/langlyai.svg";

export default function Navbar() {
  const { user, logout, loading } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const navbarRef = useRef(null);
  const accountButtonRef = useRef(null);

  const [dropdownOpen, setDropdownOpen] =
    useState(false);

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [error, setError] = useState("");

  // Close menus when navigation changes.
  useEffect(() => {
    setDropdownOpen(false);
    setMobileOpen(false);
    setError("");
  }, [location.pathname, location.search]);

  // Close menus on outside click or Escape.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        navbarRef.current &&
        !navbarRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);

        if (dropdownOpen) {
          accountButtonRef.current?.focus();
        }
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [dropdownOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    setError("");

    try {
      await logout();

      setDropdownOpen(false);
      setMobileOpen(false);

      navigate("/login", {
        replace: true,
      });

    } catch (err) {
      console.error("Logout failed:", err);

      setError(
        "Unable to log out. Please try again."
      );

    } finally {
      setLoggingOut(false);
    }
  };

  const displayName =
    String(user?.name || "").trim() || "Learner";

  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  const navClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium
     transition-colors ${
       isActive
         ? "bg-white/20 text-white"
         : "text-blue-100 hover:bg-white/10"
     }`;

  return (
    <nav
      ref={navbarRef}
      aria-label="Main navigation"
      className="sticky top-0 z-50
                 bg-blue-700 text-white shadow-md"
    >
      <div className="max-w-7xl mx-auto
                      px-4 sm:px-6 py-3">

        <div className="flex items-center
                        justify-between gap-3">

          {/* Logo */}

          <Link
            to={user ? "/dashboard" : "/"}
            className="flex items-center gap-2
                       min-w-0"
          >
            <img
              src={Langly}
              alt="LanglyAI logo"
              className="h-9 w-9 shrink-0"
            />

            <span className="font-bold
                             text-lg sm:text-xl
                             truncate">
              LanglyAI 🇫🇷
            </span>
          </Link>

          {/* Desktop navigation */}

          <div className="hidden md:flex
                          items-center gap-3">

            {user && (
              <NavLink
                to="/dashboard"
                className={navClass}
              >
                Dashboard
              </NavLink>
            )}

            <NavLink
              to="/pricing"
              className={navClass}
            >
              Pricing
            </NavLink>
          </div>

          {/* Authentication controls */}

          <div className="flex items-center gap-2">

            {loading ? (
              <span
                role="status"
                className="text-sm text-blue-100"
              >
                Loading...
              </span>
            ) : user ? (

              <div className="relative">

                <button
                  ref={accountButtonRef}
                  type="button"
                  aria-label="Account menu"
                  aria-expanded={dropdownOpen}
                  aria-controls="account-dropdown"
                  onClick={() => {
                    setDropdownOpen(
                      (previous) => !previous
                    );
                    setMobileOpen(false);
                  }}
                  className="flex items-center
                             gap-2 rounded-full
                             p-1 hover:bg-white/10"
                >
                  <span className="h-9 w-9
                                   rounded-full
                                   bg-white
                                   text-blue-700
                                   flex items-center
                                   justify-center
                                   font-bold">
                    {initials}
                  </span>

                  <span className="hidden sm:block
                                   max-w-32 truncate
                                   text-sm font-medium">
                    {displayName}
                  </span>

                  <span aria-hidden="true">
                    {dropdownOpen ? "▴" : "▾"}
                  </span>
                </button>

                {dropdownOpen && (
                  <div
                    id="account-dropdown"
                    className="absolute right-0
                               mt-3 w-56
                               rounded-xl border
                               bg-white text-gray-800
                               shadow-xl
                               overflow-hidden"
                  >

                    {/* Account information */}

                    <div className="px-4 py-3
                                    border-b bg-gray-50">

                      <p className="font-semibold truncate">
                        {displayName}
                      </p>

                      <p className="text-xs
                                    text-gray-500
                                    truncate">
                        {user.email || ""}
                      </p>
                    </div>

                    <Link
                      to="/dashboard"
                      onClick={() =>
                        setDropdownOpen(false)
                      }
                      className="block px-4 py-3
                                 text-sm hover:bg-gray-50"
                    >
                      My Dashboard
                    </Link>

                    <Link
                      to="/pricing"
                      onClick={() =>
                        setDropdownOpen(false)
                      }
                      className="block px-4 py-3
                                 text-sm hover:bg-gray-50"
                    >
                      View Subscription Plans
                    </Link>

                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={handleLogout}
                      className="w-full text-left
                                 px-4 py-3 border-t
                                 text-sm text-red-600
                                 hover:bg-red-50
                                 disabled:opacity-50"
                    >
                      {loggingOut
                        ? "Logging out..."
                        : "Logout"}
                    </button>

                  </div>
                )}

              </div>

            ) : (

              <Link
                to="/login"
                className="bg-white text-blue-700
                           px-4 py-2 rounded-lg
                           text-sm font-semibold"
              >
                Login
              </Link>

            )}

            {/* Mobile menu button */}

            <button
              type="button"
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              onClick={() => {
                setMobileOpen(
                  (previous) => !previous
                );
                setDropdownOpen(false);
              }}
              className="md:hidden text-xl
                         rounded-lg px-2 py-1
                         hover:bg-white/10"
            >
              {mobileOpen ? "✕" : "☰"}
            </button>

          </div>
        </div>

        {/* Mobile navigation */}

        {mobileOpen && (
          <div
            id="mobile-navigation"
            className="md:hidden flex flex-col
                       gap-2 mt-4 pt-4
                       border-t border-white/20"
          >

            {user && (
              <NavLink
                to="/dashboard"
                className={navClass}
                onClick={() => setMobileOpen(false)}
              >
                Dashboard
              </NavLink>
            )}

            <NavLink
              to="/pricing"
              className={navClass}
              onClick={() => setMobileOpen(false)}
            >
              Pricing
            </NavLink>

          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 p-3 rounded-lg
                       bg-red-100 text-red-700
                       text-sm"
          >
            {error}
          </p>
        )}

      </div>
    </nav>
  );
}
