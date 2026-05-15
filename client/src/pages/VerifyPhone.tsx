import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

const VerifyPhone: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser, user } = useAuth();
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!code.trim()) {
      setError("Please enter the verification code");
      return;
    }

    try {
      setVerifying(true);
      setError(null);

      const response = await authService.verifyPhone(code.trim());

      if (response.data.success) {
        setSuccess("Phone verified successfully!");
        // Refresh user data to update verification status
        await refreshUser();

        // Redirect to dashboard after 2 seconds
        setTimeout(() => {
          navigate("/dashboard");
        }, 2000);
      } else {
        setError(response.data.message || "Phone verification failed");
      }
    } catch (error: any) {
      setError(error.response?.data?.message || "Phone verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    try {
      setSending(true);
      setError(null);

      const response = await authService.requestPhoneVerification();

      if (response.data.success) {
        setSuccess("Verification code sent! Check your phone.");
      } else {
        setError(response.data.message || "Failed to send verification code");
      }
    } catch (error: any) {
      setError(
        error.response?.data?.message || "Failed to send verification code"
      );
    } finally {
      setSending(false);
    }
  };

  if (user?.verificationStatus.phoneVerified) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="text-center">
            <div className="text-green-500 text-6xl mb-4">✅</div>
            <h2 className="text-green-800">Phone Already Verified</h2>
            <p className="mb-6">Your phone number has already been verified.</p>
            <button
              onClick={() => navigate("/dashboard")}
              className="btn btn-primary"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="text-center mb-6">
          <div className="text-blue-500 text-6xl mb-4">📱</div>
          <h2>Phone Verification</h2>
          <p className="text-gray-600">
            Enter the 6-digit verification code sent to your phone number
            {user?.phone && (
              <span className="block font-semibold text-blue-600 mt-1">
                {user.phone.replace(user.phone.slice(-10, -4), "****")}
              </span>
            )}
          </p>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <div className="text-red-400">❌</div>
              <div className="ml-3">
                <p className="text-sm font-medium text-red-800">{error}</p>
              </div>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-4 bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <div className="text-green-400">✅</div>
              <div className="ml-3">
                <p className="text-sm font-medium text-green-800">{success}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="code" className="form-label">
              Verification Code
            </label>
            <input
              type="text"
              id="code"
              value={code}
              onChange={(e) => {
                // Only allow digits and limit to 6 characters
                const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(value);
                setError(null);
              }}
              className="form-input text-center text-2xl tracking-widest"
              placeholder="000000"
              maxLength={6}
              autoComplete="one-time-code"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Enter the 6-digit code from your SMS
            </p>
          </div>

          <button
            type="submit"
            disabled={verifying || code.length !== 6}
            className="btn btn-primary w-full"
          >
            {verifying ? "Verifying..." : "Verify Phone"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600 mb-3">Didn't receive the code?</p>
          <button
            type="button"
            onClick={handleResendCode}
            disabled={sending}
            className="btn btn-secondary"
          >
            {sending ? "Sending..." : "Resend Code"}
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-200 text-center">
          <button
            onClick={() => navigate("/dashboard")}
            className="btn btn-link"
          >
            Return to Dashboard
          </button>
        </div>

        <div className="mt-4 bg-blue-50 border border-blue-200 rounded-md p-3">
          <h3 className="text-sm font-medium text-blue-800 mb-2">
            Having trouble?
          </h3>
          <ul className="text-xs text-blue-700 list-disc list-inside space-y-1">
            <li>Make sure your phone has signal</li>
            <li>Check that SMS is not blocked</li>
            <li>Wait a few minutes - SMS can sometimes be delayed</li>
            <li>Try requesting the code again</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default VerifyPhone;
