import { useMemo } from "react";
import {
  PARKING_LAYOUT,
  PARKING_MAP_VIEWBOX,
  SLOT_POSITION_BY_CODE,
} from "./parkingLayout";
import ParkingLegend from "./ParkingLegend";
import SlotDetailPanel from "./SlotDetailPanel";

const STATUS_LABELS = {
  available: "Tersedia",
  reserved: "Dipesan",
  occupied: "Terisi",
  unknown: "Belum diketahui",
};

function MapSlot({ position, slot, selected, dimmed, onSelect }) {
  const status = slot?.status ?? "unknown";
  const transform = position.rotation
    ? `rotate(${position.rotation} ${position.x} ${position.y})`
    : undefined;

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(slot || { id: position.code, status: "unknown", isUnmapped: false });
    }
  }

  return (
    <g transform={transform}>
      <g
        aria-label={`${slot?.id ?? position.code}, ${STATUS_LABELS[status]}${position.referenceCode ? `, posisi ${position.referenceCode}` : ""}`}
        className={[
          "map-slot",
          `map-slot-${status}`,
          selected ? "is-selected" : "",
          dimmed && !selected ? "is-dimmed" : "",
        ].filter(Boolean).join(" ")}
        onClick={() => onSelect(slot || { id: position.code, status: "unknown", isUnmapped: false })}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
      >
        <title>{`${slot?.id ?? position.code} · ${STATUS_LABELS[status]}${position.referenceCode ? ` · posisi ${position.referenceCode}` : ""}`}</title>
        <rect
          className="map-slot-shape"
          height={position.height}
          rx="3"
          width={position.width}
          x={position.x - position.width / 2}
          y={position.y - position.height / 2}
        />
        <text className="map-slot-code" textAnchor="middle" x={position.x} y={position.y - 2}>
          {slot?.id ?? position.code}
        </text>
        <text className="map-slot-reference" textAnchor="middle" x={position.x} y={position.y + 9}>
          {position.referenceCode}
        </text>
        <text className="map-slot-status" textAnchor="middle" x={position.x} y={position.y + 20}>
          {STATUS_LABELS[status]}
        </text>
      </g>
    </g>
  );
}

function MapMotorAction({ slot, delta, x, y, disabled, onChange }) {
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

function MapMotorSlot({ slot, center, role, updating, onChange }) {
  const canChange = role === "satpam" && onChange;
  const isUpdating = updating === slot.code;

  return (
    <g className="map-motor-slot">
      <rect
        className="map-motor-slot-shape"
        height="88"
        rx="7"
        width="96"
        x={center.x - 48}
        y={center.y - 44}
      />
      <text className="map-motor-code" textAnchor="middle" x={center.x} y={center.y - 25}>
        {slot.code}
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
        {slot.count}/{slot.capacity}
      </text>
      <text className="map-motor-available" textAnchor="middle" x={center.x} y={center.y + 20}>
        {slot.capacity - slot.count} TERSEDIA
      </text>
      {canChange && (
        <>
          <MapMotorAction
            delta={-1}
            disabled={isUpdating || slot.count === 0}
            onChange={onChange}
            slot={slot}
            x={center.x - 17}
            y={center.y + 33}
          />
          <MapMotorAction
            delta={1}
            disabled={isUpdating || slot.count === slot.capacity}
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

function motorSlotCenter(slot, index) {
  const codeNumber = Number(slot.code.match(/^M(\d+)$/)?.[1]);
  const position = Number.isInteger(codeNumber) && codeNumber > 0 ? codeNumber : index + 1;

  return {
    x: position % 2 === 1 ? 200 : 1010,
    y: 205 + Math.floor((position - 1) / 2) * 82,
  };
}

export default function ParkingMap({
  slots,
  motorSlots = [],
  motorLoading = false,
  onChangeMotorCount,
  updatingMotorSlot,
  selected,
  filter,
  updatedAt,
  role,
  onSelect,
  onClose,
  onChangeStatus,
}) {
  const { slotsByCode, unplacedSlots, counts, unknownCount } = useMemo(() => {
    const byCode = new Map(slots.map((slot) => [slot.id, slot]));
    return {
      slotsByCode: byCode,
      unplacedSlots: slots.filter((slot) => !SLOT_POSITION_BY_CODE.has(slot.id)),
      counts: slots.reduce((result, slot) => {
        result[slot.status] += 1;
        return result;
      }, { available: 0, reserved: 0, occupied: 0 }),
      unknownCount: PARKING_LAYOUT.filter((position) => !byCode.has(position.code)).length,
    };
  }, [slots]);

  const selectedSlot = selected
    ? slotsByCode.get(selected.id)
      ?? (SLOT_POSITION_BY_CODE.has(selected.id)
        ? { id: selected.id, status: "unknown" }
        : null)
    : null;

  return (
    <div className={`parking-map-layout ${selectedSlot ? "has-selection" : ""}`}>
      <ParkingLegend counts={counts} unknownCount={unknownCount} />
      <div className="parking-map-scroll" tabIndex={0} aria-label="Denah parkir, geser horizontal untuk melihat seluruh area">
        <svg
          aria-label="Denah parkir Coventown"
          className="parking-map-svg"
          role="group"
          viewBox={PARKING_MAP_VIEWBOX}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern height="16" id="map-road-markings" patternUnits="userSpaceOnUse" width="48">
              <path d="M 0 8 H 26" stroke="#e9e7e3" strokeWidth="3" />
            </pattern>
          </defs>

          <rect className="map-ground" height="760" width="1200" />
          <rect className="map-building-roof" height="18" width="1200" />
          <rect className="map-building" height="92" width="1200" y="18" />
          <path className="map-building-edge" d="M 0 110 H 1200" />
          <rect className="map-building-sign" height="68" rx="5" width="500" x="350" y="30" />
          <text className="map-brand-name" textAnchor="middle" x="600" y="60">COVENTOWN</text>
          <text className="map-building-caption" textAnchor="middle" x="600" y="82">RESTAURANT</text>

          <rect className="map-site" height="568" rx="18" width="1144" x="28" y="124" />
          <rect className="map-site-edge" height="568" rx="18" width="1144" x="28" y="124" />
          <text className="map-area-label" x="56" y="153">AREA PARKIR</text>

          {motorSlots.length > 0
            ? motorSlots.map((slot, index) => (
              <MapMotorSlot
                center={motorSlotCenter(slot, index)}
                key={slot.code}
                onChange={onChangeMotorCount}
                role={role}
                slot={slot}
                updating={updatingMotorSlot}
              />
            ))
            : (
              <text className="map-motor-empty" textAnchor="middle" x="600" y="658">
                {motorLoading ? "MEMUAT DATA BOX MOTOR..." : "BOX MOTOR BELUM TERSEDIA"}
              </text>
            )}

          {PARKING_LAYOUT.map((position) => (
            <MapSlot
              dimmed={filter !== "all" && slotsByCode.get(position.code)?.status !== filter}
              key={position.code}
              onSelect={onSelect}
              position={position}
              selected={selectedSlot?.id === position.code}
              slot={slotsByCode.get(position.code)}
            />
          ))}

          <g className="map-guard-post">
            <rect height="66" rx="8" width="240" x="480" y="535" />
            <text className="map-guard-title" textAnchor="middle" x="600" y="563">POS SATPAM</text>
            <text className="map-guard-caption" textAnchor="middle" x="600" y="582">PENGAWASAN</text>
          </g>

          <rect className="map-driveway" height="48" rx="6" width="74" x="383" y="668" />
          <rect className="map-driveway" height="48" rx="6" width="74" x="743" y="668" />
          <path className="map-entry-arrow" d="M 420 682 V 660 M 411 669 L 420 660 L 429 669" />
          <path className="map-exit-arrow" d="M 780 660 V 682 M 771 673 L 780 682 L 789 673" />
          <rect className="map-road" height="44" width="1200" y="716" />
          <rect fill="url(#map-road-markings)" height="16" width="1200" y="730" />
          <rect className="map-gate-label" height="32" rx="7" width="100" x="370" y="722" />
          <text className="map-gate-text" textAnchor="middle" x="420" y="743">MASUK</text>
          <rect className="map-gate-label" height="32" rx="7" width="100" x="730" y="722" />
          <text className="map-gate-text" textAnchor="middle" x="780" y="743">KELUAR</text>
        </svg>
      </div>

      <p className="map-pan-hint">Geser denah ke samping untuk melihat seluruh area parkir.</p>

      {unplacedSlots.length > 0 && (
        <section className="unplaced-slots" aria-labelledby="unplaced-slots-title">
          <h3 id="unplaced-slots-title">Slot tanpa posisi pada denah</h3>
          <p>Kode ini ada di API tetapi belum memiliki koordinat layout.</p>
          <div>
            {unplacedSlots.map((slot) => (
              <button
                aria-pressed={selectedSlot?.id === slot.id}
                className={`unplaced-slot status-${slot.status}${filter !== "all" && slot.status !== filter ? " is-dimmed" : ""}`}
                key={slot.id}
                onClick={() => onSelect({ ...slot, isUnmapped: true })}
                type="button"
              >
                <strong>{slot.id}</strong>
                <span>{STATUS_LABELS[slot.status]}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <SlotDetailPanel
        key={selectedSlot?.id ?? "no-selection"}
        onChangeStatus={onChangeStatus}
        onClose={onClose}
        referenceCode={SLOT_POSITION_BY_CODE.get(selectedSlot?.id)?.referenceCode}
        role={role}
        slot={selectedSlot}
        updatedAt={updatedAt}
      />
    </div>
  );
}
