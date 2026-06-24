export interface User {
  id: string;
  email: string;
  name: string;
}

export interface SensorReading {
  _id: string;
  temperature: number;
  vibration: number;
  humidity: number;
  current: number;
  riskScore: number;
  healthMode: 'Nominal' | 'Warning' | 'Critical';
  timestamp: string;
}

export interface Prediction {
  riskScore: number;
  healthMode: 'Nominal' | 'Warning' | 'Critical';
  advice: string;
  message: string;
}

export interface Alert {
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
  timestamp: string;
}

export interface WSMessage {
  type: 'CONNECTED' | 'NEW_READING' | 'NEW_ALERT';
  message?: string;
  reading?: SensorReading;
  prediction?: Prediction;
  alert?: Alert | null;
}
