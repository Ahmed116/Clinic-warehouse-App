import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import type { Role } from '../types';
import { ANERA_LOGO_SRC } from '../components/logo';

const users: Record<string, { password: string; role: Role; displayName: string }> = {
  'admin': { password: 'Admin123!', role: 'Admin', displayName: 'Warehouse Admin' },
  'superadmin': { password: 'SuperAdmin123!', role: 'Super Admin', displayName: 'Super Administrator' },
};

const AuthPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const login = useAppStore((state) => state.login);
  const navigate = useNavigate();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = username.trim().toLowerCase();
    const user = users[key];

    if (!user || user.password !== password) {
      setError('Invalid username or password. Please try again.');
      return;
    }

    login(user.displayName, user.role);
    navigate('/');
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-anera-dark via-anera-teal to-anera-orange px-4">
      <div className="w-full max-w-md rounded-[2rem] bg-white/95 p-8 shadow-2xl ring-1 ring-slate-200">
        <div className="mb-6 text-center flex flex-col items-center">
          <img
            src={ANERA_LOGO_SRC}
            alt="Anera Logo"
            className="mb-4 h-16 w-auto object-contain mix-blend-multiply"
          />
          <p className="text-sm font-semibold uppercase tracking-[0.28em] text-anera-teal">Anera Warehouse Access</p>
          <h2 className="mt-2 text-3xl font-semibold text-slate-900">Secure Login</h2>
          <p className="mt-2 text-sm text-slate-600">Enter your credentials to continue with the medical inventory portal.</p>
        </div>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Username</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="admin or superadmin"
              className="mt-2 w-full rounded-3xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-anera-teal focus:ring-2 focus:ring-anera-teal/20"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="mt-2 w-full rounded-3xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-anera-teal focus:ring-2 focus:ring-anera-teal/20"
            />
          </label>
          {error && <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <button
            type="submit"
            className="w-full rounded-3xl bg-anera-dark px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-anera-teal"
          >
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
};

export default AuthPage;
