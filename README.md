# Cybersecurity Vulnerability Scanner

A full-stack, non-invasive web security assessment application built with React 19, TypeScript (strict mode), Tailwind CSS, Express, Node.js `node:sqlite`, and `pdfkit`.

Users can submit an authorized `http://` or `https://` website URL to inspect HTTP security headers, HTTPS/TLS certificate status, disclosed server metadata, and non-invasive public exposure indicators, review risk-scored findings, persist scan history in SQLite, and download PDF assessment reports.

## Features

- **Website Reachability & Redirect Tracing**: Validates HTTP/HTTPS URLs, resolves DNS safely, checks reachability, records HTTP status codes, and revalidates every redirect hop.
- **HTTP Security Header Analysis**: Checks `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` (contextualized with CSP `frame-ancestors`), `Referrer-Policy`, and `Permissions-Policy`, displaying observed values, context, limitations, and remediation advice.
- **HTTPS & SSL/TLS Inspection**: Connects via `node:tls` to inspect TLS protocol version, certificate trust validity, expiration date, issuer, subject, and hostname match without fabricating unavailable fields.
- **Server Information Disclosure**: Reports explicitly disclosed `Server`, `X-Powered-By`, `X-AspNet-Version`, `X-Generator`, and HTML `<meta name="generator">` values (`Not detected` when absent).
- **Non-Invasive Exposure Checks**: Safely checks directory listing indicators and small public paths (`/.git/HEAD`, `/.env`, `/phpinfo.php`, `/server-status`, `/.well-known/security.txt`) without storing or displaying actual secrets.
- **Deterministic Risk Assessment**: Classifies findings across `Critical`, `High`, `Medium`, `Low`, and `Informational` with a transparent weighted scoring model (`0–100`) and explicit assessment disclaimer.
- **Persistent SQLite Scan History & PDF Reports**: Stores scan summaries and reports in SQLite (`data/scanner.db` via Node's built-in `node:sqlite`) and exports formal PDF assessment reports using `pdfkit`.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide React
- **Backend**: Node.js 22, Express 5, `node:http`/`node:https`/`node:tls`/`node:dns`, `node:sqlite`, `pdfkit`
- **Testing & Quality**: Vitest, Testing Library, ESLint, Prettier

## Installation

```bash
npm install
```

Optional environment overrides (see `.env.example`):

```bash
cp .env.example .env
```

## Development & Running

```bash
# Run both Express API server (port 3001) and Vite dev server (port 5173)
npm run dev

# Build production frontend bundle (dist/)
npm run build

# Start production Express server serving API + dist/
npm run start
```

## Testing & Quality Checks

```bash
npm run typecheck     # Strict TypeScript check across src/, server/, shared/, tests/
npm run lint          # ESLint check
npm run format:check  # Prettier formatting check
npm run test          # Vitest unit & integration test suite
```

## Security Safeguards & Limitations

- **SSRF & DNS Rebinding Protection**: Localhost, RFC 1918 private subnets, link-local/metadata IPs (`169.254.169.254`), IPv6 ULA/loopback/mapped IPv4 addresses, and non-standard ports are blocked by default (`ALLOW_PRIVATE_TARGETS=false`). Resolved IPs are pinned on the socket lookup callback, and redirects are revalidated at every hop.
- **Rate Limiting & Concurrency**: `POST /api/scans` enforces per-IP rate limiting, server-wide concurrency limits, duplicate active scan prevention, response size caps (512 KiB), and bounded request timeouts.
- **Scope Limitations**: Automated checks are strictly passive and non-invasive. They do not perform authentication bypass, brute-force testing, exploit delivery, or full-application vulnerability auditing, and a low risk score does not guarantee that a site is free from vulnerabilities.
