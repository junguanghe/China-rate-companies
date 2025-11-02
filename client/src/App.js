import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Compare from './components/Compare';
import Leaderboard from './components/Leaderboard';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function App() {
  const [activeTab, setActiveTab] = useState('compare');
  const [stats, setStats] = useState({ totalVotes: 0, totalCompanies: 0 });

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 10000); // 每10秒更新一次统计
    return () => clearInterval(interval);
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/stats`);
      setStats(response.data);
    } catch (error) {
      console.error('获取统计信息失败:', error);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>🏢 中国公司评级平台</h1>
        <p className="subtitle">基于 Elo 系统的动态排名</p>
        <div className="stats">
          <span>📊 {stats.totalVotes.toLocaleString()} 票</span>
          <span>🏢 {stats.totalCompanies} 家公司</span>
        </div>
      </header>

      <nav className="tabs">
        <button 
          className={activeTab === 'compare' ? 'active' : ''}
          onClick={() => setActiveTab('compare')}
        >
          🎯 投票对比
        </button>
        <button 
          className={activeTab === 'leaderboard' ? 'active' : ''}
          onClick={() => setActiveTab('leaderboard')}
        >
          📊 排行榜
        </button>
      </nav>

      <main className="main-content">
        {activeTab === 'compare' && <Compare />}
        {activeTab === 'leaderboard' && <Leaderboard />}
      </main>

      <footer className="App-footer">
        <p>使用 Elo 评分系统 • 实时更新排名</p>
      </footer>
    </div>
  );
}

export default App;

