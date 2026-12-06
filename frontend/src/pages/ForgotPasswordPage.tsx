import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, Car, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { authApi } from "../services/api";
import { extractErrorMessage } from "../utils/formatters";

export const ForgotPasswordPage: React.FC = () => {
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message);
      if (res.reset_token) {
        setDevToken(res.reset_token);
        setToken(res.reset_token);
      }
      setStep("reset");
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to process password reset request."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({ token: token.trim(), new_password: newPassword });
      setMessage(res.message);
      setDevToken(null);
    } catch (err) {
      setError(extractErrorMessage(err, "Password reset failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#B6CCC2] via-[#CCDDD5] to-[#A8C2B7] p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-[#9FB8AC] p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-hyundai-navy text-white flex items-center justify-center mb-3 shadow-sm">
            <Car className="w-6 h-6 text-hyundai-blue" />
          </div>
          <div className="text-xl font-bold text-hyundai-navy tracking-tight">
            Hyundai AI Automotive Assistant
          </div>
          <div className="text-xs text-slate-500 mt-1">Password Recovery</div>
        </div>

        <h1 className="text-2xl font-bold text-hyundai-navy">
          {step === "request" ? "Reset your password" : "Enter reset token"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {step === "request"
            ? "Request a password reset token for your registered email."
            : "Provide your reset token and choose a new password."}
        </p>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p>{message}</p>
              {devToken && (
                <p className="mt-2 text-xs bg-white/80 p-2 rounded border border-emerald-200 font-mono break-all">
                  Dev Token: {devToken}
                </p>
              )}
            </div>
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequestToken} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Registered Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="consultant@hyundai.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {submitting ? "Generating reset token..." : "Request Reset Token"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Reset Token
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your reset token"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {submitting ? "Resetting..." : "Confirm New Password"}
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between text-sm">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-medium text-hyundai-navy hover:text-hyundai-blue"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to login
          </Link>
          {step === "reset" && (
            <button
              type="button"
              onClick={() => setStep("request")}
              className="text-xs text-slate-500 hover:text-hyundai-navy"
            >
              Request another token
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
