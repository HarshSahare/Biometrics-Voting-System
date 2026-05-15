import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import RetinaScanner from "../components/RetinaScanner";
import { retinaAPI } from "../services/api";

interface RetinaStatus {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  biometricStatus: {
    hasSubmission: boolean;
    submissionStatus: "pending" | "approved" | "rejected" | null;
    submittedAt: string | null;
    reviewedAt: string | null;
    canSubmit: boolean;
    isApproved: boolean;
    canVote: boolean;
  };
  submissionDetails?: {
    id: string;
    fileName: string;
    status: string;
    adminComments?: string;
    rejectionReason?: string;
    qualityScore: number;
    confidence: number;
    errors?: string[];
  };
  verificationStatus: {
    emailVerified: boolean;
    phoneVerified: boolean;
    biometricApproved: boolean;
    isEligibleToVote: boolean;
    hasVoted: boolean;
    votedAt?: string;
  };
  requirements: {
    forSubmission: Array<{
      requirement: string;
      completed: boolean;
      description: string;
    }>;
    forVoting: Array<{
      requirement: string;
      completed: boolean;
      description: string;
    }>;
  };
}

const RetinaPage: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"enroll" | "verify">("enroll");
  const [status, setStatus] = useState<RetinaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const isFetching = useRef(false);

  // Fetch retina scanner status
  const fetchStatus = async () => {
    // Prevent multiple simultaneous calls
    if (isFetching.current) {
      return;
    }

    try {
      isFetching.current = true;
      setLoading(true);
      setError(null);

      const response = await retinaAPI.getStatus();

      setStatus(response.data.data);

      // Auto-select mode based on submission status
      if (response.data.data.biometricStatus.isApproved) {
        setMode("verify");
      } else {
        setMode("enroll");
      }
    } catch (error: any) {
      console.error("Error fetching retina status:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to load retina scanner status";
      setError(errorMessage);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleScanSuccess = async (result: any) => {
    setSuccessMessage(result.message);
    setError(null);

    // Refresh status after successful operation (debounced)
    setTimeout(() => {
      fetchStatus();
    }, 2000);

    // After successful enrollment, stay in enroll mode to show completion message
    if (mode === "enroll" && result.success) {
      // Keep user in enroll mode to see completion status
      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    }
  };

  const handleScanError = (errorMessage: string) => {
    setError(errorMessage);
    setSuccessMessage(null);
  };

  const handleRemoveRetinaScan = async () => {
    if (
      !window.confirm(
        "Are you sure you want to remove your retina scan enrollment? You will need to enroll again."
      )
    ) {
      return;
    }

    try {
      await retinaAPI.removeRetinaScan();
      setSuccessMessage("Retina scan removed successfully");
      setError(null);
      fetchStatus();
    } catch (error: any) {
      setError(error.response?.data?.message || "Failed to remove retina scan");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading retina scanner...</p>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 text-6xl mb-4">⚠️</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Unable to Load
          </h2>
          <p className="text-gray-600 mb-4">
            Failed to load retina scanner status
          </p>
          <button
            onClick={fetchStatus}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* The scanner component below renders the page heading */}

        {/* Status Messages */}
        {successMessage && (
          <div className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-start">
              <div className="text-3xl mr-4 animate-bounce">🎉</div>
              <div className="flex-1">
                <h4 className="text-lg font-bold text-green-800 mb-2">
                  Success!
                </h4>
                <p className="text-green-700">{successMessage}</p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-8 bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-start">
              <div className="text-3xl mr-4 animate-pulse">⚠️</div>
              <div className="flex-1">
                <h4 className="text-lg font-bold text-red-800 mb-2">
                  Error Occurred
                </h4>
                <p className="text-red-700 mb-4">{error}</p>
                <button
                  onClick={() => setError(null)}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
          {/* Scanner Panel */}
          <div className="xl:col-span-4">
            {/* Prerequisites Check */}
            {!status.biometricStatus.canSubmit && mode === "enroll" && (
              <div className="mb-6 bg-orange-50 border border-orange-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-orange-800 mb-2">
                  ⚠️ Prerequisites Required
                </h3>
                <p className="text-orange-700 mb-4">
                  Before you can submit your biometric image, please complete
                  the following requirements:
                </p>
                <div className="space-y-2">
                  {status.requirements?.forSubmission
                    ?.filter((req) => !req.completed)
                    ?.map((req, index) => (
                      <div key={index} className="flex items-center">
                        <span className="text-orange-500">▶️</span>
                        <span className="ml-2 text-sm text-orange-700">
                          {req.description}
                        </span>
                      </div>
                    )) || []}
                </div>
                <div className="mt-4">
                  <button
                    onClick={() => navigate("/dashboard")}
                    className="bg-orange-600 text-white px-4 py-2 rounded-md hover:bg-orange-700 text-sm"
                  >
                    Complete Prerequisites
                  </button>
                </div>
              </div>
            )}

            {mode === "verify" && (
              <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-yellow-800 mb-2">
                  ⚠️ Verification Only During Voting
                </h3>
                <p className="text-yellow-700 mb-4">
                  Retina verification is only available during the voting
                  process for maximum security. After enrollment, proceed to
                  voting to verify your retina scan.
                </p>
                <div className="space-x-4">
                  <button
                    onClick={() => setMode("enroll")}
                    disabled={!status.biometricStatus.canSubmit}
                    className="bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-700 text-sm disabled:opacity-50"
                  >
                    {status.biometricStatus.hasSubmission
                      ? "View Enrollment Status"
                      : "Switch to Enrollment"}
                  </button>
                </div>
              </div>
            )}

            {/* Scanner Component - Only show for upload */}
            {mode === "enroll" && status.biometricStatus.canSubmit && (
              <RetinaScanner
                mode={mode}
                onSuccess={handleScanSuccess}
                onError={handleScanError}
              />
            )}

            {/* Show submission status messages */}
            {mode === "enroll" && status.biometricStatus.hasSubmission && (
              <div
                className={`mb-6 rounded-lg p-6 ${
                  status.biometricStatus.submissionStatus === "approved"
                    ? "bg-green-50 border border-green-200"
                    : status.biometricStatus.submissionStatus === "rejected"
                    ? "bg-red-50 border border-red-200"
                    : "bg-yellow-50 border border-yellow-200"
                }`}
              >
                {status.biometricStatus.submissionStatus === "approved" && (
                  <>
                    <h3 className="text-lg font-semibold text-green-800 mb-2">
                      ✅ Biometric Image Approved!
                    </h3>
                    <p className="text-green-700 mb-4">
                      Your biometric image has been reviewed and approved by
                      administrators. You can now proceed with the voting
                      process.
                    </p>
                    {status.submissionDetails?.adminComments && (
                      <div className="mb-4 p-3 bg-green-100 rounded-md">
                        <p className="text-sm text-green-800">
                          <strong>Admin Comments:</strong>{" "}
                          {status.submissionDetails.adminComments}
                        </p>
                      </div>
                    )}
                    <div className="space-x-4">
                      <button
                        onClick={() => navigate("/dashboard")}
                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 text-sm"
                      >
                        📊 Back to Dashboard
                      </button>
                    </div>
                  </>
                )}

                {status.biometricStatus.submissionStatus === "pending" && (
                  <>
                    <h3 className="text-lg font-semibold text-yellow-800 mb-2">
                      🕰️ Biometric Image Under Review
                    </h3>
                    <p className="text-yellow-700 mb-4">
                      Your biometric image has been submitted and is currently
                      being reviewed by administrators. You will be notified
                      once the review is complete.
                    </p>
                    <div className="mb-4 p-3 bg-yellow-100 rounded-md">
                      <p className="text-sm text-yellow-800">
                        <strong>Submitted:</strong>{" "}
                        {status.biometricStatus.submittedAt
                          ? new Date(
                              status.biometricStatus.submittedAt
                            ).toLocaleString()
                          : "Recently"}
                      </p>
                      {status.submissionDetails && (
                        <p className="text-sm text-yellow-800 mt-2">
                          <strong>File:</strong>{" "}
                          {status.submissionDetails.fileName}
                        </p>
                      )}
                    </div>
                    <div className="space-x-4">
                      <button
                        onClick={() => navigate("/dashboard")}
                        className="bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-700 text-sm"
                      >
                        📊 Back to Dashboard
                      </button>
                    </div>
                  </>
                )}

                {status.biometricStatus.submissionStatus === "rejected" && (
                  <>
                    <h3 className="text-lg font-semibold text-red-800 mb-2">
                      ❌ Biometric Image Rejected
                    </h3>
                    <p className="text-red-700 mb-4">
                      Your biometric image was reviewed but could not be
                      approved. Please review the feedback below and submit a
                      new image.
                    </p>
                    {status.submissionDetails?.rejectionReason && (
                      <div className="mb-4 p-3 bg-red-100 rounded-md">
                        <p className="text-sm text-red-800">
                          <strong>Reason:</strong>{" "}
                          {status.submissionDetails.rejectionReason}
                        </p>
                        {status.submissionDetails.adminComments && (
                          <p className="text-sm text-red-800 mt-2">
                            <strong>Comments:</strong>{" "}
                            {status.submissionDetails.adminComments}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="space-x-4">
                      <button
                        onClick={() => window.location.reload()}
                        className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 text-sm"
                      >
                        📷 Submit New Image
                      </button>
                      <button
                        onClick={() => navigate("/dashboard")}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 text-sm"
                      >
                        📊 Back to Dashboard
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RetinaPage;
