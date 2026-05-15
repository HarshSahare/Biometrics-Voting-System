import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface Candidate {
  _id: string;
  name: string;
  party: string;
  position: string;
  description: string;
  imageUrl?: string;
  isActive: boolean;
  voteCount?: number;
  createdAt: string;
}

interface Party {
  _id: string;
  name: string;
  abbreviation: string;
  color: string;
  isActive: boolean;
}

interface Position {
  _id: string;
  title: string;
  level: string;
  category: string;
  isActive: boolean;
}

const AdminCandidates: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    party: '',
    position: '',
    description: '',
    imageUrl: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch candidates, parties, and positions
      const [candidatesRes, partiesRes, positionsRes] = await Promise.all([
        adminAPI.getAllParties(), // We'll get candidates through votingAPI later
        adminAPI.getAllParties(),
        adminAPI.getAllPositions()
      ]);
      
      if (partiesRes.data.success) {
        setParties(partiesRes.data.data.parties.filter((p: Party) => p.isActive));
      }
      
      if (positionsRes.data.success) {
        setPositions(positionsRes.data.data.positions.filter((p: Position) => p.isActive));
      }
      
      // Mock candidates data for now since we don't have a getAllCandidates endpoint
      // In a real app, you'd fetch this from the server
      setCandidates([]);
      
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.party || !formData.position || !formData.description.trim()) {
      alert('Name, party, position, and description are required');
      return;
    }

    try {
      setFormLoading(true);
      
      if (editingCandidate) {
        await adminAPI.updateCandidate(editingCandidate._id, formData);
        alert('Candidate updated successfully!');
      } else {
        await adminAPI.createCandidate(formData);
        alert('Candidate created successfully!');
      }
      
      fetchData();
      handleCloseForm();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save candidate');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEdit = (candidate: Candidate) => {
    setEditingCandidate(candidate);
    setFormData({
      name: candidate.name,
      party: candidate.party,
      position: candidate.position,
      description: candidate.description,
      imageUrl: candidate.imageUrl || ''
    });
    setShowForm(true);
  };

  const handleToggleActive = async (candidate: Candidate) => {
    if (!window.confirm(`${candidate.isActive ? 'Deactivate' : 'Activate'} ${candidate.name}?`)) {
      return;
    }

    try {
      await adminAPI.updateCandidate(candidate._id, { isActive: !candidate.isActive });
      fetchData();
      alert(`${candidate.name} has been ${candidate.isActive ? 'deactivated' : 'activated'}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update candidate status');
    }
  };

  const handleDelete = async (candidate: Candidate) => {
    const reason = prompt(`Delete ${candidate.name}?\n\nThis is a permanent action. Please provide a reason:`);
    if (!reason || reason.trim() === '') {
      alert('Reason is required for deleting a candidate');
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete ${candidate.name}? This cannot be undone.`)) {
      return;
    }

    try {
      await adminAPI.deleteCandidate(candidate._id, reason);
      fetchData();
      alert(`${candidate.name} has been deleted`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete candidate');
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingCandidate(null);
    setFormData({
      name: '',
      party: '',
      position: '',
      description: '',
      imageUrl: ''
    });
  };

  const getPartyColor = (partyName: string) => {
    const party = parties.find(p => p.name === partyName);
    return party?.color || '#6B7280';
  };

  const getPartyAbbreviation = (partyName: string) => {
    const party = parties.find(p => p.name === partyName);
    return party?.abbreviation || partyName.slice(0, 3).toUpperCase();
  };

  if (loading) {
    return (
      <div className="admin-candidates bg-gray-50 min-h-screen">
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
      <div className="admin-candidates bg-gray-50 min-h-screen">
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-red-800 text-lg font-semibold mb-2">Error Loading Candidates</h2>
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

  return (
    <div className="admin-candidates bg-gray-50 min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Candidate Management</h1>
            <p className="text-gray-600">Manage candidates running for various positions</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Candidate
          </button>
        </div>

        {/* Candidates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {candidates.map((candidate) => (
            <div key={candidate._id} className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    {candidate.imageUrl ? (
                      <img
                        src={candidate.imageUrl}
                        alt={candidate.name}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center">
                        <span className="text-gray-500 font-medium text-lg">
                          {candidate.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </span>
                      </div>
                    )}
                    <div className="ml-3">
                      <h3 className="text-lg font-semibold text-gray-900">{candidate.name}</h3>
                      <p className="text-sm text-gray-500">{candidate.position}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    candidate.isActive 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {candidate.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mb-4">
                  <div 
                    className="inline-flex items-center px-2 py-1 rounded-full text-white text-xs font-medium"
                    style={{ backgroundColor: getPartyColor(candidate.party) }}
                  >
                    {getPartyAbbreviation(candidate.party)} - {candidate.party}
                  </div>
                </div>
                
                <p className="text-gray-600 text-sm mb-4 line-clamp-3">{candidate.description}</p>
                
                {candidate.voteCount !== undefined && (
                  <div className="text-xs text-gray-500 mb-4">
                    <p>Votes received: <span className="font-medium">{candidate.voteCount}</span></p>
                  </div>
                )}

                <div className="flex space-x-2">
                  <button
                    onClick={() => handleEdit(candidate)}
                    className="flex-1 bg-blue-600 text-white px-3 py-2 rounded text-sm hover:bg-blue-700"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleToggleActive(candidate)}
                    className={`flex-1 px-3 py-2 rounded text-sm ${
                      candidate.isActive
                        ? 'bg-yellow-600 text-white hover:bg-yellow-700'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                  >
                    {candidate.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  {isSuperAdmin() && (
                    <button
                      onClick={() => handleDelete(candidate)}
                      className="bg-red-600 text-white px-3 py-2 rounded text-sm hover:bg-red-700"
                      title="Delete (Super Admin Only)"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {candidates.length === 0 && (
          <div className="bg-white rounded-lg shadow-md p-8 text-center">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No candidates yet</h3>
            <p className="text-gray-500 mb-4">Get started by adding your first candidate.</p>
            <button
              onClick={() => setShowForm(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Add First Candidate
            </button>
          </div>
        )}

        {/* Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingCandidate ? 'Edit Candidate' : 'Add New Candidate'}
                </h2>
                <button
                  onClick={handleCloseForm}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Candidate Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter candidate's full name"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Party *
                  </label>
                  <select
                    value={formData.party}
                    onChange={(e) => setFormData({ ...formData, party: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select a party</option>
                    {parties.map(party => (
                      <option key={party._id} value={party.name}>
                        {party.abbreviation} - {party.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Position *
                  </label>
                  <select
                    value={formData.position}
                    onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select a position</option>
                    {positions.map(position => (
                      <option key={position._id} value={position.title}>
                        {position.title} ({position.level})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description *
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={4}
                    placeholder="Describe the candidate's background, qualifications, and platform..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Profile Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="https://example.com/image.jpg"
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseForm}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {formLoading ? 'Saving...' : (editingCandidate ? 'Update Candidate' : 'Add Candidate')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Summary Stats */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Candidate Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{candidates.length}</div>
              <div className="text-sm text-gray-600">Total Candidates</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {candidates.filter(c => c.isActive).length}
              </div>
              <div className="text-sm text-gray-600">Active</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{parties.length}</div>
              <div className="text-sm text-gray-600">Available Parties</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{positions.length}</div>
              <div className="text-sm text-gray-600">Available Positions</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCandidates;
