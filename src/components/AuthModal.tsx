import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { AuthUser, requiresTotpMfa, resolveUserRole } from "../config/auth";
import { supabase } from "../lib/supabase";

interface AuthModalProps {
  isOpen: boolean;
  user: AuthUser | null;
  isAdminVerified: boolean;
  mfaPendingEmail: string | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
}

type AuthMode = "signin" | "signup";
type ModalStep = "credentials" | "totp-enroll" | "totp-verify";

function buildSafeQrImageSrc(rawQr: string): string | null {
  const trimmed = rawQr.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:image/svg+xml")) {
    return trimmed;
  }

  if (trimmed.startsWith("<svg")) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
  }

  return null;
}

export function AuthModal({
  isOpen,
  user,
  isAdminVerified,
  mfaPendingEmail,
  onClose,
  onAuthenticated,
  onSignOut,
  onOpenAdmin,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [step, setStep] = useState<ModalStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrImageSrc, setQrImageSrc] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const beginTotpFlow = useCallback(async (targetEmail: string) => {
    if (!supabase) {
      setError("Authentication service is not configured.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    setEmail(targetEmail);
    setTotpCode("");

    try {
      const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) {
        setError(factorsError.message || "Could not check authenticator setup.");
        return;
      }

      const totpFactors = factorsData?.totp ?? [];
      const verifiedFactor = totpFactors.find((f) => f.status === "verified");

      if (verifiedFactor) {
        setFactorId(verifiedFactor.id);
        setQrImageSrc(null);
        setTotpSecret(null);
        setStep("totp-verify");
        setNotice("Open Google Authenticator and enter the 6-digit code for Flexal.");
        return;
      }

      // Clean up any abandoned unverified factors before enrolling a fresh one
      const unverifiedFactors = (factorsData?.all ?? []).filter(
        (f) => f.factor_type === "totp" && f.status !== "verified"
      );
      for (const stale of unverifiedFactors) {
        try {
          await supabase.auth.mfa.unenroll({ factorId: stale.id });
        } catch {
          // Ignore stale cleanup failures
        }
      }

      const { data: enrollData, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Flexal Authenticator ${Date.now()}`,
        issuer: "Flexal",
      });

      if (enrollError || !enrollData?.id) {
        setError(
          enrollError?.message ||
            "Could not start Google Authenticator setup. Confirm TOTP MFA is enabled in Supabase."
        );
        return;
      }

      setFactorId(enrollData.id);
      setQrImageSrc(buildSafeQrImageSrc(enrollData.totp?.qr_code ?? ""));
      setTotpSecret(enrollData.totp?.secret ?? null);
      setStep("totp-enroll");
      setNotice("Scan this QR code with Google Authenticator, then enter the 6-digit code below.");
    } catch {
      setError("Could not initialize Google Authenticator right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && !user && mfaPendingEmail && step === "credentials") {
      void beginTotpFlow(mfaPendingEmail);
    }
  }, [isOpen, user, mfaPendingEmail, step, beginTotpFlow]);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setNotice(null);
      setPassword("");
      setShowPassword(false);
      setTotpCode("");
      setCopiedSecret(false);
      if (!mfaPendingEmail) {
        setStep("credentials");
        setFactorId(null);
        setQrImageSrc(null);
        setTotpSecret(null);
      }
    }
  }, [isOpen, mfaPendingEmail]);

  if (!isOpen) return null;

  async function finalizeAuthenticatedUser() {
    if (!supabase) return;
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user?.email) {
      setError("Signed in, but could not verify your account session. Please try again.");
      return;
    }

    const verifiedEmail = userData.user.email.trim().toLowerCase();
    const authenticatedUser: AuthUser = {
      id: userData.user.id,
      email: verifiedEmail,
      role: resolveUserRole(verifiedEmail),
    };

    onAuthenticated(authenticatedUser);
    setStep("credentials");
    setPassword("");
    setShowPassword(false);
    setTotpCode("");
    setFactorId(null);
    setQrImageSrc(null);
    setTotpSecret(null);
    setError(null);
    setNotice(null);
    onClose();
  }

  async function handleCredentialsSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError("Authentication service is not configured.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password.length === 0) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError) {
          setError(signInError.message || "Invalid email or password.");
          setLoading(false);
          return;
        }
      } else {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
        });

        if (signUpError) {
          setError(signUpError.message || "Could not create account.");
          setLoading(false);
          return;
        }

        if (!signUpData.session) {
          setNotice(
            "Account created. Check your email inbox to confirm your address before signing in."
          );
          setMode("signin");
          setPassword("");
          setLoading(false);
          return;
        }
      }

      // Only require Google Authenticator TOTP for angelawest647@gmail.com
      if (requiresTotpMfa(normalizedEmail)) {
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalData?.currentLevel !== "aal2") {
          setPassword("");
          setShowPassword(false);
          setLoading(false);
          await beginTotpFlow(normalizedEmail);
          return;
        }
      }

      await finalizeAuthenticatedUser();
    } catch {
      setError("Unable to complete sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTotpSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !factorId) {
      setError("Authenticator session expired. Please sign in again.");
      return;
    }

    const cleanedCode = totpCode.replace(/\D/g, "").trim();
    if (cleanedCode.length !== 6) {
      setError("Please enter the 6-digit code from Google Authenticator.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: challengeData, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId });

      if (challengeError || !challengeData?.id) {
        setError(challengeError?.message || "Could not start code verification.");
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: cleanedCode,
      });

      if (verifyError) {
        setError("Invalid or expired code. Enter the current 6-digit code from Google Authenticator.");
        return;
      }

      await finalizeAuthenticatedUser();
    } catch {
      setError("Unable to verify code right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelTotp() {
    setStep("credentials");
    setFactorId(null);
    setQrImageSrc(null);
    setTotpSecret(null);
    setTotpCode("");
    setError(null);
    setNotice(null);
    onSignOut();
  }

  async function handleCopySecret() {
    if (!totpSecret || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(totpSecret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      // Clipboard may be restricted in some iframes
    }
  }

  const headerTitle = user
    ? "Your Account"
    : step === "totp-enroll"
    ? "Set Up Authenticator"
    : step === "totp-verify"
    ? "Two-Factor Code"
    : mode === "signin"
    ? "Sign In"
    : "Create Account";

  const headerSubtitle = user
    ? requiresTotpMfa(user.email)
      ? "Protected with Google Authenticator"
      : "Signed in with email and password"
    : step === "totp-enroll"
    ? "Link Google Authenticator to protect this admin account"
    : step === "totp-verify"
    ? "Enter the 6-digit code from Google Authenticator"
    : mode === "signin"
    ? "Enter your email and password to continue"
    : "Register a Flexal account with your email";

  const isTotpStep = !user && (step === "totp-enroll" || step === "totp-verify");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A2D1D]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      onClick={onClose}
    >
      <div
        className={`w-full ${
          isTotpStep ? "max-w-[340px]" : "max-w-md"
        } max-h-[90vh] overflow-y-auto bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-2xl shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`${
            isTotpStep ? "px-5 py-3.5" : "px-6 py-5"
          } border-b border-[#4A2D1D]/12 flex items-center justify-between gap-3 bg-[#F8F6EE]`}
        >
          <div className="min-w-0">
            <h2
              className={`font-display ${
                isTotpStep ? "text-xl" : "text-2xl"
              } text-[#4A2D1D] leading-tight`}
            >
              {headerTitle}
            </h2>
            <p className="text-[11px] text-[#4A2D1D]/65 mt-0.5 leading-snug">
              {headerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg border border-[#4A2D1D]/15 text-[#4A2D1D] bg-[#FEFEFE] hover:bg-[#FED5E6]/50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className={isTotpStep ? "p-4 space-y-3" : "p-6 space-y-5"}>
          {user ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#F8F6EE] border border-[#4A2D1D]/12 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4A2D1D]/60">
                    Email
                  </span>
                  <span className="text-[11px] font-semibold text-[#4A2D1D]">
                    {user.role === "admin" && isAdminVerified ? "Admin" : "Member"}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#4A2D1D] break-all">{user.email}</p>
                {requiresTotpMfa(user.email) && (
                  <p className="pt-1.5 flex items-center gap-1.5 text-[11px] text-[#4A2D1D]/70">
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Google Authenticator verification active</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                {user.role === "admin" && isAdminVerified && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold text-[#4A2D1D] bg-[#FED5E6] hover:bg-[#F7BACA] border border-[#F7BACA] rounded-lg transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : step === "totp-enroll" || step === "totp-verify" ? (
            <form onSubmit={handleTotpSubmit} className="space-y-3">
              {notice && (
                <p className="text-[11px] leading-snug text-[#4A2D1D] bg-[#FED5E6]/50 border border-[#F7BACA] rounded-lg px-3 py-2">
                  {notice}
                </p>
              )}

              {step === "totp-enroll" && (
                <div className="space-y-2.5">
                  {qrImageSrc && (
                    <div className="flex justify-center p-2 bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-xl mx-auto w-fit">
                      <img
                        src={qrImageSrc}
                        alt="Google Authenticator QR code"
                        width={120}
                        height={120}
                        className="w-[120px] h-[120px] object-contain"
                      />
                    </div>
                  )}

                  {totpSecret && (
                    <div className="px-2.5 py-2 rounded-lg bg-[#F8F6EE] border border-[#4A2D1D]/12 space-y-1">
                      <p className="text-[10px] font-medium text-[#4A2D1D]/65">
                        Or enter this key manually:
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-[11px] font-mono font-semibold text-[#4A2D1D] break-all">
                          {totpSecret}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopySecret()}
                          aria-label="Copy setup key"
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-[#4A2D1D] bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-md hover:bg-[#FED5E6]/50 cursor-pointer"
                        >
                          {copiedSecret ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="totp-code"
                  className="block text-[11px] font-semibold text-[#4A2D1D] mb-1"
                >
                  6-Digit Authenticator Code
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-3.5 h-3.5 text-[#4A2D1D]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="totp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    autoFocus
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => {
                      setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      if (error) setError(null);
                    }}
                    placeholder="000000"
                    className="w-full pl-9 pr-3 py-2 text-sm tracking-[0.25em] font-semibold bg-[#FEFEFE] border border-[#4A2D1D]/20 rounded-lg text-[#4A2D1D] placeholder:tracking-normal placeholder:font-normal placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D] tabular-nums"
                  />
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-[11px] leading-snug text-[#7A1E1E] bg-[#FCEAEA] border border-[#E5B8B8] rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] disabled:opacity-60 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  {loading
                    ? "Verifying..."
                    : step === "totp-enroll"
                    ? "Activate & Sign In"
                    : "Verify & Sign In"}
                </span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCancelTotp()}
                className="w-full py-1 text-[11px] font-medium text-[#4A2D1D]/70 hover:text-[#4A2D1D] cursor-pointer"
              >
                Cancel and use a different email
              </button>
            </form>
          ) : (
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              {notice && (
                <p className="text-xs leading-relaxed text-[#4A2D1D] bg-[#FED5E6]/50 border border-[#F7BACA] rounded-lg px-3.5 py-2.5">
                  {notice}
                </p>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#4A2D1D] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#4A2D1D]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FEFEFE] border border-[#4A2D1D]/20 rounded-lg text-[#4A2D1D] placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#4A2D1D] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#4A2D1D]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={mode === "signup" ? 6 : undefined}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={mode === "signup" ? "Minimum 6 characters" : "Enter your password"}
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FEFEFE] border border-[#4A2D1D]/20 rounded-lg text-[#4A2D1D] placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#4A2D1D]/55 hover:text-[#4A2D1D] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs leading-relaxed text-[#7A1E1E] bg-[#FCEAEA] border border-[#E5B8B8] rounded-lg px-3.5 py-2.5"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] disabled:opacity-60 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  {loading
                    ? mode === "signin"
                      ? "Signing In..."
                      : "Creating Account..."
                    : mode === "signin"
                    ? "Sign In"
                    : "Create Account"}
                </span>
              </button>

              <div className="pt-1 text-center text-xs text-[#4A2D1D]/70">
                {mode === "signin" ? (
                  <>
                    New to Flexal?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signup");
                        setError(null);
                        setNotice(null);
                      }}
                      className="font-semibold text-[#4A2D1D] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        setError(null);
                        setNotice(null);
                      }}
                      className="font-semibold text-[#4A2D1D] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
