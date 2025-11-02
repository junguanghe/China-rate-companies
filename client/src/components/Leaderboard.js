import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Leaderboard.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Leaderboard() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchLeaderboard();
    const interval = setInterval(fetchLeaderboard, 5000); // 每5秒更新一次
    return () => clearInterval(interval);
  }, []);

  const fetchLeaderboard = async () => {
    try {
      setError('');
      const response = await axios.get(`${API_BASE_URL}/leaderboard?limit=50`);
      setCompanies(response.data);
    } catch (err) {
      console.error('获取排行榜失败:', err);
      setError('获取排行榜失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getRankClass = (rank) => {
    if (rank === 1) return 'rank-1';
    if (rank === 2) return 'rank-2';
    if (rank === 3) return 'rank-3';
    return '';
  };

  if (loading) {
    return (
      <div className="leaderboard-container loading">
        <div className="spinner"></div>
        <p>加载中...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="leaderboard-container">
        <p className="error">{error}</p>
        <button onClick={fetchLeaderboard} className="retry-btn">重试</button>
      </div>
    );
  }

  return (
    <div className="leaderboard-container">
      <div className="leaderboard-header">
        <h2>🏆 排行榜</h2>
        <p className="subtitle">实时更新 • 基于 Elo 评分系统</p>
      </div>

      {companies.length === 0 ? (
        <div className="empty-state">
          <p>暂无数据</p>
        </div>
      ) : (
        <div className="leaderboard-list">
          {companies.map((company, index) => {
            const rank = index + 1;
            const winRate = company.votes > 0 
              ? ((company.wins / company.votes) * 100).toFixed(1)
              : '0.0';

            return (
              <div key={company.id} className={`leaderboard-item ${getRankClass(rank)}`}>
                <div className="rank">{getRankIcon(rank)}</div>
                <div className="company-details">
                  <h3 className="company-name">{company.name}</h3>
                  {company.description && (
                    <p className="company-description">{company.description}</p>
                  )}
                </div>
                <div className="company-metrics">
                  <div className="metric">
                    <span className="metric-label">Elo 评分</span>
                    <span className="metric-value elo">{company.elo_rating}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">总票数</span>
                    <span className="metric-value">{company.votes}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">胜率</span>
                    <span className="metric-value">{winRate}%</span>
                  </div>
                  <div className="metric-small">
                    <span>胜: {company.wins}</span>
                    <span>负: {company.losses}</span>
                    <span>平: {company.draws || 0}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button 
        className="refresh-btn"
        onClick={fetchLeaderboard}
        disabled={loading}
      >
        🔄 刷新排行榜
      </button>
    </div>
  );
}

export default Leaderboard;

