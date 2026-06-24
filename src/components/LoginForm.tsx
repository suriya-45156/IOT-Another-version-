import React, { useState } from 'react';
import { Eye, EyeOff, Shield, User, Mail, Lock, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LoginFormProps {
  onAuthSuccess: (token: string, user: { id: string; email: string; name: string }) => void;
}

export default function LoginForm({ onAuthSuccess }: LoginFormProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const url = isLogin ? '/api/auth/login' : '/api/auth/register';
    const payload = isLogin ? { email, password } : { email, password, name };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed. Please try again.');
      }

      onAuthSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemo = () => {
    onAuthSuccess('demo_token_123456789_bypass', {
      id: 'demo_user_01',
      email: 'guest@edge-monitor.io',
      name: 'Guest Engineer'
    });
  };

  return (
    <div className="w-full max-w-md mx-auto" id="login-container">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="backdrop-blur-xl bg-[#0f0f0f] border border-white/10 rounded-2xl p-8 shadow-2xl shadow-indigo-600/20 relative overflow-hidden"
      >
        {/* Glow accent */}
        <div className="absolute top-0 left-1/4 right-1/4 h-[1px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-40 h-20 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="text-center mb-8 relative">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-950/50 border border-indigo-800/40 text-indigo-400 mb-3">
            <Shield className="w-6 h-6 animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white font-sans">
            {isLogin ? 'IoT Gateway Secure Login' : 'Register New Gateway Account'}
          </h2>
          <p className="text-xs text-zinc-400 mt-2 font-sans">
            {isLogin 
              ? 'Authorized personnel only. Please sign in to verify machine state.' 
              : 'Create a new operator account with full edge permissions.'}
          </p>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-3 bg-red-950/50 border border-red-800/50 text-red-400 rounded-lg text-xs font-mono flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping shrink-0" />
            <span className="flex-1">{error}</span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <AnimatePresence mode="popLayout">
            {!isLogin && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                key="name-input"
                className="space-y-1.5"
              >
                <label className="text-xs font-mono text-zinc-500 uppercase block">Operator Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" />
                  <input
                    type="text"
                    required={!isLogin}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="w-full pl-10 pr-4 py-2 bg-[#161616] border border-white/5 rounded-lg text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 transition-colors font-sans"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-zinc-500 uppercase block">Operator Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@edge-gateway.local"
                className="w-full pl-10 pr-4 py-2 bg-[#161616] border border-white/5 rounded-lg text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 transition-colors font-sans"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-zinc-500 uppercase block">Security Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2 bg-[#161616] border border-white/5 rounded-lg text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 transition-colors font-sans"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 h-4 w-4 text-zinc-600 hover:text-zinc-400 focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg text-sm focus:outline-none transition-all flex items-center justify-center gap-2 mt-6 cursor-pointer disabled:opacity-55 active:scale-[0.98] shadow-lg shadow-indigo-600/20"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>{isLogin ? 'Verify Credentials' : 'Create & Register'}</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-3 items-center justify-center">
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="text-xs text-zinc-500 hover:text-indigo-400 transition-colors font-sans focus:outline-none underline decoration-zinc-800 hover:decoration-indigo-500"
          >
            {isLogin ? "Don't have an account? Register here" : 'Already registered? Log in here'}
          </button>

          <div className="w-full flex items-center justify-center gap-2 py-2">
            <div className="h-[1px] bg-white/5 flex-1" />
            <span className="text-[10px] uppercase font-mono tracking-widest text-zinc-600">OR</span>
            <div className="h-[1px] bg-white/5 flex-1" />
          </div>

          <button
            type="button"
            onClick={loginAsDemo}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium font-sans flex items-center gap-1.5 focus:outline-none border border-indigo-500/20 px-3 py-1.5 rounded-md bg-indigo-950/20 hover:bg-indigo-950/40 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Bypass with Demo Account (Guest Mode)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
