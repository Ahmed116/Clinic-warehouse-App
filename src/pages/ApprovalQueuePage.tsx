import { useEffect } from 'react';
import { useAppStore } from '../store';
import { fetchApprovals, confirmApproval, rejectApproval, fetchInventory, fetchRequests, fetchDispatchOrders } from '../api';

const formatFieldLabel = (field: string) => field.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
const normalizeValue = (value: unknown) => String(value ?? '').trim();
const parseNumberish = (value: unknown) => {
  const n = Number(String(value ?? '').trim());
  return Number.isFinite(n) ? n : null;
};

const ApprovalQueuePage = () => {
  const approvalQueue = useAppStore((state) => state.approvalQueue);
  const setApprovalQueue = useAppStore((state) => state.setApprovalQueue);
  const setInventory = useAppStore((state) => state.setInventory);
  const inventory = useAppStore((state) => state.inventory);
  const userRole = useAppStore((state) => state.userRole);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const approvals = await fetchApprovals();
        if (mounted) setApprovalQueue(approvals);
      } catch (error) {
        // ignore load errors for now
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setApprovalQueue]);

  const handleConfirm = async (id: string) => {
    try {
      await confirmApproval(id);
      const [approvals, inventory, requests, dispatchOrders] = await Promise.all([
        fetchApprovals(),
        fetchInventory(),
        fetchRequests(),
        fetchDispatchOrders(),
      ]);
      setApprovalQueue(approvals);
      setInventory(inventory);
      useAppStore.setState({ requests: requests as any, dispatchOrders });
    } catch (error) {
      alert('Unable to confirm deletion. Please try again.');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await rejectApproval(id);
      const [approvals, inventory, requests, dispatchOrders] = await Promise.all([
        fetchApprovals(),
        fetchInventory(),
        fetchRequests(),
        fetchDispatchOrders(),
      ]);
      setApprovalQueue(approvals);
      setInventory(inventory);
      useAppStore.setState({ requests: requests as any, dispatchOrders });
    } catch (error) {
      alert('Unable to reject request. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
        <div className="mb-6">
          <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Approval Queue</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">Pending approval requests</h2>
          <p className="mt-2 text-sm text-slate-600">Only Super Admin can confirm or reject these requests.</p>
        </div>
        <div className="space-y-4">
          {approvalQueue.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-slate-600">
              No pending approval items at the moment.
            </div>
          ) : (
            approvalQueue.map((item) => (
              <div key={item.id} className={`rounded-3xl border p-5 shadow-sm ${item.type === 'edit' ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 bg-slate-50'}`}>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <p className="text-sm text-slate-500">Item / Record</p>
                      <h3 className="text-xl font-semibold text-slate-900">{item.itemName}</h3>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {item.type === 'edit' && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                            Edit Request
                          </span>
                        )}
                        {item.type === 'request' && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                            Supply Request Deletion
                          </span>
                        )}
                        {item.type === 'dispatch' && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                            Stock-out Order Deletion
                          </span>
                        )}
                        {(!item.type || item.type === 'inventory') && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                            Inventory Deletion
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-slate-600">Requested by: <strong>{item.deletedBy}</strong></p>
                    </div>
                    <div className="flex flex-wrap gap-3 sm:self-center">
                      <button
                        onClick={() => {
                          if (userRole !== 'Super Admin') { alert('Only Super Admin can approve.'); return; }
                          handleConfirm(item.id);
                        }}
                        className={`rounded-3xl px-4 py-2 text-sm font-semibold text-white ${userRole === 'Super Admin' ? 'bg-anera-dark hover:bg-anera-teal' : 'bg-slate-200 text-slate-500'}`}
                      >
                        {item.type === 'edit' ? 'Approve Edit' : 'Confirm Permanent Deletion'}
                      </button>
                      <button
                        onClick={() => {
                          if (userRole !== 'Super Admin') { alert('Only Super Admin can reject.'); return; }
                          handleReject(item.id);
                        }}
                        className={`rounded-3xl px-4 py-2 text-sm font-semibold ${userRole === 'Super Admin' ? 'border border-slate-300 bg-white text-slate-700 hover:border-anera-teal hover:text-anera-teal' : 'border border-slate-200 bg-slate-100 text-slate-500'}`}
                      >
                        {item.type === 'edit' ? 'Reject Edit' : 'Reject & Restore'}
                      </button>
                    </div>
                  </div>
                  {item.type === 'edit' && item.pendingEdit && (() => {
                    const currentItem = inventory.find((inv) => inv.id === item.itemId) as Record<string, any> | undefined;
                    const pendingEdit = item.pendingEdit as Record<string, any>;
                    const changedRows = Object.entries(pendingEdit)
                      .filter(([field, newValue]) => {
                        const oldValue = currentItem ? currentItem[field] : '';
                        return normalizeValue(oldValue) !== normalizeValue(newValue);
                      })
                      .map(([field, newValue]) => {
                        const previous = currentItem ? currentItem[field] : '-';
                        const prevNum = parseNumberish(previous);
                        const nextNum = parseNumberish(newValue);
                        let changeType: 'increase' | 'decrease' | 'changed' = 'changed';

                        if (prevNum != null && nextNum != null) {
                          if (nextNum > prevNum) changeType = 'increase';
                          else if (nextNum < prevNum) changeType = 'decrease';
                        }

                        return {
                          field,
                          previous,
                          next: newValue,
                          changeType,
                        };
                      });

                    return (
                      <div className="rounded-2xl border border-blue-200 bg-white p-4 text-sm">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-blue-800">Changed Fields (Previous vs New)</p>
                        {changedRows.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            No value difference detected.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                              <thead className="bg-slate-50">
                                <tr>
                                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Field</th>
                                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Previous Value</th>
                                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">New Value</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {changedRows.map((row) => (
                                  <tr key={row.field} className="align-top">
                                    <td className="px-3 py-2 text-sm font-semibold text-slate-800">{formatFieldLabel(row.field)}</td>
                                    <td className="px-3 py-2 text-sm text-slate-600">{normalizeValue(row.previous) || '-'}</td>
                                    <td
                                      className={`px-3 py-2 text-sm font-semibold ${
                                        row.changeType === 'increase'
                                          ? 'text-emerald-700'
                                          : row.changeType === 'decrease'
                                            ? 'text-amber-700'
                                            : 'text-blue-700'
                                      }`}
                                    >
                                      {normalizeValue(row.next) || '-'}
                                      {row.changeType === 'increase' && (
                                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                                          Increased
                                        </span>
                                      )}
                                      {row.changeType === 'decrease' && (
                                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                                          Decreased
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default ApprovalQueuePage;
