
const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// Public landing page data (no login required)
router.get('/landing', async (req, res) => {
  try {
    // 1. Key performance indicators
    const [[kpi]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM ISSUE) AS totalIssues,
        (SELECT COUNT(*) FROM ISSUE WHERE STATUS IN ('Resolved', 'Closed')) AS resolvedIssues,
        (SELECT COUNT(*) FROM ISSUE WHERE STATUS IN ('Open', 'In Progress')) AS activeIssues,
        (SELECT COUNT(*) FROM COUNCIL) AS councils,
        (SELECT COUNT(*) FROM WARD) AS wards,
        (SELECT COUNT(*) FROM CITIZEN WHERE IS_ACTIVE = 1) AS citizens,
        (
          SELECT ROUND(
            AVG(TIMESTAMPDIFF(HOUR, CREATED_AT, RESOLVED_AT)) / 24, 1
          )
          FROM ISSUE
          WHERE RESOLVED_AT IS NOT NULL
        ) AS avgResolutionDays
    `);

    // 2. Issue status breakdown
    const [statusRows] = await pool.query(`
      SELECT STATUS AS status, COUNT(*) AS total
      FROM ISSUE
      GROUP BY STATUS
    `);

    // 3. Three most recent issues (public-safe information only)
    const [recentIssues] = await pool.query(`
      SELECT
        i.ISSUE_ID AS id,
        i.TITLE AS title,
        i.DESCRIPTION AS description,
        i.CATEGORY AS category,
        i.STATUS AS status,
        i.IS_EMERGENCY AS isEmergency,
        i.CREATED_AT AS createdAt,
        w.WARD_NAME AS ward,
        c.COUNCIL_NAME AS council
      FROM ISSUE i
      JOIN WARD w ON w.WARD_ID = i.WARD_ID
      JOIN COUNCIL c ON c.COUNCIL_ID = w.COUNCIL_ID
      ORDER BY i.CREATED_AT DESC
      LIMIT 3
    `);

    // 4. Latest resolved or closed issue
    const [latestResolved] = await pool.query(`
      SELECT
        i.TITLE AS title,
        w.WARD_NAME AS ward,
        COALESCE(i.RESOLVED_AT, i.CLOSED_AT) AS resolvedAt
      FROM ISSUE i
      JOIN WARD w ON w.WARD_ID = i.WARD_ID
      WHERE i.STATUS IN ('Resolved', 'Closed')
      ORDER BY COALESCE(i.RESOLVED_AT, i.CLOSED_AT) DESC
      LIMIT 1
    `);

    // 5. Council list
    const [councils] = await pool.query(`
      SELECT
        COUNCIL_ID AS id,
        COUNCIL_NAME AS name
      FROM COUNCIL
      ORDER BY COUNCIL_NAME
    `);

    // Return data
    res.set('Cache-Control', 'public, max-age=60');

    res.json({
      kpi,
      statusBreakdown: statusRows,
      recentIssues: recentIssues.map((issue) => ({
        ...issue,
        isEmergency: Boolean(issue.isEmergency),
      })),
      latestResolved: latestResolved[0] || null,
      councils,
    });
  } catch (err) {
    console.error('Landing endpoint failed:', err);
    res.status(500).json({
      message: 'Could not load landing data',
    });
  }
});

module.exports = router;
