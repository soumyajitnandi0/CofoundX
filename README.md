# CofoundX

CofoundX is a founder workspace with a Next.js web app and an Express/TypeScript API. The backend uses MongoDB and supports configurable AI providers, company memory, founder tools, and campaign generation.

## Requirements

- Node.js and npm
- MongoDB, unless using the backend's in-memory database option

## Run locally

Install and start the backend in one terminal:

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Set `USE_IN_MEMORY_DB=true` in `backend/.env` to run without MongoDB. Add provider credentials to that local file only when needed; `.env` files are ignored by Git.

In another terminal, install and start the web app:

```bash
npm install
cp .env.example .env.local
npm run dev
```

The web app runs at <http://localhost:3000>; the backend defaults to <http://localhost:8000>. See [backend/README.md](backend/README.md) for API routes and backend scripts.

## Configuration

Use the checked-in `.env.example` files as templates. Keep real credentials in `.env` or `.env.local`; never commit them. The app can run in demo mode using the frontend example configuration. Backend integrations such as Google OAuth, AI providers, image generation, and Activepieces require their respective credentials.
