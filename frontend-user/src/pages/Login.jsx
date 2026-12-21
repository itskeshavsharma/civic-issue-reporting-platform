import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Mail,
  Lock,
  Loader2,
  Globe2,
  User,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';

const Login = () => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const otpInputRefs = useRef([]);

  const {
    currentUser,
    authError,
    setAuthError,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
  } = useAuth();

  const navigate = useNavigate();

  // Redirect already-verified citizens away from /login
  useEffect(() => {
    if (currentUser) {
      navigate('/', { replace: true });
    }
  }, [currentUser, navigate]);

  // Surface any auto-logout staff rejection error from AuthContext
  useEffect(() => {
    if (authError) {
      setError(authError);
    }
  }, [authError]);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAuthError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const result = await loginWithEmail(email, password);
      if (result && result.profile?.role === 'citizen') {
        navigate('/', { replace: true });
      }
    } catch (err) {
      console.error(err);
      let message = err?.message || 'Authentication failed.';
      if (err?.code === 'auth/invalid-email') {
        message = 'Please enter a valid email address.';
      } else if (
        err?.code === 'auth/invalid-credential' ||
        err?.code === 'auth/wrong-password' ||
        err?.code === 'auth/user-not-found'
      ) {
        message = 'Invalid email or password.';
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    // TODO: Replace frontend demo OTP with backend /auth/send-otp and /auth/verify-otp APIs.
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(newOtp);
    setOtpMode(true);
    setResendCooldown(30);
    setOtp(['', '', '', '', '', '']);
  };

  const handleVerifyOtp = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const enteredOtp = otp.join('');
    if (enteredOtp.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }

    if (enteredOtp !== generatedOtp) {
      setError('Invalid OTP. Please try again.');
      return;
    }

    registerWithEmail(name, email);
    navigate('/');
  };

  const handleResendOtp = () => {
    if (resendCooldown > 0) return;
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(newOtp);
    setOtp(['', '', '', '', '', '']);
    setResendCooldown(30);
    setError('');
    setSuccessMsg('A new OTP has been generated.');
  };

  const handleChangeEmail = () => {
    setOtpMode(false);
    setError('');
    setSuccessMsg('');
    setOtp(['', '', '', '', '', '']);
  };

  const handleOtpChange = (index, value) => {
    if (!/^[0-9]*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto focus next
    if (value !== '' && index < 5) {
      otpInputRefs.current[index + 1].focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && otp[index] === '' && index > 0) {
      otpInputRefs.current[index - 1].focus();
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setAuthError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result && result.profile?.role === 'citizen') {
        navigate('/', { replace: true });
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Failed to sign in with Google.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (registering) => {
    setIsRegistering(registering);
    setOtpMode(false);
    setError('');
    setAuthError('');
    setSuccessMsg('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <div className="max-w-md w-full space-y-6 bg-white p-6 sm:p-8 rounded-lg border border-slate-200 relative">

        {/* Demo OTP display */}
        {otpMode && (
          <div className="absolute -top-12 left-0 right-0 text-center">
            <span className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2.5 py-1 rounded border border-yellow-200">
              Demo OTP: {generatedOtp}
            </span>
          </div>
        )}

        {/* Header */}
        <div className="text-center">
          <div className="mx-auto h-14 w-14 p-1.5 bg-white rounded-lg flex items-center justify-center mb-3 border border-slate-200">
            <img src="/logo.png" alt="CivicSathi Logo" className="h-full w-full object-contain" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {otpMode ? 'Verify your email' : 'CivicSathi'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {otpMode
              ? 'Enter the 6-digit OTP sent to your email'
              : 'Report local civic issues and track resolution progress'}
          </p>
          {otpMode && (
            <p className="mt-1 text-sm font-medium text-slate-900 break-all">{email}</p>
          )}
        </div>

        {/* Alerts */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-md text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span className="leading-snug font-medium break-words">{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-md text-sm text-center font-medium">
            {successMsg}
          </div>
        )}

        {!otpMode && (
          <>
            {/* Login / Register Toggle */}
            <div className="flex bg-slate-100 border border-slate-200 p-1 rounded-md">
              <button
                type="button"
                className={`flex-1 min-h-[38px] py-1.5 text-sm font-semibold rounded transition-colors cursor-pointer ${!isRegistering
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                onClick={() => switchMode(false)}
              >
                Login
              </button>
              <button
                type="button"
                className={`flex-1 min-h-[38px] py-1.5 text-sm font-semibold rounded transition-colors cursor-pointer ${isRegistering
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                onClick={() => switchMode(true)}
              >
                Register
              </button>
            </div>

            {/* Form */}
            <form className="mt-6 space-y-4" onSubmit={isRegistering ? handleSendOtp : handleLoginSubmit}>
              <div className="space-y-3.5">

                {isRegistering && (
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      required
                      className="block w-full pl-10 pr-3 py-2.5 min-h-[44px] border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 bg-white text-sm"
                      placeholder="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                )}

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    className="block w-full pl-10 pr-3 py-2.5 min-h-[44px] border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 bg-white text-sm"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                {!isRegistering && (
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="current-password"
                      className="block w-full pl-10 pr-11 py-2.5 min-h-[44px] border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 bg-white text-sm"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] flex justify-center items-center py-2.5 px-4 border border-transparent text-sm font-semibold rounded-md text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-900 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="animate-spin h-5 w-5" />
                ) : (
                  isRegistering ? 'Send OTP' : 'Sign In'
                )}
              </button>
            </form>

            {/* Divider & Google Login */}
            <div className="mt-5">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-white text-slate-500 uppercase tracking-wider">Or continue with</span>
                </div>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[44px] flex items-center justify-center px-4 py-2.5 border border-slate-300 rounded-md text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-900/30 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Globe2 className="h-4 w-4 mr-2 text-blue-900" />
                  Sign in with Google
                </button>
              </div>
            </div>
          </>
        )}

        {otpMode && (
          <form className="mt-6 space-y-5" onSubmit={handleVerifyOtp}>
            <div className="flex justify-between gap-1.5 sm:gap-2">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (otpInputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className="w-full min-w-0 h-12 sm:h-14 text-center text-xl sm:text-2xl font-bold tabular-nums border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 bg-white"
                />
              ))}
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] flex justify-center items-center py-2.5 px-4 border border-transparent text-sm font-semibold rounded-md text-white bg-blue-900 hover:bg-blue-800 active:bg-blue-950 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-900 transition-colors cursor-pointer"
            >
              Verify OTP
            </button>

            <div className="flex flex-col space-y-2 pt-1">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0}
                className="min-h-[40px] text-sm font-medium text-blue-900 hover:text-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={handleChangeEmail}
                className="min-h-[40px] text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Change Email
              </button>
            </div>
          </form>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-slate-500 mt-4">
          By continuing, you agree to use CivicSathi responsibly.
        </p>

      </div>
    </div>
  );
};

export default Login;