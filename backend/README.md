# Vault Backend

## Security model

- Passwords are hashed with bcrypt.
- CVV2 is never accepted or stored.
- Only the final four card digits are stored.
- Authentication uses PostgreSQL-backed HttpOnly sessions.
- State-changing API requests require an Origin check and CSRF token.

## Environment

Copy `.env.example` to `.env` and set `DATABASE_URL`, `SESSION_SECRET`, `FRONTEND_URL`, and cookie settings. For SMTP email, also set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` using the credentials and host supplied by Mailerino. Do not commit the real `.env` file.

## Install and run

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

The API runs on `http://localhost:4000` by default.

## SMTP development test

With `NODE_ENV=development` and the SMTP values configured, explicitly provide a destination address to verify the SMTP connection and send a test message:

```bash
npm run email:test -- recipient@example.com
```

The script refuses to run outside development. SMTP credentials are never printed; only safe error codes and command names are logged.
