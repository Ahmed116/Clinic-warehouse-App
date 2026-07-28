import { useMemo, useState, useEffect, useRef } from 'react';
import { useAppStore } from '../store';
import { InventoryItem } from '../types';
import {
  fetchInventory,
  createInventoryItem,
  updateInventoryItemApi,
  requestDeleteInventoryItem,
  requestEditInventoryItem,
  fetchApprovals,
} from '../api';

const getExpiryAlert = (expiryDate: string) => {
  const current = new Date();
  const expiry = new Date(expiryDate);
  const diff = expiry.getTime() - current.getTime();
  return diff <= 1000 * 60 * 60 * 24 * 60;
};

const InventoryPage = () => {
  const inventory = useAppStore((state) => state.inventory);
  const userName = useAppStore((state) => state.userName);
  const setInventory = useAppStore((state) => state.setInventory);
  const setApprovalQueue = useAppStore((state) => state.setApprovalQueue);
  const setRequests = useAppStore((state) => (state as any).setRequests);
  const updateInventoryItem = useAppStore((state) => state.updateInventoryItem);

  const expiringCount = useMemo(
    () => inventory.filter((item) => getExpiryAlert(item.expiryDate)).length,
    [inventory]
  );
  const pendingActionCount = useMemo(
    () => inventory.filter((item) => item.isPendingDeletion || (item as any).pendingEditBy).length,
    [inventory]
  );
  const actionRequiredCount = expiringCount + pendingActionCount;

  const [query, setQuery] = useState('');
  const [donorFilter, setDonorFilter] = useState('');
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [highlightAttentionMode, setHighlightAttentionMode] = useState(false);

  const donors = useMemo(() => {
    const setDonors = new Set<string>();
    inventory.forEach((i) => {
      if (i.donorName) setDonors.add(i.donorName);
    });
    return Array.from(setDonors).sort();
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inventory.filter((item) => {
      if (donorFilter && item.donorName !== donorFilter) return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        (item.batchNumber && item.batchNumber.toLowerCase().includes(q)) ||
        (item.donorName && item.donorName.toLowerCase().includes(q)) ||
        (item.source && item.source.toLowerCase().includes(q)) ||
        (item.shipmentName && item.shipmentName.toLowerCase().includes(q))
      );
    });
  }, [inventory, query, donorFilter]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await fetchInventory();
        if (mounted && Array.isArray(data)) setInventory(data);
      } catch (e) {
        // keep seeded inventory if backend is unavailable
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setInventory]);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<InventoryItem>>({});
  const editFormRef = useRef<HTMLDivElement | null>(null);

  const startAdd = () => {
    setEditingId(null);
    setForm({});
    setShowForm(true);
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setForm({ ...item });
    setShowForm(true);
  };

  useEffect(() => {
    if (!showForm || !editingId) return;
    const scrollTimer = window.setTimeout(() => {
      editFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(scrollTimer);
  }, [showForm, editingId]);

  const submitForm = async () => {
    const errors: string[] = [];
    if (!form.itemName || !form.itemName.trim()) errors.push('Item name is required');
    if (!form.expiryDate) errors.push('Expiry date is required');
    if (!form.arrivalDate) errors.push('Arrival date is required');
    if (!form.uom) errors.push('UoM is required');
    if (form.currentQuantity == null || Number.isNaN(Number(form.currentQuantity))) errors.push('Quantity is required');
    if (Number(form.currentQuantity) < 0) errors.push('Quantity cannot be negative');
    if (errors.length) {
      alert(errors.join('\n'));
      return;
    }

    const base: InventoryItem = {
      id: editingId ?? String(Date.now()),
      itemName: form.itemName || '',
      expiryDate: form.expiryDate || '',
      batchNumber: form.batchNumber || '',
      uom: form.uom || '',
      source: form.source || form.donorName || '',
      donorName: form.donorName || '',
      arrivalDate: form.arrivalDate || '',
      currentQuantity: Number(form.currentQuantity) || 0,
      storageConditions: form.storageConditions || '',
      shipmentName: form.shipmentName || '',
      isPendingDeletion: form.isPendingDeletion,
      deletedBy: form.deletedBy,
    };

    try {
      if (editingId) {
        // Edits require Super Admin approval — submit for review
        await requestEditInventoryItem(editingId, base);
        const [updatedInventory, updatedApprovals] = await Promise.all([fetchInventory(), fetchApprovals()]);
        setInventory(updatedInventory);
        setApprovalQueue(updatedApprovals);
        alert('Edit submitted for Super Admin approval.');
      } else {
        const { id, ...payload } = base;
        await createInventoryItem(payload);
        const updatedInventory = await fetchInventory();
        setInventory(updatedInventory);
      }
      setShowForm(false);
      setEditingId(null);
      setForm({});
    } catch (error) {
      alert('Unable to save inventory item. Please try again.');
    }
  };

  const handleRequestDelete = async (item: InventoryItem) => {
    const ok = window.confirm(`Request deletion of "${item.itemName}" by ${userName || 'you'}?`);
    if (!ok) return;

    try {
      await requestDeleteInventoryItem(item.id);
      const [updatedInventory, updatedApprovals] = await Promise.all([fetchInventory(), fetchApprovals()]);
      setInventory(updatedInventory);
      setApprovalQueue(updatedApprovals);
    } catch (error) {
      alert('Unable to request deletion. Please try again.');
    }
  };

  const shipmentNames = useMemo(() => {
    return Array.from(
      new Set(
        inventory
          .map((item) => item.shipmentName?.trim())
          .filter((name): name is string => Boolean(name && name !== 'Unassigned'))
      )
    ).sort();
  }, [inventory]);

  const focusAttentionItem = () => {
    const attentionItems = inventory.filter((item) => getExpiryAlert(item.expiryDate));
    if (attentionItems.length === 0) {
      alert('No items currently require attention within 60 days.');
      return;
    }

    const target = attentionItems[0];

    setDonorFilter('');
    setQuery('');
    setHighlightedItemId(target.id);
    setHighlightAttentionMode(true);

    window.setTimeout(() => {
      const rowEl = document.getElementById(`inventory-item-${target.id}`);
      rowEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);

    window.setTimeout(() => {
      setHighlightedItemId(null);
      setHighlightAttentionMode(false);
    }, 2600);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Medicine Inventory</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Current stock overview</h2>
          </div>
          <button
            type="button"
            onClick={focusAttentionItem}
            className="rounded-3xl bg-anera-orange/10 px-4 py-3 text-left text-sm text-anera-dark transition hover:bg-anera-orange/20"
            title="Click to jump to an item that needs attention"
          >
            <div>{expiringCount} item(s) require attention within 60 days</div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-anera-orange">Click to view item</div>
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <div className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-cyan-50 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-cyan-500/70 motion-safe:animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Total Items</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{inventory.length}</p>
          <p className="mt-2 text-xs text-slate-500">Live count across all inventory lines</p>
        </div>

        <div className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-amber-50 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-amber-500/70 motion-safe:animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Items Need Action</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">{actionRequiredCount}</p>
          <p className="mt-2 text-xs text-slate-500">{expiringCount} expiring, {pendingActionCount} awaiting approval</p>
        </div>

        <div className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-emerald-50 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-emerald-500/70 motion-safe:animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Shipments</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{shipmentNames.length}</p>
          <p className="mt-2 text-xs text-slate-500">Consolidated active shipment list</p>
        </div>

        <div className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="mb-3 h-1.5 w-12 rounded-full bg-indigo-500/70 motion-safe:animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Donors</p>
          <p className="mt-2 text-3xl font-bold text-indigo-700">{donors.length}</p>
          <p className="mt-2 text-xs text-slate-500">Distinct funding and supply partners</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">Consolidated Shipments</div>
            <div className="flex flex-wrap gap-2">
              {shipmentNames.length > 0 ? shipmentNames.map((shipment) => (
                <span key={shipment} className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-medium text-emerald-800">
                  {shipment}
                </span>
              )) : (
                <span className="text-sm text-slate-500">No named shipments available.</span>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">Donor Directory</div>
            <div className="flex flex-wrap gap-2">
              {donors.length > 0 ? donors.map((donor) => (
                <span key={donor} className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-800">
                  {donor}
                </span>
              )) : (
                <span className="text-sm text-slate-500">No donor data available.</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white/95 shadow-sm">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, batch, donor, source, or shipment"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm"
            />
            <select
              value={donorFilter}
              onChange={(e) => setDonorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm shadow-sm"
            >
              <option value="">All donors</option>
              {donors.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-slate-600">Showing {filteredInventory.length} of {inventory.length} items</div>
            <button
              onClick={startAdd}
              className="rounded-2xl bg-anera-teal px-3 py-2 text-xs font-semibold text-white"
            >
              Add Item
            </button>
          </div>
        </div>
        {showForm && (
          <div ref={editFormRef} className="border-t px-4 py-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <input placeholder="Item name" value={form.itemName || ''} onChange={(e) => setForm(f => ({...f, itemName: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <label className="flex flex-col gap-1 rounded-xl border border-slate-200 p-2.5 text-sm">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Expiry date</span>
                <input
                  type="date"
                  value={form.expiryDate || ''}
                  onChange={(e) => setForm(f => ({ ...f, expiryDate: e.target.value }))}
                  className="w-full border-0 bg-transparent p-0 text-sm outline-none"
                />
              </label>
              <input placeholder="Batch" value={form.batchNumber || ''} onChange={(e) => setForm(f => ({...f, batchNumber: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <input placeholder="UoM" value={form.uom || ''} onChange={(e) => setForm(f => ({...f, uom: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <input placeholder="Donor" value={form.donorName || ''} onChange={(e) => setForm(f => ({...f, donorName: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <label className="flex flex-col gap-1 rounded-xl border border-slate-200 p-2.5 text-sm">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Arrival date</span>
                <input
                  type="date"
                  value={form.arrivalDate || ''}
                  onChange={(e) => setForm(f => ({ ...f, arrivalDate: e.target.value }))}
                  className="w-full border-0 bg-transparent p-0 text-sm outline-none"
                />
              </label>
              <input type="number" placeholder="Quantity" value={String(form.currentQuantity ?? '')} onChange={(e) => setForm(f => ({...f, currentQuantity: Number(e.target.value)}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <input placeholder="Source / Category" value={form.source || ''} onChange={(e) => setForm(f => ({...f, source: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <input placeholder="Storage" value={form.storageConditions || ''} onChange={(e) => setForm(f => ({...f, storageConditions: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
              <input placeholder="Shipment" value={form.shipmentName || ''} onChange={(e) => setForm(f => ({...f, shipmentName: e.target.value}))} className="rounded-xl border border-slate-200 p-2.5 text-sm" />
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={submitForm} className="rounded-2xl bg-anera-orange px-3 py-2 text-xs font-semibold text-white">Save</button>
              <button onClick={() => { setShowForm(false); setEditingId(null); setForm({}); }} className="rounded-2xl border px-3 py-2 text-xs">Cancel</button>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-anera-dark text-white">
              <tr>
                <th className="px-4 py-4">Item Name</th>
                <th className="px-4 py-4">Expiry Date</th>
                <th className="px-4 py-4">Batch/Lot</th>
                <th className="px-4 py-4">UoM</th>
                <th className="px-4 py-4">Source</th>
                <th className="px-4 py-4">Donor Name</th>
                <th className="px-4 py-4">Shipment</th>
                <th className="px-4 py-4">Arrival Date</th>
                <th className="px-4 py-4">Quantity</th>
                <th className="px-4 py-4">Storage</th>
                <th className="px-4 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredInventory.map((item) => {
                const isExpiryAlert = getExpiryAlert(item.expiryDate);
                const rowClasses = [
                  'transition-all duration-200 hover:bg-cyan-50 hover:shadow-[inset_3px_0_0_0_rgba(15,118,110,0.7)]',
                  item.isPendingDeletion ? 'opacity-70' : '',
                  highlightedItemId === item.id ? 'bg-amber-100/80 outline outline-2 outline-amber-400' : '',
                  highlightAttentionMode && isExpiryAlert ? 'bg-amber-50/90 ring-1 ring-amber-300' : '',
                  isExpiryAlert ? 'bg-red-50/80' : 'bg-white',
                ].filter(Boolean).join(' ');

                return (
                  <tr key={item.id} id={`inventory-item-${item.id}`} className={rowClasses}>
                    <td className={`px-4 py-4 font-semibold ${isExpiryAlert ? 'text-red-700' : 'text-slate-900'}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{item.itemName}</span>
                        {isExpiryAlert && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Expiring</span>
                        )}
                      </div>
                      {item.isPendingDeletion && <span className="mt-2 inline-block rounded-full bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">Pending Deletion</span>}
                    </td>
                    <td className={`px-4 py-4 ${isExpiryAlert ? 'text-red-700 font-semibold' : 'text-slate-700'}`}>{item.expiryDate}</td>
                    <td className="px-4 py-4 text-slate-700">{item.batchNumber || '—'}</td>
                    <td className="px-4 py-4 text-slate-700">{item.uom || '—'}</td>
                    <td className="px-4 py-4 text-slate-700">{item.source || item.donorName || '—'}</td>
                    <td className="px-4 py-4 text-slate-700">{item.donorName || '—'}</td>
                    <td className="px-4 py-4 text-slate-700">{item.shipmentName || '—'}</td>
                    <td className="px-4 py-4 text-slate-700">{item.arrivalDate || '—'}</td>
                    <td className="px-4 py-4 text-slate-700 font-medium">
                      {item.currentQuantity} <span className="text-xs text-slate-500 font-normal">{item.uom}</span>
                    </td>
                    <td className="px-4 py-4 text-slate-700">{item.storageConditions || '—'}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex gap-2 items-center">
                        <button
                          onClick={() => startEdit(item)}
                          disabled={!!(item as any).pendingEditBy}
                          className="flex-1 min-w-fit rounded-lg border border-anera-teal bg-anera-teal/5 px-3 py-2 text-xs font-semibold text-anera-teal hover:bg-anera-teal hover:text-white transition disabled:opacity-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-500"
                          title={(item as any).pendingEditBy ? 'Edit already pending Super Admin approval' : undefined}
                        >
                          {(item as any).pendingEditBy ? 'Edit Pending…' : 'Edit'}
                        </button>
                        <button
                          disabled={item.isPendingDeletion}
                          className="flex-1 min-w-fit rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 transition disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400"
                          onClick={() => handleRequestDelete(item)}
                        >
                          {item.isPendingDeletion ? 'Deletion Pending' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default InventoryPage;
