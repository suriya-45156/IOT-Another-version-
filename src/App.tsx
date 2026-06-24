import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Settings,
  LogOut,
  Radio,
  Server,
  Activity,
  BellRing,
  LineChart as LineChartIcon,
  Play,
  Square,
  Terminal,
  Cpu,
  UserCheck,
  TrendingUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer
} from 'recharts';

import { User, SensorReading, Alert, Prediction } from './types';
import LoginForm from './components/LoginForm';
import SensorGauge from './components/SensorGauge';
import HistoricalLogTable from './components/HistoricalLogTable';
import AlertLogPanel from './components/AlertLogPanel';

export default function App() {
  // Authentication & session state
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Active simulated sensor values (operators can override these using the sliders)
  const [temperature, setTemperature] = useState(65.0);
  const [vibration, setVibration] = useState(3.5);
  const [humidity, setHumidity] = useState(55.0);
  const [current, setCurrent] = useState(13.0);

  // Live monitor states
  const [latestReading, setLatestReading] = useState<SensorReading | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [historyReadings, setHistoryReadings] = useState<SensorReading[]>([]);
  const [totalReadings, setTotalReadings] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 8;

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stats, setStats] = useState({
    avgTemperature: 0,
    avgVibration: 0,
    avgHumidity: 0,
    avgCurrent: 0,
    avgRiskScore: 0,
    maxRiskScore: 0,
    count: 0,
  });

  // UI control states
  const [isLiveSimulating, setIsLiveSimulating] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [isClearingAlerts, setIsClearingAlerts] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [dbStatus, setDbStatus] = useState<'connected' | 'disconnected_fallback_active'>('disconnected_fallback_active');

  // WebSocket connection state
  const [wsStatus, setWsStatus] = useState<'connected' | 'connecting' | 'disconnected'>('disconnected');
  const [wsLogs, setWsLogs] = useState<{ id: string; msg: string; time: string }[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  // Helper: Append logs to mock telemetry console
  const addConsoleLog = useCallback((msg: string) => {
    const time = new Date().toLocaleTimeString();
    setWsLogs((prev) => [
      { id: `${Date.now()}_${Math.random()}`, msg, time },
      ...prev.slice(0, 24), // Keep last 25 lines
    ]);
  }, []);

  // ─── Verification & Session Restore ───────────────────────────────────────────
  useEffect(() => {
    const restoreSession = async () => {
      if (!token) {
        setAuthLoading(false);
        return;
      }

      try {
        const response = await fetch('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
          addConsoleLog(`Session verified for operator: ${data.user.name}`);
        } else {
          // Stale or invalid token
          localStorage.removeItem('token');
          setToken(null);
          addConsoleLog('Security session expired. Please re-authenticate.');
        }
      } catch {
        addConsoleLog('Gateway auth service unreachable. Using cached session.');
        // For local development sandbox, fallback if backend is offline
        if (token === 'demo_token_123456789_bypass') {
          setUser({ id: 'demo_user_01', email: 'guest@edge-monitor.io', name: 'Guest Engineer' });
        }
      } finally {
        setAuthLoading(false);
      }
    };

    restoreSession();
  }, [token, addConsoleLog]);

  // Handle successful logins
  const handleAuthSuccess = (newToken: string, authenticatedUser: User) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(authenticatedUser);
    addConsoleLog(`Authentication success. Operator logged in: ${authenticatedUser.name}`);
  };

  const handleLogOut = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setIsLiveSimulating(false);
    addConsoleLog('Operator session terminated.');
  };

  // ─── WebSocket Stream Handlers ───────────────────────────────────────────────
  const connectWebSocket = useCallback(() => {
    if (!token) return;

    if (wsRef.current) {
      wsRef.current.close();
    }

    setWsStatus('connecting');
    addConsoleLog('[WS] Initiating handshake with gateway /ws endpoint...');

    const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${wsProtocol}://${window.location.host}/ws`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsStatus('connected');
      addConsoleLog('[WS] Gateway handshaking complete. Live push channels ONLINE.');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'CONNECTED') {
          addConsoleLog(`[WS] Server Welcome: ${data.message}`);
        } else if (data.type === 'NEW_READING') {
          addConsoleLog(`[WS] Push: Telemetry packed received (Risk: ${data.prediction?.riskScore}%)`);
          if (data.reading) {
            setLatestReading(data.reading);
            // Prepend new reading into history if on page 1
            setHistoryReadings((prev) => {
              const onFirstPage = page === 1;
              if (onFirstPage) {
                return [data.reading, ...prev.slice(0, limit - 1)];
              }
              return prev;
            });
            setTotalReadings((prev) => prev + 1);
          }
          if (data.prediction) {
            setPrediction(data.prediction);
          }
          if (data.alert) {
            addConsoleLog(`[WS] Threat Alert: ${data.alert.message}`);
            setAlerts((prev) => [data.alert, ...prev]);
            // Refresh stats to include latest anomaly
            fetchStats();
          }
        } else if (data.type === 'NEW_ALERT') {
          addConsoleLog(`[WS] Alert: Injected event logged: ${data.alert?.message}`);
          if (data.alert) {
            setAlerts((prev) => [data.alert, ...prev]);
          }
        }
      } catch (err) {
        addConsoleLog('[WS] Error parsing websocket packet frame.');
      }
    };

    ws.onerror = () => {
      setWsStatus('disconnected');
      addConsoleLog('[WS] Link error. Checking hardware interfaces...');
    };

    ws.onclose = () => {
      setWsStatus('disconnected');
      addConsoleLog('[WS] Gateway link closed.');
    };
  }, [token, page, addConsoleLog]);

  // Handle WebSocket lifecycle
  useEffect(() => {
    if (token) {
      connectWebSocket();
    }
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [token, connectWebSocket]);

  // ─── API Operations (History, Alerts, Stats, Ingestions) ──────────────────────
  const fetchHistory = useCallback(async () => {
    if (!token) return;
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/readings?limit=${limit}&page=${page}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHistoryReadings(data.readings);
        setTotalReadings(data.total);
      }
    } catch {
      addConsoleLog('[DB] Failed to synchronise telemetry logs.');
    } finally {
      setLoadingHistory(false);
    }
  }, [token, page, addConsoleLog]);

  const fetchAlerts = useCallback(async () => {
    if (!token) return;
    setLoadingAlerts(true);
    try {
      const res = await fetch('/api/alerts?limit=20', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts);
      }
    } catch {
      addConsoleLog('[DB] Failed to synchronise predictive alerts.');
    } finally {
      setLoadingAlerts(false);
    }
  }, [token, addConsoleLog]);

  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/readings/stats?hours=24', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      // Quiet fail
    }
  }, [token]);

  const fetchHealthCheck = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data = await res.json();
        setDbStatus(data.db);
      }
    } catch {
      // Safe fallback
    }
  }, [token]);

  // Sync data on page change, or initial load
  useEffect(() => {
    if (token) {
      fetchHistory();
      fetchAlerts();
      fetchStats();
      fetchHealthCheck();
    }
  }, [token, page, fetchHistory, fetchAlerts, fetchStats, fetchHealthCheck]);

  // Periodic statistics refresh
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      fetchStats();
      fetchHealthCheck();
    }, 15000);
    return () => clearInterval(interval);
  }, [token, fetchStats, fetchHealthCheck]);

  // POST packet handler
  const postTelemetryPacket = async () => {
    if (!token) return;
    setIsPosting(true);
    try {
      const res = await fetch('/api/readings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          temperature,
          vibration,
          humidity,
          current
        })
      });

      if (!res.ok) {
        throw new Error('Telemetry rejection packet received.');
      }
    } catch (err: any) {
      addConsoleLog(`[Ingest Fail] ${err.message}`);
    } finally {
      setIsPosting(false);
    }
  };

  // ─── Automated Stream Simulator (Live Mode) ───────────────────────────────────
  useEffect(() => {
    if (!isLiveSimulating) return;

    // Simulate real sensor noise variation around currently set overrides
    const streamInterval = setInterval(() => {
      // Add slight random walk to the set overrides to make telemetry live and realistic
      setTemperature((t) => Math.max(40, Math.min(100, t + (Math.random() - 0.5) * 1.5)));
      setVibration((v) => Math.max(1, Math.min(12, v + (Math.random() - 0.5) * 0.4)));
      setHumidity((h) => Math.max(20, Math.min(90, h + (Math.random() - 0.5) * 1.8)));
      setCurrent((c) => Math.max(5, Math.min(25, c + (Math.random() - 0.5) * 0.6)));

      postTelemetryPacket();
    }, 2200); // 2.2 second streams matching repo README

    return () => clearInterval(streamInterval);
  }, [isLiveSimulating, temperature, vibration, humidity, current]);

  // Clear alerts database operation
  const handleClearAlerts = async () => {
    if (!token) return;
    setIsClearingAlerts(true);
    addConsoleLog('[Alert Manager] Purging active predictive database logs...');
    try {
      const res = await fetch('/api/alerts', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setAlerts([]);
        addConsoleLog('[Alert Manager] Active threats database purged successfully.');
        fetchStats();
      } else {
        throw new Error('Access denied.');
      }
    } catch {
      addConsoleLog('[Alert Manager] Database flush rejected.');
    } finally {
      setIsClearingAlerts(false);
    }
  };

  // Trigger test alerts manually
  const handleInjectAlert = async () => {
    if (!token) return;
    addConsoleLog('[Simulation Engine] Ingesting predictive threat model...');
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: 'Anomalous thermal threshold crossed on secondary coolant valve block.',
          severity: 'critical',
          riskScore: 84,
          sensorData: { temperature: 84.5, vibration: 5.2, humidity, current: 18.2 }
        })
      });

      if (res.ok) {
        addConsoleLog('[Simulation Engine] Custom alert pipeline inject success.');
      }
    } catch {
      addConsoleLog('[Simulation Engine] Alert inject rejected.');
    }
  };

  // Override sliders handler
  const handleOverrideValueChange = (key: 'temperature' | 'vibration' | 'humidity' | 'current', val: number) => {
    if (key === 'temperature') setTemperature(val);
    if (key === 'vibration') setVibration(val);
    if (key === 'humidity') setHumidity(val);
    if (key === 'current') setCurrent(val);
  };

  // Convert history readings to a graph data list
  const chartData = [...historyReadings]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .map((r) => ({
      time: new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      Temp: r.temperature,
      Vibration: r.vibration,
      Humidity: r.humidity,
      Current: r.current,
      Risk: r.riskScore
    }));

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center text-zinc-500 font-mono">
        <div className="flex flex-col items-center gap-3">
          <Cpu className="w-10 h-10 text-indigo-500 animate-spin" />
          <span className="text-sm">Initiating Edge Telemetry Gateway...</span>
        </div>
      </div>
    );
  }

  // If no active authenticated session, force sign in
  if (!user) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4">
        <LoginForm onAuthSuccess={handleAuthSuccess} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-300 flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200">
      
      {/* ─── MAIN CONTROL HEADER ─────────────────────────────────────────────────── */}
      <header className="border-b border-white/5 bg-[#0a0a0a] sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-col sm:flex-row justify-between items-center gap-4">
          
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-600 border border-indigo-500 flex items-center justify-center text-white shadow-lg shadow-indigo-600/20">
              <Cpu className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="text-base font-bold font-sans text-white tracking-tight flex items-center gap-2">
                IoT Edge Machine Health Monitor
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="flex items-center gap-1 text-[10px] text-zinc-500 font-mono">
                  <Server className="w-3 h-3" /> 
                  NODE: Gateway-Primary
                </span>
                <span className="text-[10px] text-zinc-700 font-mono">•</span>
                
                {/* Database State Pill */}
                <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                  dbStatus === 'connected' 
                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                    : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${dbStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-pulse'}`} />
                  {dbStatus === 'connected' ? 'DB: MONGO ATLAS' : 'DB: IN-MEMORY FALLBACK'}
                </span>

                {/* WebSocket State Pill */}
                <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                  wsStatus === 'connected'
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                    : 'bg-red-500/10 text-red-500 border-red-500/20'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${wsStatus === 'connected' ? 'bg-indigo-400 animate-pulse' : 'bg-red-500'}`} />
                  WS: {wsStatus.toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {/* Operator Profile Widgets & Logs */}
          <div className="flex items-center gap-4">
            
            <div className="flex items-center gap-2.5 px-3 py-1.5 bg-[#0f0f0f] border border-white/5 rounded-lg">
              <UserCheck className="w-4 h-4 text-indigo-400" />
              <div className="text-left font-sans">
                <div className="text-xs font-semibold text-white leading-none">{user.name}</div>
                <div className="text-[9px] text-zinc-500 leading-none mt-0.5">{user.email}</div>
              </div>
            </div>

            <button
              onClick={handleLogOut}
              className="p-2 bg-[#0f0f0f] hover:bg-red-950/20 border border-white/5 hover:border-red-900/30 text-zinc-500 hover:text-red-400 rounded-lg transition-all cursor-pointer focus:outline-none"
              title="Terminate Secure Session"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ─── DASHBOARD CORE BODY ─────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 space-y-6">
        
        {/* Machine Warning Banner if Risk Level is Critical */}
        {latestReading && latestReading.riskScore >= 75 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 bg-red-950/40 border border-red-500/30 text-red-200 rounded-xl flex items-center gap-3.5 relative overflow-hidden"
          >
            <div className="absolute top-0 bottom-0 left-0 w-1 bg-red-500 animate-pulse" />
            <div className="p-2 bg-red-500/20 rounded-lg text-red-400">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <h4 className="text-sm font-bold tracking-tight">ALERT LOG OVERFLOW: Critical Hardware Failure Threat</h4>
              <p className="text-xs text-red-400 mt-0.5">
                Current Risk: {latestReading.riskScore}%. {prediction?.advice || 'Please review system sensor diagnostics immediately.'}
              </p>
            </div>
          </motion.div>
        )}

        {/* ─── OVERRIDE SLIDERS AND GAUGES ─── */}
        <section className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 font-mono flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-400" />
              Machine Diagnostics Panel
            </h2>

            {/* Ingestion stream toggles */}
            <div className="flex gap-3">
              <button
                onClick={() => setIsLiveSimulating(!isLiveSimulating)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-all ${
                  isLiveSimulating
                    ? 'bg-amber-600 hover:bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500 shadow-lg shadow-indigo-600/20'
                }`}
              >
                {isLiveSimulating ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                    <span>Stop Auto Streams</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Run Auto Streams</span>
                  </>
                )}
              </button>

              <button
                onClick={postTelemetryPacket}
                disabled={isPosting || isLiveSimulating}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0f0f0f] border border-white/5 hover:bg-[#161616] disabled:opacity-40 rounded-lg text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
              >
                <Radio className={`w-3.5 h-3.5 ${isPosting ? 'animate-ping' : ''}`} />
                <span>Ingest Single Packet</span>
              </button>
            </div>
          </div>

          <SensorGauge
            temperature={temperature}
            vibration={vibration}
            humidity={humidity}
            current={current}
            riskScore={latestReading?.riskScore ?? 0}
            healthMode={latestReading?.healthMode ?? 'Nominal'}
            onOverrideChange={handleOverrideValueChange}
          />
        </section>

        {/* ─── CHARTS, ALERTS, AND CONSOLE STREAM ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Analytics Line Chart (Recharts) */}
          <div className="lg:col-span-2 border border-white/5 bg-[#0f0f0f] rounded-xl p-5 shadow-lg flex flex-col h-full min-h-[350px]">
            <div className="flex justify-between items-center mb-5 shrink-0">
              <div className="flex items-center gap-2">
                <LineChartIcon className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-semibold text-white">Continuous Waveform Telemetry Trend</h3>
              </div>
              <div className="flex gap-2 text-[9px] font-mono text-zinc-500 uppercase">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-indigo-500 block" />Risk</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-orange-400 block" />Temp</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-purple-400 block" />Vib</span>
              </div>
            </div>

            <div className="flex-1 w-full min-h-[220px]">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-zinc-500 text-xs font-mono">
                  No chart trendline data available yet. Please start auto-streams.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid stroke="#27272a" strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="time" stroke="#71717a" fontSize={10} tickLine={false} />
                    <YAxis stroke="#71717a" fontSize={10} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f0f0f', borderColor: 'rgba(255,255,255,0.1)', color: '#f4f4f5', fontSize: 11, borderRadius: '8px' }}
                    />
                    <Line type="monotone" dataKey="Risk" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                    <Line type="monotone" dataKey="Temp" stroke="#fb923c" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="Vibration" stroke="#c084fc" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Active Alerts Panel */}
          <div className="lg:col-span-1 h-full">
            <AlertLogPanel
              alerts={alerts}
              onClearAll={handleClearAlerts}
              onGenerateSample={handleInjectAlert}
              loading={loadingAlerts}
              isClearing={isClearingAlerts}
            />
          </div>
        </section>

        {/* ─── HISTORICAL READINGS & TELEMETRY STREAM CONSOLE ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Paginated Historical Datatable */}
          <div className="lg:col-span-2">
            <HistoricalLogTable
              readings={historyReadings}
              total={totalReadings}
              page={page}
              limit={limit}
              onPageChange={(newPage) => setPage(newPage)}
              loading={loadingHistory}
            />
          </div>

          {/* Real-time WebSocket Gateway Logger */}
          <div className="lg:col-span-1 flex flex-col border border-white/5 bg-[#0f0f0f] rounded-xl p-5 shadow-lg h-full max-h-[415px]">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">WebSocket Gateway Console</h3>
              </div>
              <span className="text-[9px] uppercase tracking-wider font-mono px-1.5 py-0.5 rounded border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 font-bold animate-pulse">
                RECEIVING LIVE
              </span>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#121212] p-4 rounded-lg font-mono text-[10px] text-emerald-400 border border-white/5 h-64 space-y-2 select-text">
              {wsLogs.length === 0 ? (
                <div className="text-zinc-600 text-center py-20 italic">
                  Console idle. Run streams to trigger gateway traffic...
                </div>
              ) : (
                wsLogs.map((log) => (
                  <div key={log.id} className="flex gap-2 leading-relaxed">
                    <span className="text-zinc-600">[{log.time}]</span>
                    <span className="text-zinc-300 break-all">{log.msg}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Aggregate Stats Section */}
        <section className="border border-white/5 bg-[#0f0f0f]/50 rounded-xl p-5" id="stats-summary">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono">Aggregated statistics (Last 24 Hours)</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-center">
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Avg Temp</div>
              <div className="text-lg font-bold text-white font-mono mt-1">{stats.avgTemperature.toFixed(1)}°C</div>
            </div>
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Avg Vibration</div>
              <div className="text-lg font-bold text-white font-mono mt-1">{stats.avgVibration.toFixed(1)} mm/s</div>
            </div>
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Avg Humidity</div>
              <div className="text-lg font-bold text-white font-mono mt-1">{stats.avgHumidity.toFixed(1)}%</div>
            </div>
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Avg Current</div>
              <div className="text-lg font-bold text-white font-mono mt-1">{stats.avgCurrent.toFixed(1)}A</div>
            </div>
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Mean Risk</div>
              <div className="text-lg font-bold text-indigo-400 font-mono mt-1">{stats.avgRiskScore}%</div>
            </div>
            <div className="bg-[#121212] p-3 rounded-lg border border-white/5">
              <div className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Peak Risk</div>
              <div className="text-lg font-bold text-red-400 font-mono mt-1">{stats.maxRiskScore}%</div>
            </div>
          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/5 bg-[#0a0a0a] shrink-0 text-center py-4">
        <span className="text-[10px] text-zinc-600 font-mono tracking-wider">
          IoT EDGE INTELLIGENT GATEWAY • SECURITY ACCREDITED SHA-256
        </span>
      </footer>
    </div>
  );
}
