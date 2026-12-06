import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Cpu, Database, Lock, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { authApi } from "../services/api";
import type { SystemStatus } from "../types";
import { extractErrorMessage } from "../utils/formatters";

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [sysStatus, setSysStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  useEffect(() => {
    void authApi
      .getSystemStatus()
      .then(setSysStatus)
      .catch(() => {});
  }, []);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await authApi.updateMe(name.trim());
      await refreshUser();
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(extractErrorMessage(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);
    if (newPassword.length < 8) {
      setPwdErr("New password must be at least 8 characters.");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPwdMsg(res.message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPwdErr(extractErrorMessage(err, "Failed to change password."));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-hyundai-navy">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your profile, security credentials, and inspect RAG system configuration.
        </p>
      </div>

      {/* System Status Card */}
      {sysStatus && (
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-hyundai-navy font-bold text-base">
            <Cpu className="w-5 h-5 text-hyundai-blue" />
            RAG Pipeline &amp; Backend Status
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Groq LLM Integration</div>
              <div className="mt-1 font-semibold flex items-center gap-1.5">
                {sysStatus.groq_configured ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">Configured ({sysStatus.groq_model})</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span className="text-amber-700">Missing GROQ_API_KEY in .env</span>
                  </>
                )}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Embedding Model</div>
              <div className="mt-1 font-semibold text-hyundai-navy truncate">
                {sysStatus.embedding_model}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Vector &amp; Relational DB</div>
              <div className="mt-1 font-semibold text-hyundai-navy flex items-center gap-1.5">
                <Database className="w-4 h-4 text-hyundai-blue" />
                {sysStatus.vector_store} / {sysStatus.database_backend}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center gap-2 font-bold text-hyundai-navy mb-4">
            <UserIcon className="w-5 h-5 text-hyundai-blue" />
            Account Profile
          </div>

          {profileErr && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{profileErr}</div>
          )}
          {profileMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs">
              {profileMsg}
            </div>
          )}

          <form onSubmit={handleProfileUpdate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2.5 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>

        {/* Password Card */}
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center gap-2 font-bold text-hyundai-navy mb-4">
            <ShieldCheck className="w-5 h-5 text-hyundai-blue" />
            Change Password
          </div>

          {pwdErr && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{pwdErr}</div>
          )}
          {pwdMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{pwdMsg}</div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Current Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                New Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="px-4 py-2.5 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {savingPwd ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
