import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { authAPI, setAuthToken, clearAuthToken } from '../services/api';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string; // 'user', 'admin', 'super_admin'
  verificationStatus: {
    emailVerified: boolean;
    phoneVerified: boolean;
    retinaScanVerified: boolean;
    isFullyVerified: boolean;
    isEligibleToVote: boolean;
    hasVoted: boolean;
  };
  biometricStatus?: {
    hasSubmission: boolean;
    submissionStatus: 'pending' | 'approved' | 'rejected' | null;
    submittedAt: string | null;
    reviewedAt: string | null;
    canSubmit: boolean;
    isApproved: boolean;
    canVote: boolean;
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (userData: any) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAdmin: () => boolean;
  isSuperAdmin: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Define functions first
  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const response = await authAPI.get('/auth/profile');
      
      if (response.data.success) {
        setUser(response.data.data.user);
      } else {
        throw new Error('Failed to refresh user data');
      }
    } catch (error) {
      console.error('Failed to refresh user:', error);
      throw error;
    }
  }, []);

  const login = async (email: string, password: string): Promise<void> => {
    try {
      const response = await authAPI.post('/auth/login', { email, password });
      
      if (response.data.success) {
        const { token: newToken, user: userData } = response.data.data;
        
        // Persist token and set header first
        setToken(newToken);
        setAuthToken(newToken);

        // Prefer a fresh profile fetch to ensure all fields (like role) are present
        try {
          await refreshUser();
        } catch (e) {
          // Fallback to server-provided user if profile refresh fails
          setUser(userData);
        }
      } else {
        throw new Error(response.data.message || 'Login failed');
      }
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Login failed');
    }
  };

  const register = async (userData: any): Promise<void> => {
    try {
      const response = await authAPI.post('/auth/register', userData);
      
      if (!response.data.success) {
        throw new Error(response.data.message || 'Registration failed');
      }
      
      // Registration successful - user still needs to verify email
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Registration failed');
    }
  };

  const logout = (): void => {
    setUser(null);
    setToken(null);
    clearAuthToken();
  };

  const isAdmin = (): boolean => {
    return user?.role === 'admin' || user?.role === 'super_admin';
  };

  const isSuperAdmin = (): boolean => {
    return user?.role === 'super_admin';
  };

  // Initialize auth state from localStorage on app start
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('voting_token');
      
      if (storedToken) {
        setToken(storedToken);
        setAuthToken(storedToken);
        
        try {
          // Validate token by fetching user profile
          await refreshUser();
        } catch (error) {
          console.error('Token validation failed:', error);
          logout();
        }
      }
      
      setLoading(false);
    };

    initAuth();
  }, [refreshUser]);

  const contextValue: AuthContextType = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    refreshUser,
    isAdmin,
    isSuperAdmin
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};
