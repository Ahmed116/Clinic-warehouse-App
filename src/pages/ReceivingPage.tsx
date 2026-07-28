import { useState } from 'react';
import { useAppStore } from '../store';
import { createInventoryItem, fetchInventory } from '../api';
import { InventoryItem } from '../types';

type ReceivingForm = Omit<InventoryItem, 'id' | 'isPendingDeletion'>;

const blankForm: ReceivingForm = {
  itemName: '',
  batchNumber: '',
  expiryDate: '',
  currentQuantity: 0,
  uom: '',
  donorName: '',
  arrivalDate: '',
  storageConditions: '',
  shipmentName: '',
};

const ReceivingPage = () => {
  const setInventory = useAppStore((state) => state.setInventory);
  const [items, setItems] = useState<ReceivingForm[]>([blankForm]);
  const [shipmentName, setShipmentName] = useState('');
  const [errors, setErrors] = useState<Record<number, Record<string, string>>>({});
  const [shipmentError, setShipmentError] = useState('');

  const validateItem = (item: ReceivingForm) => {
    const nextErrors: Record<string, string> = {};
    if (!item.itemName) nextErrors.itemName = 'Item name is required';
    if (!item.batchNumber) nextErrors.batchNumber = 'Batch/Lot number is required';
    if (!item.expiryDate) nextErrors.expiryDate = 'Expiry date is required';
    if (!item.uom) nextErrors.uom = 'Unit of measure is required';
    if (!item.donorName) nextErrors.donorName = 'Donor name is required';
    if (!item.arrivalDate) nextErrors.arrivalDate = 'Arrival date is required';
    if (!item.currentQuantity || item.currentQuantity <= 0) nextErrors.currentQuantity = 'Quantity must be greater than 0';
    if (!item.storageConditions) nextErrors.storageConditions = 'Storage requirements are required';
    return nextErrors;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedShipmentName = shipmentName.trim();
    const nextErrors: Record<number, Record<string, string>> = {};

    if (!trimmedShipmentName) {
      setShipmentError('Shipment name is required so the batch can be grouped in inventory.');
      return;
    }

    setShipmentError('');

    items.forEach((item, index) => {
      const itemErrors = validateItem(item);
      if (Object.keys(itemErrors).length) nextErrors[index] = itemErrors;
    });

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    try {
      await Promise.all(items.map((item) => createInventoryItem({ ...item, shipmentName: trimmedShipmentName })));
      const updatedInventory = await fetchInventory();
      setInventory(updatedInventory);
      setItems([blankForm]);
      setShipmentName('');
      setErrors({});
    } catch (error) {
      alert('Unable to record shipment. Please try again.');
    }
  };

  const handleFieldChange = (index: number, key: keyof ReceivingForm, value: string | number) => {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  };

  const addItem = () => setItems((current) => [...current, blankForm]);

  const removeItem = (index: number) =>
    setItems((current) => current.filter((_, i) => i !== index));

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-anera-teal">Inward Logistics</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Receive donation shipments</h2>
          </div>
          <button
            type="button"
            onClick={addItem}
            className="rounded-3xl bg-anera-teal px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:bg-anera-dark"
          >
            + Add item
          </button>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <label className="block max-w-xl rounded-3xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
            <span className="text-sm font-medium text-slate-700">Shipment name</span>
            <input
              value={shipmentName}
              onChange={(event) => setShipmentName(event.target.value)}
              placeholder="e.g. March Donation Batch"
              className="mt-2 w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-anera-teal focus:ring-2 focus:ring-anera-teal/20"
            />
            <p className="mt-2 text-sm text-slate-500">This name will be shared across every item in this shipment and highlighted together in inventory.</p>
            {shipmentError && <p className="mt-2 text-sm text-danger">{shipmentError}</p>}
          </label>

          {items.map((item, index) => (
            <div key={index} className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Item {index + 1}</h3>
                  {items.length > 1 && <p className="text-sm text-slate-500">Add more products in this shipment.</p>}
                </div>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="rounded-2xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {[
                  { label: 'Item Name', key: 'itemName' },
                  { label: 'Batch/Lot Number', key: 'batchNumber' },
                  { label: 'Expiry Date', key: 'expiryDate', type: 'date' },
                  { label: 'Quantity', key: 'currentQuantity', type: 'number' },
                  { label: 'Unit of Measure', key: 'uom' },
                  { label: 'Donor Name', key: 'donorName' },
                  { label: 'Arrival Date', key: 'arrivalDate', type: 'date' },
                ].map((field) => (
                  <label key={`${index}-${field.key}`} className="block">
                    <span className="text-sm font-medium text-slate-700">{field.label}</span>
                    <input
                      type={field.type || 'text'}
                      value={
                        field.type === 'number' && field.key === 'currentQuantity'
                          ? item.currentQuantity === 0
                            ? ''
                            : item.currentQuantity
                          : (item[field.key as keyof ReceivingForm] as string | number)
                      }
                      onChange={(event) =>
                        handleFieldChange(
                          index,
                          field.key as keyof ReceivingForm,
                          field.type === 'number'
                            ? event.target.value === ''
                              ? 0
                              : Number(event.target.value)
                            : event.target.value
                        )
                      }
                      className="mt-2 w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-anera-teal focus:ring-2 focus:ring-anera-teal/20"
                    />
                    {errors[index]?.[field.key] && (
                      <p className="mt-2 text-sm text-danger">{errors[index][field.key]}</p>
                    )}
                  </label>
                ))}

                <label className="block lg:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Storage Requirements</span>
                  <textarea
                    value={item.storageConditions}
                    onChange={(event) => handleFieldChange(index, 'storageConditions', event.target.value)}
                    className="mt-2 min-h-[100px] w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-anera-teal focus:ring-2 focus:ring-anera-teal/20"
                  />
                  {errors[index]?.storageConditions && (
                    <p className="mt-2 text-sm text-danger">{errors[index].storageConditions}</p>
                  )}
                </label>
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-3xl bg-anera-dark px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-anera-teal"
            >
              Record shipment
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default ReceivingPage;
