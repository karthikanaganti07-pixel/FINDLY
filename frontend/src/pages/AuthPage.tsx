import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, Shield, Sparkles, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/Logo';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login',
  );
  const { login, register, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
        setError('Password must be at least 8 characters and include both letters and numbers.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        navigate(u.role === 'admin' ? '/admin' : '/dashboard');
      } else {
        await register({ name, email, password, phone, department });
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: 'user' | 'admin') => {
    setError('');
    setLoading(true);
    try {
      const u = await demoLogin(role);
      navigate(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err: any) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4.25rem)] nb-grid-bg flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <Logo size="lg" />
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-[#171717] pt-1">
            {mode === 'login' ? 'Sign In to FINDLY' : 'Create Account'}
          </h1>
          <p className="font-mono-tech text-xs text-[#171717]/70 uppercase">
            {mode === 'login'
              ? 'Access your reports, AI matches, and claim verification'
              : 'Join the campus lost & found intelligence network'}
          </p>
        </div>

        {/* One-Click Hackathon Demo Box */}
        <div className="bg-[#D5FF3F] border-2 border-[#171717] shadow-[5px_5px_0px_#171717] p-4 space-y-3">
          <div className="flex items-center gap-1.5 font-mono-tech text-xs font-bold uppercase text-[#171717]">
            <Sparkles className="w-4 h-4" />
            <span>Instant Demo Access (Judges)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('user')}
              className="nb-btn nb-btn-white px-3 py-2.5 text-xs uppercase"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#244BFF]" />
              <span>Demo User (Maya)</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('admin')}
              className="nb-btn nb-btn-black px-3 py-2.5 text-xs uppercase"
            >
              <Shield className="w-3.5 h-3.5 text-[#D5FF3F]" />
              <span>Demo Admin (Jordan)</span>
            </button>
          </div>
        </div>

        {/* Main Auth Card */}
        <div className="nb-box-lg p-6 sm:p-7">
          <div className="grid grid-cols-2 border-2 border-[#171717] bg-[#F5F0E6] p-1 mb-6 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 font-display text-xs font-bold uppercase transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#244BFF] text-white border-2 border-[#171717]'
                  : 'text-[#171717]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 font-display text-xs font-bold uppercase transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#244BFF] text-white border-2 border-[#171717]'
                  : 'text-[#171717]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Johnson"
                  className="nb-input"
                />
              </div>
            )}

            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#171717]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="nb-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#171717]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register' ? '8+ chars with letters & numbers' : 'Enter password'
                  }
                  className="nb-input pl-10"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Computer Science"
                    className="nb-input"
                  />
                </div>
                <div>
                  <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                    Phone (Private)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="555-0199"
                    className="nb-input"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full nb-btn nb-btn-cobalt py-3 text-xs uppercase"
            >
              {loading
                ? 'AUTHENTICATING...'
                : mode === 'login'
                ? 'SIGN IN TO FINDLY'
                : 'CREATE FINDLY ACCOUNT'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
