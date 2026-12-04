# AiMidyearReview — AI-Assisted Performance Reviews

AiMidyearReview is an educational application built for **Frontend Academy 2026**. It supports employee performance reviews, manager and employee assessments, peer feedback, and AI-generated summaries using Google Gemini.

## Tech stack

- **Frontend:** Angular 22, TypeScript, SCSS
- **Backend:** Node.js, Express, JSON file storage
- **AI:** Google Gemini API

## Live demo

- **Application (Railway):** _Link coming soon_
- **API (Railway):** _Link coming soon_

## Run locally

**Requirements:** Node.js 20+, pnpm.

1. Start the backend in the first terminal:

   ```bash
   cd backend
   pnpm install
   cp .env.example .env
   pnpm seed
   pnpm dev
   ```

   To use AI summaries, set `GEMINI_API_KEY` in `backend/.env`.

2. Start the frontend in a second terminal:

   ```bash
   cd frontend
   pnpm install
   pnpm start
   ```

Open **http://localhost:4200**. The API runs at **http://localhost:3001**.

## Demo access

Choose **Manager**, **Employee One**, **Employee Two**, or **Employee Three** on the welcome screen. No password is required; the profile selector is for demonstration purposes only.

As Manager, assign a review and request peer feedback. Switch to an employee to complete the self-assessment or feedback. Return as Manager to view responses and generate an AI summary (requires an API key).

## Copyright

Copyright © 2026. All rights reserved.

This project was developed for educational and demonstration purposes.

No license is granted to use, reproduce, modify, distribute, or commercially exploit the source code without prior authorization from the copyright holder.

Access to this repository for evaluation purposes does not constitute a transfer of intellectual property rights.
