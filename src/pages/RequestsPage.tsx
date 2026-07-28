import { useState, useMemo, useEffect } from 'react';
import { useAppStore } from '../store';
import { InventoryItem } from '../types';
import { fetchInventory, fetchRequests, createRequest, requestDeleteSupplyRequest, fetchApprovals, updateRequestApi } from '../api';

function RequestBuilder({ inventory, onCreated }: { inventory: InventoryItem[]; onCreated?: () => void }) {
  const [orderId, setOrderId] = useState('REQ-' + String(Date.now()).slice(-4));
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter((it) => (
      it.itemName.toLowerCase().includes(q) ||
      (it.batchNumber || '').toLowerCase().includes(q) ||
      (it.source || '').toLowerCase().includes(q) ||
      (it.donorName || '').toLowerCase().includes(q) ||
      (it.shipmentName || '').toLowerCase().includes(q)
    ));
  }, [inventory, searchQuery]);

  const handleCreate = async () => {
    const selectedEntries = Object.entries(selected);
    if (!orderId || selectedEntries.length === 0) {
      alert('Provide order number and select at least one item');
      return;
    }

    const invalidLines = selectedEntries.filter(([_, qty]) => qty <= 0);
    if (invalidLines.length > 0) {
      alert('Every selected item must have a quantity greater than zero');
      return;
    }

    const lines = selectedEntries.map(([itemId, qty]) => ({ itemId, quantity: qty }));
    try {
      await createRequest(orderId, lines as any);
      alert('Request created');
      setSelected({});
      setOrderId('REQ-' + String(Date.now()).slice(-4));
      if (onCreated) await onCreated();
    } catch (e) {
      alert('Unable to create request');
    }
  };

  return (
    <div className="rounded-2xl border p-4 bg-white mb-6 shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <input
          placeholder="Order / Request Number"
          className="rounded-xl border px-3 py-2 text-sm font-medium w-64"
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
        />
        <input
          placeholder="Search items to add..."
          className="rounded-xl border px-3 py-2 text-sm w-72"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button onClick={handleCreate} className="rounded-2xl bg-anera-teal px-4 py-2 text-sm font-semibold text-white shadow hover:bg-teal-700 transition">
          Create Request
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {filteredInventory.map((it) => {
          const checked = Object.prototype.hasOwnProperty.call(selected, it.id);
          const quantity = selected[it.id] || 0;
          const remainingBalance = Math.max((it.currentQuantity || 0) - quantity, 0);
          return (
            <div key={it.id} className={`rounded-2xl border p-3 transition ${checked ? 'border-anera-teal bg-teal-50' : 'border-slate-200 bg-white'}`}>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    if (e.target.checked) setSelected((s) => ({ ...s, [it.id]: 0 }));
                    else setSelected((s) => { const c = { ...s }; delete c[it.id]; return c; });
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">{it.itemName}</div>
                  <div className="text-sm text-slate-500">{it.currentQuantity} available in stock</div>
                </div>
              </label>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="rounded-xl bg-white px-3 py-2 border border-slate-100">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Qty to request</div>
                  <input
                    type="number"
                    disabled={!checked}
                    min={0}
                    max={it.currentQuantity}
                    value={quantity === 0 ? '' : quantity}
                    onFocus={(e) => {
                      if (e.target.value === '0') e.target.value = '';
                    }}
                    onChange={(e) => {
                      const raw = Number(e.target.value || 0);
                      const clamped = Math.min(Math.max(raw, 0), it.currentQuantity || 0);
                      setSelected((s) => ({ ...s, [it.id]: clamped }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-sm outline-none focus:border-anera-teal"
                  />
                </div>
                <div className="rounded-xl bg-white px-3 py-2 text-sm border border-slate-100">
                  <div className="text-slate-500">Remaining balance</div>
                  <div className="mt-1 font-semibold text-anera-orange">
                    {remainingBalance} <span className="text-xs font-normal text-slate-500">{it.uom}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const RequestsPage = () => {
  const inventory = useAppStore((state) => state.inventory);
  const setInventory = useAppStore((state) => state.setInventory);
  const requests = useAppStore((state) => (state as any).requests);
  const setRequests = useAppStore((state) => (state as any).setRequests);
  const userName = useAppStore((state) => state.userName);
  const requestDeleteSupplyRequestStore = useAppStore((state) => (state as any).requestDeleteSupplyRequestStore);
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [expandedFulfilledId, setExpandedFulfilledId] = useState<string | null>(null);
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ [itemId: string]: number }>({});

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const inv = await fetchInventory();
        if (mounted && Array.isArray(inv)) setInventory(inv);
        const reqs = await fetchRequests();
        if (mounted && Array.isArray(reqs)) setRequests(reqs as any);
      } catch (e) {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setInventory, setRequests]);

  const pendingRequests = useMemo(() => requests.filter((r: any) => r.status === 'open'), [requests]);
  const fulfilledRequests = useMemo(() => requests.filter((r: any) => r.status === 'fulfilled'), [requests]);

  const handleDeleteRequest = async (e: React.MouseEvent, req: any) => {
    e.stopPropagation();
    const ok = window.confirm(`Request permanent deletion of supply request "${req.orderId}"? Only a Super Admin can approve this.`);
    if (!ok) return;

    try {
      await requestDeleteSupplyRequest(req.id);
      requestDeleteSupplyRequestStore(req.id, userName || 'you');
      const updatedApprovals = await fetchApprovals();
      useAppStore.setState({ approvalQueue: updatedApprovals });
      alert('Deletion requested. Sent to Super Admin approval queue.');
    } catch (error) {
      alert('Unable to request deletion. Please try again.');
    }
  };

  const startEditRequest = (req: any) => {
    setExpandedRequestId(req.id);
    setEditingRequestId(req.id);
    const initial: { [itemId: string]: number } = {};
    req.lines.forEach((l: any) => {
      initial[l.itemId] = l.quantityRequested;
    });
    setEditForm(initial);

    window.setTimeout(() => {
      const target = document.getElementById(`request-card-${req.id}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const cancelEditRequest = () => {
    setEditingRequestId(null);
    setEditForm({});
  };

  const saveEditRequest = async (req: any) => {
    const updatedLines = req.lines.map((l: any) => ({
      ...l,
      quantityRequested: editForm[l.itemId] ?? l.quantityRequested,
    }));
    const updatedReq = { ...req, lines: updatedLines };
    try {
      await updateRequestApi(req.id, updatedReq);
      const updated = await fetchRequests();
      setRequests(updated as any);
      setEditingRequestId(null);
      setEditForm({});
      alert('Request updated successfully.');
    } catch (error) {
      alert('Unable to update request. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
        <div className="mb-6">
          <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Order Management</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">Supply Requests</h2>
        </div>
        <RequestBuilder
          inventory={inventory}
          onCreated={async () => {
            const updated = await fetchRequests();
            setRequests(updated as any);
          }}
        />
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-slate-900 mb-3">Pending Requests</h3>
          <div className="space-y-3">
            {pendingRequests.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-500">
                No open supply requests at the moment.
              </div>
            ) : (
              pendingRequests.map((r: any) => {
                const isExpanded = expandedRequestId === r.id;
                return (
                  <div
                    key={r.id}
                    id={`request-card-${r.id}`}
                    className={`rounded-2xl border p-4 transition cursor-pointer ${r.isPendingDeletion ? 'opacity-60 bg-amber-50/40 border-amber-300' : isExpanded ? 'bg-slate-50 border-slate-300 shadow-sm' : 'bg-white hover:border-slate-300'}`}
                    onClick={() => setExpandedRequestId((prev) => (prev === r.id ? null : r.id))}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-lg text-slate-900">{r.orderId}</span>
                          {r.isPendingDeletion && (
                            <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-semibold text-yellow-800 border border-yellow-300">
                              Pending Deletion
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-amber-600 font-medium capitalize mt-0.5">Status: {r.status}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditRequest(r);
                          }}
                          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={r.isPendingDeletion}
                          onClick={(e) => handleDeleteRequest(e, r)}
                          className="rounded-xl border border-red-200 bg-red-50/80 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500 hover:text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {r.isPendingDeletion ? 'Requested' : 'Delete'}
                        </button>
                        <div className="text-sm font-medium text-anera-teal bg-teal-50 px-3 py-1.5 rounded-xl border border-teal-100">
                          {isExpanded ? 'Hide details' : 'View details'}
                        </div>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-4 space-y-3 border-t pt-3 border-slate-200" onClick={(e) => e.stopPropagation()}>
                        {editingRequestId === r.id ? (
                          <>
                            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                              <p className="text-sm font-semibold text-blue-900 mb-3">Edit quantities for each item:</p>
                              <div className="space-y-3">
                                {r.lines.map((line: any) => {
                                  const inventoryItem = inventory.find((item) => item.id === line.itemId);
                                  return (
                                    <div key={line.itemId} className="rounded-xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-3">
                                      <div className="min-w-0">
                                        <div className="font-medium text-slate-900">{line.itemName || line.itemId}</div>
                                        <div className="text-xs text-slate-500">Available: {inventoryItem?.currentQuantity || 0}</div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="number"
                                          min={1}
                                          value={(editForm[line.itemId] ?? line.quantityRequested) === 0 ? '' : (editForm[line.itemId] ?? line.quantityRequested)}
                                          onFocus={(e) => {
                                            if (e.target.value === '0') e.target.value = '';
                                          }}
                                          onChange={(e) => setEditForm({ ...editForm, [line.itemId]: Number(e.target.value) })}
                                          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm font-semibold text-center outline-none focus:border-anera-teal"
                                        />
                                        <span className="text-xs text-slate-500 font-medium">{inventoryItem?.uom || ''}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            <div className="flex gap-2 justify-end">
                              <button
                                type="button"
                                onClick={cancelEditRequest}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditRequest(r)}
                                className="rounded-xl bg-anera-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition"
                              >
                                Save Changes
                              </button>
                            </div>
                          </>
                        ) : (
                          r.lines.map((line: any) => {
                            const inventoryItem = inventory.find((item) => item.id === line.itemId);
                            const remainingBalance = Math.max((inventoryItem?.currentQuantity || 0) - (line.quantityRequested || 0), 0);
                            return (
                              <div key={`${r.id}-${line.itemId}`} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-900">{line.itemName || line.itemId}</div>
                                    <div className="text-sm text-slate-500">Requested quantity</div>
                                  </div>
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                      <div className="text-slate-500">Needed</div>
                                      <div className="mt-1 font-semibold text-anera-dark">
                                        {line.quantityRequested} <span className="text-xs font-normal text-slate-500">{inventoryItem?.uom || ''}</span>
                                      </div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                      <div className="text-slate-500">Remaining balance</div>
                                      <div className="mt-1 font-semibold text-anera-orange">
                                        {remainingBalance} <span className="text-xs font-normal text-slate-500">{inventoryItem?.uom || ''}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {fulfilledRequests.length > 0 && (
            <div className="mt-8">
              <h3 className="text-lg font-semibold text-slate-900 mb-3">Fulfilled Requests</h3>
              <div className="space-y-3">
                {fulfilledRequests.map((r: any) => {
                  const isExpanded = expandedFulfilledId === r.id;
                  return (
                    <div
                      key={r.id}
                      className={`rounded-2xl border p-4 transition cursor-pointer ${r.isPendingDeletion ? 'opacity-60 bg-emerald-50/30 border-yellow-300' : isExpanded ? 'bg-emerald-50 border-emerald-300 shadow-sm' : 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-300'}`}
                      onClick={() => setExpandedFulfilledId(isExpanded ? null : r.id)}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-emerald-900 text-lg">{r.orderId}</span>
                            {r.isPendingDeletion && (
                              <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-semibold text-yellow-800 border border-yellow-300">
                                Pending Deletion
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-emerald-700 font-medium capitalize mt-0.5">Status: {r.status}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full border border-emerald-300">
                            Fulfilled
                          </span>
                          <button
                            type="button"
                            disabled={r.isPendingDeletion}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRequest(e, r);
                            }}
                            className="rounded-xl border border-red-200 bg-red-50/80 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-500 hover:text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {r.isPendingDeletion ? 'Requested' : 'Delete'}
                          </button>
                          <div className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-xl border border-emerald-300">
                            {isExpanded ? '▼ Hide' : '▶ View items'}
                          </div>
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="mt-4 space-y-3 border-t pt-3 border-emerald-200" onClick={(e) => e.stopPropagation()}>
                          {r.lines.map((line: any) => {
                            const inventoryItem = inventory.find((item) => item.id === line.itemId);
                            const remainingBalance = Math.max((inventoryItem?.currentQuantity || 0) - (line.quantityRequested || 0), 0);
                            return (
                              <div key={`${r.id}-${line.itemId}`} className="rounded-2xl border border-emerald-200 bg-white p-3 shadow-sm">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-900">{line.itemName || line.itemId}</div>
                                    <div className="text-sm text-slate-500">Fulfilled quantity</div>
                                  </div>
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm border border-emerald-200">
                                      <div className="text-emerald-700">Supplied</div>
                                      <div className="mt-1 font-semibold text-emerald-800">
                                        {line.quantityRequested} <span className="text-xs font-normal text-slate-500">{inventoryItem?.uom || ''}</span>
                                      </div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                      <div className="text-slate-500">Current balance</div>
                                      <div className="mt-1 font-semibold text-anera-orange">
                                        {remainingBalance} <span className="text-xs font-normal text-slate-500">{inventoryItem?.uom || ''}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default RequestsPage;