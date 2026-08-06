# Pearl Beauty Hub Backend

Production-ready backend for the beauty parlour frontend.

## What this backend does

- Stores appointments in PostgreSQL
- Prevents double booking for the same time slot
- Secures admin login with JWT
- Supports appointment CRUD for the dashboard
- Returns dashboard statistics
- Sends WhatsApp notification to the owner after booking
- Generates a customer confirmation WhatsApp message
- Sends confirmation, cancellation, and reminder emails
- Validates and sanitizes incoming requests
- Uses rate limiting, Helmet, and CORS

## Important truth

Your current frontend booking form does **not** send `fetch()` requests yet. It only shows a fake confirmation modal.  
So the backend is ready, but your frontend must call the API from the booking form submit handler.

## Folder structure

```text
pearl-beauty-backend/
├─ package.json
├─ .env.example
├─ README.md
├─ prisma/
│  ├─ schema.prisma
│  ├─ seed.js
│  └─ migrations/
│     └─ 20260805000100_init/
│        └─ migration.sql
└─ src/
   ├─ app.js
   ├─ server.js
   ├─ config/
   │  ├─ env.js
   │  └─ prisma.js
   ├─ constants.js
   ├─ middleware/
   │  ├─ auth.js
   │  ├─ error.js
   │  └─ validate.js
   ├─ routes/
   │  ├─ admin.js
   │  └─ appointments.js
   ├─ services/
   │  ├─ appointment.service.js
   │  ├─ email.service.js
   │  ├─ reminder.job.js
   │  └─ whatsapp.service.js
   ├─ utils/
   │  ├─ asyncHandler.js
   │  ├─ date.js
   │  ├─ httpError.js
   │  ├─ jwt.js
   │  └─ sanitize.js
   └─ validators/
      ├─ admin.validator.js
      └─ appointment.validator.js
```

## Installation

```bash
npm install
cp .env.example .env
```

Set the values in `.env`, especially:

- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

## Database setup

Run the Prisma migration:

```bash
npm run db:deploy
```

For local development you can also use:

```bash
npm run db:migrate
```

Generate the Prisma client:

```bash
npm run db:generate
```

Seed the admin account:

```bash
npm run db:seed
```

## Run the server

```bash
npm run dev
```

Production:

```bash
npm start
```

## Environment variables

### Required
- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

### Recommended
- `CORS_ORIGIN`
- `BUSINESS_NAME`
- `BUSINESS_PHONE`
- `BUSINESS_EMAIL`
- `BUSINESS_ADDRESS`
- `BUSINESS_TIMEZONE`

### Optional integrations
- `WHATSAPP_PROVIDER`
- `OWNER_WHATSAPP_NUMBER`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_WHATSAPP_FROM`
- `META_WHATSAPP_TOKEN`
- `META_WHATSAPP_PHONE_NUMBER_ID`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `SMTP_FROM_NAME`

## API endpoints

### Public
- `POST /appointments`
- `GET /health`

### Admin protected
- `POST /admin/login`
- `GET /admin/dashboard`
- `GET /appointments`
- `GET /appointments/:id`
- `PUT /appointments/:id`
- `DELETE /appointments/:id`

All admin routes require:

```http
Authorization: Bearer <JWT>
```

## Appointment payload

`POST /appointments`

```json
{
  "customerName": "Asha",
  "phone": "+91 98765 43210",
  "email": "asha@example.com",
  "selectedService": "Facials",
  "appointmentDate": "2026-08-10",
  "appointmentTime": "10:00 AM",
  "message": "Please use sensitive skin products"
}
```

`email` is supported by the backend even though your current frontend form does not include an email field yet.

## Example response

```json
{
  "success": true,
  "message": "Appointment created successfully",
  "data": {
    "appointment": {
      "id": "...",
      "referenceCode": "PBH-123456",
      "customerName": "Asha",
      "phone": "+91 98765 43210",
      "email": "asha@example.com",
      "selectedService": "Facials",
      "appointmentDate": "2026-08-10",
      "appointmentTime": "10:00 AM",
      "status": "PENDING"
    }
  }
}
```

## Frontend connection points

Your frontend has one form that matters right now: the booking form inside `js/main.js`, inside `initBookingForm()`.

Replace the fake `setTimeout()` block in that submit handler with:

```js
const response = await fetch(`${API_BASE_URL}/appointments`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    customerName: nameField.value,
    phone: phoneField.value,
    email: emailField?.value || '',
    selectedService: serviceField.value,
    appointmentDate: dateField.value,
    appointmentTime: timeField.value,
    message: messageField.value
  })
});

const payload = await response.json();
```

Then map the returned data to your confirmation modal:

- `payload.data.appointment.referenceCode` → booking ID
- `payload.data.appointment.customerName` → name
- `payload.data.appointment.phone` → phone
- `payload.data.appointment.selectedService` → service
- `payload.data.appointment.localDateTime` or date/time fields → summary

### Exact connection map
- `js/main.js -> initBookingForm()` → `POST /appointments`
- Admin login screen → `POST /admin/login`
- Admin dashboard page load → `GET /admin/dashboard`
- Admin appointment table → `GET /appointments?status=...&date=...&service=...&search=...`
- Edit appointment modal → `PUT /appointments/:id`
- Delete appointment button → `DELETE /appointments/:id`

## Double-booking protection

The database uses a partial unique index on `scheduledAt` for active bookings (`PENDING` / `CONFIRMED`).  
That means two active appointments cannot share the same slot.

## WhatsApp

After booking:
- the owner gets a WhatsApp notification if WhatsApp is configured
- the API returns a ready-to-send customer confirmation message

## Email

The backend sends:
- booking confirmation
- cancellation
- reminder

If SMTP is not configured, it logs and skips safely.

## Security notes

Implemented:
- Helmet
- CORS allowlist
- rate limiting
- request body sanitization
- Zod validation
- Prisma parameterized queries

## Cloudflare Workers note

This backend is **Node/Express-first**. That is the correct choice for Prisma + SMTP + Cron jobs.  
A direct Cloudflare Workers deployment is not a clean fit for Express + Prisma. If you truly want Workers later, reuse the route/service logic and swap the runtime layer.

## Production deployment

Recommended setup:
- PostgreSQL on Supabase, Neon, or Railway
- Node server on Render, Railway, Fly.io, or a VPS
- SMTP service such as Resend, SendGrid, or Mailgun
- WhatsApp provider using Twilio or Meta Cloud API

## Better frontend fetch behavior

Do not keep the fake submit modal logic as the final system.  
The frontend should only show the success modal after the API returns `201 Created`.

## Admin login body

```json
{
  "email": "admin@pearlbeautyhub.com",
  "password": "your-password"
}
```

## Dashboard response

`GET /admin/dashboard` returns:
- total appointments
- pending / confirmed / cancelled / completed counts
- today's upcoming appointments
- recent bookings
