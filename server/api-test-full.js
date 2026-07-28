const http = require('http');

const request = (options, body) =>
  new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });

const headers = {
  'x-user-name': 'TestAdmin',
  'x-user-role': 'Admin',
  'Content-Type': 'application/json',
};

const superAdminHeaders = {
  'x-user-name': 'SuperAdmin',
  'x-user-role': 'Super Admin',
  'Content-Type': 'application/json',
};

(async () => {
  try {
    const base = { hostname: 'localhost', port: 4000 };

    const inventoryStart = await request({ ...base, method: 'GET', path: '/api/inventory', headers });
    console.log('INVENTORY START', inventoryStart.status, inventoryStart.body);

    const createBody = JSON.stringify({
      itemName: 'Dispatch Test Drug',
      expiryDate: '2028-06-30',
      batchNumber: 'D-100',
      uom: 'Box',
      donorName: 'Test Donor',
      arrivalDate: '2026-07-14',
      currentQuantity: 20,
      storageConditions: 'Cool dry place',
    });
    const inventoryPost = await request({ ...base, method: 'POST', path: '/api/inventory', headers }, createBody);
    console.log('INVENTORY POST', inventoryPost.status, inventoryPost.body);
    const created = JSON.parse(inventoryPost.body);

    const requestDelete = await request({ ...base, method: 'POST', path: `/api/inventory/${created.id}/request-delete`, headers });
    console.log('REQUEST DELETE', requestDelete.status, requestDelete.body);

    const approvalsGet = await request({ ...base, method: 'GET', path: '/api/approvals', headers });
    console.log('APPROVALS GET', approvalsGet.status, approvalsGet.body);

    const confirmUrl = approvalsGet.body ? JSON.parse(approvalsGet.body)[0]?.id : null;
    if (confirmUrl) {
      const confirmResponse = await request({ ...base, method: 'POST', path: `/api/approvals/confirm/${confirmUrl}`, headers: superAdminHeaders });
      console.log('APPROVAL CONFIRM', confirmResponse.status, confirmResponse.body);
    }

    const inventoryAfterApproval = await request({ ...base, method: 'GET', path: '/api/inventory', headers });
    console.log('INVENTORY AFTER APPROVAL', inventoryAfterApproval.status, inventoryAfterApproval.body);

    const createDispatchBody = JSON.stringify({
      orderId: `TEST-${Date.now()}`,
      lines: [
        { itemId: created.id, quantity: 5 },
      ],
    });
    const dispatchPost = await request({ ...base, method: 'POST', path: '/api/dispatch', headers }, createDispatchBody);
    console.log('DISPATCH POST', dispatchPost.status, dispatchPost.body);

    const dispatchGet = await request({ ...base, method: 'GET', path: '/api/dispatch', headers });
    console.log('DISPATCH GET', dispatchGet.status, dispatchGet.body);
  } catch (error) {
    console.error('TEST ERROR', error);
    process.exit(1);
  }
})();
