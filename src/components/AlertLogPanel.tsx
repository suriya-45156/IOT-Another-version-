import { Alert } from '../types';
import { AlertCircle, Trash2, Plus, Bell, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AlertLogPanelProps {
  alerts: Alert[];
  onClearAll: () => void;
  onGenerateSample: () => void;
  loading: boolean;
  isClearing: boolean;
}

export default function AlertLogPanel({
  alerts,
  onClearAll,
  onGenerateSample,
  loading,
  isClearing,
}: AlertLogPanelProps) {
  
  const getSeverityBadge = (sev: 'info' | 'warning' | 'critical') => {
    switch (sev) {
      case 'critical':
        return 'bg-red-500/10 text-red-400 border border-red-500/30';
      case 'warning':
        return 'bg-amber-500/10 text-amber-400 border border-amber-500/30';
      default:
        return 'bg-blue-500/10 text-blue-400 border border-blue-500/30';
    }
  };

  const getSeverityGlow = (sev: 'info' | 'warning' | 'critical') => {
    switch (sev) {
      case 'critical':
        return 'border-l-4 border-l-red-500';
      case 'warning':
        return 'border-l-4 border-l-amber-500';
      default:
        return 'border-l-4 border-l-blue-400';
    }
  };

  const formatTime = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleTimeString();
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="border border-white/5 bg-[#0f0f0f] rounded-xl overflow-hidden shadow-lg flex flex-col h-full" id="alert-logs-panel">
      <div className="px-5 py-4 border-b border-white/5 flex justify-between items-center bg-[#0a0a0a] shrink-0">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Active Predictive Alerts</h3>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={onGenerateSample}
            disabled={loading}
            className="flex items-center gap-1.5 px-2 py-1 text-[10px] uppercase tracking-wider font-mono font-bold bg-[#121212] hover:bg-[#161616] border border-white/5 rounded text-indigo-400 hover:text-indigo-300 disabled:opacity-50 cursor-pointer transition-colors"
            title="Inject predictive mock maintenance alert to server"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Test Alert</span>
          </button>

          <button
            onClick={onClearAll}
            disabled={alerts.length === 0 || isClearing}
            className="flex items-center gap-1.5 px-2 py-1 text-[10px] uppercase tracking-wider font-mono font-bold bg-red-950/20 hover:bg-red-950/40 border border-red-900/30 rounded text-red-400 hover:text-red-300 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto max-h-[400px] p-5 space-y-3 min-h-[150px]">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-10">
            <RefreshCw className="w-6 h-6 text-indigo-500 animate-spin mb-2" />
            <span className="text-xs font-mono">Synchronizing active logs...</span>
          </div>
        ) : alerts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-10 border border-dashed border-white/5 rounded-lg">
            <AlertCircle className="w-8 h-8 text-zinc-700 mb-2" />
            <span className="text-xs text-zinc-400 font-sans">System Nominal</span>
            <span className="text-[10px] text-zinc-600 font-mono mt-1">No pending maintenance alerts found.</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {alerts.map((alert) => (
              <motion.div
                key={alert._id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className={`bg-[#121212] border border-white/5 rounded-lg p-4 flex flex-col gap-2 ${getSeverityGlow(alert.severity)}`}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase font-mono ${getSeverityBadge(alert.severity)}`}>
                      {alert.severity}
                    </span>
                    <p className="text-xs font-sans text-white font-medium mt-1.5 leading-relaxed">{alert.message}</p>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 shrink-0">{formatTime(alert.timestamp)}</span>
                </div>

                {alert.sensorData && (
                  <div className="mt-2 pt-2 border-t border-white/5 grid grid-cols-4 gap-2 text-[9px] font-mono text-zinc-400 bg-[#161616] p-2 rounded">
                    <div>
                      <span className="text-zinc-600">TEMP:</span>{' '}
                      <span className="font-semibold text-zinc-300">{alert.sensorData.temperature.toFixed(1)}°C</span>
                    </div>
                    <div>
                      <span className="text-zinc-600">VIB:</span>{' '}
                      <span className="font-semibold text-zinc-300">{alert.sensorData.vibration.toFixed(1)}mm/s</span>
                    </div>
                    <div>
                      <span className="text-zinc-600">HUM:</span>{' '}
                      <span className="font-semibold text-zinc-300">{alert.sensorData.humidity.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-zinc-600">CURR:</span>{' '}
                      <span className="font-semibold text-zinc-300">{alert.sensorData.current.toFixed(1)}A</span>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
