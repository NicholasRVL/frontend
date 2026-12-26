import { apiRequest, ApiError } from "./api";
import { formatSlotCode } from "../components/parking/parkingLayout";

function asArray(payload, name) {
  const rows = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(rows)) {
    throw new ApiError(`Format data ${name} dari API tidak sesuai.`);
  }
  return rows;
}

export const PARKING_STATUS_LABELS = {
  available: "Tersedia",
  reserved: "Dipesan",
  occupied: "Terisi",
  unknown: "Belum diketahui",
};

export function normalizeParkingStatus(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  const aliases = {
    empty: "available",
    kosong: "available",
    available: "available",
    tersedia: "available",
    dipesan: "reserved",
    booked: "reserved",
    reserved: "reserved",
    occupied: "occupied",
    terisi: "occupied",
  };

  return aliases[normalized] ?? null;
}

function normalizeSlot(slot, includePrivateFields) {
  const id = slot?.code ?? slot?.slot_code ?? slot?.name;
  const statusValue =
    (typeof slot?.status === "object"
      ? slot.status?.value ?? slot.status?.label ?? slot.status?.name ?? slot.status?.status
      : null)
    ?? slot?.status
    ?? slot?.status_name
    ?? slot?.slot_status;
  const rawStatus = String(statusValue ?? "").trim();
  const statusKey = rawStatus.toLowerCase();
  const status = normalizeParkingStatus(statusValue) ?? "unknown";
  if (id === undefined) {
    throw new ApiError("Data slot dari API tidak memiliki kode slot.");
  }

  const normalized = {
    id: String(id),
    displayCode: formatSlotCode(id),
    status,
    rawStatus: statusKey,
  };
  if (includePrivateFields) {
    normalized.rawId = slot.id;
    normalized.locked = Boolean(slot.locked);
    normalized.plate = slot.reservation?.plate ?? null;
    normalized.reservation = slot.reservation ?? null;
  }
  return normalized;
}

export const parkingService = {
  async publicSlots() {
    const payload = await apiRequest("/public/slots", {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    return asArray(payload, "slot publik").map((slot) => normalizeSlot(slot, false));
  },
  async slots(token) {
    const payload = await apiRequest("/slots", {
      token,
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    return asArray(payload, "slot").map((slot) => normalizeSlot(slot, true));
  },
  updateStatus(token, id, status) {
    return apiRequest(`/slots/${encodeURIComponent(String(id))}/status`, {
      method: "PUT",
      token,
      body: JSON.stringify({ status }),
    });
  },
};
