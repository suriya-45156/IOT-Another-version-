import mongoose from 'mongoose';
import { UserMongoose, SensorReadingMongoose, AlertMongoose } from './models/MongooseModels';

// Connection State
export let isConnectedToMongo = false;

export async function connectDB(uri: string) {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000, // Quick fail to avoid hanging
    });
    isConnectedToMongo = true;
    console.log(`[DB] Connected to MongoDB at: ${uri.replace(/:([^@:]+)@/, ':***@')}`); // Safe logging
  } catch (err: any) {
    isConnectedToMongo = false;
    console.warn(`[DB] MongoDB connection failed: ${err.message}. Running in high-performance IN-MEMORY fallback mode!`);
  }
}

// ─── IN-MEMORY STORE FALLBACKS ───────────────────────────────────────────────
export interface UserDoc {
  _id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
}

export interface SensorReadingDoc {
  _id: string;
  temperature: number;
  vibration: number;
  humidity: number;
  current: number;
  riskScore: number;
  healthMode: 'Nominal' | 'Warning' | 'Critical';
  timestamp: Date;
}

export interface AlertDoc {
  _id: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  riskScore?: number;
  sensorData?: {
    temperature: number;
    vibration: number;
    humidity: number;
    current: number;
  };
  timestamp: Date;
}

const memoryUsers: UserDoc[] = [];
const memoryReadings: SensorReadingDoc[] = [];
const memoryAlerts: AlertDoc[] = [];

// Seed some initial readings & alerts for memory fallback so the app starts with nice mock data if MongoDB is offline
function seedMemoryDb() {
  const now = Date.now();
  for (let i = 20; i >= 0; i--) {
    const time = new Date(now - i * 5 * 60 * 1000); // 5 min intervals
    const temp = Math.round((55 + Math.random() * 20) * 10) / 10;
    const vibe = Math.round((2.5 + Math.random() * 3.5) * 10) / 10;
    const hum = Math.round((45 + Math.random() * 25) * 10) / 10;
    const curr = Math.round((10 + Math.random() * 5) * 10) / 10;

    // Simplified risk computing for seeding
    const score = Math.round(Math.max((temp - 44) / 32, (vibe - 3) / 6, (hum - 50) / 30, (curr - 12) / 10) * 100 + 18);
    const health: 'Nominal' | 'Warning' | 'Critical' = score >= 75 ? 'Critical' : (score >= 50 ? 'Warning' : 'Nominal');

    memoryReadings.push({
      _id: `mem_read_${i}_${now}`,
      temperature: temp,
      vibration: vibe,
      humidity: hum,
      current: curr,
      riskScore: score,
      healthMode: health,
      timestamp: time
    });

    if (health !== 'Nominal') {
      memoryAlerts.push({
        _id: `mem_alert_${i}_${now}`,
        message: health === 'Critical' 
          ? 'Critical alert: Predictive model indicates high failure probability.' 
          : 'Warning: Sensor values trending toward maintenance threshold.',
        severity: health === 'Critical' ? 'critical' : 'warning',
        riskScore: score,
        sensorData: { temperature: temp, vibration: vibe, humidity: hum, current: curr },
        timestamp: time
      });
    }
  }
}

seedMemoryDb();

// ─── DATABASE OPERATIONS INTERFACE ───────────────────────────────────────────

export const DB = {
  // ─── User Ops ───
  User: {
    async create(data: { email: string; passwordHash: string; name: string }): Promise<UserDoc> {
      if (isConnectedToMongo) {
        const u = await UserMongoose.create(data);
        return u.toObject();
      } else {
        const u: UserDoc = {
          _id: `u_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          email: data.email.toLowerCase(),
          passwordHash: data.passwordHash,
          name: data.name,
          createdAt: new Date(),
        };
        memoryUsers.push(u);
        return u;
      }
    },

    async findOneByEmail(email: string): Promise<UserDoc | null> {
      if (isConnectedToMongo) {
        const u = await (UserMongoose as any).findOne({ email: email.toLowerCase() });
        return u ? u.toObject() : null;
      } else {
        const u = memoryUsers.find(user => user.email === email.toLowerCase());
        return u || null;
      }
    },

    async findById(id: string): Promise<UserDoc | null> {
      if (isConnectedToMongo) {
        const u = await (UserMongoose as any).findById(id);
        return u ? u.toObject() : null;
      } else {
        const u = memoryUsers.find(user => user._id === id);
        return u || null;
      }
    }
  },

  // ─── SensorReading Ops ───
  SensorReading: {
    async create(data: {
      temperature: number;
      vibration: number;
      humidity: number;
      current: number;
      riskScore: number;
      healthMode: 'Nominal' | 'Warning' | 'Critical';
    }): Promise<SensorReadingDoc> {
      if (isConnectedToMongo) {
        const r = await SensorReadingMongoose.create(data);
        return r.toObject();
      } else {
        const r: SensorReadingDoc = {
          _id: `sr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          ...data,
          timestamp: new Date()
        };
        memoryReadings.push(r);
        // Clean up memory list if it grows past 1000 items
        if (memoryReadings.length > 1000) memoryReadings.shift();
        return r;
      }
    },

    async findLatest(): Promise<SensorReadingDoc | null> {
      if (isConnectedToMongo) {
        const r = await (SensorReadingMongoose as any).findOne({}).sort({ timestamp: -1 });
        return r ? r.toObject() : null;
      } else {
        if (memoryReadings.length === 0) return null;
        return memoryReadings[memoryReadings.length - 1];
      }
    },

    async findPaginated(limit: number, page: number): Promise<{ readings: SensorReadingDoc[]; total: number }> {
      if (isConnectedToMongo) {
        const skip = (page - 1) * limit;
        const [readings, total] = await Promise.all([
          (SensorReadingMongoose as any).find({}).sort({ timestamp: -1 }).skip(skip).limit(limit),
          (SensorReadingMongoose as any).countDocuments({})
        ]);
        return {
          readings: readings.map((r: any) => r.toObject()),
          total
        };
      } else {
        const sorted = [...memoryReadings].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        const skip = (page - 1) * limit;
        const readings = sorted.slice(skip, skip + limit);
        return {
          readings,
          total: memoryReadings.length
        };
      }
    },

    async getStats(hours: number): Promise<{
      avgTemperature: number;
      avgVibration: number;
      avgHumidity: number;
      avgCurrent: number;
      avgRiskScore: number;
      maxRiskScore: number;
      count: number;
    }> {
      const since = new Date(Date.now() - hours * 60 * 60 * 1000);

      if (isConnectedToMongo) {
        const stats = await (SensorReadingMongoose as any).aggregate([
          { $match: { timestamp: { $gte: since } } },
          {
            $group: {
              _id: null,
              avgTemperature: { $avg: '$temperature' },
              avgVibration:   { $avg: '$vibration' },
              avgHumidity:    { $avg: '$humidity' },
              avgCurrent:     { $avg: '$current' },
              avgRiskScore:   { $avg: '$riskScore' },
              maxRiskScore:   { $max: '$riskScore' },
              count:          { $sum: 1 }
            }
          }
        ]);

        if (stats.length === 0) {
          return { avgTemperature: 0, avgVibration: 0, avgHumidity: 0, avgCurrent: 0, avgRiskScore: 0, maxRiskScore: 0, count: 0 };
        }

        return {
          avgTemperature: Math.round(stats[0].avgTemperature * 10) / 10,
          avgVibration:   Math.round(stats[0].avgVibration * 10) / 10,
          avgHumidity:    Math.round(stats[0].avgHumidity * 10) / 10,
          avgCurrent:     Math.round(stats[0].avgCurrent * 10) / 10,
          avgRiskScore:   Math.round(stats[0].avgRiskScore),
          maxRiskScore:   stats[0].maxRiskScore,
          count:          stats[0].count
        };
      } else {
        const filtered = memoryReadings.filter(r => r.timestamp.getTime() >= since.getTime());
        if (filtered.length === 0) {
          return { avgTemperature: 0, avgVibration: 0, avgHumidity: 0, avgCurrent: 0, avgRiskScore: 0, maxRiskScore: 0, count: 0 };
        }

        let sumTemp = 0, sumVibe = 0, sumHum = 0, sumCurr = 0, sumRisk = 0, maxRisk = 0;
        for (const r of filtered) {
          sumTemp += r.temperature;
          sumVibe += r.vibration;
          sumHum  += r.humidity;
          sumCurr += r.current;
          sumRisk += r.riskScore;
          if (r.riskScore > maxRisk) maxRisk = r.riskScore;
        }

        return {
          avgTemperature: Math.round((sumTemp / filtered.length) * 10) / 10,
          avgVibration:   Math.round((sumVibe / filtered.length) * 10) / 10,
          avgHumidity:    Math.round((sumHum / filtered.length) * 10) / 10,
          avgCurrent:     Math.round((sumCurr / filtered.length) * 10) / 10,
          avgRiskScore:   Math.round(sumRisk / filtered.length),
          maxRiskScore:   maxRisk,
          count:          filtered.length
        };
      }
    }
  },

  // ─── Alert Ops ───
  Alert: {
    async create(data: {
      message: string;
      severity: 'info' | 'warning' | 'critical';
      riskScore?: number;
      sensorData?: {
        temperature: number;
        vibration: number;
        humidity: number;
        current: number;
      };
    }): Promise<AlertDoc> {
      if (isConnectedToMongo) {
        const a = await AlertMongoose.create(data);
        return a.toObject();
      } else {
        const a: AlertDoc = {
          _id: `al_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          ...data,
          timestamp: new Date()
        };
        memoryAlerts.push(a);
        if (memoryAlerts.length > 500) memoryAlerts.shift();
        return a;
      }
    },

    async findRecent(limit: number, severity?: string): Promise<{ alerts: AlertDoc[]; total: number }> {
      if (isConnectedToMongo) {
        const filter: any = {};
        if (severity) filter.severity = severity;
        const [alerts, total] = await Promise.all([
          (AlertMongoose as any).find(filter).sort({ timestamp: -1 }).limit(limit),
          (AlertMongoose as any).countDocuments(filter)
        ]);
        return {
          alerts: alerts.map((a: any) => a.toObject()),
          total
        };
      } else {
        let filtered = [...memoryAlerts];
        if (severity) {
          filtered = filtered.filter(a => a.severity === severity);
        }
        const sorted = filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        return {
          alerts: sorted.slice(0, limit),
          total: filtered.length
        };
      }
    },

    async deleteMany(): Promise<{ message: string }> {
      if (isConnectedToMongo) {
        await (AlertMongoose as any).deleteMany({});
        return { message: 'All alerts cleared.' };
      } else {
        memoryAlerts.length = 0;
        return { message: 'All alerts cleared.' };
      }
    }
  }
};
