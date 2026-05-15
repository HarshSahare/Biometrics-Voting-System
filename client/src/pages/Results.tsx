import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { votingAPI } from "../services/api";

interface CandidateResult {
  candidateId: string;
  name: string;
  party: string;
  votes: number;
}

interface ElectionStatistics {
  totalVotes: number;
  totalEligibleVoters: number;
  voterTurnout: number;
  positions: number;
}

interface ElectionResults {
  results: Record<string, CandidateResult[]>;
  statistics: ElectionStatistics;
  lastUpdated: string;
}

const Results: React.FC = () => {
  const navigate = useNavigate();
  const [results, setResults] = useState<ElectionResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchResults = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await votingAPI.getResults();
      setResults(response.data.data);
    } catch (error: any) {
      setError(
        error.response?.data?.message || "Failed to load election results"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await fetchResults();
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, []);

  const getVotePercentage = (votes: number, totalVotes: number) => {
    if (totalVotes === 0) return 0;
    return Math.round((votes / totalVotes) * 100 * 100) / 100;
  };

  const getPositionTotalVotes = (candidates: CandidateResult[]) => {
    return candidates.reduce((total, candidate) => total + candidate.votes, 0);
  };

  const getWinner = (candidates: CandidateResult[]) => {
    return candidates.reduce((winner, candidate) =>
      candidate.votes > winner.votes ? candidate : winner
    );
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Loading election results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-container">
        <div className="bg-red-50 border border-red-200 rounded-md p-6">
          <h2 className="text-xl font-semibold text-red-800 mb-4">
            ❌ Error Loading Results
          </h2>
          <p className="text-red-700 mb-4">{error}</p>
          <button
            onClick={fetchResults}
            className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!results) {
    return (
      <div className="dashboard-container">
        <div className="bg-gray-50 border border-gray-200 rounded-md p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            No Results Available
          </h2>
          <p className="text-gray-700">
            Election results are not yet available.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-extrabold text-black mb-2">
            Election Overview
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed mb-6">
            Up to date election overview
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="bg-black text-white px-6 py-3 rounded-xl font-semibold hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 shadow"
            >
              {refreshing ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
                  Refreshing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span>🔄</span>
                  Refresh Results
                </span>
              )}
            </button>

            <div className="bg-white rounded-xl px-4 py-2 shadow border border-gray-200">
              <p className="text-sm font-medium text-gray-700">
                Last updated:{" "}
                <span className="text-gray-900">
                  {new Date(results.lastUpdated).toLocaleString()}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Election Statistics */}

        {/* Results by Position */}
        <div className="space-y-8">
          {Object.entries(results.results).map(([position, candidates]) => {
            const positionTotalVotes = getPositionTotalVotes(candidates);
            const winner = getWinner(candidates);

            return (
              <div
                key={position}
                className="bg-white rounded-lg shadow p-6 border border-gray-200"
              >
                <div className="flex justify-between items-center mb-6 ">
                  <h2 className="text-2xl font-semibold text-gray-900">
                    {position}
                  </h2>
                  <div className="text-right">
                    <div className="text-lg font-semibold text-gray-700">
                      {positionTotalVotes} vote
                    </div>
                    <div className="text-sm text-gray-500">
                      Total Number of vote
                    </div>
                  </div>
                </div>

                {/* Winner Banner */}
                {positionTotalVotes > 0 && (
                  <div className="bg-gray-50 border-l-4 border-gray-900 p-4 mb-6">
                    <div className="flex items-center">
                      <div className="text-gray-900 mr-3">🏅</div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Current Leader
                        </h3>
                        <p className="text-gray-700">
                          {winner.name} ({winner.party}) - {winner.votes} votes
                          ({getVotePercentage(winner.votes, positionTotalVotes)}
                          %)
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Candidates List */}
                <div className="space-y-4">
                  {candidates
                    .sort((a, b) => b.votes - a.votes)
                    .map((candidate, index) => {
                      const percentage = getVotePercentage(
                        candidate.votes,
                        positionTotalVotes
                      );
                      const isWinner =
                        candidate.candidateId === winner.candidateId &&
                        positionTotalVotes > 0;

                      return (
                        <div
                          key={candidate.candidateId}
                          className={`border rounded-lg p-4 bg-[#EAEAEA]`}
                        >
                          <div className="flex justify-between items-center mb-2 ">
                            <div className="flex items-center">
                              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-black text-white text-sm font-semibold mr-3">
                                {index + 1}
                              </span>
                              <div>
                                <h3 className="text-lg font-semibold text-gray-900">
                                  {candidate.name}
                                </h3>
                                <p className="text-sm text-gray-700">
                                  {candidate.party}
                                </p>
                              </div>
                              {isWinner && (
                                <span className="ml-3 text-gray-900">🏅</span>
                              )}
                            </div>
                            <div className="text-right">
                              <div className="text-xl font-bold text-gray-900">
                                {candidate.votes}
                              </div>
                              <div className="text-sm text-gray-500">
                                {percentage}%
                              </div>
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="w-full bg-gray-300 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full bg-black`}
                              style={{ width: `${percentage}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {positionTotalVotes === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <p>No votes cast for this position yet.</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-3xl shadow p-8 mb-12 border border-gray-200">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Election Overview
            </h2>
            <p className="text-gray-600">
              Key statistics and participation metrics
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-2xl p-6 bg-gray-900 text-white shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="text-3xl">🗳️</div>
                <div className="text-right">
                  <div className="text-3xl font-bold">
                    {results.statistics.totalVotes.toLocaleString()}
                  </div>
                  <div className="text-gray-200 text-sm font-medium">
                    Total Votes Cast
                  </div>
                </div>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2">
                <div
                  className="bg-white h-2 rounded-full transition-all duration-1000"
                  style={{
                    width: `${Math.min(
                      100,
                      (results.statistics.totalVotes /
                        results.statistics.totalEligibleVoters) *
                        100
                    )}%`,
                  }}
                ></div>
              </div>
            </div>

            <div className="rounded-2xl p-6 bg-gray-100 text-gray-900 shadow border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="text-3xl">👥</div>
                <div className="text-right">
                  <div className="text-3xl font-bold">
                    {results.statistics.totalEligibleVoters.toLocaleString()}
                  </div>
                  <div className="text-gray-600 text-sm font-medium">
                    Eligible Voters
                  </div>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-gray-900 h-2 rounded-full w-full"></div>
              </div>
            </div>

            <div className="rounded-2xl p-6 bg-gray-100 text-gray-900 shadow border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="text-3xl">📈</div>
                <div className="text-right">
                  <div className="text-3xl font-bold">
                    {results.statistics.voterTurnout}%
                  </div>
                  <div className="text-gray-600 text-sm font-medium">
                    Voter Turnout
                  </div>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-gray-900 h-2 rounded-full transition-all duration-1000"
                  style={{ width: `${results.statistics.voterTurnout}%` }}
                ></div>
              </div>
            </div>

            <div className="rounded-2xl p-6 bg-gray-100 text-gray-900 shadow border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="text-3xl">🎖️</div>
                <div className="text-right">
                  <div className="text-3xl font-bold">
                    {results.statistics.positions}
                  </div>
                  <div className="text-gray-600 text-sm font-medium">
                    Positions
                  </div>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-gray-900 h-2 rounded-full w-full"></div>
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-8 bg-gray-100 border border-gray-200 rounded-md p-4">
          <h3 className="text-sm font-medium text-gray-900 mb-2">
            Important Notice
          </h3>
          <p className="text-sm text-gray-700">
            These are preliminary results and may change as more votes are
            counted. Official results will be certified by election officials
            after the voting period ends.
          </p>
        </div>

        {/* Navigation */}
        <div className="mt-8 text-center">
          <button
            onClick={() => navigate("/dashboard")}
            className="bg-black text-white px-6 py-2 rounded-md hover:bg-gray-900"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

export default Results;
