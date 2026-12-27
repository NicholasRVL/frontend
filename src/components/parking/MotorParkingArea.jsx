function MotorCountAction({ slot, delta, x, y, disabled, onChange }) {
  const label = delta > 0
    ? `Tambah satu motor ke ${slot.code}`
    : `Kurangi satu motor dari ${slot.code}`;

  function activate() {
    if (!disabled) onChange(slot, delta);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  }

  return (
    <g
      aria-label={label}
      aria-disabled={disabled}
      className={`map-motor-action${disabled ? " is-disabled" : ""}`}
      onClick={activate}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={disabled ? -1 : 0}
    >
      <title>{label}</title>
      <rect height="16" rx="3" width="27" x={x - 13.5} y={y - 8} />
      <text textAnchor="middle" x={x} y={y + 4}>{delta > 0 ? "+" : "−"}</text>
    </g>
  );
}

function MotorAreaCard({ code, slot, center, role, updating, onChange, loading, error }) {
  const canChange = role === "satpam" && typeof onChange === "function";
  const hasData = Boolean(slot);
  const count = hasData ? slot.count : null;
  const capacity = hasData ? slot.capacity : null;
  const available = hasData ? capacity - count : null;
  const isUpdating = updating === code;

  return (
    <g
      className="map-motor-slot"
      data-motor-code={code}
      role="group"
      aria-label={hasData
        ? `Area parkir motor ${code}, kapasitas ${count}/${capacity}`
        : `Area parkir motor ${code}, ${loading ? "sedang dimuat" : error ? "gagal memuat data" : "data tidak tersedia"}`}
    >
      <rect
        className="map-motor-slot-shape"
        height="88"
        rx="7"
        width="96"
        x={center.x - 48}
        y={center.y - 44}
      />
      <text className="map-motor-code" textAnchor="middle" x={center.x} y={center.y - 25}>
        {code}
      </text>
      <rect
        className="map-motor-count-bg"
        height="20"
        rx="4"
        width="64"
        x={center.x - 32}
        y={center.y - 15}
      />
      <text className="map-motor-count" textAnchor="middle" x={center.x} y={center.y + 1}>
        {hasData ? `${count}/${capacity}` : loading ? "MEMUAT" : "—"}
      </text>
      <text className="map-motor-available" textAnchor="middle" x={center.x} y={center.y + 20}>
        {hasData
          ? `${available} TERSEDIA`
          : loading
            ? "MEMUAT DATA"
            : error
              ? "GAGAL MEMUAT DATA"
              : "DATA TIDAK TERSEDIA"}
      </text>
      {canChange && hasData && (
        <>
          <MotorCountAction
            delta={-1}
            disabled={isUpdating || count === 0}
            onChange={onChange}
            slot={slot}
            x={center.x - 17}
            y={center.y + 33}
          />
          <MotorCountAction
            delta={1}
            disabled={isUpdating || count === capacity}
            onChange={onChange}
            slot={slot}
            x={center.x + 17}
            y={center.y + 33}
          />
        </>
      )}
    </g>
  );
}

function motorAreaCenter(index) {
  return index === 0 ? { x: 120, y: 205 } : { x: 1080, y: 205 };
}

export default function MotorParkingArea({
  slots = [],
  loading = false,
  error = "",
  role,
  updatingSlot,
  onChangeCount,
}) {
  const motorSlots = [...slots]
    .filter((slot) => /^M\d+$/.test(String(slot?.code ?? "")))
    .sort((first, second) => String(first.code).localeCompare(String(second.code), "id"));
  const slotByCode = new Map(
    motorSlots.map((slot) => [String(slot.code).toUpperCase(), slot]),
  );

  return (
    <g className="map-motor-area" aria-label="Area parkir motor">
      {["M01", "M02"].map((code, index) => (
        <MotorAreaCard
          center={motorAreaCenter(index)}
          code={code}
          error={error}
          key={code}
          loading={loading}
          onChange={onChangeCount}
          role={role}
          slot={slotByCode.get(code)}
          updating={updatingSlot}
        />
      ))}
    </g>
  );
}
