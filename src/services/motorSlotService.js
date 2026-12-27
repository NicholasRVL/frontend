import { apiRequest, ApiError } from "./api";

function asArray(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.motor_slots)
        ? payload.motor_slots
        : payload?.data?.motor_slots;
  if (!Array.isArray(rows)) {
    throw new ApiError("Format data parkir motor dari API tidak sesuai.");
  }
  return rows;
}

function normalizeMotorSlot(item, includePrivateFields) {
  const count = Number(item?.count ?? item?.occupied_count);
  const capacity = Number(item?.capacity);
  if (
    !item?.code ||
    !Number.isInteger(count) ||
    !Number.isInteger(capacity) ||
    capacity <= 0 ||
    count < 0 ||
    count > capacity ||
    (includePrivateFields && (item?.id === undefined || item.id === null))
  ) {
    throw new ApiError("Data box motor dari API tidak lengkap atau tidak valid.");
  }

  return {
    code: String(item.code),
    rawId: includePrivateFields ? item.id : null,
    count,
    capacity,
  };
}

export const motorSlotService = {
  async publicSlots() {
    return asArray(await apiRequest("/public/motor-slots"))
      .map((item) => normalizeMotorSlot(item, false));
  },
  async slots(token) {
    return asArray(await apiRequest("/motor-slots", { token }))
      .map((item) => normalizeMotorSlot(item, true));
  },
  updateCount(token, id, delta) {
    if (delta !== 1 && delta !== -1) {
      throw new ApiError("Perubahan jumlah motor harus bernilai +1 atau -1.");
    }

    return apiRequest(`/motor-slots/${encodeURIComponent(String(id))}/count`, {
      method: "PUT",
      token,
      body: JSON.stringify({ delta }),
    });
  },
};
