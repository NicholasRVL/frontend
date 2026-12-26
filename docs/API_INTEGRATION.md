# Coventown Parking API integration

## Verification source

The existing API contract below was checked against the Laravel repository's `main` branch `routes/api.php`, controllers, and models. The overdue-confirmation additions are implemented in the local backend checkout but have not been pushed or deployed. The route table and controller code are the authoritative sources; no scanner or QR endpoint is defined there.

- [API routes](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/routes/api.php)
- [AuthController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/AuthController.php)
- [PublicSlotController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/PublicSlotController.php)
- [SlotController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/SlotController.php)
- [ReservationController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/ReservationController.php)
- [MotorSlotController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/MotorSlotController.php)
- [UserController](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Http/Controllers/UserController.php)
- [Slot model](https://github.com/Abangshidiq/coventown-parkir-api/blob/main/app/Models/Slot.php)

## Base URL and authentication

Set `VITE_API_BASE_URL` in the frontend environment. `.env.example` uses `https://coventown-parkir-api-delta.vercel.app/api`; the client removes a trailing `/api` before adding the API prefix, so either a host-only URL or an `/api` URL works without creating `/api/api`.

Authenticated requests use the Laravel Sanctum bearer token:

```http
Authorization: Bearer <token>
```

The backend issues a plain-text token from login and revokes the current device's token on logout. It does not use an HttpOnly-cookie flow in the inspected controller. The frontend keeps the token in `sessionStorage` so a page refresh retains the current browser session; this storage is accessible to JavaScript and is not protection against XSS.

## Verified endpoints

| Method and endpoint | Access | Request | Verified response / behavior |
|---|---|---|---|
| `POST /api/login` | Public; login is throttled | `{ "username": "operator", "pin": "012345" }`; PIN is a six-digit string | `{ "token": "...", "token_type": "Bearer", "user": { "id": 1, "username": "operator", "role": "admin" } }`. Invalid credentials return 401; inactive account returns 403. |
| `GET /api/me` | Authenticated admin or satpam | Bearer token | `{ "id": 1, "username": "operator", "role": "admin" }`. Used to validate identity and role before enabling protected screens. |
| `POST /api/logout` | Authenticated admin or satpam | Bearer token; no body | `{ "message": "Berhasil logout." }`; deletes the current token. |
| `GET /api/public/slots` | Public, rate-limited | None | Raw JSON array with exactly `{ "code": "P01", "status": "empty" }`-shaped objects. The live endpoint returned HTTP 200 and 18 records during validation. Status is `empty`, `booked`, or `occupied`; customer details are not included. |
| `GET /api/public/motor-slots` | Public, rate-limited | None | Raw JSON array of `{ "code": "M01", "count": 8, "capacity": 15, "label": "8/15" }`. |
| `GET /api/slots` | Authenticated `admin` or `satpam` | Bearer token | Raw JSON array of `{ "id": 1, "code": "P01", "status": "booked", "locked": true, "reservation": { "customer_name": "...", "plate": "...", "arrival_time": "..." } }`. This shape is verified from `SlotController`; reservation is null when no reservation is attached. |
| `GET /api/motor-slots` | Authenticated `admin` or `satpam` | Bearer token | Raw JSON array of motor slots with `id`, `code`, `count`, `capacity`, and `label`. |
| `PUT /api/motor-slots/{motorSlot}/count` | Authenticated `satpam` only | `{ "delta": 1 }` or `{ "delta": -1 }` | Updates the occupied motor count; returns 409 if the box is full or empty. |
| `PUT /api/slots/{slot}/status` | Authenticated `satpam` only | `{ "status": "empty" }` or `{ "status": "occupied" }` | Returns slot data in the private slot shape. A locked reservation returns 409 and is not changed. |
| `GET /api/reservations?date=YYYY-MM-DD` | Authenticated `admin` only | Optional date query in `YYYY-MM-DD` format | On the updated backend, raw JSON array containing `id`, `customer_name`, `plate`, `arrival_time`, `slot_code`, `has_parking`, `arrival_status`, `is_overdue`, `arrival_confirmed_at`, and `created_by`. Without a date, returns retained reservations; with a date, filters that day. |
| `POST /api/reservations` | Authenticated `admin` only | `{ "customer_name": "...", "plate": "AB 1234 CD", "arrival_time": "2026-10-24T10:30:00" }` | Reservation representation described above; HTTP 201. The backend assigns a slot; the request must not choose one. |
| `PUT /api/reservations/{reservation}` | Authenticated `admin` only | Partial fields from `customer_name`, `plate`, `arrival_time` | Updated reservation representation. Only pending/overdue reservations can be edited; changing arrival time returns the status to pending and releases/reassigns its slot when applicable. Confirmed reservations return 409. |
| `PUT /api/reservations/{reservation}/attendance` | Authenticated `admin` only | `{ "status": "arrived" }` or `{ "status": "no_show" }` | Updated reservation representation. Available only after the 40-minute grace period. `arrived` keeps the slot occupied until satpam clears it; `no_show` retains the reservation as history and releases its slot. |
| `DELETE /api/reservations/{reservation}` | Authenticated `admin` only | No body | `{ "message": "Reservasi dibatalkan." }`. Only pending/overdue reservations can be canceled; confirmed reservations return 409. |
| `GET /api/users` | Authenticated `admin` only | Bearer token | Raw array of user records containing `id`, `username`, `pin`, `role`, and `is_active`. The frontend normalizer intentionally discards `pin`; do not expose that response field in UI or logs. |
| `POST /api/users` | Authenticated `admin` only | `{ "username": "...", "pin": "012345", "role": "satpam" }` | User representation above; HTTP 201. PIN must also pass the backend's `StrongPin` rule. |
| `PUT /api/users/{user}` | Authenticated `admin` only | Partial `username`, `pin`, `role`, `is_active` | Updated user representation. An admin cannot demote or deactivate their own account. |
| `DELETE /api/users/{user}` | Authenticated `admin` only | No body | `{ "message": "Akun dihapus." }`; self-deletion and deletion with active reservations return 422. |

The controllers use Laravel request validation. Validation errors use HTTP 422 with a message and field errors; route model binding can return 404. Other authorization failures use 403, and unexpected API/server failures are surfaced as a generic server error by the frontend client. The backend returns the slot-list and reservation-list data as arrays rather than requiring a `{ "data": [...] }` envelope.

## Frontend mapping and access flow

- Public slot status maps `empty` → `available`, `booked` → `reserved`, and `occupied` → `occupied`. The public normalizer only retains `code` and status and never reads reservation/customer fields.
- Motor parking uses the separate public/private motor-slot endpoints; its capacity and occupied counts are API data, not car-slot geometry. Satpam count changes use `PUT /motor-slots/{id}/count`.
- Denah position is local geometry, not backend data. The accepted layout mapping puts API codes `P01`–`P06` at reference positions `A1`–`A6`, `P07`–`P11` at `B1`–`B5`, `P12`–`P15` at `C1`–`C4`, `P16` at `C6`, and `P17`–`P18` at `D1`–`D2`. The displayed operational code remains the API code; the reference position is a secondary layout label. New API codes without configured geometry are listed separately and remain included in API totals.
- Private slot data uses the same status mapping and retains the API slot `id` for the satpam status update. The dashboard does not render customer details from that private relation.
- Reservation rows map `customer_name`, `plate`, `arrival_time`, `slot_code`, `has_parking`, and, on the updated API, `arrival_status`. Statuses are `pending`, `overdue`, `arrived`, and `no_show`; the slot code is retained for history after a no-show or departure. For the older API response, the frontend keeps displaying reservations using `is_overdue` and does not offer attendance confirmation. The current API does not return `vehicle_type`, so the frontend displays returned reservations as cars.
- Reservation creation currently supports cars and automatic car-slot assignment only. The API accepts `customer_name`, `plate`, and `arrival_time`; it has no `vehicle_type` field, manual slot choice, or motor-reservation assignment. The frontend therefore does not offer a motor reservation option or change aggregate motor counts as a substitute for a reservation.
- Login calls `/api/login`, then `/api/me`. Only a verified `admin` or `satpam` profile enters the corresponding guarded route.
- `/` always loads `/api/public/slots` without a token. `/login` is separate. `/admin` is limited to admins; `/satpam` is limited to satpam. Backend middleware remains the actual authorization boundary.
- The reservation screen is available only to admins, matching the API's `admin` restriction for listing, creating, editing, and deleting reservations. Satpam does not see reservation actions because the API does not grant that role access to these endpoints. Frontend role-based controls are not an authorization boundary.
- The updated backend marks pending reservations `overdue` once `arrival_time` is at least `parking.grace_minutes` old. The default is 40 minutes, configurable with `PARKING_GRACE_MINUTES`; the `parking:assign-slots` scheduler runs every minute, and reservation/slot reads also refresh assignment state. The frontend refreshes the reservation list once per minute. **Tiba** / **Tidak datang** record `arrived` / `no_show` through the attendance endpoint, retaining the reservation; **Batal** calls the DELETE endpoint for pending/overdue reservations, releasing any slot and removing the record.
- The frontend remains compatible with the older reservation response, but only enables attendance confirmation when the updated API returns `arrival_status`. These backend changes are local and not deployed; deploy the backend migration and API changes to enable persisted overdue status and confirmation against the live API.
- Satpam can read private slot state, update car-slot status, and update motor counts through the respective API endpoints.
- Logout attempts the server request and clears the browser session even if the network request fails; the public page reports when the server-side logout could not be confirmed.

## Error handling

The shared HTTP client maps 401, 403, 404, 409, 422, and 5xx responses to user-facing messages. A 401 from an authenticated request clears the local session. A 409 during a slot update triggers a slot refresh. Network failures and requests that exceed 20 seconds are surfaced, and invalid successful JSON responses are not silently treated as empty data.

No report or QR/scanner route was found in the inspected API route table; the frontend does not claim those operations are backed by this API.
