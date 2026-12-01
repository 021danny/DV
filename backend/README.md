# Vault Backend

## Security model

- Passwords are hashed with bcrypt.
- CVV2 is never accepted or stored.
- Only the final four card digits are stored.
- Authentication uses PostgreSQL-backed HttpOnly sessions.
- State-changing API requests require an Origin check and CSRF token.

## Environment

Copy `.env.example` to `.env` and set `DATABASE_URL`, `SESSION_SECRET`, `FRONTEND_URL`, and cookie settings.

## Install and run

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

The API runs on `http://localhost:4000` by default.
