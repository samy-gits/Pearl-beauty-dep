# Frontend connection map

Your current frontend code lives in `js/main.js`.

## 1) Booking form submit

### File
`js/main.js`

### Function
`initBookingForm()`

### Current problem
The form uses a fake `setTimeout()` and then opens the modal without calling the backend.

### Replace with
`POST /appointments`

### Payload
```js
{
  customerName,
  phone,
  email, // optional; your current form does not have this field yet
  selectedService,
  appointmentDate,
  appointmentTime,
  message
}
```

### Success mapping
- `referenceCode` → modal booking ID
- `customerName` → modal name
- `phone` → modal phone
- `selectedService` → modal service
- `localDateTime` → modal date/time summary

## 2) Admin login screen

### Endpoint
`POST /admin/login`

### After success
Store the JWT in localStorage or a secure cookie.

## 3) Admin dashboard

### Endpoint
`GET /admin/dashboard`

### Headers
```http
Authorization: Bearer <JWT>
```

## 4) Appointment management table

### List
`GET /appointments?search=&status=&service=&date=&from=&to=`

### Update
`PUT /appointments/:id`

### Delete
`DELETE /appointments/:id`

## Brutally honest note

Your frontend currently does not have any backend connection.  
That means the website is basically a nice-looking shell until `initBookingForm()` starts hitting the API.
