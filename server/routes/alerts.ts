import express from 'express';
import { DB } from '../db';

const router = express.Router();

/**
 * GET /api/alerts
 * Fetch recent alerts, newest first.
 * Query: ?limit=20&severity=critical
 */
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const severity = req.query.severity as string || undefined;

    const { alerts, total } = await DB.Alert.findRecent(limit, severity);
    res.json({ alerts, total });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch alerts.' });
  }
});

/**
 * POST /api/alerts
 * Manually trigger a sample alert (mirrors frontend generateAlertSample).
 */
router.post('/', async (req, res) => {
  try {
    const { message, severity, riskScore, sensorData } = req.body;

    const alert = await DB.Alert.create({
      message: message || 'Sample alert generated: predictive maintenance event logged.',
      severity: (severity as 'info' | 'warning' | 'critical') || 'warning',
      riskScore: riskScore ? Number(riskScore) : 55,
      sensorData: sensorData || undefined
    });

    // Broadcast through websocket
    if (req.app.locals.broadcast) {
      req.app.locals.broadcast(JSON.stringify({ type: 'NEW_ALERT', alert }));
    }

    res.status(201).json({ alert });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to create alert.' });
  }
});

/**
 * DELETE /api/alerts
 * Clear all alerts.
 */
router.delete('/', async (req, res) => {
  try {
    const result = await DB.Alert.deleteMany();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to clear alerts.' });
  }
});

export default router;
