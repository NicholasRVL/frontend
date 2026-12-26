# Coventown Parking API integration

## Verification source

The reservation contract below was checked against the Laravel repository's `development` branch `routes/api.php`, controllers, models, migrations, and slot assignment service. The route table and controller code are the authoritative sources; no scanner or QR endpoint is defined there.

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
| `GET /api/public/slots` | Public, rate-limited | None | Raw JSON array with exactly `{ "code": "P01", "status": "empty" }`-shaped objects. Backend development currently returns P01-P18; frontend maps these identities to area labels PA1-PD2 for display. Status is `empty`, `booked`, or `occupied`; customer details are not included. |
| `GET /api/public/motor-slots` | Public, rate-limited | None | Raw JSON array of `{ "code": "M01", "count": 8, "capacity": 15, "label": "8/15" }`. |
| `GET /api/slots` | Authenticated `admin` or `satpam` | Bearer token | Raw JSON array of `{ "id": 1, "code": "P01", "status": "booked", "locked": true, "reservation": { "customer_name": "...", "plate": "...", "arrival_time": "..." } }`. The frontend keeps `id` and backend code for API operations and displays the corresponding area code. |
| `GET /api/motor-slots` | Authenticated `admin` or `satpam` | Bearer token | Raw JSON array of motor slots with `id`, `code`, `count`, `capacity`, and `label`. |
| `PUT /api/motor-slots/{motorSlot}/count` | Authenticated `satpam` only | `{ "delta": 1 }` or `{ "delta": -1 }` | Updates the occupied motor count; returns 409 if the box is full or empty. |
| `PUT /api/slots/{slot}/status` | Authenticated `satpam` only | `{ "status": "empty" }` or `{ "status": "occupied" }` | Returns slot data in the private slot shape. A locked reservation returns 409 and is not changed. |
| `GET /api/reservations?date=YYYY-MM-DD` | Authenticated `admin` only | Optional date query in `YYYY-MM-DD` format | Raw JSON array containing `id`, `customer_name`, `plate`, `vehicle_type`, `arrival_time`, `status`, `slot_code`, `preferred_slot_code`, and `created_by`. Status is `menunggu`, `tiba`, `tiba_terlambat`, `telat`, or `batal`. |
| `POST /api/reservations` | Authenticated `admin` only | `{ "customer_name": "...", "plate": "AB 1234 CD", "vehicle_type": "mobil", "arrival_time": "2026-10-24T10:30:00", "slot_code": null }` | Reservation representation above; HTTP 201. Backend assigns a car slot automatically or accepts a valid `slot_code`; motor reservations do not use a car slot. |
| `PUT /api/reservations/{reservation}` | Authenticated `admin` only | Partial fields from `customer_name`, `plate`, `vehicle_type`, `arrival_time`, `slot_code` | Updated reservation representation. Only `menunggu` reservations can be edited; other statuses return 409. |
| `POST /api/reservations/{reservation}/arrive` | Authenticated `admin` only | No body | Changes `menunggu` to `tiba` or `telat` to `tiba_terlambat`; other statuses return 409. |
| `DELETE /api/reservations/{reservation}` | Authenticated `admin` only | No body | `{ "message": "Reservasi dibatalkan." }`. The controller allows `menunggu` or `telat`, releases an assigned slot, and retains the reservation with status `batal`. |
| `GET /api/users` | Authenticated `admin` only | Bearer token | Raw array of user records containing `id`, `username`, `pin`, `role`, and `is_active`. The frontend normalizer intentionally discards `pin`; do not expose that response field in UI or logs. |
| `POST /api/users` | Authenticated `admin` only | `{ "username": "...", "pin": "012345", "role": "satpam" }` | User representation above; HTTP 201. PIN must also pass the backend's `StrongPin` rule. |
| `PUT /api/users/{user}` | Authenticated `admin` only | Partial `username`, `pin`, `role`, `is_active` | Updated user representation. An admin cannot demote or deactivate their own account. |
| `DELETE /api/users/{user}` | Authenticated `admin` only | No body | `{ "message": "Akun dihapus." }`; self-deletion and deletion with active reservations return 422. |

The controllers use Laravel request validation. Validation errors use HTTP 422 with a message and field errors; route model binding can return 404. Other authorization failures use 403, and unexpected API/server failures are surfaced as a generic server error by the frontend client. The backend returns the slot-list and reservation-list data as arrays rather than requiring a `{ "data": [...] }` envelope.

## Frontend mapping and access flow

- Public slot status maps `empty` → `available`, `booked` → `reserved`, and `occupied` → `occupied`. The public normalizer only retains `code` and status and never reads reservation/customer fields.
- Shared slot status aliases cover English and Indonesian backend values: `empty`, `available`, `kosong`, `tersedia` → Tersedia; `booked`, `reserved`, `dipesan` → Dipesan; `occupied`, `terisi` → Terisi. Admin and public pages use the same normalizer and label mapping.
- Motor parking uses the separate public/private motor-slot endpoints; its capacity and occupied counts are API data, not car-slot geometry. Satpam count changes use `PUT /motor-slots/{id}/count`.
- Slot code display mapping is derived from the existing verified denah layout and backend P01-P18 codes. The database primary key and foreign-key relation remain unchanged. Legacy Pxx stays as the API code until the backend performs a migration: P01-P05 → PA1-PA5; P06/P08/P10/P12/P16/P17 → PB1-PB6; P07/P09/P11/P13/P18 → PC1-PC5; P14/P15 → PD1-PD2. A backend migration must update `slots.code` and seeders while preserving `slots.id`, reservasi `slot_id`, and `preferred_slot_id`; every rename must occur inside a transaction and prevent duplicate codes.
- Denah position is local geometry, not backend data. The verified layout mapping puts P01-P05 on Area A, P06/P08/P10/P12/P16/P17 on Area B, P07/P09/P11/P13/P18 on Area C, and P14/P15 on Area D. Frontend display aliases are PA1-PA5, PB1-PB6, PC1-PC5, and PD1-PD2; API operations continue using P01-P18 until backend migration. New API codes without configured geometry are listed separately and remain included in API totals.
- Private slot data uses the same status mapping and retains the API slot `id` for the satpam status update. The private relation exposes `reservation.plate`, which the satpam map renders only for booked slots.
- Reservation rows map the backend fields `customer_name`, `plate`, `vehicle_type`, `arrival_time`, `status`, and `slot_code`. Statuses are `menunggu`, `tiba`, `telat`, `tiba_terlambat`, and `batal`. The frontend does not calculate any of these statuses locally.
- Reservation creation supports `customer_name`, `plate`, `vehicle_type`, `arrival_time`, and optional `slot_code`. The frontend supports automatic or manual selection for mobil and sends the selected slot code to the backend. Motor reservations do not use a car slot and the frontend does not change motor aggregate counts as a substitute for a reservation.
- Login calls `/api/login`, then `/api/me`. Only a verified `admin` or `satpam` profile enters the corresponding guarded route.
- `/` always loads `/api/public/slots` without a token. `/login` is separate. `/admin` is limited to admins; `/satpam` is limited to satpam. Backend middleware remains the actual authorization boundary.
- The reservation screen is available only to admins, matching the API's `admin` restriction for listing, creating, editing, and deleting reservations. Satpam does not see reservation actions because the API does not grant that role access to these endpoints. Frontend role-based controls are not an authorization boundary.
- The backend marks `menunggu` reservations `telat` after `late_after_minutes` (40 minutes by default). The `parking:assign-slots` scheduler and reservation/slot read middleware run the slot synchronization. The frontend refreshes the reservation list from the API once per minute without computing status. **Tiba** calls `POST /api/reservations/{id}/arrive`; **Batal** calls `DELETE /api/reservations/{id}` and retains the record with status `batal`.
- Satpam can read private slot state, update car-slot status, and update motor counts through the respective API endpoints.
- Logout attempts the server request and clears the browser session even if the network request fails; the public page reports when the server-side logout could not be confirmed.

## Error handling

The shared HTTP client maps 401, 403, 404, 409, 422, and 5xx responses to user-facing messages. A 401 from an authenticated request clears the local session. A 409 during a slot update triggers a slot refresh. Network failures and requests that exceed 20 seconds are surfaced, and invalid successful JSON responses are not silently treated as empty data.

No report or QR/scanner route was found in the inspected API route table; the frontend does not claim those operations are backed by this API.
