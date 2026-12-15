# Cement Factory Management System (CFMS) — The India Cements Limited, Salem Plant

Full-stack **MERN (MongoDB, Express, React, Node.js)** application built from the Salem Plant *Requirement Gathering & Analysis* and *Configuration Workbook (CWB)*.

## Project Structure

- `server/` — Node.js + Express 5 + Mongoose 9 REST API with JWT authentication, CWB Role-Based Access Control (`R01`–`R08`), atomic number series (`PR`, `PO`, `GRN`, `STK`, `PP`, `BCH`, `QS`, `SO`, `DSP`), stock ledger integrity, QC batch holds/releases, and audit logging.
- `client/` — React 19 + Vite SPA featuring the CFMS Salem Plant dashboard, charts, module workflows, CSV/Print reports, and role-based navigation.

## Prerequisites & Database Modes

- **Node.js** (v18+ installed at `C:\Program Files\nodejs`)
- **MongoDB**:
  - Uses `MONGO_URI` in `server/.env` (default `mongodb://127.0.0.1:27017/cfms_salem`) if a local or Atlas MongoDB server is running.
  - With `USE_MEMORY_DB=auto` (default), if no external MongoDB server is reachable, the backend automatically starts an embedded `mongodb-memory-server` persisted in `server/.data/mongodb` and seeds initial Salem Plant data.

## How to Run Locally

Open two terminals in the project root:

### 1. Start the Backend API (`http://localhost:5000`)
```powershell
cd server
npm.cmd run dev
```

### 2. Start the React Frontend (`http://localhost:5173`)
```powershell
cd client
npm.cmd run dev
```

*(Note: If PowerShell blocks `npm` scripts on Windows, use `npm.cmd` instead of `npm`.)*

## Demo Role Accounts (Password: `Salem@2026`)

| Role ID | Role | User | Email |
|---|---|---|---|
| `R01` | Plant / Factory Manager | Kalpana M | `kalpana.m@indiacements.co.in` |
| `R02` | Purchase Officer | Aravind S | `purchase@indiacements.co.in` |
| `R03` | Stores Officer | Karthik R | `stores@indiacements.co.in` |
| `R04` | Production Manager / Supervisor | Muthuvel P | `production@indiacements.co.in` |
| `R05` | Quality Control Officer | Divya K | `quality@indiacements.co.in` |
| `R06` | Sales / Order Management | Suresh B | `sales@indiacements.co.in` |
| `R07` | Dispatch / Logistics Officer | Prakash V | `dispatch@indiacements.co.in` |
| `R08` | System Administrator | Naveen T | `admin@indiacements.co.in` |
