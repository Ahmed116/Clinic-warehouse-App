import { create } from 'zustand';
import { InventoryItem, DispatchOrderItem, ReportFilter, Role, ApprovalRequest, SupplyRequest } from './types';

interface AppState {
  userRole: Role | null;
  userName: string;
  inventory: InventoryItem[];
  approvalQueue: ApprovalRequest[];
  requests: SupplyRequest[];
  dispatchOrders: DispatchOrderItem[];
  reportFilter: ReportFilter;
  login: (name: string, role: Role) => void;
  logout: () => void;
  addInventoryItem: (item: InventoryItem) => void;
  setInventory: (items: InventoryItem[]) => void;
  setApprovalQueue: (items: ApprovalRequest[]) => void;
  setRequests: (items: import('./types').SupplyRequest[]) => void;
  requestDeleteItem: (itemId: string, adminName: string) => void;
  confirmDeletion: (itemId: string) => void;
  rejectDeletion: (itemId: string) => void;
  updateInventoryItem: (item: InventoryItem) => void;
  setDispatchOrders: (orders: DispatchOrderItem[]) => void;
  addDispatchOrder: (order: DispatchOrderItem) => void;
  removeDispatchOrders: (ids: string[]) => void;
  updateReportFilter: (filter: Partial<ReportFilter>) => void;
  requestDeleteSupplyRequestStore: (reqId: string, adminName: string) => void;
  requestDeleteDispatchOrderStore: (orderId: string, adminName: string) => void;
}

const initialInventory: InventoryItem[] = [];

const initialRequests: SupplyRequest[] = [];

const initialDispatchOrders: DispatchOrderItem[] = [];

const initialReportFilter: ReportFilter = {
  medicineName: '',
  donorName: '',
  targetDate: '',
  dateRange: { from: '', to: '' },
  includeRemainingStock: true,
};

export const useAppStore = create<AppState>((set, get) => ({
  userRole: null,
  userName: '',
  inventory: initialInventory,
  approvalQueue: [],
  requests: initialRequests,
  dispatchOrders: initialDispatchOrders,
  reportFilter: initialReportFilter,
  login: (name, role) => set({ userName: name, userRole: role }),
  logout: () => set({ userName: '', userRole: null }),
  addInventoryItem: (item) =>
    set((state) => ({ inventory: [...state.inventory, item] })),
  setInventory: (items: InventoryItem[]) => set({ inventory: items }),
  setApprovalQueue: (items: ApprovalRequest[]) => set({ approvalQueue: items }),
  setRequests: (items: import('./types').SupplyRequest[]) => set({ requests: items }),
  requestDeleteItem: (itemId, adminName) =>
    set((state) => {
      const item = state.inventory.find((entry) => entry.id === itemId);
      if (!item) return {};
      const pendingItem = {
        id: String(Date.now()),
        itemId: item.id,
        itemName: item.itemName,
        deletedBy: adminName,
      };
      return {
        inventory: state.inventory.map((entry) =>
          entry.id === itemId
            ? { ...entry, isPendingDeletion: true, deletedBy: adminName }
            : entry
        ),
        approvalQueue: [...state.approvalQueue, pendingItem],
      };
    }),
  updateInventoryItem: (item: InventoryItem) =>
    set((state) => ({ inventory: state.inventory.map((e) => (e.id === item.id ? item : e)) })),
  confirmDeletion: (itemId: string) => {
    const role = get().userRole;
    if (role !== 'Super Admin') return;
    set((state) => ({
      inventory: state.inventory.filter((entry) => entry.id !== itemId),
      approvalQueue: state.approvalQueue.filter((entry) => entry.itemId !== itemId),
    }));
  },
  rejectDeletion: (itemId: string) => {
    const role = get().userRole;
    if (role !== 'Super Admin') return;
    set((state) => ({
      inventory: state.inventory.map((entry) =>
        entry.id === itemId
          ? { ...entry, isPendingDeletion: false, deletedBy: undefined }
          : entry
      ),
      approvalQueue: state.approvalQueue.filter((entry) => entry.itemId !== itemId),
    }));
  },
  setDispatchOrders: (orders: DispatchOrderItem[]) => set({ dispatchOrders: orders }),
  addDispatchOrder: (order) =>
    set((state) => ({ dispatchOrders: [...state.dispatchOrders, order] })),
  removeDispatchOrders: (ids: string[]) =>
    set((state) => ({ dispatchOrders: state.dispatchOrders.filter((d) => !ids.includes(d.id)) })),
  updateReportFilter: (filter) =>
    set((state) => ({ reportFilter: { ...state.reportFilter, ...filter } })),
  requestDeleteSupplyRequestStore: (reqId: string, adminName: string) =>
    set((state) => {
      const req = state.requests.find((r) => r.id === reqId);
      if (!req) return {};
      const pendingItem = {
        id: String(Date.now()),
        itemId: req.id,
        itemName: `Supply Request: ${req.orderId}`,
        deletedBy: adminName,
        type: 'request' as const,
      };
      return {
        requests: state.requests.map((r) =>
          r.id === reqId
            ? { ...r, isPendingDeletion: true, deletedBy: adminName }
            : r
        ),
        approvalQueue: [...state.approvalQueue, pendingItem],
      };
    }),
  requestDeleteDispatchOrderStore: (orderId: string, adminName: string) =>
    set((state) => {
      const orders = state.dispatchOrders.filter((d) => d.orderId === orderId);
      if (orders.length === 0) return {};
      const pendingItem = {
        id: String(Date.now()),
        itemId: orderId,
        itemName: `Completed Order: ${orderId}`,
        deletedBy: adminName,
        type: 'dispatch' as const,
      };
      return {
        dispatchOrders: state.dispatchOrders.map((d) =>
          d.orderId === orderId
            ? { ...d, isPendingDeletion: true, deletedBy: adminName }
            : d
        ),
        approvalQueue: [...state.approvalQueue, pendingItem],
      };
    }),
}));
