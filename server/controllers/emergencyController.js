
const db = require('../config/db');
const EmergencyAlert = require('../models/EmergencyAlert');
const AuditService = require('../services/auditService');
const { AppError } = require('../middleware/errorMiddleware');

async function decideEmergency(req, res, next, decision) {
  const alertId = Number(req.params.id);
  const officerId = Number(req.user?.officer_id ?? req.user?.id);

  if (!Number.isSafeInteger(alertId) || alertId <= 0) {
    return next(new AppError('Invalid emergency alert ID', 400));
  }

  if (!Number.isSafeInteger(officerId) || officerId <= 0) {
    return next(new AppError('Valid officer identification is required', 403));
  }

  let conn;
  let transactionStarted = false;

  try {
    conn = await db.getConnection();
    await conn.beginTransaction();
    transactionStarted = true;

    // Lock the alert and reporter record to prevent concurrent decisions.
    const [rows] = await conn.query(
      `SELECT a.ALERT_ID,
              a.ISSUE_ID,
              a.OUTCOME,
              i.CITIZEN_ID,
              c.CREDIBILITY_SCORE
         FROM EMERGENCY_ALERT a
         JOIN ISSUE i ON i.ISSUE_ID = a.ISSUE_ID
         JOIN CITIZEN c ON c.CITIZEN_ID = i.CITIZEN_ID
        WHERE a.ALERT_ID = ?
        FOR UPDATE`,
      [alertId]
    );

    const alert = rows[0];

    if (!alert) {
      throw new AppError('Emergency alert not found', 404);
    }

    if (alert.OUTCOME !== 'Pending') {
      throw new AppError('This emergency alert has already been decided', 409);
    }

    const confirmed = decision === 'confirm';
    const scoreChange = confirmed ? 10 : -20;
    const newOutcome = confirmed ? 'Confirmed' : 'Declassified';

    // Change the alert outcome only while it is Pending.
    const updated = confirmed
      ? await EmergencyAlert.confirm(alertId, officerId, conn)
      : await EmergencyAlert.declassify(alertId, officerId, conn);

    if (!updated) {
      throw new AppError('This emergency alert has already been decided', 409);
    }

    // Confirmed: +10. Declassified: -20, with a minimum score of 0.
    await conn.query(
      `UPDATE CITIZEN
          SET CREDIBILITY_SCORE = GREATEST(0, CREDIBILITY_SCORE + ?)
        WHERE CITIZEN_ID = ?`,
      [scoreChange, alert.CITIZEN_ID]
    );

    const newScore = confirmed
      ? Number(alert.CREDIBILITY_SCORE) + 10
      : Math.max(0, Number(alert.CREDIBILITY_SCORE) - 20);

    // Record the decision in the audit log within the same transaction.
    await AuditService.logAction({
      entityType: 'EMERGENCY_ALERT',
      entityId: alertId,
      action: confirmed
        ? 'EMERGENCY_ALERT_CONFIRMED'
        : 'EMERGENCY_ALERT_DECLASSIFIED',
      user: req.user,
      req,
      oldState: {
        outcome: 'Pending',
        credibilityScore: Number(alert.CREDIBILITY_SCORE),
      },
      newState: {
        outcome: newOutcome,
        credibilityScore: newScore,
      },
      details: {
        issueId: alert.ISSUE_ID,
        reporterId: alert.CITIZEN_ID,
        scoreChange,
      },
      conn,
    });

    await conn.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: confirmed
        ? 'Emergency alert confirmed successfully'
        : 'Emergency alert declassified successfully',
      data: {
        alertId,
        outcome: newOutcome,
        reporterId: alert.CITIZEN_ID,
        previousCredibilityScore: Number(alert.CREDIBILITY_SCORE),
        credibilityChange: scoreChange,
        newCredibilityScore: newScore,
      },
    });
  } catch (err) {
    if (conn && transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        console.error('[emergency] Transaction rollback failed:', rollbackError);
      }
    }

    return next(err);
  } finally {
    if (conn) conn.release();
  }
}

exports.confirmAlert = (req, res, next) =>
  decideEmergency(req, res, next, 'confirm');

exports.declassifyAlert = (req, res, next) =>
  decideEmergency(req, res, next, 'declassify');
