import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { fetchDispatchOrders, createDispatchOrder, fetchInventory, fetchRequests, requestDeleteDispatchOrder, fetchApprovals } from '../api';
import { ANERA_LOGO_SRC } from '../components/logo';

import { InventoryItem, SupplyRequest } from '../types';

const pastelColors = ['bg-slate-100', 'bg-amber-100', 'bg-emerald-100', 'bg-cyan-100'];

const DispatchPage = () => {
  const dispatchOrders = useAppStore((state) => state.dispatchOrders);
  const inventory = useAppStore((state) => state.inventory);
  const setDispatchOrders = useAppStore((state) => state.setDispatchOrders);
  const setInventory = useAppStore((state) => state.setInventory);
  const addDispatchOrder = useAppStore((state) => state.addDispatchOrder);
  const requests = useAppStore((state) => (state as any).requests) as SupplyRequest[];
  const setRequests = useAppStore((state) => (state as any).setRequests);
  const userName = useAppStore((state) => state.userName);
  const requestDeleteDispatchOrderStore = useAppStore((state) => (state as any).requestDeleteDispatchOrderStore);

  const [orderId, setOrderId] = useState('Order-' + String(Date.now()).slice(-4));
  const [lines, setLines] = useState<Array<{ itemId: string; quantity: number }>>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const orders = await fetchDispatchOrders();
        if (mounted) setDispatchOrders(orders);
        const reqs = await fetchRequests();
        if (mounted && Array.isArray(reqs)) setRequests(reqs as any);
      } catch (error) {
        // ignore load fail
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setDispatchOrders, setRequests]);

  const handleRequestSelect = (reqId: string) => {
    setSelectedRequestId(reqId);
    if (!reqId) {
      setOrderId('Order-' + String(Date.now()).slice(-4));
      setSelectedMap({});
      setLines([]);
      return;
    }

    const req = requests.find((r) => r.id === reqId || r.orderId === reqId);
    if (req) {
      setOrderId(req.orderId);
      const newMap: Record<string, number> = {};
      const newLines: Array<{ itemId: string; quantity: number }> = [];
      req.lines.forEach((l) => {
        const invItem = inventory.find((i) => i.id === l.itemId);
        const capped = invItem ? Math.min(l.quantityRequested, invItem.currentQuantity) : l.quantityRequested;
        newMap[l.itemId] = capped;
        newLines.push({ itemId: l.itemId, quantity: capped });
      });
      setSelectedMap(newMap);
      setLines(newLines);
    }
  };

  const handleCreate = async () => {
    const valid = lines.filter((l) => l.itemId && l.quantity > 0);
    if (valid.length === 0) {
      alert('Add at least one item with a positive quantity');
      return;
    }

    const overStock = valid.filter((l) => {
      const invItem = inventory.find((i) => i.id === l.itemId);
      return invItem && l.quantity > invItem.currentQuantity;
    });
    if (overStock.length > 0) {
      const names = overStock.map((l) => inventory.find((i) => i.id === l.itemId)?.itemName || l.itemId).join(', ');
      alert(`Quantity exceeds available stock for: ${names}`);
      return;
    }

    try {
      const createdOrders = await createDispatchOrder(orderId, valid);
      createdOrders.forEach((order) => addDispatchOrder(order));
      const updatedInventory = await fetchInventory();
      setInventory(updatedInventory);
      const updatedReqs = await fetchRequests();
      setRequests(updatedReqs as any);
      const updatedDispatch = await fetchDispatchOrders();
      setDispatchOrders(updatedDispatch);
      setLines([]);
      setSelectedMap({});
      setSelectedRequestId('');
      setOrderId('Order-' + String(Date.now()).slice(-4));
    } catch (error) {
      alert('Unable to create dispatch order. Please try again.');
    }
  };

  const groupedOrders = useMemo(() => {
    return dispatchOrders.reduce<Record<string, typeof dispatchOrders>>((groups, item) => {
      if (!groups[item.orderId]) groups[item.orderId] = [];
      groups[item.orderId].push(item);
      return groups;
    }, {});
  }, [dispatchOrders]);

  const openRequests = useMemo(() => requests.filter((r) => r.status === 'open'), [requests]);
  const activeSelectedRequest = useMemo(
    () => openRequests.find((r) => r.id === selectedRequestId || r.orderId === selectedRequestId),
    [openRequests, selectedRequestId]
  );

  const filteredInventory = useMemo(() => {
    if (!selectedRequestId || !activeSelectedRequest) {
      return inventory;
    }
    const requestedItemIds = new Set(activeSelectedRequest.lines.map((l) => l.itemId));
    return inventory.filter((item) => requestedItemIds.has(item.id));
  }, [inventory, selectedRequestId, activeSelectedRequest]);

  const handleDeleteOrder = async (e: React.MouseEvent, ordId: string) => {
    e.stopPropagation();
    const ok = window.confirm(`Request permanent deletion of completed stock-out order "${ordId}"? Only a Super Admin can approve this.`);
    if (!ok) return;

    try {
      await requestDeleteDispatchOrder(ordId);
      requestDeleteDispatchOrderStore(ordId, userName || 'you');
      const updatedApprovals = await fetchApprovals();
      useAppStore.setState({ approvalQueue: updatedApprovals });
      alert('Deletion requested. Sent to Super Admin approval queue.');
    } catch (error) {
      alert('Unable to request deletion. Please try again.');
    }
  };

  const printOrder = (e: React.MouseEvent, ordId: string, items: typeof dispatchOrders) => {
    e.stopPropagation();
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print orders.');
      return;
    }
    const htmlContent = `
      <html>
        <head>
          <title>Stock-out Order: ${ordId}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 30px; color: #1e293b; max-width: 900px; margin: 0 auto; }
            .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0f766e; padding-bottom: 20px; margin-bottom: 25px; }
            .logo-title { display: flex; align-items: center; gap: 20px; }
            .logo { height: 65px; width: auto; }
            h1 { color: #0f766e; font-size: 24px; margin: 0 0 5px 0; }
            .subtitle { color: #f97316; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; margin: 0; }
            .meta { background-color: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 25px; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #cbd5e1; padding: 12px; text-align: left; font-size: 14px; }
            th { background-color: #0f766e; color: white; text-transform: uppercase; font-size: 12px; letter-spacing: 1px; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .qty { font-weight: bold; }
            .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 15px; text-align: center; font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo-title">
              <img src="${ANERA_LOGO_SRC}" alt="Anera Logo" class="logo" />
              <div>
                <h1>Anera Medical Warehouse</h1>
                <p class="subtitle">Stock-out Dispatch Voucher</p>
              </div>
            </div>
            <div style="text-align: right; font-size: 13px; color: #64748b;">
              <p style="margin: 0;"><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p style="margin: 4px 0 0 0;">Time: ${new Date().toLocaleTimeString()}</p>
            </div>
          </div>
          <div class="meta">
            <p style="margin: 0; font-size: 16px;"><strong>Order ID / Reference:</strong> <span style="color: #0f766e;">${ordId}</span></p>
          </div>
          <table>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Requested Qty</th>
                <th>Supplied Qty</th>
                <th>Remaining Stock</th>
                <th>Unit</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((item) => {
                const invItem = inventory.find((inv) => inv.id === item.itemId);
                const uomStr = invItem?.uom || '';
                return `
                  <tr>
                    <td><strong>${item.itemName}</strong></td>
                    <td class="qty">${item.quantityRequested}</td>
                    <td class="qty" style="color: #0f766e;">${item.quantitySupplied}</td>
                    <td class="qty" style="color: #c2410c;">${item.remainingStock}</td>
                    <td>${uomStr}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
          <div class="footer">
            <p>Authorized Dispatch Voucher — Anera Warehouse Management System</p>
          </div>
          <script>
            window.onload = () => { window.print(); };
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
        <div className="mb-5">
          <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Dispatch & Comparison Matrix</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">Pharmacy order fulfillment</h2>
        </div>
        <div className="mb-6 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 shadow-sm">
          <div className="mb-3 grid gap-3 lg:grid-cols-[1.2fr_1fr_auto] lg:items-end">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow-md">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Select Open Request (Optional)</span>
                <div className="relative mt-2">
                  <select
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pr-11 text-sm text-slate-800 outline-none transition focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
                    value={selectedRequestId}
                    onChange={(e) => handleRequestSelect(e.target.value)}
                  >
                    <option value="">-- No request (Manual / Optional New Order) --</option>
                    {openRequests.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.orderId} ({r.lines.length} items) - Open
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center rounded-lg bg-white/90 px-2 text-slate-500">
                    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.512a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                    </svg>
                  </span>
                </div>
              </label>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow-md">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Order / Dispatch Name</span>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="Enter order name..."
                />
              </label>
            </div>
            <div className="sm:self-end mt-1 sm:mt-0">
              <button className="w-full sm:w-auto rounded-2xl bg-anera-orange px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-orange-600 transition" onClick={handleCreate}>
                Create Stock-out
              </button>
            </div>
          </div>
          {activeSelectedRequest && (
            <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-sm">
              <div className="flex items-center justify-between font-semibold text-teal-900 mb-2 border-b border-teal-200/60 pb-1">
                <span>Request Summary: {activeSelectedRequest.orderId}</span>
                <span className="text-xs bg-teal-600 text-white px-2 py-0.5 rounded-full">Pre-selected</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3 text-xs">
                {activeSelectedRequest.lines.map((l) => (
                  <div key={l.itemId} className="rounded-lg bg-white p-2 border border-teal-100 shadow-2xs flex justify-between items-center">
                    <span className="font-medium text-slate-700 truncate mr-2" title={l.itemName || l.itemId}>
                      {l.itemName || l.itemId}
                    </span>
                    <span className="font-bold text-teal-700 shrink-0">
                      Qty: {l.quantityRequested}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {filteredInventory.map((it) => {
            const checked = Object.prototype.hasOwnProperty.call(selectedMap, it.id);
            const qty = selectedMap[it.id] || 0;
            const remaining = Math.max((it.currentQuantity || 0) - qty, 0);
            const isOverStock = checked && qty > it.currentQuantity;
            return (
              <div key={it.id} className={`rounded-2xl border p-3 ${checked ? (isOverStock ? 'border-red-400 bg-red-50' : 'border-anera-orange bg-orange-50') : 'border-slate-200 bg-white'}`}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={checked} onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedMap((m) => ({ ...m, [it.id]: 0 }));
                      setLines((cur) => [...cur, { itemId: it.id, quantity: 0 }]);
                    } else {
                      setSelectedMap((m) => { const copy = { ...m }; delete copy[it.id]; return copy; });
                      setLines((cur) => cur.filter((l) => l.itemId !== it.id));
                    }
                  }} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{it.itemName}</div>
                    <div className="text-sm text-slate-500">{it.currentQuantity} <span className="text-xs font-normal text-slate-400">{it.uom}</span> in stock</div>
                  </div>
                </label>
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="rounded-xl bg-white px-3 py-2 border border-slate-100">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Qty to dispatch</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="number"
                        disabled={!checked}
                        min={0}
                        max={it.currentQuantity}
                        value={qty === 0 ? '' : qty}
                        onFocus={(e) => {
                          if (e.target.value === '0') e.target.value = '';
                        }}
                        onChange={(e) => {
                          const raw = Number(e.target.value || 0);
                          const v = Math.min(raw, it.currentQuantity);
                          setSelectedMap((m) => ({ ...m, [it.id]: v }));
                          setLines((cur) => cur.map((l) => l.itemId === it.id ? { ...l, quantity: v } : l));
                        }}
                        className={`w-full rounded-lg border px-2 py-1 text-sm outline-none focus:border-anera-teal ${isOverStock ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
                      />
                      <span className="text-xs text-slate-500 font-medium shrink-0">{it.uom}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-2 text-sm border border-slate-100">
                    <div className="text-slate-500">Remaining balance</div>
                    <div className="mt-1 font-semibold text-anera-orange">
                      {remaining} <span className="text-xs font-normal text-slate-500">{it.uom}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {Object.keys(groupedOrders).length > 0 && (
          <div className="mt-10 border-t border-slate-200 pt-8 space-y-5">
            <h3 className="text-xl font-semibold text-slate-900 mb-4">Completed Stock-out Orders</h3>
            {Object.entries(groupedOrders).map(([ordId, items], index) => {
              const isExpanded = expandedOrderId === ordId;
              const totalRequested = items.reduce((sum, item) => sum + item.quantityRequested, 0);
              const totalSupplied = items.reduce((sum, item) => sum + item.quantitySupplied, 0);
              const totalRemaining = items.reduce((sum, item) => sum + item.remainingStock, 0);
              const isPendingDel = items.some((i) => i.isPendingDeletion);
              return (
                <div key={ordId} className={`rounded-3xl border border-slate-200 p-5 ${isPendingDel ? 'opacity-60 bg-amber-50/40 border-amber-300' : pastelColors[index % pastelColors.length]} transition shadow-2xs`}>
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none"
                    onClick={() => setExpandedOrderId((prev) => (prev === ordId ? null : ordId))}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-lg font-bold text-slate-900">{ordId}</h4>
                        {isPendingDel && (
                          <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-semibold text-yellow-800 border border-yellow-300">
                            Pending Deletion
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 font-medium mt-0.5">
                        {isExpanded ? '▼ Hide order contents' : '▶ Click to view dispatched items'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="grid gap-2 sm:grid-cols-3 mr-2">
                        <div className="rounded-xl bg-white/80 border border-slate-200/60 px-3 py-1 text-xs font-semibold text-slate-700">
                          Requested: <span className="text-anera-dark font-bold">{totalRequested}</span>
                        </div>
                        <div className="rounded-xl bg-white/80 border border-slate-200/60 px-3 py-1 text-xs font-semibold text-slate-700">
                          Supplied: <span className="text-teal-700 font-bold">{totalSupplied}</span>
                        </div>
                        <div className="rounded-xl bg-white/80 border border-slate-200/60 px-3 py-1 text-xs font-semibold text-slate-700">
                          Remaining: <span className="text-orange-700 font-bold">{totalRemaining}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => printOrder(e, ordId, items)}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition shadow-2xs flex items-center gap-1"
                        title="Print Voucher / Save as PDF"
                      >
                        🖨️ Print / PDF
                      </button>
                      <button
                        type="button"
                        disabled={isPendingDel}
                        onClick={(e) => handleDeleteOrder(e, ordId)}
                        className="rounded-xl border border-red-200 bg-red-50/80 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500 hover:text-white transition disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                      >
                        {isPendingDel ? 'Requested' : 'Delete Order'}
                      </button>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="mt-5 grid gap-3 border-t border-slate-200/80 pt-4" onClick={(e) => e.stopPropagation()}>
                      {items.map((item) => {
                        const invItem = inventory.find((inv) => inv.id === item.itemId);
                        const uomStr = invItem?.uom || '';
                        return (
                          <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <p className="text-xs uppercase font-semibold text-slate-400 tracking-wider">Item</p>
                                <h5 className="text-lg font-bold text-slate-900 mt-0.5">{item.itemName}</h5>
                              </div>
                              <div className="grid gap-2 sm:grid-cols-3">
                                <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                  <p className="text-slate-500 text-xs font-medium">Needed</p>
                                  <p className="mt-0.5 font-bold text-anera-dark">
                                    {item.quantityRequested} <span className="text-xs font-normal text-slate-400">{uomStr}</span>
                                  </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                  <p className="text-slate-500 text-xs font-medium">Supplied</p>
                                  <p className="mt-0.5 font-bold text-teal-700">
                                    {item.quantitySupplied} <span className="text-xs font-normal text-slate-400">{uomStr}</span>
                                  </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm border border-slate-100">
                                  <p className="text-slate-500 text-xs font-medium">Remaining balance</p>
                                  <p className="mt-0.5 font-bold text-orange-600">
                                    {item.remainingStock} <span className="text-xs font-normal text-slate-400">{uomStr}</span>
                                  </p>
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
        )}
      </section>
    </div>
  );
};

export default DispatchPage;
