/**
 * Registration flow state — mirrors web `RegistrationContext` exactly:
 * everything lives in memory ONLY (never persisted), so a lost app instance
 * can't resume a half-finished signup. Non-sensitive fields (name, hall
 * ticket, college) are kept just so Back/Next doesn't re-ask.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface RegistrationState {
  phone: string;
  registrationToken: string | null;
  tokenExpiresAt: number | null;
  resendAfterSeconds: number;
  idCardUploaded: boolean;
  idCardPreview: string | null;
  fullName: string;
  hallTicketNumber: string;
  collegeId: string;
}

interface RegistrationContextValue extends RegistrationState {
  hasValidToken: boolean;
  setPhone: (phone: string) => void;
  setResendAfter: (seconds: number) => void;
  setVerified: (phone: string, registrationToken: string, expiresIn: number) => void;
  setIdCard: (uploaded: boolean, preview?: string | null) => void;
  setStudentDetails: (fields: Partial<Pick<RegistrationState, 'fullName' | 'hallTicketNumber' | 'collegeId'>>) => void;
  reset: () => void;
}

const RegistrationContext = createContext<RegistrationContextValue | null>(null);

const initialState: RegistrationState = {
  phone: '',
  registrationToken: null,
  tokenExpiresAt: null,
  resendAfterSeconds: 30,
  idCardUploaded: false,
  idCardPreview: null,
  fullName: '',
  hallTicketNumber: '',
  collegeId: '',
};

export function RegistrationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<RegistrationState>(initialState);
  // Wall-clock expiry is tracked via interval callbacks (never Date.now() in render).
  const [tokenExpired, setTokenExpired] = useState(false);

  useEffect(() => {
    const expiresAt = state.tokenExpiresAt;
    if (!expiresAt) return;
    const id = setInterval(() => setTokenExpired(Date.now() >= expiresAt), 10_000);
    return () => clearInterval(id);
  }, [state.tokenExpiresAt]);

  const setPhone = useCallback((phone: string) => setState((s) => ({ ...s, phone })), []);

  const setResendAfter = useCallback(
    (resendAfterSeconds: number) => setState((s) => ({ ...s, resendAfterSeconds })),
    [],
  );

  const setVerified = useCallback((phone: string, registrationToken: string, expiresIn: number) => {
    const expiresAt = Date.now() + expiresIn * 1000;
    setState((s) => ({
      ...s,
      phone,
      registrationToken,
      tokenExpiresAt: expiresAt,
    }));
    setTokenExpired(false);
  }, []);

  const setIdCard = useCallback(
    (uploaded: boolean, preview: string | null = null) =>
      setState((s) => ({ ...s, idCardUploaded: uploaded, idCardPreview: uploaded ? preview : null })),
    [],
  );

  const setStudentDetails = useCallback(
    (fields: Partial<Pick<RegistrationState, 'fullName' | 'hallTicketNumber' | 'collegeId'>>) =>
      setState((s) => ({ ...s, ...fields })),
    [],
  );

  const reset = useCallback(() => setState(initialState), []);

  const hasValidToken = Boolean(state.registrationToken && state.tokenExpiresAt) && !tokenExpired;

  const value = useMemo(
    () => ({
      ...state,
      hasValidToken,
      setPhone,
      setResendAfter,
      setVerified,
      setIdCard,
      setStudentDetails,
      reset,
    }),
    [state, hasValidToken, setPhone, setResendAfter, setVerified, setIdCard, setStudentDetails, reset],
  );

  return (
    <RegistrationContext.Provider value={value}>{children}</RegistrationContext.Provider>
  );
}

export function useRegistration(): RegistrationContextValue {
  const ctx = useContext(RegistrationContext);
  if (!ctx) throw new Error('useRegistration must be used within RegistrationProvider');
  return ctx;
}
