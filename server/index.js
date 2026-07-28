const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const crypto = require('crypto');
const db = require('./db');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// helper to read role and user from headers (simple auth for demo)
function getUserFromReq(req) {
  const name = req.header('x-user-name') || 'unknown';
  const role = req.header('x-user-role') || 'Admin';
  return { name, role };
}

// Inventory
app.get('/api/inventory', (req, res) => {
  res.json(db.getInventory());
});

app.post('/api/inventory', (req, res) => {
  const incomingQuantity = Number(req.body.currentQuantity) || 0;
  const matchedItem =
    typeof db.findInventoryByComposite === 'function'
      ? db.findInventoryByComposite({
          itemName: req.body.itemName,
          batchNumber: req.body.batchNumber,
          shipmentName: req.body.shipmentName,
          donorName: req.body.donorName,
        })
      : null;

  if (matchedItem && !matchedItem.isPendingDeletion && !matchedItem.pendingEditBy) {
    const merged = {
      ...matchedItem,
      source: req.body.source || matchedItem.source || matchedItem.donorName || '',
      currentQuantity: (Number(matchedItem.currentQuantity) || 0) + incomingQuantity,
      arrivalDate: req.body.arrivalDate || matchedItem.arrivalDate,
      expiryDate: req.body.expiryDate || matchedItem.expiryDate,
      storageConditions: req.body.storageConditions || matchedItem.storageConditions,
    };
    db.updateInventory(merged);
    return res.json(merged);
  }

  const id = crypto.randomUUID();
  const item = {
    id,
    itemName: req.body.itemName || '',
    expiryDate: req.body.expiryDate || '',
    batchNumber: req.body.batchNumber || '',
    uom: req.body.uom || '',
    source: req.body.source || req.body.donorName || '',
    donorName: req.body.donorName || '',
    arrivalDate: req.body.arrivalDate || '',
    currentQuantity: incomingQuantity,
    storageConditions: req.body.storageConditions || '',
    shipmentName: req.body.shipmentName || '',
    isPendingDeletion: Boolean(req.body.isPendingDeletion),
    deletedBy: req.body.deletedBy || null,
  };
  db.insertInventory(item);
  res.json(item);
});

app.put('/api/inventory/:id', (req, res) => {
  const id = req.params.id;
  const item = {
    id,
    itemName: req.body.itemName || '',
    expiryDate: req.body.expiryDate || '',
    batchNumber: req.body.batchNumber || '',
    uom: req.body.uom || '',
    source: req.body.source || req.body.donorName || '',
    donorName: req.body.donorName || '',
    arrivalDate: req.body.arrivalDate || '',
    currentQuantity: Number(req.body.currentQuantity) || 0,
    storageConditions: req.body.storageConditions || '',
    shipmentName: req.body.shipmentName || '',
    isPendingDeletion: Boolean(req.body.isPendingDeletion),
    deletedBy: req.body.deletedBy || null,
  };
  db.updateInventory(item);
  res.json({ ok: true });
});

// Request deletion -> mark pending and add to approvalQueue
app.post('/api/inventory/:id/request-delete', (req, res) => {
  const id = req.params.id;
  const user = getUserFromReq(req);
  const item = db.findInventory(id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  db.markPendingDeletion(id, user.name);
  res.json({ ok: true });
});

// Request edit -> store proposed changes and add to approvalQueue
app.post('/api/inventory/:id/request-edit', (req, res) => {
  const id = req.params.id;
  const user = getUserFromReq(req);
  const item = db.findInventory(id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  const proposed = {
    itemName: req.body.itemName || item.itemName,
    expiryDate: req.body.expiryDate || item.expiryDate,
    batchNumber: req.body.batchNumber || item.batchNumber,
    uom: req.body.uom || item.uom,
    source: req.body.source || item.source || item.donorName || '',
    donorName: req.body.donorName || item.donorName,
    arrivalDate: req.body.arrivalDate || item.arrivalDate,
    currentQuantity: req.body.currentQuantity != null ? Number(req.body.currentQuantity) : item.currentQuantity,
    storageConditions: req.body.storageConditions || item.storageConditions,
    shipmentName: req.body.shipmentName != null ? req.body.shipmentName : item.shipmentName,
  };
  db.markPendingEdit(id, proposed, user.name);
  res.json({ ok: true });
});

// Approvals
app.get('/api/approvals', (req, res) => {
  res.json(db.getApprovalQueue());
});

app.post('/api/approvals/confirm/:id', (req, res) => {
  const user = getUserFromReq(req);
  if (user.role !== 'Super Admin') return res.status(403).json({ error: 'Only Super Admin' });
  const qid = req.params.id;
  const q = db.findApproval(qid);
  if (!q) return res.status(404).json({ error: 'Not found' });
  if (q.type === 'request') {
    db.deleteRequest(q.itemId);
  } else if (q.type === 'dispatch') {
    db.deleteDispatchByOrderId(q.itemId);
  } else if (q.type === 'edit') {
    db.applyPendingEdit(q.itemId);
  } else {
    db.deleteInventory(q.itemId);
  }
  db.removeApproval(qid);
  res.json({ ok: true });
});

app.post('/api/approvals/reject/:id', (req, res) => {
  const user = getUserFromReq(req);
  if (user.role !== 'Super Admin') return res.status(403).json({ error: 'Only Super Admin' });
  const qid = req.params.id;
  const q = db.findApproval(qid);
  if (!q) return res.status(404).json({ error: 'Not found' });
  if (q.type === 'request') {
    const reqItem = db.findRequest(q.itemId);
    if (reqItem) {
      reqItem.isPendingDeletion = false;
      reqItem.deletedBy = null;
    }
  } else if (q.type === 'dispatch') {
    const orders = db.findDispatchByOrderId(q.itemId);
    orders.forEach((o) => {
      o.isPendingDeletion = false;
      o.deletedBy = null;
    });
  } else if (q.type === 'edit') {
    db.rejectPendingEdit(q.itemId);
  } else {
    const item = db.findInventory(q.itemId);
    if (item) {
      db.updateInventory({ ...item, isPendingDeletion: false, deletedBy: null });
    }
  }
  db.removeApproval(qid);
  res.json({ ok: true });
});

// Dispatch
app.get('/api/dispatch', (req, res) => {
  res.json(db.getDispatchOrders());
});

app.post('/api/dispatch', (req, res) => {
  const { orderId, lines } = req.body;
  if (!Array.isArray(lines) || !orderId) return res.status(400).json({ error: 'Invalid' });
  const created = [];
  const reqMatch = db.findRequestByOrderId(orderId);
  for (const ln of lines) {
    const item = db.findInventory(ln.itemId);
    if (!item) continue;
    const supplied = Math.min(Number(ln.quantity) || 0, item.currentQuantity || 0);
    const remaining = Math.max(0, (item.currentQuantity || 0) - supplied);
    const id = crypto.randomUUID();
    let requested = Number(ln.quantity) || 0;
    if (reqMatch) {
      const matchLine = reqMatch.lines.find((rLine) => rLine.itemId === item.id);
      if (matchLine) requested = matchLine.quantityRequested;
    }
    const dispatchOrder = {
      id,
      orderId,
      itemId: item.id,
      itemName: item.itemName,
      quantityRequested: requested,
      quantitySupplied: supplied,
      remainingStock: remaining,
      isPendingDeletion: false,
      deletedBy: null,
    };
    db.insertDispatch(dispatchOrder);
    db.updateInventory({ ...item, currentQuantity: remaining });
    created.push(dispatchOrder);
  }
  // If there's a matching request for this orderId, mark it fulfilled
  if (reqMatch) {
    db.markRequestFulfilledByOrderId(orderId);
  }
  res.json(created);
});

// Request deletion endpoint for completed stock-out order -> mark pending and add to approvalQueue
app.post('/api/dispatch/:orderId/request-delete', (req, res) => {
  const orderId = req.params.orderId;
  const user = getUserFromReq(req);
  const orders = db.findDispatchByOrderId(orderId);
  if (!orders || orders.length === 0) return res.status(404).json({ error: 'Not found' });
  db.markPendingDispatchDeletion(orderId, user.name);
  res.json({ ok: true });
});

// Requests
app.get('/api/requests', (req, res) => {
  res.json(db.getRequests());
});

app.post('/api/requests', (req, res) => {
  const { orderId, lines } = req.body;
  if (!orderId || !Array.isArray(lines)) return res.status(400).json({ error: 'Invalid' });
  const id = crypto.randomUUID();
  const request = {
    id,
    orderId,
    lines: lines.map((l) => {
      const item = db.findInventory(l.itemId);
      return {
        itemId: l.itemId,
        itemName: item?.itemName || l.itemName || '',
        quantityRequested: Number(l.quantity) || 0,
      };
    }),
    status: 'open',
    isPendingDeletion: false,
    deletedBy: null,
  };
  db.insertRequest(request);
  res.json(request);
});

app.put('/api/requests/:id', (req, res) => {
  const id = req.params.id;
  const existing = db.findRequest(id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const orderId = req.body.orderId || existing.orderId;
  const incomingLines = Array.isArray(req.body.lines) ? req.body.lines : existing.lines;
  const lines = incomingLines.map((l) => {
    const item = db.findInventory(l.itemId);
    const rawQty = l.quantityRequested != null ? l.quantityRequested : l.quantity;
    return {
      itemId: l.itemId,
      itemName: item?.itemName || l.itemName || '',
      quantityRequested: Math.max(0, Number(rawQty) || 0),
    };
  });

  const updatedRequest = {
    ...existing,
    orderId,
    lines,
  };
  db.updateRequest(updatedRequest);
  res.json(updatedRequest);
});

// Request deletion endpoint for supply requests -> mark pending and add to approvalQueue
app.post('/api/requests/:id/request-delete', (req, res) => {
  const id = req.params.id;
  const user = getUserFromReq(req);
  const reqItem = db.findRequest(id);
  if (!reqItem) return res.status(404).json({ error: 'Not found' });
  db.markPendingRequestDeletion(id, user.name);
  res.json({ ok: true });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log('Server listening on', port));
