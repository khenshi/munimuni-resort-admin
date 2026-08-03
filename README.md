# Majik Beds Dashboard

Property management UI for Majik Beds Beach Resort. Built with **Next.js** (App Router), **React 19**, **Tailwind CSS v4**, and **Recharts**.

Currently mock data only. Intended to connect to [munimuni_resort_server](https://github.com/khenshi/munimuni_resort_server).

## Scripts

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm start
```

## Structure

```
src/
  app/                 # App Router (layouts + routes)
  components/          # Shared UI + app shell
  views/               # Page screens (client components)
```

| Route            | Screen            |
|------------------|-------------------|
| `/`              | Dashboard         |
| `/bookings`      | Booking System    |
| `/front-desk`    | Front Desk        |
| `/guests`        | Guests            |
| `/payments`      | Payments          |
| `/equipment`     | Equipment Rental  |
| `/inventory`     | Inventory         |
| `/housekeeping`  | Housekeeping      |
| `/hris`          | HR (HRIS)         |
