import { formatSlotCode } from "./parkingLayout";
import { PARKING_STATUS_LABELS } from "../../services/parkingService";

const STATUS_LABELS = PARKING_STATUS_LABELS;

export default function SlotDetailPanel({ slot, updatedAt, role, onClose, onChangeStatus, updatingSlotId }) {
  if (!slot) return null;
  const isUpdating = updatingSlotId === slot.rawId;
  const displayCode = slot.displayCode ?? formatSlotCode(slot.id);

  const content = (
    <aside className="map-detail-panel" aria-labelledby="slot-detail-title">
      <div className="map-detail-heading">
        <div>
          <p className="map-detail-eyebrow">DETAIL SLOT</p>
          <h3 id="slot-detail-title">{displayCode}</h3>
        </div>
        <button
          aria-label="Tutup detail slot"
          className="map-detail-close"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          type="button"
        >
          ×
        </button>
      </div>
      <dl className="map-detail-list">
        <div>
          <dt>Kode slot</dt>
          <dd>{displayCode}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd><span className={`map-status-text status-${slot.status}`}>{STATUS_LABELS[slot.status]}</span></dd>
        </div>
        {slot.locked && (
          <div>
            <dt>Informasi</dt>
            <dd>Terkunci oleh reservasi aktif</dd>
          </div>
        )}
        {slot.plate && (
          <div>
            <dt>Nomor plat</dt>
            <dd>{slot.plate}</dd>
          </div>
        )}
        {updatedAt && (
          <div>
            <dt>Data diperbarui</dt>
            <dd>{updatedAt.toLocaleTimeString("id-ID")}</dd>
          </div>
        )}
      </dl>
      {role === "satpam" && slot.status !== "unknown" && (
        <div className="map-detail-actions">
          <button
            className="map-action-occupied"
            disabled={isUpdating || slot.locked || slot.status === "occupied"}
            onClick={() => onChangeStatus(slot, "occupied")}
            type="button"
          >
            Tandai terisi
          </button>
          <button
            className="map-action-empty"
            disabled={isUpdating || slot.locked || slot.status === "available"}
            onClick={() => onChangeStatus(slot, "empty")}
            type="button"
          >
            Tandai tersedia
          </button>
          {isUpdating && <p className="map-detail-loading" role="status">Memperbarui status slot...</p>}
        </div>
      )}
    </aside>
  );

  return role === "satpam"
    ? <div className="map-detail-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>{content}</div>
    : content;
}
