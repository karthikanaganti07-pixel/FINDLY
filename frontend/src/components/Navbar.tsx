import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PlusCircle,
  SearchCheck,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = user
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
        { to: '/report-lost', label: 'Report Lost', icon: <PlusCircle className="w-3.5 h-3.5" /> },
        { to: '/report-found', label: 'Report Found', icon: <PackageCheck className="w-3.5 h-3.5" /> },
        { to: '/matches', label: 'AI Matches', icon: <Sparkles className="w-3.5 h-3.5" /> },
        { to: '/claims', label: 'Claims', icon: <SearchCheck className="w-3.5 h-3.5" /> },
        ...(user.role === 'admin'
          ? [{ to: '/admin', label: 'Admin', icon: <Shield className="w-3.5 h-3.5" /> }]
          : []),
      ]
    : [
        { to: '/matches', label: 'AI Discovery', icon: <Sparkles className="w-3.5 h-3.5" /> },
      ];

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b-[2.5px] border-[#171717]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0">
          <Logo size="sm" />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1.5">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border-2 font-display text-xs font-bold uppercase tracking-wide transition-all ${
                  active
                    ? 'bg-[#D5FF3F] border-[#171717] text-[#171717] shadow-[2px_2px_0px_#171717]'
                    : 'border-transparent text-[#171717] hover:border-[#171717] hover:bg-[#F5F0E6]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <NotificationBell />
              <div className="hidden sm:flex items-center gap-2 pl-2.5 border-l-2 border-[#171717]">
                <div className="w-8 h-8 bg-[#244BFF] text-white border-2 border-[#171717] font-mono-tech text-xs font-bold flex items-center justify-center">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-display font-bold text-[#171717]">{user.name}</div>
                  <div className="font-mono-tech text-[10px] font-bold text-[#244BFF] uppercase">
                    {user.role}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#171717] bg-white hover:bg-[#171717] hover:text-white font-mono-tech text-[11px] font-bold uppercase transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2.5">
              <Link
                to="/auth"
                className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=register"
                className="nb-btn nb-btn-cobalt px-4 py-2 text-xs uppercase"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 border-2 border-[#171717] bg-[#F5F0E6] text-[#171717] shadow-[2px_2px_0px_#171717]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t-2 border-[#171717] bg-[#F5F0E6] px-4 py-3 space-y-2">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 border-2 border-[#171717] font-display text-xs font-bold uppercase ${
                  active ? 'bg-[#D5FF3F] shadow-[3px_3px_0px_#171717]' : 'bg-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 border-2 border-[#171717] bg-[#171717] text-white font-display text-xs font-bold uppercase"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout ({user.name})</span>
            </button>
          ) : (
            <div className="pt-1 flex gap-2">
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="flex-1 nb-btn nb-btn-white py-2.5 text-xs uppercase"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 nb-btn nb-btn-cobalt py-2.5 text-xs uppercase"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
