import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';

interface AuditLog {
  _id: string;
  adminId: {
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  action: string;
  target: {
    type: 'User' | 'Candidate' | 'Party' | 'Position';
    id: string;
    details?: any;
  } | null;
  details: {
    before?: any;
    after?: any;
    reason?: string;
  } | null;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const AdminAuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationData>({ page: 1, limit: 50, total: 0, pages: 0 });

  useEffect(() => {
    fetchLogs();
  }, [pagination.page]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await adminAPI.getAuditLogs(pagination.page, pagination.limit);
      
      if (response.data.success) {
        setLogs(response.data.data.logs);
        setPagination(response.data.data.pagination);
      } else {
        setError('Failed to load audit logs');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  const getActionBadge = (action: string) => {
    const colors = {
      USER_APPROVED_FOR_VOTING: 'bg-green-100 text-green-800',
      VOTING_ELIGIBILITY_REVOKED: 'bg-red-100 text-red-800',
      BIOMETRIC_SUBMISSION_APPROVED: 'bg-green-100 text-green-800',
      BIOMETRIC_SUBMISSION_REJECTED: 'bg-red-100 text-red-800',
      PARTY_CREATED: 'bg-blue-100 text-blue-800',
      PARTY_UPDATED: 'bg-yellow-100 text-yellow-800',
      POSITION_CREATED: 'bg-purple-100 text-purple-800',
      POSITION_UPDATED: 'bg-indigo-100 text-indigo-800',
      CANDIDATE_CREATED: 'bg-cyan-100 text-cyan-800',
      CANDIDATE_UPDATED: 'bg-orange-100 text-orange-800',
      CANDIDATE_DELETED: 'bg-red-100 text-red-800',
    };

    const colorClass = colors[action as keyof typeof colors] || 'bg-gray-100 text-gray-800';
    
    return (
      <span className={`px-2 py-1 text-xs rounded-full ${colorClass}`}>
        {action.replace(/_/g, ' ')}
      </span>
    );
  };

  const formatDetails = (log: AuditLog) => {
    const details = [];
    
    if (log.target?.details) {
      if (log.target.details.userName) {
        details.push(`User: ${log.target.details.userName}`);
      }
      if (log.target.details.userEmail) {
        details.push(`Email: ${log.target.details.userEmail}`);
      }
      if (log.target.details.name) {
        details.push(`Name: ${log.target.details.name}`);
      }
      if (log.target.details.abbreviation) {
        details.push(`Abbr: ${log.target.details.abbreviation}`);
      }
      if (log.target.details.submissionId) {
        details.push(`Submission: ${log.target.details.submissionId}`);
      }
    }
    
    if (log.details?.reason) {
      details.push(`Reason: ${log.details.reason}`);
    }
    
    return details.length > 0 ? details.join(' | ') : 'No additional details';
  };

  if (loading) {
    return (
      <div className="admin-audit-logs bg-gray-50 min-h-screen">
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
      <div className="admin-audit-logs bg-gray-50 min-h-screen">
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-red-800 text-lg font-semibold mb-2">Error Loading Audit Logs</h2>
            <p className="text-red-600">{error}</p>
            <button 
              onClick={fetchLogs} 
              className="mt-4 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-audit-logs bg-gray-50 min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Audit Logs</h1>
          <p className="text-gray-600">Track all administrative actions in the system</p>
        </div>

        {/* Logs Table */}
        <div className="bg-white rounded-lg shadow-md mb-6">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Timestamp
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Admin
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    IP Address
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                      No audit logs found
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    try {
                      return (
                        <tr key={log._id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                            <div className="text-gray-500">{new Date(log.timestamp).toLocaleTimeString()}</div>
                          </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {log.adminId ? `${log.adminId.firstName} ${log.adminId.lastName}` : 'Unknown Admin'}
                        </div>
                        <div className="text-sm text-gray-500">{log.adminId?.email || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="mb-1">{getActionBadge(log.action)}</div>
                        <div className="text-xs text-gray-500">
                          {log.target?.type || 'Unknown'}: {log.target?.id?.slice(-8) || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="max-w-xs truncate">{formatDetails(log)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {log.ipAddress}
                      </td>
                    </tr>
                      );
                    } catch (error) {
                      console.error('Error rendering audit log:', error, log);
                      return (
                        <tr key={log._id || Math.random()} className="hover:bg-gray-50">
                          <td colSpan={5} className="px-6 py-4 text-center text-red-500">
                            Error displaying log entry
                          </td>
                        </tr>
                      );
                    }
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                  disabled={pagination.page <= 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
                  disabled={pagination.page >= pagination.pages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing <span className="font-medium">{(pagination.page - 1) * pagination.limit + 1}</span> to{' '}
                    <span className="font-medium">
                      {Math.min(pagination.page * pagination.limit, pagination.total)}
                    </span>{' '}
                    of <span className="font-medium">{pagination.total}</span> results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                    <button
                      onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                      disabled={pagination.page <= 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                      Page {pagination.page} of {pagination.pages}
                    </span>
                    <button
                      onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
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

        {/* Summary Stats */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Log Summary</h2>
          <div className="text-sm text-gray-600">
            <p>Total audit entries: <span className="font-medium text-gray-900">{pagination.total}</span></p>
            <p>Showing page {pagination.page} of {pagination.pages}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAuditLogs;
