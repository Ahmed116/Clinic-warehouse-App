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

(async () => {
  try {
    const base = 'http://localhost:4000';
    const headers = {
      'x-user-name': 'TestAdmin',
      'x-user-role': 'Admin',
      'Content-Type': 'application/json',
    };

    const inventoryGet = await request({ method: 'GET', hostname: 'localhost', port: 4000, path: '/api/inventory', headers });
    console.log('INVENTORY GET', inventoryGet.status, inventoryGet.body);

    const createBody = JSON.stringify({
      itemName: 'Test Drug',
      expiryDate: '2026-12-31',
      batchNumber: 'B123',
      uom: 'Box',
      donorName: 'HealthAid',
      arrivalDate: '2026-01-01',
      currentQuantity: 10,
      storageConditions: 'Cool dry place',
    });

    const inventoryPost = await request({ method: 'POST', hostname: 'localhost', port: 4000, path: '/api/inventory', headers }, createBody);
    console.log('INVENTORY POST', inventoryPost.status, inventoryPost.body);

    const created = JSON.parse(inventoryPost.body || '{}');
    const requestDelete = await request({ method: 'POST', hostname: 'localhost', port: 4000, path: `/api/inventory/${created.id}/request-delete`, headers });
    console.log('REQUEST DELETE', requestDelete.status, requestDelete.body);

    const approvalsGet = await request({ method: 'GET', hostname: 'localhost', port: 4000, path: '/api/approvals', headers });
    console.log('APPROVALS GET', approvalsGet.status, approvalsGet.body);
  } catch (error) {
    console.error('TEST ERROR', error);
    process.exit(1);
  }
})();
