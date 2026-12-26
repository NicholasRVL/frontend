import { apiRequest, ApiError } from "./api";

function asArray(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(rows)) {
    throw new ApiError("Format data reservasi dari API tidak sesuai.");
  }
  return rows;
}

function normalizeReservation(item) {
  if (item?.id === undefined || !item?.customer_name || !item?.plate || !item?.arrival_time) {
    throw new ApiError("Data reservasi dari API tidak lengkap.");
  }

  const statuses = ["menunggu", "tiba", "tiba_terlambat", "telat", "batal"];
  if (!statuses.includes(item.status)) {
    throw new ApiError("Status reservasi dari API tidak valid.");
  }

  const vehicleType = String(item.vehicle_type ?? item.vehicleType ?? "car").toLowerCase();
  const vehicleTypeMap = {
    mobil: "car",
    motor: "motorcycle",
  };
  if (!Object.prototype.hasOwnProperty.call(vehicleTypeMap, vehicleType) && vehicleType !== "car" && vehicleType !== "motorcycle") {
    throw new ApiError("Jenis kendaraan pada data reservasi dari API tidak valid.");
  }
  const normalizedVehicleType = vehicleTypeMap[vehicleType] ?? (vehicleType === "motorcycle" ? "motorcycle" : "car");
  const slotCode = item.slot_code ?? item.assigned_slot_code ?? item.slot?.code ?? null;

  return {
    id: String(item.id),
    customerName: item.customer_name,
    plate: item.plate,
    vehicleType: normalizedVehicleType,
    arrivalTime: item.arrival_time,
    hasParking: Boolean(slotCode),
    slotCode,
    status: item.status,
  };
}

export const reservationService = {
  async list(token, date) {
    const query = date ? `?date=${encodeURIComponent(date)}` : "";
    return asArray(await apiRequest(`/reservations${query}`, { token }))
      .map(normalizeReservation);
  },
  create(token, reservation) {
    return apiRequest("/reservations", {
      method: "POST",
      token,
      body: JSON.stringify(reservation),
    });
  },
  update(token, id, reservation) {
    return apiRequest(`/reservations/${encodeURIComponent(String(id))}`, {
      method: "PUT",
      token,
      body: JSON.stringify(reservation),
    });
  },
  confirmArrival(token, id) {
    return apiRequest(`/reservations/${encodeURIComponent(String(id))}/arrive`, {
      method: "POST",
      token,
    });
  },
  remove(token, id) {
    return apiRequest(`/reservations/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
      token,
    });
  },
};
