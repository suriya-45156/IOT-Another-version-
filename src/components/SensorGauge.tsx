import { Thermometer, Activity, Droplets, Zap, AlertTriangle, ShieldCheck, Flame } from 'lucide-react';
import { motion } from 'motion/react';

interface SensorGaugeProps {
  temperature: number;
  vibration: number;
  humidity: number;
  current: number;
  riskScore: number;
  healthMode: 'Nominal' | 'Warning' | 'Critical';
  onOverrideChange: (key: 'temperature' | 'vibration' | 'humidity' | 'current', val: number) => void;
}

export default function SensorGauge({
  temperature,
  vibration,
  humidity,
  current,
  riskScore,
  healthMode,
  onOverrideChange,
}: SensorGaugeProps) {
  
  // Risk Score color helpers
  const getRiskColor = (score: number) => {
    if (score >= 75) return { border: 'border-red-500/40', text: 'text-red-400', bg: 'bg-red-500', glow: 'shadow-red-500/20' };
    if (score >= 50) return { border: 'border-amber-500/40', text: 'text-amber-400', bg: 'bg-amber-500', glow: 'shadow-amber-500/20' };
    return { border: 'border-emerald-500/40', text: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'shadow-emerald-500/20' };
  };

  const riskMeta = getRiskColor(riskScore);

  const statsList = [
    {
      key: 'temperature' as const,
      name: 'Chamber Temp',
      value: temperature,
      unit: '°C',
      icon: Thermometer,
      min: 40,
      max: 100,
      step: 0.1,
      accent: 'text-orange-400',
      barBg: 'bg-orange-500',
      shadow: 'shadow-orange-500/10'
    },
    {
      key: 'vibration' as const,
      name: 'Vibration Speed',
      value: vibration,
      unit: 'mm/s',
      icon: Activity,
      min: 1.0,
      max: 12.0,
      step: 0.1,
      accent: 'text-purple-400',
      barBg: 'bg-purple-500',
      shadow: 'shadow-purple-500/10'
    },
    {
      key: 'humidity' as const,
      name: 'Chamber Humidity',
      value: humidity,
      unit: '%',
      icon: Droplets,
      min: 20,
      max: 90,
      step: 0.1,
      accent: 'text-blue-400',
      barBg: 'bg-blue-500',
      shadow: 'shadow-blue-500/10'
    },
    {
      key: 'current' as const,
      name: 'Motor Current',
      value: current,
      unit: 'A',
      icon: Zap,
      min: 5.0,
      max: 25.0,
      step: 0.1,
      accent: 'text-amber-400',
      barBg: 'bg-amber-500',
      shadow: 'shadow-amber-500/10'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4" id="sensor-grids">
      {/* Risk Score Gauge Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`lg:col-span-1 border rounded-xl p-5 bg-[#0f0f0f] shadow-lg ${riskMeta.glow} ${riskMeta.border} relative overflow-hidden`}
      >
        <div className="absolute top-0 right-0 p-3">
          {healthMode === 'Critical' ? (
            <Flame className="w-5 h-5 text-red-500 animate-bounce" />
          ) : healthMode === 'Warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
          )}
        </div>
        <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">ML RISK ENGINE</span>
        <h3 className="text-sm font-semibold text-zinc-300 mt-1">Health Score</h3>
        
        <div className="flex flex-col items-center justify-center py-5 relative">
          <span className={`text-5xl font-extrabold tracking-tighter ${riskMeta.text} font-mono`}>
            {riskScore}%
          </span>
          <span className={`text-xs uppercase tracking-widest font-mono mt-2 font-bold px-2 py-0.5 rounded ${riskMeta.bg}/10 ${riskMeta.text}`}>
            {healthMode}
          </span>
        </div>

        <div className="w-full bg-[#121212] h-2 rounded-full overflow-hidden">
          <div
            className={`h-full ${riskMeta.bg} transition-all duration-300`}
            style={{ width: `${riskScore}%` }}
          />
        </div>
      </motion.div>

      {/* Numerical Metrics Cards */}
      {statsList.map((stat, idx) => {
        const Icon = stat.icon;
        const progress = ((stat.value - stat.min) / (stat.max - stat.min)) * 100;
        
        return (
          <motion.div
            key={stat.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={`border border-white/5 rounded-xl p-5 bg-[#0f0f0f] hover:bg-[#161616] transition-all ${stat.shadow} relative`}
          >
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">SENSOR</span>
                <h3 className="text-sm font-semibold text-zinc-300 mt-1">{stat.name}</h3>
              </div>
              <div className={`p-1.5 rounded-lg bg-[#121212] border border-white/5 ${stat.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>

            <div className="my-4">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-white font-mono">{stat.value.toFixed(1)}</span>
                <span className="text-xs text-zinc-400 font-sans font-medium">{stat.unit}</span>
              </div>
            </div>

            {/* Simulated progress visual */}
            <div className="w-full bg-[#121212] h-1.5 rounded-full overflow-hidden mb-4">
              <div
                className={`h-full ${stat.barBg} transition-all duration-300`}
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>

            {/* Slider control override */}
            <div className="mt-4 pt-4 border-t border-white/5">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[9px] uppercase font-mono tracking-wider text-zinc-400">Override Sim</span>
                <span className="text-[10px] font-mono text-indigo-400">{stat.value.toFixed(1)}{stat.unit}</span>
              </div>
              <input
                type="range"
                min={stat.min}
                max={stat.max}
                step={stat.step}
                value={stat.value}
                onChange={(e) => onOverrideChange(stat.key, parseFloat(e.target.value))}
                className="w-full accent-indigo-500 h-1 bg-[#121212] rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-[8px] text-zinc-600 font-mono mt-1">
                <span>{stat.min}</span>
                <span>{stat.max}</span>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
