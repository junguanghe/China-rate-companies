import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Compare.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Compare() {
  const [companyA, setCompanyA] = useState(null);
  const [companyB, setCompanyB] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      setMessage('');
      const response = await axios.get(`${API_BASE_URL}/compare`);
      setCompanyA(response.data.companyA);
      setCompanyB(response.data.companyB);
    } catch (error) {
      console.error('获取公司失败:', error);
      setMessage('获取公司数据失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (winner) => {
    if (!companyA || !companyB || voting) return;

    try {
      setVoting(true);
      setMessage('');
      
      // winner: 1 = A 赢, -1 = B 赢
      const winnerValue = winner === 'A' ? 1 : -1;
      
      await axios.post(`${API_BASE_URL}/vote`, {
        companyAId: companyA.id,
        companyBId: companyB.id,
        winner: winnerValue
      });

      setMessage('投票成功！正在加载下一组...');
      
      // 等待一小段时间后加载新的公司
      setTimeout(() => {
        fetchCompanies();
      }, 1000);
    } catch (error) {
      console.error('投票失败:', error);
      setMessage('投票失败，请稍后重试');
    } finally {
      setVoting(false);
    }
  };

  if (loading) {
    return (
      <div className="compare-container loading">
        <div className="spinner"></div>
        <p>加载中...</p>
      </div>
    );
  }

  if (!companyA || !companyB) {
    return (
      <div className="compare-container">
        <p className="error">无法加载公司数据</p>
        <button onClick={fetchCompanies} className="retry-btn">重试</button>
      </div>
    );
  }

  return (
    <div className="compare-container">
      <div className="compare-header">
        <h2>选择您认为更好的公司</h2>
        {message && <p className={`message ${message.includes('成功') ? 'success' : 'error'}`}>{message}</p>}
      </div>

      <div className="companies-grid">
        <div className="company-card">
          <div className="company-info">
            <h3>{companyA.name}</h3>
            <p className="company-desc">{companyA.description || '暂无描述'}</p>
            <div className="company-stats">
              <span className="elo-rating">Elo: {companyA.elo_rating}</span>
              <span className="votes">票数: {companyA.votes}</span>
            </div>
          </div>
          <button 
            className="vote-btn vote-btn-a"
            onClick={() => handleVote('A')}
            disabled={voting}
          >
            👍 选择 {companyA.name}
          </button>
        </div>

        <div className="vs-divider">
          <span>VS</span>
        </div>

        <div className="company-card">
          <div className="company-info">
            <h3>{companyB.name}</h3>
            <p className="company-desc">{companyB.description || '暂无描述'}</p>
            <div className="company-stats">
              <span className="elo-rating">Elo: {companyB.elo_rating}</span>
              <span className="votes">票数: {companyB.votes}</span>
            </div>
          </div>
          <button 
            className="vote-btn vote-btn-b"
            onClick={() => handleVote('B')}
            disabled={voting}
          >
            👍 选择 {companyB.name}
          </button>
        </div>
      </div>

      <button 
        className="skip-btn"
        onClick={fetchCompanies}
        disabled={voting || loading}
      >
        ⏭️ 跳过这一组
      </button>
    </div>
  );
}

export default Compare;

