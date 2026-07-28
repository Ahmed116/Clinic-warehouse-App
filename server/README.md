Quick server setup

1. Install dependencies

```bash
cd server
npm install
```

2. Run server

```bash
npm run dev
# or
npm start
```

API endpoints summary

- GET /api/inventory
- POST /api/inventory
- PUT /api/inventory/:id
- POST /api/inventory/:id/request-delete
- GET /api/approvals
- POST /api/approvals/confirm/:id (requires header x-user-role: Super Admin)
- POST /api/approvals/reject/:id (requires header x-user-role: Super Admin)
- GET /api/dispatch
- POST /api/dispatch { orderId, lines: [{ itemId, quantity }] }

Authentication

The server reads `x-user-name` and `x-user-role` headers for a simple demo auth. Use `Super Admin` role to confirm approvals.
