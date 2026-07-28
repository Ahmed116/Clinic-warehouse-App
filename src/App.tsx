import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store';
import AuthPage from './pages/AuthPage';
import InventoryPage from './pages/InventoryPage';
import RequestsPage from './pages/RequestsPage';
import ReceivingPage from './pages/ReceivingPage';
import DispatchPage from './pages/DispatchPage';
import ApprovalQueuePage from './pages/ApprovalQueuePage';
import ReportsPage from './pages/ReportsPage';
import Layout from './components/Layout';

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const userRole = useAppStore((state) => state.userRole);
  return userRole ? children : <Navigate to="/login" replace />;
};

const RoleGate = ({ children, allowedRoles }: { children: JSX.Element; allowedRoles: string[] }) => {
  const userRole = useAppStore((state) => state.userRole);
  return allowedRoles.includes(userRole ?? '') ? children : <Navigate to="/" replace />;
};

function App() {
  const userRole = useAppStore((state) => state.userRole);
  return (
    <div className="min-h-screen bg-anera-soft text-slate-900">
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<InventoryPage />} />
          <Route path="requests" element={<RequestsPage />} />
          <Route path="receiving" element={<ReceivingPage />} />
          <Route path="dispatch" element={<DispatchPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="approval" element={<RoleGate allowedRoles={['Super Admin']}><ApprovalQueuePage /></RoleGate>} />
        </Route>
        <Route path="*" element={<Navigate to={userRole ? '/' : '/login'} replace />} />
      </Routes>
    </div>
  );
}

export default App;
