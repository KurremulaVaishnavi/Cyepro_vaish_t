import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Lock, LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { authApi } from "../services/api";
import { extractErrorMessage, formatDateTime } from "../utils/formatters";

export const AuthenticationPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await authApi.updateMe(name.trim());
      await refreshUser();
      setProfileMsg("Account name updated successfully.");
    } catch (err) {
      setProfileErr(extractErrorMessage(err, "Failed to update account."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);
    if (newPassword.length < 8) {
      setPwdErr("New password must be at least 8 characters long.");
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
      setPwdErr(extractErrorMessage(err, "Failed to update password."));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-hyundai-navy">1. Authentication &amp; Account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your authenticated session, account profile, and password security.
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-semibold transition-colors self-start"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Session Info */}
      <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-hyundai-sky text-hyundai-navy font-bold flex items-center justify-center">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </div>
          <div>
            <div className="font-bold text-slate-800">{user?.name}</div>
            <div className="text-xs text-slate-500">
              {user?.email} &bull; Joined {user?.created_at ? formatDateTime(user.created_at) : ""}
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          JWT Session Active
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center gap-2 font-bold text-hyundai-navy mb-4">
            <UserIcon className="w-5 h-5 text-hyundai-blue" />
            Profile Details
          </div>
          {profileErr && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{profileErr}</div>
          )}
          {profileMsg && (
            <div className="mb-3 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs">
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

        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center gap-2 font-bold text-hyundai-navy mb-4">
            <ShieldCheck className="w-5 h-5 text-hyundai-blue" />
            Update Password
          </div>
          {pwdErr && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{pwdErr}</div>
          )}
          {pwdMsg && (
            <div className="mb-3 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{pwdMsg}</div>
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
                New Password (min 8 chars)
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
              {savingPwd ? "Updating..." : "Change Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
