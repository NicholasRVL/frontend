export default function MotorParkingPanel({ slots, role, onChangeCount, updatingSlot, loading = false }) {
  return (
    <section className="motor-parking-panel" aria-labelledby="motor-parking-title">
      <div className="section-heading">
        <div>
          <h2 id="motor-parking-title">Parkir motor</h2>
          <p>Jumlah kendaraan dan kapasitas box motor langsung dari API.</p>
        </div>
      </div>
      {slots.length === 0 ? (
        <p className="motor-empty-state">
          {loading ? "Memuat data parkir motor..." : "Belum ada box motor yang dikonfigurasi di server."}
        </p>
      ) : (
        <div className="motor-slot-grid">
          {slots.map((slot) => {
            const percentage = Math.round((slot.count / slot.capacity) * 100);
            const isUpdating = updatingSlot === slot.code;

            return (
              <article className="motor-slot-card" key={slot.code}>
                <div className="motor-slot-heading">
                  <div>
                    <span className="motor-slot-label">BOX MOTOR</span>
                    <h3>{slot.code}</h3>
                  </div>
                  <strong className="motor-slot-count">{slot.label}</strong>
                </div>
                <div
                  className="motor-capacity-track"
                  role="progressbar"
                  aria-label={`Kapasitas ${slot.code}`}
                  aria-valuemin={0}
                  aria-valuemax={slot.capacity}
                  aria-valuenow={slot.count}
                >
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <p className="motor-capacity-copy">
                  {slot.capacity - slot.count} dari {slot.capacity} tempat tersedia
                </p>
                {role === "satpam" && (
                  <div className="motor-slot-actions">
                    <button
                      aria-label={`Kurangi satu motor dari ${slot.code}`}
                      className="btn btn-secondary"
                      disabled={isUpdating || slot.count === 0}
                      onClick={() => onChangeCount(slot, -1)}
                      type="button"
                    >
                      − Keluar
                    </button>
                    <button
                      aria-label={`Tambah satu motor ke ${slot.code}`}
                      className="btn btn-primary"
                      disabled={isUpdating || slot.count === slot.capacity}
                      onClick={() => onChangeCount(slot, 1)}
                      type="button"
                    >
                      + Masuk
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
