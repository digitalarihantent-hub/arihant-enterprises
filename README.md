Put the original Arihant Enterprises logo here as `logo.png` when it is available.

## ERP backend (local development)

The public website remains a static site. The ERP foundation is served by a small, same-origin Node.js API using Node 24's built-in SQLite support. It stores records in `data/arihant-erp.sqlite`; the directory and SQLite files are ignored by Git. The app never writes ERP master or production records to browser localStorage.

1. Install Node.js 24 or later.
2. Set a one-time bootstrap key of at least 24 characters in your shell:

   ```powershell
   $env:ERP_SETUP_KEY = node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   npm start
   ```

3. Open `http://127.0.0.1:4175/erp.html`, create the first administrator using that key, stop the server with Ctrl+C, clear `$env:ERP_SETUP_KEY`, then restart with `npm start`. The initialized database can start without the key thereafter.

SQLite migrations are versioned in `migrations/` and run transactionally when the server starts. No sample user or password is seeded. Passwords are salted scrypt hashes; sessions use random opaque tokens with only token hashes persisted, HttpOnly/SameSite cookies, an eight-hour expiry, and server-side logout/revocation. Admin, Production, Sales, Accounts, and Viewer routes are authorized on the server; hidden UI controls are only a convenience, not an access boundary.

### Safe hosting boundary

The API binds to `127.0.0.1` by default. It is not a public cloud service and does not provide TLS itself. For shared mobile/desktop access, run it behind a maintained HTTPS reverse proxy and persistent storage. Before production startup, set:

- `NODE_ENV=production` to enable Secure session cookies.
- `ERP_PUBLIC_ORIGIN=https://erp.example.com` (the exact public origin, without a trailing slash).
- `ERP_ALLOWED_HOSTS=erp.example.com`.
- `ERP_DB_PATH` to a persistent, backed-up disk path.

Keep the Node listener bound to loopback behind the proxy; do not expose its HTTP port directly to the internet. This repository does not choose a cloud host, configure a domain, deploy, manage secrets, or schedule backups. Create a consistent manual backup while the server is running with `npm run backup`; it uses SQLite's online backup API and checks the resulting database integrity. Set `ERP_DB_PATH` if the database is elsewhere and `ERP_BACKUP_DIR` to choose a protected destination (default: ignored `backups/` directory). Keep backup files private and separate from the server disk, establish a retention schedule, and test restoring a backup before using real business records. Do not copy only the main SQLite file while the service is running; WAL data may be omitted.

This is an initial ERP slice, not yet a production-certified accounting system. It contains Party, User/Role, Quality, and production direct-cost entries. Sales, job-work, inventory, GST/invoice rules, machine integration, audited correction workflows, scheduled backups, and monitoring are not implemented. Direct-cost totals are calculated server-side from the entered paper, CMYK, and electricity units/rates; fusing time/speed/parameters are recorded but are not assigned an assumed cost.

Run focused backend tests with `npm test`.
