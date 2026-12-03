# CofoundX & Buddy Node.js Backend

Express + TypeScript + MongoDB (Mongoose) backend implementing the full founder journey and Buddy multi-agent orchestration system.

## User Story Flow
1. **Authentication**:
   - Email/Password: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` (bcrypt + JWT)
   - Google Auth: `POST /api/auth/google` (verifies Google Sign-In `idToken` via `google-auth-library`), `GET /api/auth/google/url`, `GET /api/auth/google/callback` (OAuth 2.0 redirect flow)
2. **Onboarding & Startup Setup**: `POST /api/companies/onboarding`, `GET/PUT /api/companies/current`, `PATCH /api/companies/current/stage`
3. **Dashboard & Company Memory**: `GET /api/dashboard`, `GET/POST/PATCH/DELETE /api/memory`
4. **Multimodal Uploads (Review Before Persistence)**: `POST /api/files`, `POST /api/files/:id/confirm`, `DELETE /api/files/:id`
5. **Co-Founder Chat & Executive Perspectives**: `POST /api/chat`, `GET /api/chat/conversations`, `GET /api/executives`, `POST /api/executives/:role`
6. **Buddy Multi-Agent Orchestration & Posters**:
   - `POST /api/buddy/command`: Buddy interprets natural voice/text commands and charges specialist agents (`cmo`, `cfo`, `cpo`, `cto`, `designer`, `ceo`). When asked to build a marketing campaign (e.g., Instagram + Gmail + posters), `cmo` dynamically delegates subtasks to `cfo` (budget guardrail), `cpo` (product hook), `cto` (UTM tracking), and `designer` (SVG + spec posters).
   - `GET /api/buddy/runs`, `GET /api/buddy/runs/:id`, `GET /api/buddy/campaigns`
   - `POST /api/buddy/runs/:id/approve`: Founder approves or rejects generated campaigns before execution.

## Pluggable AI Interfaces
`src/services/ai/providers.ts` defines `LLMProvider`, `STTProvider`, and `TTSProvider` abstractions ready for attaching your LLM, speech-to-text, and text-to-speech providers next.

## Running Locally
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
Set `USE_IN_MEMORY_DB=true` in `.env` if you want to run without an external MongoDB instance during local development, or point `MONGODB_URI` to your MongoDB database.

## Testing & Build
```bash
npm run typecheck
npm run build
npm test
```
