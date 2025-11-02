/**
 * 数据库操作模块
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'companies.db');

let db = null;

/**
 * 初始化数据库连接
 */
function initDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('数据库连接错误:', err);
        reject(err);
      } else {
        console.log('数据库连接成功');
        createTables().then(resolve).catch(reject);
      }
    });
  });
}

/**
 * 创建数据表
 */
function createTables() {
  return new Promise((resolve, reject) => {
    // 先创建表，再创建索引
    db.serialize(() => {
      // 创建公司表
      db.run(
        `CREATE TABLE IF NOT EXISTS companies (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          description TEXT,
          logo_url TEXT,
          elo_rating INTEGER DEFAULT 1500,
          votes INTEGER DEFAULT 0,
          wins INTEGER DEFAULT 0,
          losses INTEGER DEFAULT 0,
          draws INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            console.error('创建公司表错误:', err);
            reject(err);
            return;
          }
          
          // 创建投票记录表
          db.run(
            `CREATE TABLE IF NOT EXISTS votes (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              company_a_id INTEGER NOT NULL,
              company_b_id INTEGER NOT NULL,
              winner INTEGER NOT NULL,
              voter_ip TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (company_a_id) REFERENCES companies(id),
              FOREIGN KEY (company_b_id) REFERENCES companies(id)
            )`,
            (err) => {
              if (err) {
                console.error('创建投票表错误:', err);
                reject(err);
                return;
              }
              
              // 创建索引
              db.run(
                `CREATE INDEX IF NOT EXISTS idx_companies_elo ON companies(elo_rating DESC)`,
                (err) => {
                  if (err) {
                    console.error('创建索引错误:', err);
                    reject(err);
                    return;
                  }
                  
                  db.run(
                    `CREATE INDEX IF NOT EXISTS idx_companies_votes ON companies(votes DESC)`,
                    (err) => {
                      if (err) {
                        console.error('创建索引错误:', err);
                        reject(err);
                      } else {
                        resolve();
                      }
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  });
}

/**
 * 获取数据库实例
 */
function getDatabase() {
  if (!db) {
    throw new Error('数据库未初始化');
  }
  return db;
}

/**
 * 关闭数据库连接
 */
function closeDatabase() {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          reject(err);
        } else {
          console.log('数据库连接已关闭');
          resolve();
        }
      });
    } else {
      resolve();
    }
  });
}

/**
 * 初始化或更新公司数据
 */
function upsertCompany(name, description, logoUrl) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO companies (name, description, logo_url) 
       VALUES (?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET
       description = excluded.description,
       logo_url = excluded.logo_url,
       updated_at = CURRENT_TIMESTAMP`,
      [name, description, logoUrl],
      function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      }
    );
  });
}

/**
 * 获取所有公司（按评分排序）
 */
function getAllCompanies() {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM companies ORDER BY elo_rating DESC, votes DESC`,
      [],
      (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      }
    );
  });
}

/**
 * 获取两个随机公司用于对比
 */
function getRandomCompanies(excludeIds = []) {
  return new Promise((resolve, reject) => {
    let excludeClause = '';
    if (excludeIds.length > 0) {
      excludeClause = `WHERE id NOT IN (${excludeIds.join(',')})`;
    }
    
    db.all(
      `SELECT * FROM companies ${excludeClause} ORDER BY RANDOM() LIMIT 2`,
      [],
      (err, rows) => {
        if (err) {
          reject(err);
        } else if (rows.length < 2) {
          // 如果公司数量不足，返回任意两个
          db.all(
            `SELECT * FROM companies ORDER BY RANDOM() LIMIT 2`,
            [],
            (err2, rows2) => {
              if (err2) {
                reject(err2);
              } else {
                resolve(rows2);
              }
            }
          );
        } else {
          resolve(rows);
        }
      }
    );
  });
}

/**
 * 根据 ID 获取公司
 */
function getCompanyById(id) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT * FROM companies WHERE id = ?`,
      [id],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      }
    );
  });
}

/**
 * 记录投票并更新评分
 */
function recordVote(companyAId, companyBId, winner, voterIp = null) {
  return new Promise(async (resolve, reject) => {
    try {
      // 获取当前评分
      const companyA = await getCompanyById(companyAId);
      const companyB = await getCompanyById(companyBId);
      
      if (!companyA || !companyB) {
        reject(new Error('公司不存在'));
        return;
      }
      
      // 计算新评分
      const { calculateRatingChange } = require('./elo');
      const { newRatingA, newRatingB } = calculateRatingChange(
        companyA.elo_rating,
        companyB.elo_rating,
        winner
      );
      
      // 更新公司统计
      let updateA = {}, updateB = {};
      if (winner === 1) {
        updateA = { elo_rating: newRatingA, votes: companyA.votes + 1, wins: companyA.wins + 1 };
        updateB = { elo_rating: newRatingB, votes: companyB.votes + 1, losses: companyB.losses + 1 };
      } else if (winner === -1) {
        updateA = { elo_rating: newRatingA, votes: companyA.votes + 1, losses: companyA.losses + 1 };
        updateB = { elo_rating: newRatingB, votes: companyB.votes + 1, wins: companyB.wins + 1 };
      } else {
        updateA = { elo_rating: newRatingA, votes: companyA.votes + 1, draws: companyA.draws + 1 };
        updateB = { elo_rating: newRatingB, votes: companyB.votes + 1, draws: companyB.draws + 1 };
      }
      
      // 使用事务更新数据
      db.serialize(() => {
        db.run('BEGIN TRANSACTION', (beginErr) => {
          if (beginErr) {
            reject(beginErr);
            return;
          }
          
          let completed = 0;
          let voteId = null;
          let hasError = false;
          
          const checkComplete = (err) => {
            if (hasError) return;
            if (err) {
              hasError = true;
              db.run('ROLLBACK', () => {
                reject(err);
              });
              return;
            }
            completed++;
            
            if (completed === 3 && !hasError) {
              // 所有操作完成，提交事务
              db.run('COMMIT', (commitErr) => {
                if (commitErr) {
                  reject(commitErr);
                } else {
                  resolve({
                    companyA: { ...companyA, ...updateA },
                    companyB: { ...companyB, ...updateB },
                    voteId: voteId
                  });
                }
              });
            }
          };
          
          // 更新公司 A
          db.run(
            `UPDATE companies SET 
             elo_rating = ?, votes = ?, wins = ?, losses = ?, draws = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              updateA.elo_rating,
              updateA.votes,
              updateA.wins !== undefined ? updateA.wins : companyA.wins,
              updateA.losses !== undefined ? updateA.losses : companyA.losses,
              updateA.draws !== undefined ? updateA.draws : companyA.draws,
              companyAId
            ],
            checkComplete
          );
          
          // 更新公司 B
          db.run(
            `UPDATE companies SET 
             elo_rating = ?, votes = ?, wins = ?, losses = ?, draws = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              updateB.elo_rating,
              updateB.votes,
              updateB.wins !== undefined ? updateB.wins : companyB.wins,
              updateB.losses !== undefined ? updateB.losses : companyB.losses,
              updateB.draws !== undefined ? updateB.draws : companyB.draws,
              companyBId
            ],
            checkComplete
          );
          
          // 记录投票
          db.run(
            `INSERT INTO votes (company_a_id, company_b_id, winner, voter_ip) 
             VALUES (?, ?, ?, ?)`,
            [companyAId, companyBId, winner, voterIp],
            function(err) {
              if (!err) {
                voteId = this.lastID;
              }
              checkComplete(err);
            }
          );
        });
      });
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * 获取排行榜（前 N 名）
 */
function getLeaderboard(limit = 50) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT id, name, description, logo_url, elo_rating, votes, wins, losses, draws
       FROM companies 
       ORDER BY elo_rating DESC, votes DESC
       LIMIT ?`,
      [limit],
      (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      }
    );
  });
}

/**
 * 获取总投票数
 */
function getTotalVotes() {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT COUNT(*) as total FROM votes`,
      [],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row.total);
        }
      }
    );
  });
}

module.exports = {
  initDatabase,
  closeDatabase,
  getDatabase,
  upsertCompany,
  getAllCompanies,
  getRandomCompanies,
  getCompanyById,
  recordVote,
  getLeaderboard,
  getTotalVotes
};

