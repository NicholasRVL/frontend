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

  const arrivalStatuses = ["pending", "overdue", "arrived", "no_show"];
  const hasArrivalStatus = item.arrival_status !== undefined && item.arrival_status !== null;
  if (hasArrivalStatus && !arrivalStatuses.includes(item.arrival_status)) {
    throw new ApiError("Status kedatangan dari API tidak valid. Perbarui backend untuk mendukung konfirmasi kedatangan.");
  }
  const arrivalStatus = hasArrivalStatus
    ? item.arrival_status
    : (item.is_overdue ? "overdue" : "pending");

  const vehicleType = String(item.vehicle_type ?? item.vehicleType ?? "car").toLowerCase();
  const vehicleTypeMap = {
    car: "car",
    mobil: "car",
    motor: "motorcycle",
    motorcycle: "motorcycle",
  };
  if (!Object.prototype.hasOwnProperty.call(vehicleTypeMap, vehicleType)) {
    throw new ApiError("Jenis kendaraan pada data reservasi dari API tidak valid.");
  }

  return {
    id: String(item.id),
    customerName: item.customer_name,
    plate: item.plate,
    vehicleType: vehicleTypeMap[vehicleType],
    arrivalTime: item.arrival_time,
    hasParking: Boolean(item.has_parking),
    slotCode: item.slot_code ?? item.assigned_slot_code ?? item.slot?.code ?? null,
    arrivalStatus,
    supportsAttendanceConfirmation: hasArrivalStatus,
    isOverdue: hasArrivalStatus ? arrivalStatus === "overdue" : Boolean(item.is_overdue),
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
  confirmAttendance(token, id, status) {
    if (status !== "arrived" && status !== "no_show") {
      throw new ApiError("Status konfirmasi harus arrived atau no_show.");
    }

    return apiRequest(`/reservations/${encodeURIComponent(String(id))}/attendance`, {
      method: "PUT",
      token,
      body: JSON.stringify({ status }),
    });
  },
  remove(token, id) {
    return apiRequest(`/reservations/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
      token,
    });
  },
};
