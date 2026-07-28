# Anera Clinic App

A simple clinic inventory and dispatch system built with React + TypeScript on the frontend and Node + Express on the backend.

## Project structure

- `src/` - frontend source code
- `server/` - backend API and JSON persistence
- `server/data.json` - local data store for inventory, dispatch, approvals, and requests

## Frontend scripts

- `npm run dev` - start Vite development server
- `npm run dev:all` - start frontend and backend together in one command
- `npm run build` - compile frontend for production
- `npm run preview` - preview the built frontend

## Backend scripts

From the `server` folder:

- `npm install` - install backend dependencies
- `npm run dev` - start backend with `nodemon`
- `npm start` - start backend once

From the project root:

- `npm run dev:server` - run backend dev server
- `npm run start:server` - run backend production server
- `npm run test:api` - run backend API smoke tests
- `npm test` - run API smoke tests and build frontend

## Authentication

The frontend login now requires valid credentials. Available demo users:

- `admin` / `Admin123!` → Admin
- `superadmin` / `SuperAdmin123!` → Super Admin

## API

The backend exposes these routes:

- `GET /api/inventory`
- `POST /api/inventory`
- `PUT /api/inventory/:id`
- `POST /api/inventory/:id/request-delete`
- `GET /api/approvals`
- `POST /api/approvals/confirm/:id` (requires `x-user-role: Super Admin`)
- `POST /api/approvals/reject/:id` (requires `x-user-role: Super Admin`)
- `GET /api/dispatch`
- `POST /api/dispatch`
- `GET /api/requests`
- `POST /api/requests`

## Notes

- The backend stores state in `server/data.json`.
- Dispatch updates inventory quantities permanently in the JSON store.
- Request fulfillment is tracked by matching dispatch `orderId` with request `orderId`.
