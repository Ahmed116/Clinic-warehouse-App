import { useAppStore } from './store';
import { InventoryItem, DispatchOrderItem, ApprovalRequest } from './types';

const getAuthHeaders = () => {
  const { userName, userRole } = useAppStore.getState();
  return {
    'Content-Type': 'application/json',
    'x-user-name': userName || 'Anonymous',
    'x-user-role': userRole || 'Admin',
  };
};

export const fetchInventory = async (): Promise<InventoryItem[]> => {
  const res = await fetch('/api/inventory', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch inventory');
  return res.json();
};

export const createInventoryItem = async (item: Omit<InventoryItem, 'id'>): Promise<InventoryItem> => {
  const res = await fetch('/api/inventory', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(item),
  });
  if (!res.ok) throw new Error('Failed to create inventory item');
  return res.json();
};

export const updateInventoryItemApi = async (id: string, item: InventoryItem) => {
  const res = await fetch(`/api/inventory/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(item),
  });
  if (!res.ok) throw new Error('Failed to update inventory item');
  return res.json();
};

export const requestDeleteInventoryItem = async (id: string) => {
  const res = await fetch(`/api/inventory/${id}/request-delete`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to request deletion');
  return res.json();
};

export const requestEditInventoryItem = async (id: string, proposed: Omit<InventoryItem, 'id'>) => {
  const res = await fetch(`/api/inventory/${id}/request-edit`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(proposed),
  });
  if (!res.ok) throw new Error('Failed to request edit approval');
  return res.json();
};

export const fetchApprovals = async (): Promise<ApprovalRequest[]> => {
  const res = await fetch('/api/approvals', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch approvals');
  return res.json();
};

export const confirmApproval = async (id: string) => {
  const res = await fetch(`/api/approvals/confirm/${id}`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to confirm approval');
  return res.json();
};

export const rejectApproval = async (id: string) => {
  const res = await fetch(`/api/approvals/reject/${id}`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to reject approval');
  return res.json();
};

export const fetchDispatchOrders = async (): Promise<DispatchOrderItem[]> => {
  const res = await fetch('/api/dispatch', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch dispatch orders');
  return res.json();
};

export const createDispatchOrder = async (orderId: string, lines: Array<{ itemId: string; quantity: number }>): Promise<DispatchOrderItem[]> => {
  const res = await fetch('/api/dispatch', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ orderId, lines }),
  });
  if (!res.ok) throw new Error('Failed to create dispatch order');
  return res.json();
};

export const requestDeleteDispatchOrder = async (orderId: string) => {
  const res = await fetch(`/api/dispatch/${encodeURIComponent(orderId)}/request-delete`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to request deletion');
  return res.json();
};

export const fetchRequests = async (): Promise<import('./types').SupplyRequest[]> => {
  const res = await fetch('/api/requests', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch requests');
  return res.json();
};

export const createRequest = async (orderId: string, lines: Array<{ itemId: string; quantity: number }>): Promise<import('./types').SupplyRequest> => {
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ orderId, lines }),
  });
  if (!res.ok) throw new Error('Failed to create request');
  return res.json();
};

export const updateRequestApi = async (id: string, request: import('./types').SupplyRequest) => {
  const res = await fetch(`/api/requests/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(request),
  });
  if (!res.ok) throw new Error('Failed to update request');
  return res.json();
};

export const requestDeleteSupplyRequest = async (id: string) => {
  const res = await fetch(`/api/requests/${id}/request-delete`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to request deletion');
  return res.json();
};
