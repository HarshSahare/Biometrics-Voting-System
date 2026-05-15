import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { votingAPI, voteVerificationAPI, authAPI } from "../services/api";

interface Candidate {
  id: string;
  name: string;
  party: string;
  position: string;
  description: string;
  imageUrl: string;
}

interface VotingData {
  candidates: Record<string, Candidate[]>;
  positions: string[];
}

interface VotingStatus {
  hasVoted: boolean;
  votedAt?: string;
  isEligibleToVote: boolean;
  verificationStatus: {
    emailVerified: boolean;
    phoneVerified: boolean;
    retinaScanVerified: boolean;
    isFullyVerified: boolean;
  };
}

interface VerificationSession {
  sessionId: string;
  status: {
    emailVerified: boolean;
    smsVerified: boolean;
    retinaVerified: boolean;
    voteAllowed: boolean;
  };
  expiresAt: string;
  timeRemaining: number;
}

type VotingStep =
  | "candidates"
  | "verification"
  | "email-otp"
  | "sms-otp"
  | "retina-scan"
  | "confirm-vote";

const Vote: React.FC = () => {
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { user } = useAuth();

  // Data states
  const [candidates, setCandidates] = useState<VotingData | null>(null);
  const [votingStatus, setVotingStatus] = useState<VotingStatus | null>(null);
  const [verificationSession, setVerificationSession] =
    useState<VerificationSession | null>(null);

  // UI states
  const [currentStep, setCurrentStep] = useState<VotingStep>("candidates");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Voting states
  const [selectedCandidate, setSelectedCandidate] = useState<{
    candidateId: string;
    position: string;
    candidateName: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // OTP states
  const [emailOtp, setEmailOtp] = useState("");
  const [smsOtp, setSmsOtp] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);

  // Retina verification component
  const RetinaVerificationScanner: React.FC<{
    onSuccess: (file: File) => void;
    onError: (error: string) => void;
    disabled: boolean;
  }> = ({ onSuccess, onError, disabled }) => {
    const [isCapturing, setIsCapturing] = useState(false);
    const [hasImage, setHasImage] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const capturedImageRef = useRef<File | null>(null);

    const startCamera = useCallback(async () => {
      try {
        setIsCapturing(true);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          streamRef.current = stream;
        }
      } catch (error) {
        onError("Unable to access camera. Please allow camera access.");
      }
    }, [onError]);

    const stopCamera = useCallback(() => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setIsCapturing(false);
    }, []);

    const captureImage = useCallback(() => {
      if (!videoRef.current) return;

      const canvas = document.createElement("canvas");
      const video = videoRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const file = new File(
              [blob],
              `retina-verification-${Date.now()}.jpg`,
              {
                type: "image/jpeg",
              }
            );
            capturedImageRef.current = file;
            setPreviewUrl(canvas.toDataURL("image/jpeg", 0.8));
            setHasImage(true);
            stopCamera();
          }
        },
        "image/jpeg",
        0.85
      );
    }, [stopCamera]);

    const processImage = () => {
      if (capturedImageRef.current) {
        onSuccess(capturedImageRef.current);
      }
    };

    const reset = () => {
      setHasImage(false);
      setPreviewUrl(null);
      capturedImageRef.current = null;
    };

    return (
      <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
        {!isCapturing && !hasImage && (
          <div className="text-center">
            <div className="mb-6">
              <div className="w-32 h-32 bg-gradient-to-br from-purple-100 to-purple-200 rounded-full flex items-center justify-center mx-auto shadow-lg">
                <span className="text-5xl">👁️</span>
              </div>
            </div>
            <button
              onClick={startCamera}
              disabled={disabled}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-8 py-3 rounded-lg hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              <span className="flex items-center gap-2">
                <span>📷</span>
                Start Retina Scanner
              </span>
            </button>
          </div>
        )}

        {isCapturing && (
          <div className="text-center">
            <div className="relative inline-block mb-4">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full max-w-lg h-80 object-cover rounded-xl border-4 border-dashed border-purple-300 shadow-lg bg-black"
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-40 h-40 border-2 border-purple-500 rounded-full opacity-60 animate-pulse">
                  <div className="w-full h-full border-2 border-white rounded-full opacity-40 animate-ping"></div>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <button
                onClick={captureImage}
                disabled={disabled}
                className="bg-gradient-to-r from-green-600 to-green-700 text-white px-8 py-3 rounded-lg hover:from-green-700 hover:to-green-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                <span className="flex items-center gap-2">
                  <span>📸</span>
                  Capture Retina Scan
                </span>
              </button>
              <button
                onClick={stopCamera}
                className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-all duration-200 shadow-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {hasImage && (
          <div className="text-center">
            <div className="mb-6">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Captured retina scan"
                  className="max-w-lg h-80 object-cover rounded-xl border-4 border-green-400 mx-auto shadow-xl"
                />
              )}
            </div>
            <div className="space-y-3">
              <button
                onClick={processImage}
                disabled={disabled}
                className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                <span className="flex items-center gap-2">
                  <span>🔍</span>
                  {disabled ? "Verifying..." : "Verify Retina Scan"}
                </span>
              </button>
              <button
                onClick={reset}
                disabled={disabled}
                className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 disabled:opacity-50 transition-all duration-200 shadow-lg"
              >
                Retake Photo
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [candidatesResponse, statusResponse] = await Promise.all([
          votingAPI.getCandidates(),
          votingAPI.getVotingStatus(),
        ]);

        setCandidates(candidatesResponse.data.data);
        setVotingStatus(statusResponse.data.data.votingStatus);
      } catch (error: any) {
        setError(error.response?.data?.message || "Failed to load voting data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const startVerificationProcess = async (
    candidateId: string,
    position: string,
    candidateName: string
  ) => {
    try {
      setSelectedCandidate({ candidateId, position, candidateName });
      setCurrentStep("verification");
      setError(null);

      const response = await voteVerificationAPI.startVerification();
      if (response.data.success) {
        setVerificationSession(response.data.data);
        setCurrentStep("email-otp");
        setSuccess("Verification codes sent! Check your email and phone.");
      }
    } catch (error: any) {
      setError(error.response?.data?.message || "Failed to start verification");
    }
  };

  const verifyEmailOTP = async () => {
    if (!verificationSession || !emailOtp) return;

    try {
      setVerifyingOtp(true);
      setError(null);

      const response = await voteVerificationAPI.verifyEmailOTP(
        verificationSession.sessionId,
        emailOtp
      );

      if (response.data.success) {
        setVerificationSession((prev) =>
          prev ? { ...prev, status: response.data.data.status } : null
        );
        setCurrentStep("sms-otp");
        setSuccess("Email verified! Now enter your SMS code.");
      }
    } catch (error: any) {
      setError(
        error.response?.data?.message || "Invalid email verification code"
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  const verifySMSOTP = async () => {
    if (!verificationSession || !smsOtp) return;

    try {
      setVerifyingOtp(true);
      setError(null);

      const response = await voteVerificationAPI.verifySMSOTP(
        verificationSession.sessionId,
        smsOtp
      );

      if (response.data.success) {
        setVerificationSession((prev) =>
          prev ? { ...prev, status: response.data.data.status } : null
        );
        setCurrentStep("retina-scan");
        setSuccess("SMS verified! Now complete biometric verification.");
      }
    } catch (error: any) {
      setError(
        error.response?.data?.message || "Invalid SMS verification code"
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  const verifyRetinaScan = async (retinaImageFile: File) => {
    if (!verificationSession || !retinaImageFile) return;

    try {
      setSubmitting(true);
      setError(null);

      // Create FormData with sessionId and retina image
      const formData = new FormData();
      formData.append("sessionId", verificationSession.sessionId);
      formData.append("retinaImage", retinaImageFile);

      const response = await authAPI.post(
        "/vote-verification/verify-retina",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      if (response.data.success) {
        setVerificationSession((prev) =>
          prev ? { ...prev, status: response.data.data.status } : null
        );
        setCurrentStep("confirm-vote");
        setSuccess("All verifications complete! You can now cast your vote.");
      }
    } catch (error: any) {
      setError(
        error.response?.data?.message || "Biometric verification failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const castFinalVote = async () => {
    if (!selectedCandidate || !verificationSession) return;

    try {
      setSubmitting(true);
      setError(null);

      await votingAPI.castVote(
        selectedCandidate.candidateId,
        selectedCandidate.position,
        verificationSession.sessionId
      );

      setSuccess(
        "Vote cast successfully! Thank you for participating in the democratic process."
      );

      setTimeout(() => {
        navigate("/dashboard");
      }, 3000);
    } catch (error: any) {
      setError(error.response?.data?.message || "Failed to cast vote");
    } finally {
      setSubmitting(false);
    }
  };

  const resendOTPs = async (type: "email" | "sms" | "both") => {
    if (!verificationSession) return;

    try {
      setResendingOtp(true);
      await voteVerificationAPI.resendOTPs(verificationSession.sessionId, type);
      setSuccess(
        `${
          type === "both" ? "Both codes" : type.toUpperCase() + " code"
        } resent successfully!`
      );
    } catch (error: any) {
      setError(error.response?.data?.message || "Failed to resend codes");
    } finally {
      setResendingOtp(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Loading secure voting interface...</p>
        </div>
      </div>
    );
  }

  if (!votingStatus?.isEligibleToVote) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-8 max-w-md">
          <h2 className="text-xl font-semibold text-orange-800 mb-4">
            ⚠️ Not Eligible to Vote
          </h2>
          <p className="text-orange-700 mb-4">
            You are not currently eligible to vote. Please ensure you have
            completed all verification steps.
          </p>
          <button
            onClick={() => navigate("/dashboard")}
            className="w-full bg-orange-600 text-white px-4 py-2 rounded-md hover:bg-orange-700"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (votingStatus?.hasVoted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-green-50 border border-green-200 rounded-lg p-8 max-w-md">
          <h2 className="text-xl font-semibold text-green-800 mb-4">
            ✅ Vote Already Cast
          </h2>
          <p className="text-green-700 mb-4">
            You have already cast your vote
            {votingStatus.votedAt &&
              ` on ${new Date(votingStatus.votedAt).toLocaleDateString()}`}
            .
          </p>
          <div className="space-y-4">
            <button
              onClick={() => navigate("/results")}
              className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
            >
              View Results
            </button>
            <button
              onClick={() => navigate("/dashboard")}
              className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-24 h-24 bg-black text-white rounded-full mb-6 shadow">
            <span className="text-4xl">🗳️</span>
          </div>
          <h1 className="text-4xl font-extrabold text-black mb-4">
            Choose Your Representative
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Select a leader you want to vote for. Clean, minimal, and secure.
          </p>
          <div className="mt-6 inline-flex items-center px-6 py-3 bg-gray-100 rounded-full text-sm font-semibold text-gray-800 shadow">
            <span className="w-2 h-2 bg-black rounded-full mr-3"></span>
            Privacy-first • Multi‑Factor • Tamper‑proof
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="mb-12">
          <div className="bg-white rounded-2xl shadow p-8 border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-6 text-center">
              Verification Progress
            </h3>
            <div className="flex items-center justify-between">
              {[
                { key: "candidates", label: "Select", icon: "①" },
                { key: "verification", label: "Verify", icon: "②" },
                { key: "email-otp", label: "Email", icon: "③" },
                { key: "sms-otp", label: "SMS", icon: "④" },
                { key: "retina-scan", label: "Biometric", icon: "⑤" },
                { key: "confirm-vote", label: "Vote", icon: "⑥" },
              ].map((step, index) => {
                const steps = [
                  "candidates",
                  "verification",
                  "email-otp",
                  "sms-otp",
                  "retina-scan",
                  "confirm-vote",
                ];
                const currentIndex = steps.indexOf(currentStep);
                const isCompleted = currentIndex > index;
                const isCurrent = currentStep === step.key;

                return (
                  <div
                    key={step.key}
                    className={`flex items-center ${index < 5 ? "flex-1" : ""}`}
                  >
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold transition-all duration-300 ${
                          isCurrent
                            ? "bg-black text-white scale-110"
                            : isCompleted
                            ? "bg-gray-900 text-white"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {isCompleted ? "✓" : step.icon}
                      </div>
                      <span
                        className={`mt-3 text-xs font-medium ${
                          isCurrent
                            ? "text-black"
                            : isCompleted
                            ? "text-gray-800"
                            : "text-gray-500"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    {index < 5 && (
                      <div className="flex-1 mx-4 mt-[-20px]">
                        <div
                          className={`h-1 rounded-full ${
                            isCompleted ? "bg-gray-900" : "bg-gray-200"
                          }`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Status Messages */}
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

        {success && (
          <div className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-start">
              <div className="text-3xl mr-4 animate-bounce">🎉</div>
              <div className="flex-1">
                <h4 className="text-lg font-bold text-green-800 mb-2">
                  Success!
                </h4>
                <p className="text-green-700">{success}</p>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="bg-gradient-to-br from-white via-gray-50 to-blue-50 rounded-3xl shadow-2xl p-8 border border-gray-200 backdrop-blur-sm">
          {/* Step 1: Candidate Selection */}
          {currentStep === "candidates" && candidates && (
            <div>
              <div className="text-center mb-10">
                <h2 className="text-3xl font-bold text-black mb-4">Governor</h2>
                <p className="text-gray-600 text-lg max-w-2xl mx-auto">
                  Select a leader which you want to vote for.
                </p>
              </div>

              <div className="space-y-12">
                {candidates.positions.map((position) => (
                  <div
                    key={position}
                    className="bg-white rounded-2xl shadow p-8 border border-gray-200"
                  >
                    <div className="text-center mb-8">
                      <h3 className="text-2xl font-bold text-gray-900 mb-2">
                        {position}
                      </h3>
                      <div className="w-24 h-1 bg-black rounded-full mx-auto"></div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                      {candidates.candidates[position].map((candidate) => (
                        <div
                          key={candidate.id}
                          className="group bg-white border border-gray-200 rounded-2xl p-6 hover:border-black hover:shadow transition-all duration-200 transform hover:-translate-y-1 cursor-pointer"
                          onClick={() =>
                            startVerificationProcess(
                              candidate.id,
                              position,
                              candidate.name
                            )
                          }
                        >
                          <div className="text-center">
                            {candidate.imageUrl ? (
                              <div className="relative mb-6">
                                <img
                                  src={candidate.imageUrl}
                                  alt={candidate.name}
                                  className="w-full  mx-auto object-cover border-4 border-white shadow group-hover:border-gray-300 transition-all duration-200"
                                  onError={(e) => {
                                    (
                                      e.target as HTMLImageElement
                                    ).style.display = "none";
                                  }}
                                />
                                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-black text-white text-xs px-3 py-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                  Click to Vote
                                </div>
                              </div>
                            ) : (
                              <div className="w-24 h-24 rounded-full mx-auto mb-6 bg-gray-100 flex items-center justify-center border-4 border-white shadow">
                                <span className="text-2xl text-gray-700">
                                  👤
                                </span>
                              </div>
                            )}

                            <h4 className="text-xl text-left font-bold text-gray-900 mb-2 group-hover:text-black transition-colors duration-200">
                              {candidate.name}
                            </h4>

                            <div className="mb-4 text-left">
                              <span className="px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-800">
                                {candidate.party}
                              </span>
                            </div>

                            <p className="text-gray-600 text-left text-sm leading-relaxed mb-6 line-clamp-3">
                              {candidate.description}
                            </p>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                startVerificationProcess(
                                  candidate.id,
                                  position,
                                  candidate.name
                                );
                              }}
                              className="w-full bg-black text-white px-6 py-3 rounded-xl font-semibold hover:bg-gray-900 transform hover:scale-[1.01] transition-all duration-150 shadow"
                            >
                              <span className="flex items-center justify-center gap-2">
                                <span>🗳️</span>
                                Cast Vote
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Starting Verification */}
          {currentStep === "verification" && selectedCandidate && (
            <div className="text-center py-12">
              <div className="mb-8">
                <div className="relative inline-block">
                  <div className="animate-spin rounded-full h-20 w-20 border-4 border-gray-200 border-t-black mx-auto"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl">🔒</span>
                  </div>
                </div>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Initializing Security Protocol
              </h2>
              <p className="text-xl text-gray-600 mb-6">
                Preparing multi-factor verification for
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  {selectedCandidate.candidateName}
                </h3>
                <p className="text-gray-700">
                  Position: {selectedCandidate.position}
                </p>
              </div>
              <div className="mt-8">
                <div className="flex justify-center space-x-1">
                  <div className="w-2 h-2 bg-black rounded-full animate-bounce"></div>
                  <div
                    className="w-2 h-2 bg-black rounded-full animate-bounce"
                    style={{ animationDelay: "0.1s" }}
                  ></div>
                  <div
                    className="w-2 h-2 bg-black rounded-full animate-bounce"
                    style={{ animationDelay: "0.2s" }}
                  ></div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Email OTP Verification */}
          {currentStep === "email-otp" && (
            <div className="max-w-lg mx-auto">
              <div className="text-center mb-10">
                <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full mb-6 shadow-xl">
                  <span className="text-3xl text-white">📧</span>
                </div>
                <h2 className="text-3xl font-bold text-gray-800 mb-4">
                  Email Verification
                </h2>
                <p className="text-lg text-gray-600">
                  We've sent a 6-digit verification code to your registered
                  email address. Please enter it below to continue.
                </p>
              </div>

              <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-200">
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Enter Verification Code
                    </label>
                    <input
                      type="text"
                      value={emailOtp}
                      onChange={(e) =>
                        setEmailOtp(
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="000000"
                      className="w-full text-center text-3xl tracking-widest p-4 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors duration-200"
                      maxLength={6}
                    />
                  </div>

                  <button
                    onClick={verifyEmailOTP}
                    disabled={verifyingOtp || emailOtp.length !== 6}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all duration-200 shadow-lg hover:shadow-xl"
                  >
                    {verifyingOtp ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full"></div>
                        Verifying...
                      </span>
                    ) : (
                      "Verify Email Code"
                    )}
                  </button>

                  <button
                    onClick={() => resendOTPs("email")}
                    disabled={resendingOtp}
                    className="w-full bg-gray-100 text-gray-700 px-6 py-3 rounded-xl font-semibold hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    {resendingOtp ? "Sending..." : "Resend Email Code"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: SMS OTP Verification */}
          {currentStep === "sms-otp" && (
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                📱 SMS Verification
              </h2>
              <div className="max-w-md mx-auto">
                <p className="text-gray-600 mb-4">
                  Enter the 6-digit code sent to your phone:
                </p>
                <div className="space-y-4">
                  <input
                    type="text"
                    value={smsOtp}
                    onChange={(e) =>
                      setSmsOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    className="w-full text-center text-2xl tracking-widest p-3 border rounded-md"
                    maxLength={6}
                  />
                  <button
                    onClick={verifySMSOTP}
                    disabled={verifyingOtp || smsOtp.length !== 6}
                    className="w-full bg-blue-600 text-white px-4 py-3 rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {verifyingOtp ? "Verifying..." : "Verify SMS Code"}
                  </button>
                  <button
                    onClick={() => resendOTPs("sms")}
                    disabled={resendingOtp}
                    className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 disabled:opacity-50"
                  >
                    {resendingOtp ? "Sending..." : "Resend SMS Code"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Retina Scan Verification */}
          {currentStep === "retina-scan" && (
            <div>
              <div className="text-center mb-10">
                <div className="inline-flex items-center justify-center w-20 h-20 bg-black text-white rounded-full mb-6 shadow">
                  <span className="text-3xl">👁️</span>
                </div>
                <h2 className="text-3xl font-bold text-gray-900 mb-4">
                  Biometric Verification Required
                </h2>
                <p className="text-lg text-gray-600">
                  Complete your identity verification by scanning your retina
                </p>
              </div>

              <div className="max-w-2xl mx-auto">
                <RetinaVerificationScanner
                  onSuccess={(imageFile) => verifyRetinaScan(imageFile)}
                  onError={(error) => setError(error)}
                  disabled={submitting}
                />
              </div>
            </div>
          )}

          {/* Step 6: Confirm Vote */}
          {currentStep === "confirm-vote" && selectedCandidate && (
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                Confirm Your Vote
              </h2>
              <div className="max-w-md mx-auto">
                <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    All Verification Complete!
                  </h3>
                  <p className="text-gray-700 text-sm mb-4">
                    ✓ Email verified
                    <br />
                    ✓ SMS verified
                    <br />✓ Biometric verified
                  </p>
                  <div className="border-t border-gray-200 pt-4">
                    <p className="text-sm text-gray-700 mb-2">
                      You are Voting for
                    </p>
                    <p className="text-lg font-bold text-gray-900">
                      {selectedCandidate.candidateName}
                    </p>
                    <p className="text-sm text-gray-700">
                      Position: {selectedCandidate.position}
                    </p>
                  </div>
                </div>
                <div className="bg-gray-100 border border-gray-200 rounded-lg p-4 mb-6">
                  <p className="text-gray-800 text-sm">
                    Important: Once cast, your vote cannot be changed or
                    cancelled.
                  </p>
                </div>
                <button
                  onClick={castFinalVote}
                  disabled={submitting}
                  className="w-full bg-black text-white px-4 py-3 rounded-md hover:bg-gray-900 disabled:opacity-50 text-lg font-semibold"
                >
                  {submitting ? "Casting Vote..." : "Cast My Vote"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Security Notice */}
        <div className="mt-12 bg-gray-50 border border-gray-200 rounded-2xl p-8 shadow">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-black text-white rounded-full mb-4 shadow">
              <span className="text-2xl">🔒</span>
            </div>
            <h3 className="text-xl font-bold text-black mb-4">
              Maximum Security Voting System
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="text-center">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="text-xl">✉️</span>
                </div>
                <h4 className="font-semibold text-gray-800 mb-1">Email OTP</h4>
                <p className="text-sm text-gray-600">
                  Secure email verification
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="text-xl">📱</span>
                </div>
                <h4 className="font-semibold text-gray-800 mb-1">
                  SMS Authentication
                </h4>
                <p className="text-sm text-gray-600">
                  Multi-channel verification
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="text-xl">👁️</span>
                </div>
                <h4 className="font-semibold text-gray-800 mb-1">
                  Biometric Scan
                </h4>
                <p className="text-sm text-gray-600">
                  Advanced identity verification
                </p>
              </div>
            </div>
            <div className="mt-6 p-4 bg-white rounded-xl">
              <p className="text-sm text-gray-700 leading-relaxed">
                Your vote is encrypted end‑to‑end, completely anonymous, and
                stored securely.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Vote;
