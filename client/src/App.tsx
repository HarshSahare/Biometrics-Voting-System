import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import VerifyEmail from './pages/VerifyEmail';
import VerifyPhone from './pages/VerifyPhone';
import Vote from './pages/Vote';
import Results from './pages/Results';
import RetinaScanner from './pages/RetinaScanner';
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminParties from './pages/AdminParties';
import AdminPositions from './pages/AdminPositions';
import AdminCandidates from './pages/AdminCandidates';
import AdminAuditLogs from './pages/AdminAuditLogs';

// Protected Route Component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return user ? <>{children}</> : <Navigate to="/login" />;
};

// Public Route Component (redirect to dashboard if logged in)
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return !user ? <>{children}</> : <Navigate to="/dashboard" />;
};

// Admin Route Component (requires admin role)
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (!isAdmin()) {
    return <Navigate to="/dashboard" />;
  }

  return <>{children}</>;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <a href="#main" className="skip-link">Skip to main content</a>
          <Navbar />
          <main className="main-content" id="main" role="main">
            <Routes>
              <Route path="/" element={<Home />} />

              {/* Public routes */}
              <Route path="/login" element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              } />
              <Route path="/register" element={
                <PublicRoute>
                  <Register />
                </PublicRoute>
              } />

              {/* Protected routes */}
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } />
              <Route path="/verify-email" element={
                <ProtectedRoute>
                  <VerifyEmail />
                </ProtectedRoute>
              } />
              <Route path="/verify-phone" element={
                <ProtectedRoute>
                  <VerifyPhone />
                </ProtectedRoute>
              } />
              <Route path="/retina-scanner" element={
                <ProtectedRoute>
                  <RetinaScanner />
                </ProtectedRoute>
              } />
              <Route path="/vote" element={
                <ProtectedRoute>
                  <Vote />
                </ProtectedRoute>
              } />
              <Route path="/results" element={
                <ProtectedRoute>
                  <Results />
                </ProtectedRoute>
              } />

              {/* Admin routes */}
              <Route path="/admin" element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              } />
              <Route path="/admin/dashboard" element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              } />
              <Route path="/admin/users" element={
                <AdminRoute>
                  <AdminUsers />
                </AdminRoute>
              } />
              <Route path="/admin/users/pending" element={
                <AdminRoute>
                  <AdminUsers />
                </AdminRoute>
              } />
              <Route path="/admin/parties" element={
                <AdminRoute>
                  <AdminParties />
                </AdminRoute>
              } />
              <Route path="/admin/positions" element={
                <AdminRoute>
                  <AdminPositions />
                </AdminRoute>
              } />
              <Route path="/admin/candidates" element={
                <AdminRoute>
                  <AdminCandidates />
                </AdminRoute>
              } />
              <Route path="/admin/audit-logs" element={
                <AdminRoute>
                  <AdminAuditLogs />
                </AdminRoute>
              } />

              {/* 404 fallback */}
              <Route path="*" element={<div>Page not found</div>} />
            </Routes>
          </main>

          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
