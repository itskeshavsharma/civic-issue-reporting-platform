import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../config/firebase';
import axiosClient from '../api/axiosClient';

const STAFF_BLOCK_MESSAGE =
  'This account is registered as Municipal Staff. Please sign in through the Admin Portal.';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

const clearCitizenLocalAuthState = () => {
  try {
    localStorage.removeItem('civic_user_role');
    localStorage.removeItem('civic_user_profile');
    localStorage.removeItem('civic_profile');
    sessionStorage.removeItem('civic_user_role');
    sessionStorage.removeItem('civic_officer_profile');
    sessionStorage.removeItem('civic_officer_token');
  } catch {
    /* ignore storage errors */
  }
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const verifyingRef = useRef(false);

  /**
   * Authoritative backend check via GET /api/auth/me.
   * Strictly allows ONLY role === 'citizen'. Any staff role is immediately
   * signed out from Firebase Auth with local state cleared.
   */
  const verifyCitizenRole = async (firebaseUser, forceRefreshToken = false) => {
    const token = await firebaseUser.getIdToken(forceRefreshToken);
    const res = await axiosClient.get('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = res?.data;
    const role = data?.role || data?.user?.role;

    if (role !== 'citizen') {
      await signOut(auth).catch(() => {});
      clearCitizenLocalAuthState();
      setCurrentUser(null);
      setUserProfile(null);
      setAuthError(STAFF_BLOCK_MESSAGE);
      const err = new Error(STAFF_BLOCK_MESSAGE);
      err.code = 'auth/staff-not-allowed';
      throw err;
    }

    const profile = data?.user || data;
    setCurrentUser(firebaseUser);
    setUserProfile(profile);
    setAuthError('');
    try {
      localStorage.setItem('civic_user_role', 'citizen');
    } catch {
      /* ignore */
    }
    return { firebaseUser, profile };
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (verifyingRef.current) return;

      if (!user) {
        setCurrentUser(null);
        setUserProfile(null);
        setLoading(false);
        return;
      }

      try {
        await verifyCitizenRole(user, false);
      } catch (err) {
        const status = err?.response?.status;
        if (err?.code === 'auth/staff-not-allowed' || status === 403 || status === 401) {
          await signOut(auth).catch(() => {});
          clearCitizenLocalAuthState();
          setCurrentUser(null);
          setUserProfile(null);
          setAuthError(
            err?.code === 'auth/staff-not-allowed'
              ? STAFF_BLOCK_MESSAGE
              : err?.response?.data?.message || 'Session expired or unauthorized. Please sign in again.'
          );
        } else {
          // Temporary network failure on restore: do not grant unverified access to protected routes
          console.warn('[Citizen AuthContext] Role verification check warning:', err.message);
          setCurrentUser(null);
          setUserProfile(null);
          setAuthError('Unable to verify your account right now. Please try signing in again.');
        }
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    setAuthError('');
    verifyingRef.current = true;
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      return await verifyCitizenRole(credential.user, true);
    } catch (err) {
      if (err?.code === 'auth/staff-not-allowed') {
        throw err;
      }
      await signOut(auth).catch(() => {});
      clearCitizenLocalAuthState();
      setCurrentUser(null);
      setUserProfile(null);
      if (err?.response?.status === 403) {
        const msg = err?.response?.data?.message || STAFF_BLOCK_MESSAGE;
        setAuthError(msg);
        throw new Error(msg);
      }
      throw err;
    } finally {
      verifyingRef.current = false;
    }
  };

  const loginWithEmail = async (email, password) => {
    setAuthError('');
    verifyingRef.current = true;
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      return await verifyCitizenRole(credential.user, true);
    } catch (err) {
      if (err?.code === 'auth/staff-not-allowed') {
        throw err;
      }
      // If Firebase auth succeeded but backend check failed, make sure we sign out cleanly
      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
        clearCitizenLocalAuthState();
      }
      setCurrentUser(null);
      setUserProfile(null);
      if (err?.response?.status === 403) {
        const msg = err?.response?.data?.message || STAFF_BLOCK_MESSAGE;
        setAuthError(msg);
        throw new Error(msg);
      }
      throw err;
    } finally {
      verifyingRef.current = false;
    }
  };

  const registerWithEmail = (name, email) => {
    // TODO: Replace frontend demo OTP with backend /auth/send-otp and /auth/verify-otp APIs.
    setCurrentUser({
      name,
      email,
      isAuthenticated: true,
    });
  };

  const logout = async () => {
    setAuthError('');
    clearCitizenLocalAuthState();
    setCurrentUser(null);
    setUserProfile(null);
    return signOut(auth);
  };

  const value = {
    currentUser,
    userProfile,
    authError,
    setAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    logout,
    loading,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
