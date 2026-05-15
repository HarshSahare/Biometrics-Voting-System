import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import "./Navbar.css";

const Navbar: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();

  const showAdmin =
    (isAdmin ? isAdmin() : false) ||
    user?.role === "admin" ||
    user?.role === "super_admin";

  const handleLogout = () => {
    logout();
  };

  const isActive = (path: string) => {
    return location.pathname === path ? "nav-link active" : "nav-link";
  };

  return (
    <nav className="navbar" role="navigation" aria-label="Primary">
      <div className="nav-container">
        <Link
          to="/"
          className="nav-logo"
          aria-label="Government of Example - Home"
        >
          Advanced Voting
        </Link>

        <div className="nav-menu" role="menubar">
          <a href="/#how-to-vote" className="nav-link" role="menuitem">
            How to vote
          </a>
          <a href="/#eligibility" className="nav-link" role="menuitem">
            Eligibility
          </a>
          <a href="/#faqs" className="nav-link" role="menuitem">
            FAQs
          </a>
          {user ? (
            <>
              <Link
                to="/dashboard"
                className={isActive("/dashboard")}
                role="menuitem"
              >
                Dashboard
              </Link>
              {user?.verificationStatus?.isFullyVerified &&
                user?.verificationStatus?.isEligibleToVote && (
                  <Link
                    to="/vote"
                    className={isActive("/vote")}
                    role="menuitem"
                  >
                    Vote
                  </Link>
                )}
              <Link
                to="/results"
                className={isActive("/results")}
                role="menuitem"
              >
                Results
              </Link>
              {showAdmin && (
                <Link
                  to="/admin"
                  className={
                    isActive("/admin") || location.pathname.startsWith("/admin")
                      ? "nav-link active"
                      : "nav-link"
                  }
                  role="menuitem"
                >
                  Admin
                </Link>
              )}
              <div className="nav-user">
                <span
                  className="user-name"
                  aria-label={`Signed in as ${user.firstName} ${user.lastName}`}
                >
                  {user.firstName} {user.lastName}
                </span>
                <div
                  className="verification-badges"
                  aria-label="Verification status"
                  role="status"
                >
                  {user?.verificationStatus?.emailVerified && (
                    <span className="badge verified" title="Email verified">
                      📧
                    </span>
                  )}
                  {user?.verificationStatus?.phoneVerified && (
                    <span className="badge verified" title="Phone verified">
                      📱
                    </span>
                  )}
                  {user?.verificationStatus?.retinaScanVerified && (
                    <span className="badge verified" title="Biometric verified">
                      👁️
                    </span>
                  )}
                  {user?.verificationStatus?.isEligibleToVote && (
                    <span className="badge eligible" title="Eligible to vote">
                      ✅
                    </span>
                  )}
                  {user?.verificationStatus?.hasVoted && (
                    <span className="badge voted" title="Vote submitted">
                      🗳️
                    </span>
                  )}
                </div>
                <button onClick={handleLogout} className="logout-btn">
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className={isActive("/login")} role="menuitem">
                Login
              </Link>
              <Link
                to="/register"
                className={isActive("/register")}
                role="menuitem"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
