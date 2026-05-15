import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { authService } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const VerifyEmail: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [verifying, setVerifying] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const token = searchParams.get('token');

  useEffect(() => {
    const verifyEmailToken = async () => {
      if (!token) {
        setError('Invalid verification link. Please check your email for the correct link.');
        return;
      }

      try {
        setVerifying(true);
        setError(null);
        
        const response = await authService.verifyEmail(token);
        
        if (response.data.success) {
          setSuccess(true);
          // Refresh user data to update verification status
          await refreshUser();
          
          // Redirect to dashboard after 3 seconds
          setTimeout(() => {
            navigate('/dashboard');
          }, 3000);
        } else {
          setError(response.data.message || 'Email verification failed');
        }
      } catch (error: any) {
        setError(error.response?.data?.message || 'Email verification failed');
      } finally {
        setVerifying(false);
      }
    };

    if (token) {
      verifyEmailToken();
    }
  }, [token, refreshUser, navigate]);

  if (verifying) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h2>📧 Verifying Email</h2>
            <p>Please wait while we verify your email address...</p>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="text-center">
            <div className="text-green-500 text-6xl mb-4">✅</div>
            <h2 className="text-green-800">🎉 Email Verified Successfully!</h2>
            <p className="mb-6">Your email address has been verified. You can now proceed with phone verification.</p>
            <p className="text-sm text-gray-600">
              Redirecting to dashboard in a few seconds...
            </p>
            <div className="mt-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="btn btn-primary"
              >
                Go to Dashboard Now
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="text-center">
            <div className="text-red-500 text-6xl mb-4">❌</div>
            <h2 className="text-red-800">Verification Failed</h2>
            <p className="mb-6 text-red-600">{error}</p>
            <div className="space-x-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="btn btn-primary"
              >
                Go to Dashboard
              </button>
              <button
                onClick={() => window.location.reload()}
                className="btn btn-secondary"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // No token in URL - show instructions
  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="text-center">
          <div className="text-blue-500 text-6xl mb-4">📧</div>
          <h2>Email Verification</h2>
          <p className="mb-6">
            Please check your email and click the verification link to verify your email address.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-6">
            <h3 className="text-sm font-medium text-blue-800 mb-2">Haven't received the email?</h3>
            <ul className="text-sm text-blue-700 list-disc list-inside space-y-1">
              <li>Check your spam/junk folder</li>
              <li>Make sure you entered the correct email address</li>
              <li>Wait a few minutes - emails can sometimes be delayed</li>
            </ul>
          </div>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn-secondary"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
