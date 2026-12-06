import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bot,
  Car,
  CheckSquare,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/authentication", label: "1. Authentication", icon: ShieldCheck },
  { to: "/documents", label: "2. Document Management", icon: FileText },
  { to: "/assistant", label: "3. AI Chat", icon: Bot },
  { to: "/capabilities", label: "4. AI Agent Capabilities", icon: Sparkles },
  { to: "/deliverables", label: "5. Expected Deliverables", icon: CheckSquare },
];

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onItemClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
              isActive
                ? "bg-hyundai-navy text-white shadow-xs"
                : "text-slate-700 hover:bg-[#EAE7DF] hover:text-hyundai-navy"
            }`
          }
        >
          <Icon className="w-4 h-4 shrink-0" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#C8D9D1] via-[#D9E5DF] to-[#BFD2C9]">
      {/* Desktop Clean Natural Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-68 bg-[#FAF9F5] shrink-0 border-r border-[#B8CBBF]">
        <div className="px-5 py-5 border-b border-slate-200/80 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-hyundai-sky border border-hyundai-blue/30 flex items-center justify-center shrink-0">
            <Car className="w-5 h-5 text-hyundai-navy" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-hyundai-navy">Hyundai AI</div>
            <div className="text-[11px] text-slate-500">Automotive Assistant</div>
          </div>
        </div>

        {renderNavLinks()}

        <div className="p-4 border-t border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-full bg-hyundai-navy text-white font-bold text-xs flex items-center justify-center shrink-0">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">{user?.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white flex flex-col z-10 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Car className="w-5 h-5 text-hyundai-navy" />
                <span className="font-bold text-sm text-hyundai-navy">Hyundai AI Assistant</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="p-4 border-t border-slate-200">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-100 hover:bg-rose-50 text-slate-700"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-white/90 backdrop-blur-xs border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm text-hyundai-navy">
              Hyundai AI Automotive Assistant
            </span>
          </div>
          <span className="text-xs text-slate-500 truncate max-w-[110px]">{user?.name}</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
