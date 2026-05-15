import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { authService } from "../services/api";
import { Check } from "lucide-react";

const Dashboard: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Refresh user data when dashboard loads
    const loadUserData = async () => {
      try {
        await refreshUser();
      } catch (error) {
        console.error("Failed to refresh user data:", error);
      }
    };

    loadUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  const handleRequestPhoneVerification = async () => {
    setLoading(true);
    setMessage("");

    try {
      const response = await authService.requestPhoneVerification();
      if (response.data.success) {
        setMessage("Verification code sent to your phone number!");
      }
    } catch (error: any) {
      setMessage(
        error.response?.data?.message || "Failed to send verification code"
      );
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <div className="loading">Loading...</div>;
  }

  const getVerificationSteps = () => {
    const steps = [];

    if (!user.verificationStatus.emailVerified) {
      steps.push({
        title: "Verify Email Address",
        description: "Check your email for verification link",
        status: "pending",
        action: null,
      });
    } else {
      steps.push({
        title: "Email Verified",
        description: "Your email address has been confirmed",
        status: "completed",
        action: null,
      });
    }

    if (!user.verificationStatus.phoneVerified) {
      if (user.verificationStatus.emailVerified) {
        steps.push({
          title: "Verify Phone Number",
          description: "Confirm your phone number via SMS",
          status: "active",
          action: (
            <div>
              <button
                onClick={handleRequestPhoneVerification}
                disabled={loading}
                className="btn btn-primary"
              >
                {loading ? "Sending..." : "Send Verification Code"}
              </button>
              <Link to="/verify-phone" className="btn btn-secondary">
                Enter Code
              </Link>
            </div>
          ),
        });
      } else {
        steps.push({
          title: "Verify Phone Number",
          description: "Complete email verification first",
          status: "disabled",
          action: null,
        });
      }
    } else {
      steps.push({
        title: "Phone Verified",
        description: "Your phone number has been confirmed",
        status: "completed",
        action: null,
      });
    }

    // Biometric upload step (now comes BEFORE account approval)
    if (!user.verificationStatus.retinaScanVerified) {
      if (user.verificationStatus.isFullyVerified) {
        if (user.biometricStatus?.hasSubmission) {
          // Has submitted biometric image
          const status = user.biometricStatus.submissionStatus;
          if (status === "pending") {
            steps.push({
              title: "Biometric Under Review",
              description:
                "Your biometric image is being reviewed by administrators",
              status: "pending",
              action: (
                <div>
                  <Link to="/retina-scanner" className="btn btn-secondary">
                    👁️ View Status
                  </Link>
                </div>
              ),
            });
          } else if (status === "rejected") {
            steps.push({
              title: "Biometric Rejected",
              description:
                "Your biometric image was rejected. Please upload a new one",
              status: "active",
              action: (
                <div>
                  <Link to="/retina-scanner" className="btn btn-primary">
                    🔬 Upload New Image
                  </Link>
                </div>
              ),
            });
          }
        } else {
          // No submission yet
          steps.push({
            title: "Biometric Upload",
            description: "Upload biometric image for admin verification",
            status: "active",
            action: (
              <div>
                <Link to="/retina-scanner" className="btn btn-primary">
                  🔬 Upload Biometric Image
                </Link>
              </div>
            ),
          });
        }
      } else {
        steps.push({
          title: "Biometric Upload",
          description: "Complete email and phone verification first",
          status: "disabled",
          action: null,
        });
      }
    } else {
      steps.push({
        title: "Biometric Approved",
        description: "Your biometric image has been approved",
        status: "completed",
        action: (
          <div>
            <Link to="/retina-scanner" className="btn btn-secondary">
              👁️ View Status
            </Link>
          </div>
        ),
      });
    }

    // Account approval step (now comes AFTER biometric)
    if (!user.verificationStatus.isEligibleToVote) {
      steps.push({
        title: "Account Approval",
        description: "Waiting for final election official approval",
        status:
          user.verificationStatus.isFullyVerified &&
          user.verificationStatus.retinaScanVerified
            ? "pending"
            : "disabled",
        action: null,
      });
    } else {
      steps.push({
        title: "Approved for Voting",
        description: "Your account has been approved by election officials",
        status: "completed",
        action: null,
      });
    }

    return steps;
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1>Welcome, {user.firstName}!</h1>
        <p>Secure Government Voting Dashboard</p>
      </div>

      {message && (
        <div
          className={`message ${
            message.includes("Failed") ? "error" : "success"
          }`}
        >
          {message}
        </div>
      )}

      <div className="verification-status">
        <h2>Account Verification Status</h2>

        <div className="status-overview">
          <div
            className={`status-item ${
              user.verificationStatus.emailVerified ? "verified" : "pending"
            }`}
          >
            <span className="status-icon">📧</span>
            <div className="flex gap-2">
              Email :{" "}
              {user.verificationStatus.emailVerified ? (
                <div className="flex items-center gap-2">
                  <span>Verified</span>
                  <Check className="w-5 font-bold   h-5 text-black" />
                </div>
              ) : (
                "Pending"
              )}
            </div>
          </div>

          <div
            className={`status-item ${
              user.verificationStatus.phoneVerified ? (
                <div className="flex items-center gap-2">
                  <span>Verified</span>
                  <Check className="w-5 font-bold   h-5 text-black" />
                </div>
              ) : (
                "pending"
              )
            }`}
          >
            <span className="status-icon">📱</span>
            <div className="flex gap-2">
              Phone:{" "}
              {user.verificationStatus.phoneVerified ? (
                <div className="flex items-center gap-2">
                  <span>Verified</span>
                  <Check className="w-5 font-bold   h-5 text-black" />
                </div>
              ) : (
                "Pending"
              )}
            </div>
          </div>

          <div
            className={`status-item ${
              user.verificationStatus.retinaScanVerified
                ? "verified"
                : user.verificationStatus.isFullyVerified
                ? "active"
                : "planned"
            }`}
          >
            <span className="status-icon">👁️</span>
            <span>
              Biometric:{" "}
              {user.verificationStatus.retinaScanVerified
                ? "Approved"
                : user.verificationStatus.isFullyVerified
                ? user.biometricStatus?.hasSubmission
                  ? user.biometricStatus.submissionStatus === "pending"
                    ? "Under Review"
                    : user.biometricStatus.submissionStatus === "rejected"
                    ? "Rejected - Resubmit"
                    : "Processing"
                  : "Ready to Upload"
                : "Pending"}
            </span>
          </div>

          <div
            className={`status-item ${
              user.verificationStatus.isEligibleToVote ? "verified" : "pending"
            }`}
          >
            <span className="status-icon">✅</span>
            <span>
              Eligible:{" "}
              {user.verificationStatus.isEligibleToVote
                ? "Yes"
                : "Pending Approval"}
            </span>
          </div>
        </div>
      </div>

      <div className="verification-steps">
        <h2>Verification Steps</h2>
        <div className="steps-list">
          {getVerificationSteps().map((step, index) => (
            <div key={index} className={`step-item step-${step.status}`}>
              <div className="step-number">{index + 1}</div>
              <div className="step-content">
                <h1 className="text-xl">
                  <strong>{step.title}</strong>
                </h1>
                <p>{step.description}</p>
                {step.action && (
                  <div className="step-actions">{step.action}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {user.verificationStatus.isEligibleToVote &&
        user.verificationStatus.isFullyVerified &&
        user.verificationStatus.retinaScanVerified && (
          <div className="voting-section">
            <h2>🗳️ Ready to Vote!</h2>
            <p>
              Your account is fully verified, biometric approved, and eligible
              for voting.
            </p>

            {user.verificationStatus.hasVoted ? (
              <div className="vote-status voted">
                <p>✅ You have already cast your vote.</p>
                <Link to="/results" className="btn btn-secondary">
                  View Results
                </Link>
              </div>
            ) : (
              <div className="vote-status ready">
                <p>You can now participate in the election.</p>
                <Link to="/vote" className="btn btn-primary btn-large">
                  🗳️ Cast Your Vote
                </Link>
              </div>
            )}
          </div>
        )}

      <div className="account-info">
        <h2>Account Information</h2>
        <div className="info-grid">
          <div className="info-item">
            <label>Name:</label>
            <span>
              {user.firstName} {user.lastName}
            </span>
          </div>
          <div className="info-item">
            <label>Email:</label>
            <span>{user.email}</span>
          </div>
          <div className="info-item">
            <label>Phone:</label>
            <span>{user.phone}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
