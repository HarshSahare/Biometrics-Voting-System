import React, { useState, useRef, useCallback, useEffect } from "react";
import { retinaAPI } from "../services/api";

interface RetinaResults {
  success: boolean;
  message: string;
  data?: {
    quality?: number;
    confidence?: number;
    similarity?: number;
    verifiedAt?: string;
    enrolledAt?: string;
    verificationStatus?: {
      emailVerified: boolean;
      phoneVerified: boolean;
      retinaScanVerified: boolean;
      isFullyVerified: boolean;
    };
  };
  errors?: string[];
  details?: any;
}

interface RetinaScannerProps {
  mode: "enroll" | "verify";
  onSuccess?: (result: RetinaResults) => void;
  onError?: (error: string) => void;
  className?: string;
}

export const RetinaScanner: React.FC<RetinaScannerProps> = ({
  mode,
  onSuccess,
  onError,
  className = "",
}) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [hasImage, setHasImage] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [results, setResults] = useState<RetinaResults | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [captureCountdown, setCaptureCountdown] = useState<number | null>(null);
  const [deviceList, setDeviceList] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedImageRef = useRef<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Get available camera devices
  const getCameraDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(
        (device) => device.kind === "videoinput"
      );
      setDeviceList(videoDevices);
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }
    } catch (error) {
      console.warn("Could not enumerate devices:", error);
    }
  }, [selectedDeviceId]);

  // Start camera
  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      setIsCapturing(true);
      setIsCameraReady(false);

      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          facingMode: "user",
          frameRate: { ideal: 30 },
          ...(selectedDeviceId && { deviceId: { exact: selectedDeviceId } }),
        },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;

        // Wait for video to be ready
        videoRef.current.onloadedmetadata = () => {
          setIsCameraReady(true);
        };

        videoRef.current.oncanplay = () => {
          setIsCameraReady(true);
        };

        // Get camera devices after successful camera access
        getCameraDevices();
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      let errorMessage = "Unable to access camera. ";

      if (error instanceof Error) {
        if (error.name === "NotAllowedError") {
          errorMessage +=
            "Camera permission denied. Please allow camera access and try again.";
        } else if (error.name === "NotFoundError") {
          errorMessage +=
            "No camera found. Please connect a camera and try again.";
        } else if (error.name === "NotReadableError") {
          errorMessage +=
            "Camera is in use by another application. Please close other apps using the camera.";
        } else {
          errorMessage += `Error: ${error.message}`;
        }
      }

      setCameraError(errorMessage);
      setIsCapturing(false);
    }
  }, [selectedDeviceId, getCameraDevices]);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCapturing(false);
    setIsCameraReady(false);
    setCaptureCountdown(null);
  }, []);

  // Capture image
  const captureImage = useCallback(() => {
    if (!videoRef.current) {
      console.error("Video ref not available");
      setCameraError("Camera capture failed: Video not ready");
      return;
    }

    const video = videoRef.current;

    // Check if video is ready
    if (video.readyState !== video.HAVE_ENOUGH_DATA) {
      console.error("Video not ready for capture");
      setCameraError("Video not ready. Please wait a moment and try again.");
      return;
    }

    try {
      // Create an offscreen canvas for capture
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        setCameraError("Camera capture failed: Cannot get canvas context");
        return;
      }

      // Set canvas dimensions to match video
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      // Draw video frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Create preview URL for UI
      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      setPreviewUrl(dataUrl);

      // Convert to blob with error handling
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            capturedImageRef.current = blob;
            setHasImage(true);
            setCameraError(null);
            stopCamera();
          } else {
            console.error("Failed to create blob from canvas");
            setCameraError("Failed to capture image. Please try again.");
          }
        },
        "image/jpeg",
        0.85
      );
    } catch (error) {
      console.error("Error capturing image:", error);
      setCameraError(
        `Capture failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }, [stopCamera]);

  // Capture with countdown
  const captureWithCountdown = useCallback(async () => {
    if (!isCameraReady) {
      setCameraError("Please wait for camera to be ready");
      return;
    }

    setCaptureCountdown(3);

    for (let i = 3; i > 0; i--) {
      setCaptureCountdown(i);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    setCaptureCountdown(null);
    captureImage();
  }, [isCameraReady, captureImage]);

  // Process the captured image
  const processImage = useCallback(async () => {
    if (!capturedImageRef.current) {
      console.error("No captured image available");
      setCameraError("No image captured. Please capture an image first.");
      return;
    }

    setIsProcessing(true);
    setResults(null);
    setCameraError(null);

    try {
      const file = new File(
        [capturedImageRef.current],
        `retina-scan-${Date.now()}.jpg`,
        {
          type: capturedImageRef.current.type || "image/jpeg",
        }
      );

      let response;
      if (mode === "enroll") {
        response = await retinaAPI.enrollRetinaScan(file);
      } else {
        response = await retinaAPI.verifyRetinaScan(file);
      }

      const result: RetinaResults = response.data;
      setResults(result);

      if (result.success) {
        onSuccess?.(result);
      } else {
        onError?.(result.message);
      }
    } catch (error: any) {
      console.error("Error processing image:", error);

      let errorMessage = "Failed to process retina scan";
      let errors: string[] = [];

      if (error.response) {
        // Server responded with error
        errorMessage =
          error.response.data?.message ||
          `Server error: ${error.response.status}`;
        errors = error.response.data?.errors || [];
        console.error("Server error response:", error.response.data);
      } else if (error.request) {
        // Network error
        errorMessage =
          "Network error. Please check your connection and try again.";
        console.error("Network error:", error.request);
      } else {
        // Other error
        errorMessage = error.message || errorMessage;
        console.error("Other error:", error.message);
      }

      const errorResult: RetinaResults = {
        success: false,
        message: errorMessage,
        errors: errors.length > 0 ? errors : [errorMessage],
      };

      setResults(errorResult);
      onError?.(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  }, [mode, onSuccess, onError]);

  // Reset to initial state
  const reset = useCallback(() => {
    setHasImage(false);
    setResults(null);
    capturedImageRef.current = null;
    setPreviewUrl(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const getQualityColor = (quality?: number) => {
    if (!quality) return "text-gray-500";
    if (quality >= 0.8) return "text-green-600";
    if (quality >= 0.6) return "text-yellow-600";
    return "text-red-600";
  };

  const getConfidenceColor = (confidence?: number) => {
    if (!confidence) return "text-gray-500";
    if (confidence >= 0.9) return "text-green-600";
    if (confidence >= 0.7) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <div className={`retina-scanner ${className} w-full max-w-4xl mx-auto`}>
      <div className="bg-white rounded-3xl shadow p-8 border border-gray-200">
        {/* Header Section */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-extrabold text-black mb-1">
            BIOMETRIC CAPTURE
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Identify yourself through a quick eye scan.
          </p>
        </div>

        {/* Camera Error */}
        {cameraError && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
            <div className="flex">
              <div className="text-red-400">⚠️</div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">
                  Camera Error
                </h3>
                <p className="mt-1 text-sm text-red-700">{cameraError}</p>
              </div>
            </div>
          </div>
        )}

        {/* Camera Device Selection */}
        {deviceList.length > 1 && !isCapturing && !hasImage && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Camera:
            </label>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {deviceList.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Scanner Interface */}
        <div className="scanner-interface">
          {!isCapturing && !hasImage && (
            <div className="text-center">
              <div className="mb-6">
                <div className="inline-flex items-center justify-center w-32 h-32 bg-gray-100 rounded-full shadow">
                  <span className="text-5xl">👁️</span>
                </div>
              </div>
              <button
                onClick={startCamera}
                disabled={isProcessing}
                className="bg-black text-white px-8 py-3 rounded-lg hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 shadow"
              >
                <span className="flex items-center gap-2">
                  <span>📷</span>
                  Start Camera
                </span>
              </button>
              {deviceList.length === 0 && (
                <p className="text-sm text-gray-500 mt-4">
                  Make sure you have a camera connected and grant permission
                  when prompted.
                </p>
              )}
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
                  className="w-full max-w-lg h-80 object-cover rounded-xl border-4 border-dashed border-gray-400 shadow bg-black"
                />

                {/* Countdown Overlay */}
                {captureCountdown && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-40 h-40 bg-white bg-opacity-70 rounded-full flex items-center justify-center">
                      <div className="text-black text-7xl font-bold">
                        {captureCountdown}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Camera Ready checkbox style */}
              <div className="mb-4 flex items-center justify-center gap-2 text-gray-800">
                <span
                  className={`inline-block w-4 h-4 border ${
                    isCameraReady ? "bg-black" : "bg-white"
                  } border-black rounded-sm`}
                ></span>
                <span className="text-sm font-medium">Camera Ready</span>
              </div>

              <div className="space-y-3">
                <div className="space-x-4">
                  <button
                    onClick={captureWithCountdown}
                    disabled={!isCameraReady || captureCountdown !== null}
                    className="bg-black text-white px-8 py-3 rounded-lg hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 shadow"
                  >
                    <span className="flex items-center gap-2">
                      <span>📸</span>
                      {captureCountdown
                        ? `Capturing in ${captureCountdown}...`
                        : "Capture in (3sec)"}
                    </span>
                  </button>
                  <button
                    onClick={captureImage}
                    disabled={!isCameraReady || captureCountdown !== null}
                    className="bg-white text-black px-6 py-3 rounded-lg hover:bg-gray-100 border border-black disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 shadow"
                  >
                    <span className="flex items-center gap-2">
                      <span>⚡</span>
                      Quick Capture
                    </span>
                  </button>
                </div>
                <button
                  onClick={stopCamera}
                  className="bg-gray-800 text-white px-6 py-2 rounded-lg hover:bg-black transition-all duration-150 shadow"
                >
                  <span className="flex items-center gap-2">
                    <span>✖</span>
                    Stop Camera
                  </span>
                </button>
              </div>
            </div>
          )}

          {hasImage && !isProcessing && (
            <div className="text-center">
              <div className="mb-6">
                <div className="relative inline-block">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Captured preview"
                      className="max-w-lg h-80 object-cover rounded-xl border-4 border-gray-900 mx-auto shadow bg-gray-50"
                    />
                  ) : (
                    <div className="w-full max-w-lg h-80 rounded-xl border-4 border-gray-300 mx-auto shadow-inner bg-gray-100 flex items-center justify-center text-gray-500">
                      Preview unavailable
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-6">
                <p className="text-lg font-semibold text-gray-900 mb-2">
                  Great! Image captured successfully
                </p>
                <p className="text-sm text-gray-600">
                  Review the image above and proceed with{" "}
                  {mode === "enroll" ? "enrollment" : "verification"}
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-x-4">
                  <button
                    onClick={processImage}
                    className="bg-black text-white px-8 py-3 rounded-lg hover:bg-gray-900 transition-all duration-150 shadow"
                  >
                    <span className="flex items-center gap-2">
                      <span>⬆</span>
                      {mode === "enroll"
                        ? "Upload for Review"
                        : "Start Verification"}
                    </span>
                  </button>
                  <button
                    onClick={reset}
                    className="bg-white text-black px-6 py-3 rounded-lg hover:bg-gray-100 border border-black transition-all duration-150 shadow"
                  >
                    <span className="flex items-center gap-2">
                      <span>📷</span>
                      Retake Photo
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="text-center py-12">
              <div className="mb-6">
                <div className="relative inline-block">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Processing preview"
                      className="max-w-lg h-80 object-cover rounded-xl border-4 border-blue-400 mx-auto shadow-xl bg-gray-50 opacity-70"
                    />
                  ) : (
                    <div className="w-full max-w-lg h-80 rounded-xl border-4 border-blue-200 mx-auto shadow-inner bg-gray-100 opacity-70"></div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 rounded-xl">
                    <div className="text-center text-white">
                      <div className="relative mb-4">
                        <div className="animate-spin rounded-full h-16 w-16 border-4 border-white border-t-transparent mx-auto"></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl">🔬</span>
                        </div>
                      </div>
                      <h3 className="text-xl font-semibold mb-2">
                        Processing{" "}
                        {mode === "enroll" ? "Enrollment" : "Verification"}
                      </h3>
                      <p className="text-sm opacity-90">
                        Analyzing retina scan... This may take a few moments.
                      </p>
                      <div className="mt-4">
                        <div className="flex justify-center space-x-1">
                          <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                          <div
                            className="w-2 h-2 bg-white rounded-full animate-bounce"
                            style={{ animationDelay: "0.1s" }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-white rounded-full animate-bounce"
                            style={{ animationDelay: "0.2s" }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {results && (
          <div className="mt-8">
            <div
              className={`p-6 rounded-xl shadow-lg transition-all duration-300 ${
                results.success
                  ? "bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200"
                  : "bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-200"
              }`}
            >
              <div className="flex items-start">
                <div
                  className={`text-3xl mr-4 ${
                    results.success ? "animate-bounce" : "animate-pulse"
                  }`}
                >
                  {results.success ? "🎉" : "⚠️"}
                </div>
                <div className="flex-1">
                  <div className="flex items-center mb-3">
                    <div className={`text-2xl mr-2`}>
                      {results.success ? "✅" : "❌"}
                    </div>
                    <h4
                      className={`text-xl font-bold ${
                        results.success ? "text-green-800" : "text-red-800"
                      }`}
                    >
                      {results.success ? "Success!" : "Process Failed"}
                    </h4>
                  </div>
                  <p
                    className={`text-lg font-medium mb-4 ${
                      results.success ? "text-green-700" : "text-red-700"
                    }`}
                  >
                    {results.message}
                  </p>

                  {/* Quality and Confidence Metrics */}
                  {results.data && (
                    <div className="bg-white bg-opacity-50 rounded-lg p-4 mb-4">
                      <h5 className="text-sm font-semibold text-gray-700 mb-3">
                        📊 Scan Metrics
                      </h5>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {results.data.quality !== undefined && (
                          <div className="text-center">
                            <div className="text-2xl font-bold">
                              <span
                                className={getQualityColor(
                                  results.data.quality
                                )}
                              >
                                {Math.round(results.data.quality * 100)}%
                              </span>
                            </div>
                            <div className="text-xs text-gray-600 font-medium">
                              Image Quality
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                              <div
                                className={`h-2 rounded-full ${
                                  results.data.quality >= 0.8
                                    ? "bg-green-500"
                                    : results.data.quality >= 0.6
                                    ? "bg-yellow-500"
                                    : "bg-red-500"
                                }`}
                                style={{
                                  width: `${Math.round(
                                    results.data.quality * 100
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        )}
                        {results.data.confidence !== undefined && (
                          <div className="text-center">
                            <div className="text-2xl font-bold">
                              <span
                                className={getConfidenceColor(
                                  results.data.confidence
                                )}
                              >
                                {Math.round(results.data.confidence * 100)}%
                              </span>
                            </div>
                            <div className="text-xs text-gray-600 font-medium">
                              Confidence
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                              <div
                                className={`h-2 rounded-full ${
                                  results.data.confidence >= 0.9
                                    ? "bg-green-500"
                                    : results.data.confidence >= 0.7
                                    ? "bg-yellow-500"
                                    : "bg-red-500"
                                }`}
                                style={{
                                  width: `${Math.round(
                                    results.data.confidence * 100
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        )}
                        {results.data.similarity !== undefined && (
                          <div className="text-center">
                            <div className="text-2xl font-bold">
                              <span className="text-blue-600">
                                {Math.round(results.data.similarity * 100)}%
                              </span>
                            </div>
                            <div className="text-xs text-gray-600 font-medium">
                              Similarity
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                              <div
                                className="h-2 rounded-full bg-blue-500"
                                style={{
                                  width: `${Math.round(
                                    results.data.similarity * 100
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Error Details */}
                  {results.errors && results.errors.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-red-600">Issues found:</p>
                      <ul className="text-xs text-red-600 ml-4">
                        {results.errors.map((error, index) => (
                          <li key={index}>• {error}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action buttons after processing */}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {!results.success && (
                <>
                  <button
                    onClick={reset}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex items-center gap-2"
                  >
                    <span>🔄</span>
                    Try Again
                  </button>
                  <button
                    onClick={() => window.location.reload()}
                    className="bg-gradient-to-r from-gray-600 to-gray-700 text-white px-6 py-3 rounded-lg hover:from-gray-700 hover:to-gray-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex items-center gap-2"
                  >
                    <span>🔄</span>
                    Restart Scanner
                  </button>
                </>
              )}
              {results.success && (
                <>
                  <button
                    onClick={reset}
                    className="bg-gradient-to-r from-green-600 to-green-700 text-white px-6 py-3 rounded-lg hover:from-green-700 hover:to-green-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex items-center gap-2"
                  >
                    <span>📷</span>
                    Scan Another
                  </button>
                  <button
                    onClick={() => window.history.back()}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex items-center gap-2"
                  >
                    <span>←</span>
                    Continue
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="mt-8 bg-gray-50 rounded-xl p-6 border border-gray-200">
          <div className="flex items-center mb-4">
            <span className="text-2xl mr-3">💡</span>
            <h5 className="font-bold text-lg text-gray-900">
              Tips for Best Results
            </h5>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center">
                <span className="text-lg mr-3">💡</span>
                <span className="text-sm text-gray-800 font-medium">
                  Ensure bright, even lighting
                </span>
              </div>
              <div className="flex items-center">
                <span className="text-lg mr-3">👁️</span>
                <span className="text-sm text-gray-800 font-medium">
                  Position your eye 6–12 inches from camera
                </span>
              </div>
              <div className="flex items-center">
                <span className="text-lg mr-3">🎯</span>
                <span className="text-sm text-gray-800 font-medium">
                  Look directly at the camera lens
                </span>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center">
                <span className="text-lg mr-3">🔒</span>
                <span className="text-sm text-gray-800 font-medium">
                  Hold steady during capture
                </span>
              </div>
              <div className="flex items-center">
                <span className="text-lg mr-3">🕶️</span>
                <span className="text-sm text-gray-800 font-medium">
                  Remove glasses if possible
                </span>
              </div>
              <div className="flex items-center">
                <span className="text-lg mr-3">✨</span>
                <span className="text-sm text-gray-800 font-medium">
                  Keep your eye wide open
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RetinaScanner;
