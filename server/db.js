const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dbPath = path.join(__dirname, 'data.json');

let data = {
  inventory: [],
  dispatchOrders: [],
  approvalQueue: [],
  requests: [],
};

if (fs.existsSync(dbPath)) {
  try {
    data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    console.warn('Failed to read data.json, using empty store.');
  }
}

// ensure shapes for older data files
data.inventory = data.inventory || [];
data.dispatchOrders = data.dispatchOrders || [];
data.approvalQueue = data.approvalQueue || [];
data.requests = data.requests || [];

const save = () => fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');

const findInventory = (id) => data.inventory.find((item) => item.id === id);
const findApproval = (id) => data.approvalQueue.find((q) => q.id === id);
const normalizeValue = (value) => String(value || '').trim().toLowerCase();

const findInventoryByComposite = ({ itemName, batchNumber, shipmentName, donorName }) => {
  return data.inventory.find((item) => {
    return (
      normalizeValue(item.itemName) === normalizeValue(itemName) &&
      normalizeValue(item.batchNumber) === normalizeValue(batchNumber) &&
      normalizeValue(item.shipmentName) === normalizeValue(shipmentName) &&
      normalizeValue(item.donorName) === normalizeValue(donorName)
    );
  });
};

module.exports = {
  getInventory: () => data.inventory,
  getDispatchOrders: () => data.dispatchOrders,
  getApprovalQueue: () => data.approvalQueue,
  getRequests: () => data.requests,
  findInventory,
  findInventoryByComposite,
  findApproval,
  insertInventory: (item) => {
    data.inventory.push(item);
    save();
  },
  updateInventory: (item) => {
    const index = data.inventory.findIndex((entry) => entry.id === item.id);
    if (index !== -1) {
      data.inventory[index] = item;
      save();
    }
  },
  deleteInventory: (id) => {
    data.inventory = data.inventory.filter((entry) => entry.id !== id);
    save();
  },
  markPendingDeletion: (id, deletedBy) => {
    const item = findInventory(id);
    if (!item) return null;
    item.isPendingDeletion = true;
    item.deletedBy = deletedBy;
    const queueItem = {
      id: crypto.randomUUID(),
      itemId: item.id,
      itemName: item.itemName,
      deletedBy,
    };
    data.approvalQueue.push(queueItem);
    save();
    return queueItem;
  },
  removeApproval: (id) => {
    data.approvalQueue = data.approvalQueue.filter((entry) => entry.id !== id);
    save();
  },
  insertRequest: (req) => {
    data.requests.push(req);
    save();
  },
  findRequest: (id) => data.requests.find((r) => r.id === id),
  updateRequest: (req) => {
    const index = data.requests.findIndex((entry) => entry.id === req.id);
    if (index !== -1) {
      data.requests[index] = req;
      save();
    }
  },
  deleteRequest: (id) => {
    data.requests = data.requests.filter((r) => r.id !== id);
    save();
  },
  markPendingRequestDeletion: (id, deletedBy) => {
    const req = data.requests.find((r) => r.id === id);
    if (!req) return null;
    req.isPendingDeletion = true;
    req.deletedBy = deletedBy;
    const queueItem = {
      id: crypto.randomUUID(),
      itemId: req.id,
      itemName: `Supply Request: ${req.orderId}`,
      deletedBy,
      type: 'request',
    };
    data.approvalQueue.push(queueItem);
    save();
    return queueItem;
  },
  findRequestByOrderId: (orderId) => data.requests.find((r) => r.orderId === orderId),
  markRequestFulfilledByOrderId: (orderId) => {
    data.requests = data.requests.map((r) => (r.orderId === orderId ? { ...r, status: 'fulfilled' } : r));
    save();
  },
  insertDispatch: (dispatchOrder) => {
    data.dispatchOrders.push(dispatchOrder);
    save();
  },
  markPendingEdit: (id, proposed, editedBy) => {
    const item = findInventory(id);
    if (!item) return null;
    item.pendingEdit = proposed;
    item.pendingEditBy = editedBy;
    const queueItem = {
      id: crypto.randomUUID(),
      itemId: id,
      itemName: item.itemName,
      deletedBy: editedBy,
      type: 'edit',
      pendingEdit: proposed,
    };
    data.approvalQueue.push(queueItem);
    save();
    return queueItem;
  },
  applyPendingEdit: (id) => {
    const item = findInventory(id);
    if (!item || !item.pendingEdit) return;
    Object.assign(item, item.pendingEdit);
    delete item.pendingEdit;
    delete item.pendingEditBy;
    save();
  },
  rejectPendingEdit: (id) => {
    const item = findInventory(id);
    if (!item) return;
    delete item.pendingEdit;
    delete item.pendingEditBy;
    save();
  },
  findDispatchByOrderId: (orderId) => data.dispatchOrders.filter((d) => d.orderId === orderId),
  deleteDispatchByOrderId: (orderId) => {
    data.dispatchOrders = data.dispatchOrders.filter((d) => d.orderId !== orderId);
    save();
  },
  markPendingDispatchDeletion: (orderId, deletedBy) => {
    const orders = data.dispatchOrders.filter((d) => d.orderId === orderId);
    if (orders.length === 0) return null;
    orders.forEach((o) => {
      o.isPendingDeletion = true;
      o.deletedBy = deletedBy;
    });
    const queueItem = {
      id: crypto.randomUUID(),
      itemId: orderId,
      itemName: `Completed Order: ${orderId}`,
      deletedBy,
      type: 'dispatch',
    };
    data.approvalQueue.push(queueItem);
    save();
    return queueItem;
  },
};
