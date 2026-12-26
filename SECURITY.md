# Security Policy

## Supported Versions

Only the latest live release of **PEAK** is actively maintained with security updates.

| Version | Supported |
| :--- | :---: |
| `v3.x` | Yes |
| `< v3.0.0` | No |

## Data & Privacy Model

- **Authentication:** Handled strictly via Google OAuth through Firebase Authentication. PEAK never handles or stores user passwords.
- **Database Isolation:** All academic data lives under `users/{uid}` and is protected by strict per-UID Firestore Security Rules (see [`firestore.rules`](./firestore.rules)). Cross-user reads, collection scraping, and client-side role edits are blocked at the database layer.
- **App Check & Domain Lock:** Cloud Firestore requests are verified with Firebase App Check (reCAPTCHA Enterprise), and OAuth redirects are restricted to authorized origins.
- **Firebase Web Config:** The public config in `src/firebase.js` only identifies the Firebase project to browsers. Actual access control is enforced server-side.

## Reporting a Vulnerability

If you discover a security issue, auth bypass, or rule loophole:

1. **Do not** open a public GitHub issue with exploit details.
2. Use GitHub's **Security → Advisories → Report a vulnerability** tab (or contact the maintainer directly).
3. Include clear reproduction steps and the affected version.

Valid reports will be acknowledged and patched as quickly as possible.
