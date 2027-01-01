
const db = require('../config/db');

const Comment = {
  // Get all comments and replies belonging to an issue
  async findByIssue(issueId) {
    const [rows] = await db.query(
      `SELECT
         C.COMMENT_ID,
         C.ISSUE_ID,
         C.CITIZEN_ID,
         C.OFFICER_ID,
         C.PARENT_COMMENT_ID,
         C.BODY,
         C.CREATED_AT,
         COALESCE(CT.FULL_NAME, O.FULL_NAME) AS AUTHOR_NAME,
         CASE
           WHEN C.CITIZEN_ID IS NOT NULL THEN 'citizen'
           ELSE 'officer'
         END AS AUTHOR_TYPE
       FROM COMMENT C
       LEFT JOIN CITIZEN CT ON C.CITIZEN_ID = CT.CITIZEN_ID
       LEFT JOIN OFFICER O ON C.OFFICER_ID = O.OFFICER_ID
       WHERE C.ISSUE_ID = ?
       ORDER BY C.CREATED_AT ASC, C.COMMENT_ID ASC`,
      [issueId]
    );

    return rows;
  },

  // Find one comment
  async findById(commentId) {
    const [rows] = await db.query(
      `SELECT *
       FROM COMMENT
       WHERE COMMENT_ID = ?`,
      [commentId]
    );

    return rows[0] || null;
  },

  // Create a comment or reply
  async create(issueId, author, content, parentId = null) {
    const [result] = await db.query(
      `INSERT INTO COMMENT
         (ISSUE_ID, CITIZEN_ID, OFFICER_ID, PARENT_COMMENT_ID, BODY)
       VALUES (?, ?, ?, ?, ?)`,
      [
        issueId,
        author.kind === 'citizen' ? author.id : null,
        author.kind === 'officer' ? author.id : null,
        parentId,
        content,
      ]
    );

    return result.insertId;
  },

  // Update comment content
  async update(commentId, content) {
    const [result] = await db.query(
      `UPDATE COMMENT
       SET BODY = ?
       WHERE COMMENT_ID = ?`,
      [content, commentId]
    );

    return result.affectedRows;
  },

  // Delete a comment
  async delete(commentId) {
    const [result] = await db.query(
      `DELETE FROM COMMENT
       WHERE COMMENT_ID = ?`,
      [commentId]
    );

    return result.affectedRows;
  },
};

module.exports = Comment;
