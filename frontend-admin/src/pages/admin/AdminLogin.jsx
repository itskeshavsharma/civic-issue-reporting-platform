import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  Building2,
  Shield,
  Eye,
  EyeOff,
} from 'lucide-react';

const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const { login, authError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/admin/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!email.trim() || !password.trim()) {
      setFormError('Please enter both your municipal official email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen civic-mesh-hero flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden font-sans">
      {/* Header Container with Brand Emblem */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center z-10 px-4">
        <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-white shadow-sm border border-[#e3e8ee] mb-4">
          <img
            src="/logo.png"
            alt="Civic Official Logo"
            className="w-14 h-14 object-contain"
          />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0d253d] tracking-tight">
          Civic<span className="text-[#533afd]">Console</span>
        </h1>
        <p className="mt-1 text-sm text-[#64748d] font-medium">
          5-Tier Municipal Governance & Operational Redressal Portal
        </p>
      </div>

      {/* Login Card */}
      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md z-10 px-4">
        <div className="bg-white border border-[#e3e8ee] shadow-[0_12px_32px_rgba(0,55,112,0.08)] rounded-2xl p-6 sm:p-8">
          {/* Security Notice Pill */}
          <div className="mb-6 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#533afd]/6 border border-[#533afd]/20 text-[#0d253d] text-xs font-semibold justify-center">
            <Building2 className="w-4 h-4 text-[#533afd] shrink-0" />
            <span>Authorized Municipal Staff & Officers Only</span>
          </div>

          {/* Error Banner */}
          {(formError || authError) && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs sm:text-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">
                {formError || authError}
              </div>
            </div>
          )}

          {/* Strict Credential Form: Email & Password */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold uppercase tracking-wider text-[#273951] mb-1.5"
              >
                Official Municipal Email
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748d]">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@municipal.gov"
                  className="block w-full pl-10 pr-4 py-2.5 bg-white border border-[#cbd5e1] rounded-xl text-[#0d253d] placeholder-[#64748d] text-sm focus:outline-none focus:ring-2 focus:ring-[#533afd]/30 focus:border-[#533afd] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold uppercase tracking-wider text-[#273951] mb-1.5"
              >
                Security Password
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748d]">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="block w-full pl-10 pr-10 py-2.5 bg-white border border-[#cbd5e1] rounded-xl text-[#0d253d] placeholder-[#64748d] text-sm focus:outline-none focus:ring-2 focus:ring-[#533afd]/30 focus:border-[#533afd] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748d] hover:text-[#0d253d] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-full text-sm font-semibold text-white bg-[#533afd] hover:bg-[#4434d4] active:bg-[#2e2b8c] focus:outline-none focus:ring-2 focus:ring-[#533afd] focus:ring-offset-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  <span>Sign In to Municipal Console</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Security Footer Notice */}
        <p className="mt-5 text-center text-xs text-[#64748d] font-medium">
          Protected municipal system. Role permissions strictly enforced by backend authority.
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
