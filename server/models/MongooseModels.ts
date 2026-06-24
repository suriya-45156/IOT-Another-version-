import mongoose from 'mongoose';

// ─── USER SCHEMA ─────────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  email:        { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  name:         { type: String, required: true },
  createdAt:    { type: Date, default: Date.now }
});

export const UserMongoose = mongoose.models.User || mongoose.model('User', userSchema);

// ─── SENSOR READING SCHEMA ────────────────────────────────────────────────────
const sensorReadingSchema = new mongoose.Schema({
  temperature: { type: Number, required: true },
  vibration:   { type: Number, required: true },
  humidity:    { type: Number, required: true },
  current:     { type: Number, required: true },
  riskScore:   { type: Number, required: true },
  healthMode:  { type: String, enum: ['Nominal', 'Warning', 'Critical'], required: true },
  timestamp:   { type: Date, default: Date.now }
});

sensorReadingSchema.index({ timestamp: -1 });

export const SensorReadingMongoose = mongoose.models.SensorReading || mongoose.model('SensorReading', sensorReadingSchema);

// ─── ALERT SCHEMA ─────────────────────────────────────────────────────────────
const alertSchema = new mongoose.Schema({
  message:    { type: String, required: true },
  severity:   { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
  riskScore:  { type: Number },
  sensorData: {
    temperature: Number,
    vibration:   Number,
    humidity:    Number,
    current:     Number
  },
  timestamp:  { type: Date, default: Date.now }
});

alertSchema.index({ timestamp: -1 });

export const AlertMongoose = mongoose.models.Alert || mongoose.model('Alert', alertSchema);
