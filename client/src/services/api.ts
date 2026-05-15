import axios from "axios";

// Create axios instance with base configuration
export const authAPI = axios.create({
  baseURL: "http://localhost:5000/api", // Uses proxy from package.json in development
  timeout: 30000, // Increased timeout for file uploads
  headers: {
    "Content-Type": "application/json",
  },
});

// Set up auth token from localStorage
const token = localStorage.getItem('voting_token');
if (token) {
  authAPI.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

// Function to set auth token
export const setAuthToken = (token: string) => {
  localStorage.setItem('voting_token', token);
  authAPI.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

// Function to clear auth token
export const clearAuthToken = () => {
  localStorage.removeItem('voting_token');
  delete authAPI.defaults.headers.common['Authorization'];
};

// Request interceptor
authAPI.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors globally
authAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only redirect to login for actual authentication errors
    if (error.response?.status === 401) {
      // Check if it's actually an auth error or just missing token
      const errorMessage = error.response?.data?.message || '';
      if (errorMessage.includes('token') || errorMessage.includes('Authentication') || errorMessage.includes('Unauthorized')) {
        localStorage.removeItem("voting_token");
        delete authAPI.defaults.headers.common["Authorization"];
        window.location.href = "/login";
      }
    }
    
    // Log rate limiting and other errors without redirecting
    if (error.response?.status === 429) {
      console.warn('Rate limit exceeded:', error.response.data.message);
    } else if (error.response?.status >= 500) {
      console.error('Server error:', error.response.data.message);
    }
    
    return Promise.reject(error);
  }
);

// Voting API endpoints
export const votingAPI = {
  getCandidates: () => authAPI.get("/voting/candidates"),
  getVotingStatus: () => authAPI.get("/voting/status"),
  castVote: (candidateId: string, position: string, voteVerificationSessionId: string) =>
    authAPI.post("/voting/cast", { candidateId, position, voteVerificationSessionId }),
  getResults: () => authAPI.get("/voting/results"),
  // Additional voting endpoints
  verifyBiometricForVoting: () => authAPI.post("/voting/biometric-verify"),
  getVotingHealth: () => authAPI.get("/voting/health"),
};

// Vote Verification API endpoints
export const voteVerificationAPI = {
  startVerification: () => authAPI.post("/vote-verification/start"),
  verifyEmailOTP: (sessionId: string, otp: string) =>
    authAPI.post("/vote-verification/verify-email", { sessionId, otp }),
  verifySMSOTP: (sessionId: string, otp: string) =>
    authAPI.post("/vote-verification/verify-sms", { sessionId, otp }),
  verifyRetina: (sessionId: string, retinaImageFile?: File) => {
    if (retinaImageFile) {
      const formData = new FormData();
      formData.append('sessionId', sessionId);
      formData.append('retinaImage', retinaImageFile);
      return authAPI.post("/vote-verification/verify-retina", formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    }
    return authAPI.post("/vote-verification/verify-retina", { sessionId });
  },
  getStatus: () => authAPI.get("/vote-verification/status"),
  resendOTPs: (sessionId: string, type: 'email' | 'sms' | 'both') =>
    authAPI.post("/vote-verification/resend", { sessionId, type }),
};

// Auth API endpoints
export const authService = {
  login: (email: string, password: string) =>
    authAPI.post("/auth/login", { email, password }),

  register: (userData: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone: string;
    dateOfBirth: string;
    nationalId: string;
  }) => authAPI.post("/auth/register", userData),

  verifyEmail: (token: string) => authAPI.post("/auth/verify-email", { token }),

  requestPhoneVerification: () =>
    authAPI.post("/auth/request-phone-verification"),

  verifyPhone: (code: string) => authAPI.post("/auth/verify-phone", { code }),

  getProfile: () => authAPI.get("/auth/profile"),
};

// Retina scanner API endpoints
export const retinaAPI = {
  getStatus: () => authAPI.get("/auth/retina/status"),

  // New biometric upload endpoint (replaces enrollRetinaScan)
  uploadBiometric: (imageFile: File) => {
    const formData = new FormData();
    formData.append("biometricImage", imageFile);
    return authAPI.post("/auth/retina/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  // Legacy endpoint (for backward compatibility)
  enrollRetinaScan: (imageFile: File) => {
    const formData = new FormData();
    formData.append("biometricImage", imageFile);
    return authAPI.post("/auth/retina/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  verifyRetinaScan: (imageFile: File) => {
    const formData = new FormData();
    formData.append("retinaImage", imageFile);
    return authAPI.post("/auth/retina/verify", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  removeRetinaScan: () => authAPI.delete("/auth/retina/remove"),

  getStats: () => authAPI.get("/auth/retina/stats"),
};

// Admin API endpoints
export const adminAPI = {
  // Dashboard and Analytics
  getDashboardStats: () => authAPI.get("/admin/dashboard/stats"),
  getAuditLogs: (page?: number, limit?: number) => 
    authAPI.get(`/admin/audit-logs?page=${page || 1}&limit=${limit || 50}`),
  
  // User Management
  getAllUsers: (page?: number, limit?: number) => 
    authAPI.get(`/admin/users?page=${page || 1}&limit=${limit || 50}`),
  getUsersPendingApproval: () => authAPI.get("/admin/users/pending-approval"),
  approveUserForVoting: (userId: string, reason?: string) => 
    authAPI.patch(`/admin/users/${userId}/approve-voting`, { reason }),
  revokeVotingEligibility: (userId: string, reason: string) => 
    authAPI.patch(`/admin/users/${userId}/revoke-voting`, { reason }),
  
  // Party Management
  getAllParties: () => authAPI.get("/admin/parties"),
  createParty: (partyData: {
    name: string;
    abbreviation: string;
    description: string;
    color?: string;
    logoUrl?: string;
  }) => authAPI.post("/admin/parties", partyData),
  updateParty: (partyId: string, partyData: Partial<{
    name: string;
    abbreviation: string;
    description: string;
    color: string;
    logoUrl: string;
    isActive: boolean;
  }>) => authAPI.patch(`/admin/parties/${partyId}`, partyData),
  
  // Position Management
  getAllPositions: () => authAPI.get("/admin/positions"),
  createPosition: (positionData: {
    title: string;
    description: string;
    level?: string;
    category?: string;
    maxCandidates?: number;
    votingOrder?: number;
  }) => authAPI.post("/admin/positions", positionData),
  updatePosition: (positionId: string, positionData: Partial<{
    title: string;
    description: string;
    level: string;
    category: string;
    maxCandidates: number;
    votingOrder: number;
    isActive: boolean;
  }>) => authAPI.patch(`/admin/positions/${positionId}`, positionData),
  
  // Candidate Management
  createCandidate: (candidateData: {
    name: string;
    party: string;
    position: string;
    description: string;
    imageUrl?: string;
  }) => authAPI.post("/admin/candidates", candidateData),
  updateCandidate: (candidateId: string, candidateData: Partial<{
    name: string;
    party: string;
    position: string;
    description: string;
    imageUrl: string;
    isActive: boolean;
  }>) => authAPI.patch(`/admin/candidates/${candidateId}`, candidateData),
  deleteCandidate: (candidateId: string, reason: string) => 
    authAPI.delete(`/admin/candidates/${candidateId}`, { data: { reason } }),
  
  // Biometric Submission Management
  getPendingBiometricSubmissions: () => authAPI.get("/admin/biometric/pending"),
  getAllBiometricSubmissions: (status?: string) => {
    const params = status ? `?status=${status}` : '';
    return authAPI.get(`/admin/biometric/submissions${params}`);
  },
  getBiometricSubmissionDetails: (submissionId: string) => 
    authAPI.get(`/admin/biometric/submission/${submissionId}`),
  approveBiometricSubmission: (submissionId: string, comments?: string) => 
    authAPI.post(`/admin/biometric/submission/${submissionId}/approve`, { comments }),
  rejectBiometricSubmission: (submissionId: string, reason: string, comments?: string) => 
    authAPI.post(`/admin/biometric/submission/${submissionId}/reject`, { reason, comments }),
  getBiometricImage: (submissionId: string) => 
    authAPI.get(`/admin/biometric/image/${submissionId}`, { responseType: 'blob' }),
  
  // Health check
  getHealth: () => authAPI.get("/admin/health"),
};
