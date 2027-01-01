const db = require('../config/db');

const Vote = {
  // 1. Check whether the citizen has already voted
  async findByCitizen(issueId, citizenId) {
    const [rows] = await db.query(
      `SELECT VOTE_ID, ISSUE_ID, CITIZEN_ID, VOTE_TYPE
       FROM VOTE
       WHERE ISSUE_ID = ? AND CITIZEN_ID = ?`,
      [issueId, citizenId]
    );

    return rows[0] || null;
  },

  // 2. Create a new vote
  async create(issueId, citizenId, voteType) {
    const [result] = await db.query(
      `INSERT INTO VOTE (ISSUE_ID, CITIZEN_ID, VOTE_TYPE)
       VALUES (?, ?, ?)`,
      [issueId, citizenId, voteType]
    );

    return result.insertId;
  },

  // 3. Change an existing vote
  async update(issueId, citizenId, voteType) {
    const [result] = await db.query(
      `UPDATE VOTE
       SET VOTE_TYPE = ?
       WHERE ISSUE_ID = ? AND CITIZEN_ID = ?`,
      [voteType, issueId, citizenId]
    );

    return result.affectedRows;
  },

  // 4. Remove an existing vote
  async delete(issueId, citizenId) {
    const [result] = await db.query(
      `DELETE FROM VOTE
       WHERE ISSUE_ID = ? AND CITIZEN_ID = ?`,
      [issueId, citizenId]
    );

    return result.affectedRows;
  },

  // 5. Get the vote counts for an issue
  async getCount(issueId) {
    const [[row]] = await db.query(
      `SELECT
         COUNT(CASE WHEN VOTE_TYPE = 1 THEN 1 END) AS UPVOTES,
         COUNT(CASE WHEN VOTE_TYPE = -1 THEN 1 END) AS DOWNVOTES,
         CAST(COALESCE(SUM(VOTE_TYPE), 0) AS SIGNED) AS NET_VOTES
       FROM VOTE
       WHERE ISSUE_ID = ?`,
      [issueId]
    );

    return row;
  },
};

module.exports = Vote;