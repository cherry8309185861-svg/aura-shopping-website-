# AURA — Full-Stack 3-Phase E-Commerce Platform

A standalone Next.js 14, TypeScript, Tailwind CSS, Framer Motion, and Prisma 3-phase online shopping platform featuring:
- **Phase 1**: Customer browsing, live stock urgency, checkout, and real-time tracking
- **Phase 2**: Seller registration (with max product capacity) & Seller Portal order acceptance
- **Phase 3**: Administration dashboard for orders, sellers, payments, refunds, deliveries, and support

## Quick Start

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

## Automated Tests & Production Build

```bash
npm test
npm run build
npm run start
```

## Demo Accounts (Customer & Seller)
- **Customer**: `customer@example.com` / `Customer@2026`
- **Seller**: `seller@example.com` / `Seller@2026`
- **Admin**: Configured via `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env` (not exposed in UI)
- **Sample Tracking ID**: `TRK-AURA-2026-1001` (Order `#ORD-2026-1001`)
- **Sample Coupons**: `AURA10`, `LUXURY500`, `WELCOME15`

See [.env.example](file:///c:/all%20my%20projects%20folder/ecommerce-platform/.env.example) for Razorpay, Cashfree, Shiprocket, SMTP, and PostgreSQL production configuration.
