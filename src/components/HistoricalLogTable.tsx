import { SensorReading } from '../types';
import { Calendar, ChevronLeft, ChevronRight, HardDrive } from 'lucide-react';

interface HistoricalLogTableProps {
  readings: SensorReading[];
  total: number;
  page: number;
  limit: number;
  onPageChange: (newPage: number) => void;
  loading: boolean;
}

export default function HistoricalLogTable({
  readings,
  total,
  page,
  limit,
  onPageChange,
  loading,
}: HistoricalLogTableProps) {
  const totalPages = Math.ceil(total / limit) || 1;

  const getModeStyles = (mode: 'Nominal' | 'Warning' | 'Critical') => {
    switch (mode) {
      case 'Critical':
        return 'bg-red-500/10 text-red-400 border border-red-500/20';
      case 'Warning':
        return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
      default:
        return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    }
  };

  const formatTimestamp = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString() + ' (' + d.toLocaleDateString() + ')';
    } catch {
      return isoString;
    }
  };

  return (
    <div className="border border-white/5 bg-[#0f0f0f] rounded-xl overflow-hidden shadow-lg" id="historical-logs-table">
      <div className="px-5 py-4 border-b border-white/5 flex justify-between items-center bg-[#0a0a0a]">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Historical Telemetry Logs</h3>
        </div>
        <span className="text-xs text-zinc-500 font-mono">
          Total Packets: {total}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/5 bg-[#121212] text-[10px] uppercase font-mono tracking-wider text-zinc-400">
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-5 py-3">Temp (°C)</th>
              <th className="px-5 py-3">Vibration (mm/s)</th>
              <th className="px-5 py-3">Humidity (%)</th>
              <th className="px-5 py-3">Current (A)</th>
              <th className="px-5 py-3">Risk Score</th>
              <th className="px-5 py-3 text-right">Health State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs font-mono text-zinc-300">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-zinc-500">
                  <div className="inline-block w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-400 rounded-full animate-spin mb-2" />
                  <div>Fetching gateway records...</div>
                </td>
              </tr>
            ) : readings.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-zinc-500">
                  No telemetry packets logged yet.
                </td>
              </tr>
            ) : (
              readings.map((reading) => (
                <tr key={reading._id} className="hover:bg-[#161616] transition-colors">
                  <td className="px-5 py-3 flex items-center gap-1.5 text-zinc-500">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatTimestamp(reading.timestamp)}</span>
                  </td>
                  <td className="px-5 py-3 font-semibold text-white">{reading.temperature.toFixed(1)}</td>
                  <td className="px-5 py-3">{reading.vibration.toFixed(1)}</td>
                  <td className="px-5 py-3">{reading.humidity.toFixed(1)}</td>
                  <td className="px-5 py-3">{reading.current.toFixed(1)}</td>
                  <td className="px-5 py-3">
                    <span className={`font-semibold ${reading.riskScore >= 75 ? 'text-red-400' : (reading.riskScore >= 50 ? 'text-amber-400' : 'text-emerald-400')}`}>
                      {reading.riskScore}%
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getModeStyles(reading.healthMode)}`}>
                      {reading.healthMode}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between bg-[#0a0a0a]">
          <span className="text-xs text-zinc-400 font-sans">
            Page <span className="font-semibold text-white">{page}</span> of{' '}
            <span className="font-semibold text-white">{totalPages}</span>
          </span>

          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1 || loading}
              className="p-1.5 rounded bg-[#121212] border border-white/5 text-zinc-400 hover:text-white hover:bg-[#161616] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page === totalPages || loading}
              className="p-1.5 rounded bg-[#121212] border border-white/5 text-zinc-400 hover:text-white hover:bg-[#161616] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
