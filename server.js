/**
 * Express 后端服务器
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./database');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'client/build')));

// 获取客户端 IP
function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0] || 
         req.connection?.remoteAddress || 
         req.socket?.remoteAddress ||
         'unknown';
}

// API 路由

// 获取两个随机公司用于对比
app.get('/api/compare', async (req, res) => {
  try {
    const companies = await db.getRandomCompanies();
    if (companies.length < 2) {
      return res.status(400).json({ error: '公司数量不足，至少需要2个公司' });
    }
    res.json({
      companyA: companies[0],
      companyB: companies[1]
    });
  } catch (error) {
    console.error('获取对比公司错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 提交投票
app.post('/api/vote', async (req, res) => {
  try {
    const { companyAId, companyBId, winner } = req.body;
    
    // 验证参数
    if (!companyAId || !companyBId || winner === undefined) {
      return res.status(400).json({ error: '缺少必需参数' });
    }
    
    if (winner !== 1 && winner !== -1 && winner !== 0) {
      return res.status(400).json({ error: 'winner 参数无效' });
    }
    
    if (companyAId === companyBId) {
      return res.status(400).json({ error: '不能对比同一家公司' });
    }
    
    // 记录投票
    const voterIp = getClientIp(req);
    const result = await db.recordVote(companyAId, companyBId, winner, voterIp);
    
    res.json({
      success: true,
      companyA: result.companyA,
      companyB: result.companyB
    });
  } catch (error) {
    console.error('投票错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取排行榜
app.get('/api/leaderboard', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const companies = await db.getLeaderboard(limit);
    res.json(companies);
  } catch (error) {
    console.error('获取排行榜错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取统计信息
app.get('/api/stats', async (req, res) => {
  try {
    const totalVotes = await db.getTotalVotes();
    const allCompanies = await db.getAllCompanies();
    
    res.json({
      totalVotes,
      totalCompanies: allCompanies.length,
      companies: allCompanies.length
    });
  } catch (error) {
    console.error('获取统计信息错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取所有公司
app.get('/api/companies', async (req, res) => {
  try {
    const companies = await db.getAllCompanies();
    res.json(companies);
  } catch (error) {
    console.error('获取公司列表错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// React 应用路由（生产环境）
app.get('*', (req, res) => {
  const buildPath = path.join(__dirname, 'client/build/index.html');
  if (fs.existsSync(buildPath)) {
    res.sendFile(buildPath);
  } else {
    res.json({ message: 'API 服务器运行中，前端开发环境请访问 http://localhost:3000' });
  }
});

// 初始化数据库并启动服务器
async function startServer() {
  try {
    // 初始化数据库
    await db.initDatabase();
    
    // 检查是否有公司数据，如果没有则导入
    const companies = await db.getAllCompanies();
    if (companies.length === 0) {
      console.log('导入初始公司数据...');
      const companiesData = JSON.parse(fs.readFileSync(path.join(__dirname, 'companies.json'), 'utf8'));
      for (const company of companiesData) {
        await db.upsertCompany(company.name, company.description, company.logo_url || '');
      }
      console.log(`已导入 ${companiesData.length} 家公司`);
    }
    
    // 启动服务器
    app.listen(PORT, () => {
      console.log(`服务器运行在端口 ${PORT}`);
      console.log(`API 地址: http://localhost:${PORT}/api`);
    });
  } catch (error) {
    console.error('启动服务器失败:', error);
    process.exit(1);
  }
}

// 优雅关闭
process.on('SIGINT', async () => {
  console.log('\n正在关闭服务器...');
  await db.closeDatabase();
  process.exit(0);
});

startServer();

