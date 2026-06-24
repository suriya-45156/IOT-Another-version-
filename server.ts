import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

// Load env variables
dotenv.config();

import { connectDB, isConnectedToMongo } from './server/db';
import authRouter from './server/routes/auth';
import readingsRouter from './server/routes/readings';
import alertsRouter from './server/routes/alerts';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // ─── WebSocket Server ────────────────────────────────────────────────────────
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    const ip = req.socket.remoteAddress;
    console.log(`[WS] Client connected: ${ip}`);
    
    // Welcome message
    ws.send(JSON.stringify({ 
      type: 'CONNECTED', 
      message: 'IoT Edge Monitor WebSocket ready.' 
    }));

    ws.on('close', () => console.log(`[WS] Client disconnected: ${ip}`));
    ws.on('error', (err) => console.error('[WS] Error:', err.message));
  });

  // Broadcast to all connected WebSocket clients
  app.locals.broadcast = (payload: string) => {
    let activeClients = 0;
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
        activeClients++;
      }
    });
    console.log(`[WS] Broadcasted message to ${activeClients} active client(s).`);
  };

  // ─── Middleware ──────────────────────────────────────────────────────────────
  app.use(cors());
  app.use(express.json());

  // Request logger
  app.use((req, _res, next) => {
    console.log(`[HTTP] ${req.method} ${req.path}`);
    next();
  });

  // ─── API Routes ─────────────────────────────────────────────────────────────
  app.use('/api/auth', authRouter);
  app.use('/api/readings', readingsRouter);
  app.use('/api/alerts', alertsRouter);

  // Health check API
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      uptime: process.uptime().toFixed(1) + 's',
      db: isConnectedToMongo ? 'connected' : 'disconnected_fallback_active',
      wsClients: wss.clients.size,
      timestamp: new Date().toISOString()
    });
  });

  // ─── Vite Middleware (Development vs. Production) ───────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // ─── MongoDB Connection + Boot ─────────────────────────────────────────────
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/iot_monitor';
  
  console.log('[DB] Connecting to database...');
  await connectDB(MONGO_URI);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[API] HTTP server running  → http://localhost:${PORT}`);
    console.log(`[WS]  WebSocket server     → ws://localhost:${PORT}/ws`);
    console.log(`[API] Health check         → http://localhost:${PORT}/health`);
  });
}

startServer().catch((err) => {
  console.error('[BOOT] Critical server boot failure:', err);
  process.exit(1);
});
