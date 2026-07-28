import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAppStore } from '../store';
import { ANERA_LOGO_SRC } from './logo';
import { fetchApprovals } from '../api';

const navItems = [
  { label: 'Inventory', path: '/' },
  { label: 'Requests', path: '/requests' },
  { label: 'Receiving', path: '/receiving' },
  { label: 'Dispatch', path: '/dispatch' },
  { label: 'Reports', path: '/reports' },
];

const Layout = () => {
  const logout = useAppStore((state) => state.logout);
  const userRole = useAppStore((state) => state.userRole);
  const userName = useAppStore((state) => state.userName);
  const approvalQueue = useAppStore((state) => state.approvalQueue);
  const setApprovalQueue = useAppStore((state) => state.setApprovalQueue);
  const [badgePulse, setBadgePulse] = useState(false);
  const prevApprovalCountRef = useRef(approvalQueue.length);

  useEffect(() => {
    if (userRole !== 'Super Admin') return;

    let mounted = true;
    const loadApprovals = async () => {
      try {
        const approvals = await fetchApprovals();
        if (mounted) setApprovalQueue(approvals);
      } catch (error) {
        // keep current queue if fetch fails
      }
    };

    loadApprovals();
    const intervalId = window.setInterval(loadApprovals, 30000);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, [setApprovalQueue, userRole]);

  useEffect(() => {
    const prevCount = prevApprovalCountRef.current;
    const currentCount = approvalQueue.length;

    if (currentCount > prevCount) {
      setBadgePulse(true);
      const timeoutId = window.setTimeout(() => setBadgePulse(false), 1400);
      prevApprovalCountRef.current = currentCount;
      return () => window.clearTimeout(timeoutId);
    }

    prevApprovalCountRef.current = currentCount;
    return;
  }, [approvalQueue.length]);

  return (
    <div className="min-h-screen bg-anera-soft">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-20 shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <img src={ANERA_LOGO_SRC} alt="Anera Logo" className="h-12 w-auto drop-shadow-sm" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-anera-orange">Anera Medical Warehouse</p>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Warehouse Management Dashboard</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-anera-dark text-xs font-bold uppercase tracking-wide text-white">
                {(userName || 'U').charAt(0)}
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{userRole || 'User Role'}</div>
                <div className="text-sm font-semibold text-slate-900">{userName || 'User'}</div>
              </div>
            </div>
            <button
              onClick={logout}
              className="rounded-full bg-anera-orange px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-500"
            >
              Logout
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <nav className="mb-6 flex flex-wrap gap-3 rounded-3xl bg-white/90 p-4 shadow-sm border border-slate-200">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `rounded-2xl px-4 py-2 text-sm font-medium transition ${isActive ? 'bg-anera-dark text-white' : 'text-slate-700 hover:bg-slate-100'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {userRole === 'Super Admin' && (
            <NavLink
              to="/approval"
              className={({ isActive }) =>
                `relative rounded-2xl px-4 py-2 pr-10 text-sm font-medium transition ${isActive ? 'bg-anera-dark text-white' : 'text-slate-700 hover:bg-slate-100'}`
              }
            >
              Approval Queue
              {approvalQueue.length > 0 && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2" title={`${approvalQueue.length} approval request(s) waiting`}>
                  {badgePulse && (
                    <span className="absolute inset-0 rounded-full bg-red-400/70 motion-safe:animate-ping" aria-hidden="true" />
                  )}
                  <span
                    className={`relative inline-flex min-w-[1.6rem] items-center justify-center rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white shadow-sm ring-2 ring-white ${badgePulse ? 'motion-safe:animate-bounce' : ''}`}
                  >
                    {approvalQueue.length > 99 ? '99+' : approvalQueue.length}
                  </span>
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-300 ring-2 ring-white motion-safe:animate-pulse" aria-hidden="true" />
                </span>
              )}
            </NavLink>
          )}
        </nav>
        <Outlet />
      </div>
    </div>
  );
};

export default Layout;
