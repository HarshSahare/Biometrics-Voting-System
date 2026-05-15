import React, { useState, useEffect } from "react";
import { adminAPI } from "../services/api";

interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  isEligibleToVote: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  hasVoted: boolean;
  registeredAt: string;
  biometricSubmission?: {
    _id: string;
    status: "pending" | "approved" | "rejected";
    fileName: string;
    submittedAt: string;
  };
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [pendingUsers, setPendingUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "pending">("pending");
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 50,
    total: 0,
    pages: 0,
  });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedBiometricImage, setSelectedBiometricImage] = useState<{
    url: string;
    user: User;
  } | null>(null);
  const [imageLoadError, setImageLoadError] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [activeTab, pagination.page]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      if (activeTab === "pending") {
        const response = await adminAPI.getUsersPendingApproval();

        if (response.data.success) {
          const users = response.data.data.users;
          setPendingUsers(users);
        }
      } else {
        const response = await adminAPI.getAllUsers(
          pagination.page,
          pagination.limit
        );
        if (response.data.success) {
          setUsers(response.data.data.users);
          setPagination(response.data.data.pagination);
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  const handleApproveUser = async (userId: string, userName: string) => {
    const reason = prompt(
      `Approve ${userName} for voting?\n\nOptional reason:`
    );
    if (reason === null) return; // User cancelled

    try {
      setActionLoading(userId);
      await adminAPI.approveUserForVoting(userId, reason);

      // Refresh data
      fetchData();
      alert(`${userName} has been approved for voting!`);
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to approve user");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRevokeVoting = async (userId: string, userName: string) => {
    const reason = prompt(
      `Revoke voting eligibility for ${userName}?\n\nReason (required):`
    );
    if (!reason || reason.trim() === "") {
      alert("Reason is required for revoking voting eligibility");
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to revoke voting eligibility for ${userName}?`
      )
    ) {
      return;
    }

    try {
      setActionLoading(userId);
      await adminAPI.revokeVotingEligibility(userId, reason);

      // Refresh data
      fetchData();
      alert(`Voting eligibility has been revoked for ${userName}`);
    } catch (err: any) {
      alert(
        err.response?.data?.message || "Failed to revoke voting eligibility"
      );
    } finally {
      setActionLoading(null);
    }
  };

  // Biometric moderation actions
  const handleApproveBiometric = async (submissionId: string, user: User) => {
    try {
      setActionLoading(user._id);
      await adminAPI.approveBiometricSubmission(submissionId);
      fetchData();
      alert(`Biometric approved for ${user.firstName} ${user.lastName}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to approve biometric');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectBiometric = async (submissionId: string, user: User) => {
    const reason = prompt(`Reject biometric for ${user.firstName} ${user.lastName}?\n\nReason (required):`);
    if (!reason || reason.trim() === '') {
      alert('Reason is required to reject biometric');
      return;
    }
    try {
      setActionLoading(user._id);
      await adminAPI.rejectBiometricSubmission(submissionId, reason);
      fetchData();
      alert(`Biometric rejected for ${user.firstName} ${user.lastName}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reject biometric');
    } finally {
      setActionLoading(null);
    }
  };

  const openBiometricImage = async (user: User) => {
    if (!user.biometricSubmission) {
      return;
    }
    setImageLoadError(null);
    setImageLoading(true);

    try {
      const response = await adminAPI.getBiometricImage(
        user.biometricSubmission._id
      );

      const imageBlob = response.data;

      if (imageBlob.size === 0) {
        throw new Error("Empty image file received");
      }

      const imageUrl = URL.createObjectURL(imageBlob);

      setSelectedBiometricImage({ url: imageUrl, user });
    } catch (error: any) {
      console.error("Error loading biometric image:", error);
      console.error("Error response:", error.response);
      setImageLoadError(
        "Failed to load biometric image: " +
          (error.response?.data?.message || error.message)
      );
    } finally {
      setImageLoading(false);
    }
  };

  const closeBiometricImage = () => {
    if (
      selectedBiometricImage &&
      selectedBiometricImage.url.startsWith("blob:")
    ) {
      URL.revokeObjectURL(selectedBiometricImage.url);
    }
    setSelectedBiometricImage(null);
    setImageLoadError(null);
    setImageLoading(false);
  };

  const getStatusBadge = (user: User) => {
    if (!user.emailVerified || !user.phoneVerified) {
      return (
        <span className="px-2 py-1 text-xs bg-red-100 text-red-800 rounded-full">
          Unverified
        </span>
      );
    }
    if (!user.isEligibleToVote) {
      return (
        <span className="px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
          Pending Approval
        </span>
      );
    }
    if (user.hasVoted) {
      return (
        <span className="px-2 py-1 text-xs bg-green-100 text-green-800 rounded-full">
          Voted
        </span>
      );
    }
    return (
      <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
        Eligible
      </span>
    );
  };

  if (loading) {
    return (
      <div className="admin-users bg-gray-50 min-h-screen">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-users bg-gray-50 min-h-screen">
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-red-800 text-lg font-semibold mb-2">
              Error Loading Users
            </h2>
            <p className="text-red-600">{error}</p>
            <button
              onClick={fetchData}
              className="mt-4 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentUsers = activeTab === "pending" ? pendingUsers : users;

  return (
    <div className="admin-users bg-gray-50 min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            User Management
          </h1>
          <p className="text-gray-600">
            Manage user accounts and voting eligibility
          </p>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-md mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6">
              <button
                onClick={() => setActiveTab("pending")}
                className={`py-4 px-2 border-b-2 font-medium text-sm ${
                  activeTab === "pending"
                    ? "border-orange-500 text-orange-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                Pending Approval ({pendingUsers.length})
              </button>
              <button
                onClick={() => setActiveTab("all")}
                className={`py-4 px-2 border-b-2 font-medium text-sm ${
                  activeTab === "all"
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                All Users
              </button>
            </nav>
          </div>

          {/* Users Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    User & Biometric
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Registration Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-8 text-center text-gray-500"
                    >
                      {activeTab === "pending"
                        ? "No users pending approval"
                        : "No users found"}
                    </td>
                  </tr>
                ) : (
                  currentUsers.map((user) => (
                    <tr key={user._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            {user.biometricSubmission ? (
                              <button
                                onClick={() => openBiometricImage(user)}
                                className="h-10 w-10 bg-gradient-to-br from-purple-100 to-blue-100 rounded-full border-2 border-dashed border-purple-300 hover:border-purple-500 transition-colors flex items-center justify-center group"
                                title={`Biometric ${user.biometricSubmission.status}. Click to view`}
                              >
                                <span className="text-purple-600 text-xl group-hover:scale-110 transition-transform">
                                  👁️
                                </span>
                              </button>
                            ) : (
                              <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-600 font-medium">
                                  {user.firstName.charAt(0)}
                                  {user.lastName.charAt(0)}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="ml-4">
                            <div className="flex items-center space-x-2">
                              <div className="text-sm font-medium text-gray-900">
                                {user.firstName} {user.lastName}
                              </div>
                              {user.biometricSubmission && (
                                <span
                                  className={`px-2 py-0.5 text-xs rounded-full border ${
                                    user.biometricSubmission.status ===
                                    "approved"
                                      ? "bg-green-50 text-green-700 border-green-200"
                                      : user.biometricSubmission.status ===
                                        "pending"
                                      ? "bg-yellow-50 text-yellow-700 border-yellow-200"
                                      : "bg-red-50 text-red-700 border-red-200"
                                  }`}
                                >
                                  {user.biometricSubmission.status}
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-500">
                              ID: {user._id.slice(-8)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {user.email}
                        </div>
                        <div className="text-sm text-gray-500">
                          {user.phone}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col space-y-1">
                          {getStatusBadge(user)}
                          <div className="text-xs text-gray-500">
                            {user.emailVerified ? "✓ Email" : "✗ Email"} |{" "}
                            {user.phoneVerified ? "✓ Phone" : "✗ Phone"}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(user.registeredAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          {user.emailVerified &&
                            user.phoneVerified &&
                            !user.isEligibleToVote && (
                              <button
                                onClick={() =>
                                  handleApproveUser(
                                    user._id,
                                    `${user.firstName} ${user.lastName}`
                                  )
                                }
                                disabled={
                                  actionLoading === user._id ||
                                  !user.biometricSubmission ||
                                  user.biometricSubmission.status !== "approved"
                                }
                                className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700 disabled:opacity-50"
                                title={
                                  !user.biometricSubmission ||
                                  user.biometricSubmission.status !== "approved"
                                    ? "User must have approved biometric submission"
                                    : ""
                                }
                              >
                                {actionLoading === user._id
                                  ? "Approving..."
                                  : "Approve"}
                              </button>
                            )}
                          {user.biometricSubmission && (
                            <button
                              onClick={() => openBiometricImage(user)}
                              className="bg-indigo-600 text-white px-3 py-1 rounded text-xs hover:bg-indigo-700"
                              title="View biometric image"
                            >
                              View Biometric
                            </button>
                          )}
                          {user.isEligibleToVote && !user.hasVoted && (
                            <button
                              onClick={() =>
                                handleRevokeVoting(
                                  user._id,
                                  `${user.firstName} ${user.lastName}`
                                )
                              }
                              disabled={actionLoading === user._id}
                              className="bg-red-600 text-white px-3 py-1 rounded text-xs hover:bg-red-700 disabled:opacity-50"
                            >
                              {actionLoading === user._id
                                ? "Revoking..."
                                : "Revoke"}
                            </button>
                          )}
                          {user.hasVoted && (
                            <span className="text-green-600 text-xs font-medium">
                              Voted
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination for All Users tab */}
          {activeTab === "all" && pagination.pages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() =>
                    setPagination((prev) => ({
                      ...prev,
                      page: Math.max(1, prev.page - 1),
                    }))
                  }
                  disabled={pagination.page <= 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() =>
                    setPagination((prev) => ({
                      ...prev,
                      page: Math.min(prev.pages, prev.page + 1),
                    }))
                  }
                  disabled={pagination.page >= pagination.pages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing{" "}
                    <span className="font-medium">
                      {(pagination.page - 1) * pagination.limit + 1}
                    </span>{" "}
                    to{" "}
                    <span className="font-medium">
                      {Math.min(
                        pagination.page * pagination.limit,
                        pagination.total
                      )}
                    </span>{" "}
                    of <span className="font-medium">{pagination.total}</span>{" "}
                    results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                    <button
                      onClick={() =>
                        setPagination((prev) => ({
                          ...prev,
                          page: Math.max(1, prev.page - 1),
                        }))
                      }
                      disabled={pagination.page <= 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                      Page {pagination.page} of {pagination.pages}
                    </span>
                    <button
                      onClick={() =>
                        setPagination((prev) => ({
                          ...prev,
                          page: Math.min(prev.pages, prev.page + 1),
                        }))
                      }
                      disabled={pagination.page >= pagination.pages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Stats Summary */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Quick Stats
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {pendingUsers.length}
              </div>
              <div className="text-sm text-gray-600">Pending Approval</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {pagination.total}
              </div>
              <div className="text-sm text-gray-600">Total Users</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {users.filter((u) => u.isEligibleToVote).length}
              </div>
              <div className="text-sm text-gray-600">Eligible Voters</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {users.filter((u) => u.hasVoted).length}
              </div>
              <div className="text-sm text-gray-600">Voted</div>
            </div>
          </div>
        </div>
      </div>

      {/* Biometric Image Modal */}
      {(selectedBiometricImage || imageLoading || imageLoadError) && (
        <div
          className="fixed inset-0 z-50 bg-black bg-opacity-75 flex items-center justify-center"
          onClick={closeBiometricImage}
        >
          <div
            className="relative max-w-4xl max-h-screen bg-white rounded-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-gray-50 border-b">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {selectedBiometricImage ? (
                    `Biometric Image - ${selectedBiometricImage.user.firstName} ${selectedBiometricImage.user.lastName}`
                  ) : (
                    "Loading Biometric Image..."
                  )}
                </h3>
                <p className="text-sm text-gray-600">
                  {selectedBiometricImage?.user.biometricSubmission ? (
                    `Submitted: ${new Date(
                      selectedBiometricImage.user.biometricSubmission.submittedAt
                    ).toLocaleString()}`
                  ) : (
                    "Loading..."
                  )}
                </p>
              </div>
              <button
                onClick={closeBiometricImage}
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                ×
              </button>
            </div>

            {/* Image Container */}
            <div className="p-4">
              {imageLoading ? (
                <div className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg bg-gray-100 flex items-center justify-center" style={{ height: '300px' }}>
                  <div className="text-center text-gray-600">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-sm">Loading biometric image...</p>
                  </div>
                </div>
              ) : imageLoadError ? (
                <div className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg bg-gray-100 flex items-center justify-center" style={{ height: '300px' }}>
                  <div className="text-center text-gray-600">
                    <div className="text-4xl mb-4">⚠️</div>
                    <p className="text-sm">{imageLoadError}</p>
                  </div>
                </div>
              ) : selectedBiometricImage ? (
                <img
                  src={selectedBiometricImage.url}
                  alt="Biometric scan"
                  className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg"
                  style={{ 
                    maxHeight: '500px',
                    imageRendering: '-webkit-optimize-contrast',
                    backfaceVisibility: 'hidden',
                    transform: 'translateZ(0)'
                  }}
                  onError={() => {
                    console.error('Failed to load biometric image');
                    setImageLoadError('Image failed to load. The file may be corrupted or in an unsupported format.');
                  }}
                  onLoad={() => {
                    setImageLoadError(null);
                  }}
                />
              ) : null}
            </div>

            {/* Actions */}
            <div className="flex justify-center space-x-4 p-4 bg-gray-50 border-t">
              {selectedBiometricImage && selectedBiometricImage.user.biometricSubmission ? (
                <>
                  {selectedBiometricImage.user.biometricSubmission.status === 'pending' && (
                    <>
                      <button
                        onClick={() => {
                          handleApproveBiometric(
                            selectedBiometricImage.user.biometricSubmission!._id,
                            selectedBiometricImage.user
                          );
                          closeBiometricImage();
                        }}
                        disabled={actionLoading === selectedBiometricImage.user._id}
                        className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50"
                      >
                        {actionLoading === selectedBiometricImage.user._id
                          ? "Approving..."
                          : "✅ Approve Biometric"}
                      </button>
                      <button
                        onClick={() => {
                          handleRejectBiometric(
                            selectedBiometricImage.user.biometricSubmission!._id,
                            selectedBiometricImage.user
                          );
                          closeBiometricImage();
                        }}
                        disabled={actionLoading === selectedBiometricImage.user._id}
                        className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
                      >
                        {actionLoading === selectedBiometricImage.user._id
                          ? "Rejecting..."
                          : "❌ Reject Biometric"}
                      </button>
                    </>
                  )}
                  {selectedBiometricImage.user.biometricSubmission.status === 'approved' && (
                    <div className="px-4 py-2 bg-green-100 text-green-800 rounded font-medium">
                      ✅ Already Approved
                    </div>
                  )}
                  {selectedBiometricImage.user.biometricSubmission.status === 'rejected' && (
                    <div className="px-4 py-2 bg-red-100 text-red-800 rounded font-medium">
                      ❌ Already Rejected
                    </div>
                  )}
                </>
              ) : null}
              <button
                onClick={closeBiometricImage}
                className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
