# ITE-18---Midterm-Project

This is a collaborative repository for ITE 18 - Midterm Project.

# MineOps — Mining Equipment & Inventory Tracker

MineOps is a Vue application for organizing equipment, inventory, suppliers, employees, locations, and maintenance work orders.

## Run locally

Requirements: Node.js 18+ (Node.js 20+ recommended) and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Account access

The opening screen supports creating an account and signing in. New accounts can register as a Site Supervisor or Heavy Equipment Mechanic; administrator access is not available during self-registration. For a presentation/demo sign-in, use `admin@example.com` with password `admin`. These public credentials open a built-in mock administrator and are not secure authentication; do not use them in production. Other account details and salted PBKDF2-SHA-256 password hashes are stored in this browser's local storage; plaintext passwords are not stored for those accounts. The profile page can edit personal details and change passwords. The active email and role are kept in the current tab session. There is no server, cross-device sync, email-based account recovery, or verified identity. Role selection changes the interface only; client-side route guards and record scoping are not security boundaries.

The available role views cover only the modules implemented here. Incidents, attendance, inspections, schedules, user administration, notifications, and system settings do not have underlying modules or workflows.

## Workspace data

Records, Recently Deleted entries, deletion activity, profile information, password hashes, and the profile photo are saved in this browser's local storage on the current device. Workspace records are shared by all accounts in this browser; accounts do not have private or separately assigned datasets. No server, database, network service, or real account verification is used. Clearing browser site data removes locally saved records, accounts, and photos. Export module records to CSV for a separate backup.

An empty workspace with no existing deletion history is populated once with randomized, relationship-consistent sample records across all modules. Existing workspace records and Recently Deleted history are not overwritten. Generated records are saved locally and can be edited or deleted like other records. Fleet utilization charts use illustrative values for Daily, Weekly, Monthly, and Yearly periods and are not calculated from live equipment telemetry.

Recently Deleted provides local restore and permanent-delete actions, with confirmation prompts and a local activity history. It has no server-enforced role control, tamper-resistant audit log, or automatic retention. Profile photos accept JPG/JPEG and PNG files up to 5 MB, are center-cropped to 512 × 512, and are saved as JPEG in local storage. These features do not provide server-side authorization or private image storage; do not use this application for sensitive production data until server-side access control and storage are implemented.

## Included

- Vue 3, Vite, Vue Router, and Pinia
- Account sign-up/sign-in with salted password hashing, editable profile details, and local password change
- Three role-specific views with scoped navigation and sample records
- Equipment, status, brand, location, employee, role, inventory, supplier, work order, priority, and work-order parts modules
- Local create, edit, delete, filtering, search, pagination, and CSV export
- Responsive tables with tablet scrolling, mobile record cards, sortable columns, touch-sized actions, and paginated archive results
- Recently Deleted archive with restore, permanent-delete confirmation, and local activity history
- Profile photo preview, crop, replace, and remove controls
- Dashboard KPIs calculated from records entered in the workspace
- One-time sample dataset for an empty workspace, with linked records in each module
- Interactive fleet-utilization chart with daily, weekly, monthly, and yearly sample views
- Responsive desktop and mobile layouts
