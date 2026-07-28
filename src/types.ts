export type Role = 'Super Admin' | 'Admin';

export interface InventoryItem {
  id: string;
  itemName: string;
  expiryDate: string;
  batchNumber: string;
  uom: string;
  source?: string;
  donorName: string;
  arrivalDate: string;
  currentQuantity: number;
  storageConditions: string;
  shipmentName?: string;
  isPendingDeletion?: boolean;
  deletedBy?: string;
  pendingEdit?: Omit<InventoryItem, 'id' | 'isPendingDeletion' | 'deletedBy' | 'pendingEdit' | 'pendingEditBy'>;
  pendingEditBy?: string;
}

export interface DispatchOrderItem {
  id: string;
  orderId: string;
  itemId: string;
  itemName: string;
  quantityRequested: number;
  quantitySupplied: number;
  remainingStock: number;
  isPendingDeletion?: boolean;
  deletedBy?: string;
}

export interface ApprovalRequest {
  id: string;
  itemId: string;
  itemName: string;
  deletedBy: string;
  type?: 'inventory' | 'request' | 'dispatch' | 'edit';
  pendingEdit?: any;
}

export interface RequestLine {
  itemId: string;
  itemName: string;
  quantityRequested: number;
}

export interface SupplyRequest {
  id: string;
  orderId: string;
  lines: RequestLine[];
  status: 'open' | 'fulfilled';
  isPendingDeletion?: boolean;
  deletedBy?: string;
}

export interface ReportFilter {
  medicineName: string;
  donorName: string;
  targetDate: string;
  dateRange: { from: string; to: string };
  includeRemainingStock: boolean;
}
