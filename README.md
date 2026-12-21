# Estate Sale Sold Item Log

Working MVP for the estate sale sold-item logging workflow described in `PRD.md`.

This is a small internal business app built with Next.js App Router, TypeScript, Tailwind, shadcn-style local UI primitives, Prisma, and PostgreSQL.

## What Is Built

- Team and management login using seeded local accounts.
- Five seeded teams: Team A, Team B, Team C, Team D, and Team E.
- Address-first estate sale creation with Active status and $25 report threshold defaults.
- Date-sorted sales list, with ended sales separated below current/upcoming sales.
- Team-owned estate sales: team-created sales are assigned to that team; management must choose an active team when creating a sale.
- Quick sold-item entry with quantity (defaults to 1) and a sold price per item or bundle. Entry and edit forms preview the total as price × quantity.
- Batch paper-note entry for rush-hour handwritten sheets.
- Sale-specific, color-coded report groups with a sticky per-device selection
  for quick and batch entry.
- Team ownership permissions: teams access assigned sales and edit, archive, or delete only entries originally submitted by their team.
- Account settings for every login: change the shared password, which signs out
  that account's other devices.
- Management permissions: assign teams, edit sales, restore entries, and permanently delete entries across all teams.
- Entries can be edited, archived, restored by management, or permanently deleted.
- Flat itemized sale report that defaults to non-archived items at or above the
  sale threshold based on price × quantity, can be filtered to one report group
  or unassigned items, and is sorted and totaled using those extended prices.

The stored `SoldItem.finalSoldPriceCents` is the price per item or bundle.
Display and report totals are derived from that price multiplied by quantity,
including existing entries; no data migration is needed. Existing entries whose
price was entered as a combined total should have their price corrected to the
per-item amount. A bundle sold for one combined price can use quantity 1.

## Not In This MVP

Square integration, POS features, payment tracking, customer tracking, OCR, photos, full offline mode, client portal, exports, and advanced analytics are intentionally left out.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the local environment file:

   ```bash
   cp .env.example .env
   ```

3. Create a local PostgreSQL database named `abel_log`, then apply migrations:

   ```bash
   npm run db:migrate
   ```

4. To create disposable local demo data, set `ENABLE_DEMO_SEED=true` in
   `.env`, then run:

   ```bash
   npm run db:seed
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Demo Logins

The seed creates `management` and `team-a` through `team-e`. It generates a
random password for each newly created account and prints those passwords once.
You may instead configure the optional `SEED_PASSWORD_*` values shown in
`.env.example`; configured passwords must contain at least 12 characters.

The seed never changes passwords or reactivates existing accounts, refuses to
run without the explicit demo flag, and refuses to run in production.

## Useful Commands

```bash
npm run dev          # Start the local Next.js app
npm test             # Run authorization and business-rule tests
npm run db:migrate   # Apply migrations to the configured PostgreSQL database
npm run db:seed      # Seed disposable local demo data (explicit opt-in required)
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript checks
npm run build        # Generate Prisma Client and build the app
```

## Core Workflow

Team-created sale flow:

1. Log in as a team user.
2. Go to `New Estate Sale`.
3. Enter an address and a required start date.
4. Create the sale.
5. Start adding items immediately.

Paper-note flow:

1. Open an active sale.
2. Choose `Batch Paper`.
3. Enter handwritten rows with item or bundle description, quantity, and price per item.
4. Save all rows.

Management workflow:

1. Log in as `management`.
2. Open any sale.
3. Edit sale details, assign teams, or update item descriptions and prices.
4. Archive, restore, or permanently delete entries as needed.
5. Open a sale report to check the client-facing itemized output.

Report-group workflow:

1. Management opens a sale’s `Edit details` tab and creates the needed
   color-coded report groups.
2. Each entry device chooses its active group once for that sale.
3. Quick-entry and batch-entry items stay tagged with that group until the
   device switches it.
4. Open the report and choose `All items`, a specific group, or `Unassigned`.
5. Edit an item to correct its report group if it was logged under the wrong
   one.
