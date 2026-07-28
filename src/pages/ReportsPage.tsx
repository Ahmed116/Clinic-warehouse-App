import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { fetchDispatchOrders, fetchInventory, fetchRequests } from '../api';
import { DispatchOrderItem, InventoryItem, SupplyRequest } from '../types';
import { ANERA_LOGO_SRC } from '../components/logo';

type UnifiedReportRow = {
  id: string;
  recordType: 'Inventory' | 'Request' | 'Dispatch';
  orderId: string;
  requestStatus: string;
  itemName: string;
  itemId: string;
  source: string;
  donor: string;
  shipment: string;
  batch: string;
  arrivalDate: string;
  expiryDate: string;
  quantityRequested: string;
  quantitySupplied: string;
  remainingStock: string;
  uom: string;
  notes: string;
};

type SuggestionCategory =
  | 'Item'
  | 'Order'
  | 'Item ID'
  | 'Source'
  | 'Donor'
  | 'Shipment'
  | 'Batch'
  | 'Status'
  | 'Record';

type SearchSuggestion = {
  value: string;
  categories: SuggestionCategory[];
};

const ReportsPage = () => {
  const inventory = useAppStore((state) => state.inventory);
  const requests = useAppStore((state) => (state as any).requests) as SupplyRequest[];
  const dispatchOrders = useAppStore((state) => state.dispatchOrders);
  const setInventory = useAppStore((state) => state.setInventory);
  const setRequests = useAppStore((state) => (state as any).setRequests);
  const setDispatchOrders = useAppStore((state) => state.setDispatchOrders);
  const [form, setForm] = useState({ keyword: '', from: '', to: '', type: 'all' as 'all' | 'inventory' | 'request' | 'dispatch' });
  const [reportGenerated, setReportGenerated] = useState(false);
  const [showSuggestionMenu, setShowSuggestionMenu] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [inv, reqs, dispatch] = await Promise.all([fetchInventory(), fetchRequests(), fetchDispatchOrders()]);
        if (!mounted) return;
        setInventory(inv);
        setRequests(reqs as any);
        setDispatchOrders(dispatch);
      } catch (error) {
        // Keep existing store data if fetch fails.
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setDispatchOrders, setInventory, setRequests]);

  const reportRows = useMemo<UnifiedReportRow[]>(() => {
    const invById = new Map<string, InventoryItem>();
    inventory.forEach((item) => invById.set(item.id, item));

    const inventoryRows: UnifiedReportRow[] = inventory.map((item) => ({
      id: `inv-${item.id}`,
      recordType: 'Inventory',
      orderId: '-',
      requestStatus: '-',
      itemName: item.itemName || '-',
      itemId: item.id || '-',
      source: item.source || item.donorName || '-',
      donor: item.donorName || '-',
      shipment: item.shipmentName || '-',
      batch: item.batchNumber || '-',
      arrivalDate: item.arrivalDate || '-',
      expiryDate: item.expiryDate || '-',
      quantityRequested: '-',
      quantitySupplied: '-',
      remainingStock: `${item.currentQuantity ?? '-'}${item.uom ? ` ${item.uom}` : ''}`,
      uom: item.uom || '-',
      notes: item.storageConditions || '-',
    }));

    const requestRows: UnifiedReportRow[] = requests.flatMap((request) => {
      return request.lines.map((line) => {
        const inv = invById.get(line.itemId);
        return {
          id: `req-${request.id}-${line.itemId}`,
          recordType: 'Request' as const,
          orderId: request.orderId || '-',
          requestStatus: request.status || '-',
          itemName: line.itemName || inv?.itemName || '-',
          itemId: line.itemId || '-',
          source: inv?.source || inv?.donorName || '-',
          donor: inv?.donorName || '-',
          shipment: inv?.shipmentName || '-',
          batch: inv?.batchNumber || '-',
          arrivalDate: inv?.arrivalDate || '-',
          expiryDate: inv?.expiryDate || '-',
          quantityRequested: String(line.quantityRequested ?? '-'),
          quantitySupplied: '-',
          remainingStock: inv ? `${inv.currentQuantity}${inv.uom ? ` ${inv.uom}` : ''}` : '-',
          uom: inv?.uom || '-',
          notes: `Supply request line`,
        };
      });
    });

    const dispatchRows: UnifiedReportRow[] = dispatchOrders.map((order: DispatchOrderItem) => {
      const inv = invById.get(order.itemId);
      return {
        id: `disp-${order.id}`,
        recordType: 'Dispatch',
        orderId: order.orderId || '-',
        requestStatus: '-',
        itemName: order.itemName || inv?.itemName || '-',
        itemId: order.itemId || '-',
        source: inv?.source || inv?.donorName || '-',
        donor: inv?.donorName || '-',
        shipment: inv?.shipmentName || '-',
        batch: inv?.batchNumber || '-',
        arrivalDate: inv?.arrivalDate || '-',
        expiryDate: inv?.expiryDate || '-',
        quantityRequested: String(order.quantityRequested ?? '-'),
        quantitySupplied: String(order.quantitySupplied ?? '-'),
        remainingStock: `${order.remainingStock ?? '-'}${inv?.uom ? ` ${inv.uom}` : ''}`,
        uom: inv?.uom || '-',
        notes: order.isPendingDeletion ? 'Pending deletion approval' : 'Completed dispatch record',
      };
    });

    return [...inventoryRows, ...requestRows, ...dispatchRows];
  }, [dispatchOrders, inventory, requests]);

  const filteredData = useMemo(() => {
    const query = form.keyword.trim().toLowerCase();
    return reportRows.filter((row) => {
      const rowTypeMatch = form.type === 'all' || row.recordType.toLowerCase() === form.type;
      if (!rowTypeMatch) return false;

      const dateToCheck = row.arrivalDate && row.arrivalDate !== '-' ? row.arrivalDate : '';
      const withinDateRange = form.from && form.to ? dateToCheck >= form.from && dateToCheck <= form.to : true;
      if (!withinDateRange) return false;

      if (!query) return true;

      const combinedText = [
        row.recordType,
        row.orderId,
        row.requestStatus,
        row.itemName,
        row.itemId,
        row.source,
        row.donor,
        row.shipment,
        row.batch,
        row.arrivalDate,
        row.expiryDate,
        row.quantityRequested,
        row.quantitySupplied,
        row.remainingStock,
        row.uom,
        row.notes,
      ]
        .join(' ')
        .toLowerCase();

      return combinedText.includes(query);
    });
  }, [form, reportRows]);

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const valueMap = new Map<string, { value: string; categories: Set<SuggestionCategory> }>();
    const addSuggestion = (rawValue: string, category: SuggestionCategory) => {
      const value = rawValue.trim();
      if (!value || value === '-') return;
      const key = value.toLowerCase();
      if (!valueMap.has(key)) {
        valueMap.set(key, { value, categories: new Set<SuggestionCategory>() });
      }
      valueMap.get(key)?.categories.add(category);
    };

    reportRows.forEach((row) => {
      addSuggestion(row.itemName, 'Item');
      addSuggestion(row.orderId, 'Order');
      addSuggestion(row.itemId, 'Item ID');
      addSuggestion(row.source, 'Source');
      addSuggestion(row.donor, 'Donor');
      addSuggestion(row.shipment, 'Shipment');
      addSuggestion(row.batch, 'Batch');
      addSuggestion(row.requestStatus, 'Status');
      addSuggestion(row.recordType, 'Record');
    });

    return Array.from(valueMap.values())
      .map((entry) => ({
        value: entry.value,
        categories: Array.from(entry.categories),
      }))
      .sort((a, b) => a.value.localeCompare(b.value));
  }, [reportRows]);

  const filteredSuggestions = useMemo(() => {
    const keyword = form.keyword.trim().toLowerCase();
    if (!keyword) return searchSuggestions.slice(0, 10);

    const startsWith = searchSuggestions.filter((entry) => entry.value.toLowerCase().startsWith(keyword));
    const includes = searchSuggestions.filter((entry) => {
      const lower = entry.value.toLowerCase();
      return !lower.startsWith(keyword) && lower.includes(keyword);
    });

    return [...startsWith, ...includes].slice(0, 10);
  }, [form.keyword, searchSuggestions]);

  const selectSuggestion = (value: string) => {
    setForm((prev) => ({ ...prev, keyword: value }));
    setShowSuggestionMenu(false);
    setActiveSuggestionIndex(-1);
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReportGenerated(true);
  };

  const printReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print reports.');
      return;
    }
    const htmlContent = `
      <html>
        <head>
          <title>Anera Medical Warehouse Report</title>
          <style>
            @page { size: A4 landscape; margin: 12mm; }
            body { font-family: Arial, sans-serif; margin: 0; color: #1e293b; background: #ffffff; }
            .report-wrap { width: 100%; max-width: 1450px; margin: 0 auto; padding: 8px 10px; box-sizing: border-box; }
            .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0f766e; padding-bottom: 20px; margin-bottom: 25px; }
            .logo-title { display: flex; align-items: center; gap: 20px; }
            .logo { height: 70px; width: auto; }
            h1 { color: #0f766e; font-size: 26px; margin: 0 0 5px 0; }
            .subtitle { color: #f97316; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; margin: 0; }
            .meta { background-color: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 25px; font-size: 13px; }
            .meta p { margin: 5px 0; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; table-layout: fixed; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 11px; word-break: break-word; }
            th { background-color: #0f766e; color: white; text-transform: uppercase; font-size: 10px; letter-spacing: 0.6px; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .qty { font-weight: bold; color: #c2410c; }
            .footer { margin-top: 28px; border-top: 1px solid #e2e8f0; padding-top: 10px; text-align: center; font-size: 11px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="report-wrap">
          <div class="header">
            <div class="logo-title">
              <img src="${ANERA_LOGO_SRC}" alt="Anera Logo" class="logo" />
              <div>
                <h1>Anera Medical Warehouse</h1>
                <p class="subtitle">Unified Search Report</p>
              </div>
            </div>
            <div style="text-align: right; font-size: 13px; color: #64748b;">
              <p style="margin: 0;"><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
              <p style="margin: 4px 0 0 0;">Time: ${new Date().toLocaleTimeString()}</p>
            </div>
          </div>
          <div class="meta">
            <p><strong>Filters Applied:</strong></p>
            <p>Keyword: <em>${form.keyword || 'All records'}</em> | Record Type: <em>${form.type.toUpperCase()}</em></p>
            <p>Date Range: <em>${form.from && form.to ? `${form.from} to ${form.to}` : 'All dates'}</em></p>
            <p>Total Records Found: <strong>${filteredData.length}</strong></p>
          </div>
          <table>
            <thead>
              <tr>
                <th>Record Type</th>
                <th>Order ID</th>
                <th>Status</th>
                <th>Item Name</th>
                <th>Item ID</th>
                <th>Source</th>
                <th>Batch / Lot</th>
                <th>Donor / Supplier</th>
                <th>Shipment</th>
                <th>Arrival Date</th>
                <th>Expiry Date</th>
                <th>Qty Requested</th>
                <th>Qty Supplied</th>
                <th>Remaining Stock</th>
                <th>UoM</th>
              </tr>
            </thead>
            <tbody>
              ${filteredData.map((row) => `
                <tr>
                  <td><strong>${row.recordType}</strong></td>
                  <td>${row.orderId}</td>
                  <td>${row.requestStatus}</td>
                  <td>${row.itemName}</td>
                  <td>${row.itemId}</td>
                  <td>${row.source}</td>
                  <td>${row.batch}</td>
                  <td>${row.donor}</td>
                  <td>${row.shipment}</td>
                  <td>${row.arrivalDate}</td>
                  <td>${row.expiryDate}</td>
                  <td>${row.quantityRequested}</td>
                  <td>${row.quantitySupplied}</td>
                  <td class="qty">${row.remainingStock}</td>
                  <td>${row.uom}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="footer">
            <p>Confidential Medical Inventory Report — Anera Warehouse Management System</p>
          </div>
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
          <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Reporting Engine</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">Unified search across inventory, requests, and dispatch</h2>
        </div>
        <form className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-4" onSubmit={handleSearch}>
          <label className="relative block rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Search Keyword</span>
            <input
              value={form.keyword}
              onChange={(event) => {
                setForm({ ...form, keyword: event.target.value });
                setShowSuggestionMenu(true);
                setActiveSuggestionIndex(-1);
              }}
              onFocus={() => {
                setShowSuggestionMenu(true);
              }}
              onBlur={() => {
                setTimeout(() => {
                  setShowSuggestionMenu(false);
                  setActiveSuggestionIndex(-1);
                }, 120);
              }}
              onKeyDown={(event) => {
                if (!showSuggestionMenu || filteredSuggestions.length === 0) return;

                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setActiveSuggestionIndex((prev) => (prev + 1) % filteredSuggestions.length);
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActiveSuggestionIndex((prev) => (prev <= 0 ? filteredSuggestions.length - 1 : prev - 1));
                } else if (event.key === 'Enter' && activeSuggestionIndex >= 0) {
                  event.preventDefault();
                  selectSuggestion(filteredSuggestions[activeSuggestionIndex].value);
                } else if (event.key === 'Escape') {
                  setShowSuggestionMenu(false);
                  setActiveSuggestionIndex(-1);
                }
              }}
              autoComplete="off"
              placeholder="Item, order, donor, shipment, source, status, batch, or any app text"
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
            />
            {showSuggestionMenu && filteredSuggestions.length > 0 && (
              <div className="absolute left-3 right-3 top-[calc(100%-2px)] z-20 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Suggestions
                </div>
                <ul className="max-h-60 overflow-y-auto py-1">
                  {filteredSuggestions.map((entry, index) => (
                    <li key={entry.value}>
                      <button
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          selectSuggestion(entry.value);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition ${
                          index === activeSuggestionIndex
                            ? 'bg-anera-teal/10 text-anera-dark'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate pr-3">{entry.value}</span>
                        <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          {entry.categories.length > 1 ? `${entry.categories[0]} +${entry.categories.length - 1}` : entry.categories[0]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </label>
          <label className="block rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Record Type</span>
            <select
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as 'all' | 'inventory' | 'request' | 'dispatch' })}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
            >
              <option value="all">All Records</option>
              <option value="inventory">Inventory Only</option>
              <option value="request">Requests Only</option>
              <option value="dispatch">Dispatch Only</option>
            </select>
          </label>
          <label className="block rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">From Date</span>
            <input
              type="date"
              value={form.from}
              onChange={(event) => setForm({ ...form, from: event.target.value })}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
            />
          </label>
          <label className="block rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-anera-teal/60 focus-within:shadow">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">To Date</span>
            <input
              type="date"
              value={form.to}
              onChange={(event) => setForm({ ...form, to: event.target.value })}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-anera-teal focus:bg-white focus:ring-2 focus:ring-anera-teal/15"
            />
          </label>
          <div className="flex items-end lg:col-span-4">
            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-anera-dark to-anera-teal px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-anera-teal/30"
            >
              Generate unified report
            </button>
          </div>
        </form>
      </section>

      {reportGenerated && (
        <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Report Results</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Unified search report</h2>
            </div>
            <button
              type="button"
              onClick={printReport}
              className="rounded-2xl bg-anera-orange px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-orange-600 transition flex items-center gap-2"
            >
              🖨️ Print / Save as PDF
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-anera-dark text-white">
                <tr>
                  <th className="px-4 py-4">Type</th>
                  <th className="px-4 py-4">Order ID</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Item Name</th>
                  <th className="px-4 py-4">Item ID</th>
                  <th className="px-4 py-4">Source</th>
                  <th className="px-4 py-4">Donor</th>
                  <th className="px-4 py-4">Shipment</th>
                  <th className="px-4 py-4">Batch</th>
                  <th className="px-4 py-4">Arrival</th>
                  <th className="px-4 py-4">Expiry</th>
                  <th className="px-4 py-4">Req Qty</th>
                  <th className="px-4 py-4">Sup Qty</th>
                  <th className="px-4 py-4">Remaining</th>
                  <th className="px-4 py-4">UoM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredData.length === 0 ? (
                  <tr>
                    <td className="px-4 py-6 text-slate-500" colSpan={15}>
                      No matching records found.
                    </td>
                  </tr>
                ) : (
                  filteredData.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-4 font-semibold text-slate-900">{row.recordType}</td>
                      <td className="px-4 py-4 text-slate-700">{row.orderId}</td>
                      <td className="px-4 py-4 text-slate-700 capitalize">{row.requestStatus}</td>
                      <td className="px-4 py-4 text-slate-900">{row.itemName}</td>
                      <td className="px-4 py-4 text-slate-700">{row.itemId}</td>
                      <td className="px-4 py-4 text-slate-700">{row.source}</td>
                      <td className="px-4 py-4 text-slate-700">{row.donor}</td>
                      <td className="px-4 py-4 text-slate-700">{row.shipment}</td>
                      <td className="px-4 py-4 text-slate-700">{row.batch}</td>
                      <td className="px-4 py-4 text-slate-700">{row.arrivalDate}</td>
                      <td className="px-4 py-4 text-slate-700">{row.expiryDate}</td>
                      <td className="px-4 py-4 text-slate-700">{row.quantityRequested}</td>
                      <td className="px-4 py-4 text-slate-700">{row.quantitySupplied}</td>
                      <td className="px-4 py-4 text-anera-orange font-semibold">{row.remainingStock}</td>
                      <td className="px-4 py-4 text-slate-700">{row.uom}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

export default ReportsPage;
