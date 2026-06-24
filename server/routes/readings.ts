import express from 'express';
import { DB } from '../db';
import {
  computeRiskScore,
  computeHealthMode,
  maintenanceAdvice,
  alertSeverity,
  eventMessage
} from '../services/prediction';

const router = express.Router();

/**
 * POST /api/readings
 * Ingest a new sensor packet. Computes risk scoring, stores it,
 * checks for alert thresholds, and broadcasts to WebSocket clients.
 */
router.post('/', async (req, res) => {
  try {
    const { temperature, vibration, humidity, current } = req.body;

    if (
      temperature === undefined ||
      vibration === undefined ||
      humidity === undefined ||
      current === undefined
    ) {
      return res.status(400).json({ error: 'Missing required sensor values: temperature, vibration, humidity, current.' });
    }

    const score = computeRiskScore({ temperature, vibration, humidity, current });
    const healthMode = computeHealthMode(score);

    // Save reading
    const reading = await DB.SensorReading.create({
      temperature: Number(temperature),
      vibration: Number(vibration),
      humidity: Number(humidity),
      current: Number(current),
      riskScore: score,
      healthMode
    });

    // Check if we need to create an alert (score >= 50, warning or critical)
    let alertDoc = null;
    if (score >= 50) {
      const message = eventMessage(score);
      const severity = alertSeverity(score);

      alertDoc = await DB.Alert.create({
        message,
        severity,
        riskScore: score,
        sensorData: {
          temperature: Number(temperature),
          vibration: Number(vibration),
          humidity: Number(humidity),
          current: Number(current)
        }
      });
    }

    const prediction = {
      riskScore: score,
      healthMode,
      advice: maintenanceAdvice(score),
      message: eventMessage(score)
    };

    // Broadcast update via WebSocket
    const payload = JSON.stringify({
      type: 'NEW_READING',
      reading,
      prediction,
      alert: alertDoc
    });

    if (req.app.locals.broadcast) {
      req.app.locals.broadcast(payload);
    }

    res.status(201).json({ reading, prediction });
  } catch (err: any) {
    console.error('[Readings Route] Error:', err.message);
    res.status(500).json({ error: 'Failed to ingest sensor reading.' });
  }
});

/**
 * GET /api/readings
 * Fetch paginated historical readings, newest first.
 * Query parameters: ?limit=20&page=1
 */
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);

    const { readings, total } = await DB.SensorReading.findPaginated(limit, page);
    res.json({ readings, total, page, limit });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch historical readings.' });
  }
});

/**
 * GET /api/readings/latest
 * Fetch the most recent sensor reading and its prediction values.
 */
router.get('/latest', async (req, res) => {
  try {
    const reading = await DB.SensorReading.findLatest();
    if (!reading) {
      return res.json({ reading: null, prediction: null });
    }

    const score = reading.riskScore;
    const prediction = {
      riskScore: score,
      healthMode: reading.healthMode,
      advice: maintenanceAdvice(score),
      message: eventMessage(score)
    };

    res.json({ reading, prediction });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch latest reading.' });
  }
});

/**
 * GET /api/readings/stats
 * Get aggregated averages over the last X hours.
 * Query parameter: ?hours=24
 */
router.get('/stats', async (req, res) => {
  try {
    const hours = parseInt(req.query.hours as string) || 24;
    const stats = await DB.SensorReading.getStats(hours);
    res.json({ hours, ...stats });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch statistics.' });
  }
});

export default router;
