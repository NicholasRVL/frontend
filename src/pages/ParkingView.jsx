import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import MapFilters from "../components/parking/MapFilters";
import ParkingMap from "../components/parking/ParkingMap";
import LiveClock from "../components/LiveClock";
import { useAuth } from "../contexts/useAuth";
import { motorSlotService } from "../services/motorSlotService";
import { parkingService } from "../services/parkingService";
import { reservationService } from "../services/reservationService";
import { userService } from "../services/userService";

function today() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

const RESERVATION_STATUS_LABELS = {
  pending: "Menunggu",
  overdue: "Terlambat",
  arrived: "Tiba",
  no_show: "Tidak datang",
};

const RESERVATION_STATUS_CLASSES = {
  pending: "is-waiting",
  overdue: "is-overdue",
  arrived: "is-arrived",
  no_show: "is-no-show",
};

function initialReservation() {
  const start = new Date(Date.now() + 60_000);
  const localStart = new Date(start.getTime() - start.getTimezoneOffset() * 60_000);
  return {
    customer_name: "",
    plate: "",
    assignmentMode: "automatic",
    date: localStart.toISOString().slice(0, 10),
    time: localStart.toISOString().slice(11, 16),
  };
}

function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function AdminFormModal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <div className="modal-head">
          <div>
            <h2 id="admin-modal-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Tutup modal">
            &times;
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default function ParkingView() {
  const { token, user, role, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = role === "admin";
  const canViewReservations = isAdmin;
  const [page, setPage] = useState("overview");
  const [slots, setSlots] = useState([]);
  const [motorSlots, setMotorSlots] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [users, setUsers] = useState([]);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingReservationId, setUpdatingReservationId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pinError, setPinError] = useState("");
  const [reservationDraft, setReservationDraft] = useState(null);
  const [userDraft, setUserDraft] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [mapFilter, setMapFilter] = useState("all");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [updatingMotorSlot, setUpdatingMotorSlot] = useState(null);

  const loadSlots = useCallback(async () => {
    const result = await parkingService.slots(token);
    setSlots(result);
    setUpdatedAt(new Date());
  }, [token]);

  const loadMotorSlots = useCallback(async () => {
    setMotorSlots(await motorSlotService.slots(token));
  }, [token]);

  const loadParking = useCallback(async () => {
    await Promise.all([loadSlots(), loadMotorSlots()]);
  }, [loadMotorSlots, loadSlots]);

  const loadReservations = useCallback(
    async (filterDate = date) => {
      if (!canViewReservations) return;
      setReservations(await reservationService.list(token, filterDate));
    },
    [canViewReservations, date, token],
  );

  const refreshReservations = useCallback(async () => {
    try {
      await loadReservations();
      setError("");
    } catch (refreshError) {
      setError(refreshError.message || "Gagal memperbarui daftar reservasi.");
    }
  }, [loadReservations]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setUsers(await userService.list(token));
  }, [isAdmin, token]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const tasks = [loadParking()];
      if (page === "reservations" && canViewReservations) tasks.push(loadReservations());
      if (page === "users" && isAdmin) tasks.push(loadUsers());
      await Promise.all(tasks);
    } catch (loadError) {
      setError(loadError.message || "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [canViewReservations, isAdmin, loadParking, loadReservations, loadUsers, page]);

  useEffect(() => {
    async function loadInitialSlots() {
      try {
        await loadParking();
      } catch (loadError) {
        setError(loadError.message || "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    }
    loadInitialSlots();
  }, [loadParking]);

  useEffect(() => {
    if (page !== "reservations" || !canViewReservations) return;
    async function loadReservationPage() {
      try {
        await loadReservations();
      } catch (loadError) {
        setError(loadError.message || "Gagal memuat reservasi.");
      } finally {
        setLoading(false);
      }
    }
    loadReservationPage();
  }, [canViewReservations, loadReservations, page]);

  useEffect(() => {
    if (page !== "users" || !isAdmin) return;
    async function loadUserPage() {
      try {
        await loadUsers();
      } catch (loadError) {
        setError(loadError.message || "Gagal memuat pengguna.");
      } finally {
        setLoading(false);
      }
    }
    loadUserPage();
  }, [isAdmin, loadUsers, page]);

  const counts = useMemo(
    () =>
      slots.reduce(
        (result, slot) => {
          result[slot.status] += 1;
          return result;
        },
        { available: 0, reserved: 0, occupied: 0 },
      ),
    [slots],
  );

  async function changeStatus(slot, status) {
    setError("");
    setNotice("");
    try {
      await parkingService.updateStatus(token, slot.rawId, status === "occupied" ? "occupied" : "empty");
      await loadSlots();
      setNotice(`Status slot ${slot.id} berhasil diperbarui.`);
    } catch (updateError) {
      if (updateError.status === 409) {
        try {
          await loadSlots();
        } catch (refreshError) {
          setError(refreshError.message || updateError.message);
          return;
        }
      }
      setError(updateError.message || "Gagal memperbarui status slot.");
    }
  }

  async function changeMotorCount(slot, delta) {
    setUpdatingMotorSlot(slot.code);
    setError("");
    setNotice("");
    try {
      await motorSlotService.updateCount(token, slot.rawId, delta);
      await loadMotorSlots();
      setNotice(`Jumlah motor di ${slot.code} berhasil diperbarui.`);
    } catch (updateError) {
      setError(updateError.message || "Gagal memperbarui jumlah motor.");
    } finally {
      setUpdatingMotorSlot(null);
    }
  }

  async function saveReservation(event) {
    event.preventDefault();
    if (!reservationDraft) return;
    setSaving(true);
    setError("");
    setNotice("");
    const { id, customer_name, plate, date: arrivalDate, time } = reservationDraft;
    const payload = {
      customer_name: customer_name.trim(),
      plate: plate.trim().toUpperCase(),
      arrival_time: `${arrivalDate}T${time}:00`,
    };
    try {
      if (id) await reservationService.update(token, id, payload);
      else await reservationService.create(token, payload);
      setReservationDraft(null);
      setDate("");
      await Promise.all([loadReservations(""), loadSlots()]);
      setNotice(id ? "Reservasi berhasil diperbarui." : "Reservasi berhasil dibuat.");
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan reservasi.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmReservationAttendance(id, status) {
    if (status === "no_show" && !window.confirm("Konfirmasi kendaraan tidak datang? Reservasi tetap tersimpan sebagai riwayat dan slot dilepas.")) {
      return;
    }

    setUpdatingReservationId(id);
    setError("");
    setNotice("");
    try {
      await reservationService.confirmAttendance(token, id, status);
      setNotice(status === "arrived"
        ? "Kedatangan kendaraan berhasil dikonfirmasi."
        : "Reservasi ditandai tidak datang dan tetap tersimpan sebagai riwayat.");
      try {
        await Promise.all([loadReservations(), loadSlots()]);
      } catch (refreshError) {
        setError(`Konfirmasi berhasil, tetapi data terbaru gagal dimuat: ${refreshError.message || "kesalahan jaringan"}`);
      }
    } catch (confirmationError) {
      setError(confirmationError.message || "Gagal mengonfirmasi kedatangan.");
    } finally {
      setUpdatingReservationId(null);
    }
  }

  async function cancelReservation(id) {
    if (!window.confirm("Batalkan reservasi ini? Data akan dihapus dari daftar dan slot yang terkait dilepas.")) {
      return;
    }

    setUpdatingReservationId(id);
    setError("");
    setNotice("");
    try {
      await reservationService.remove(token, id);
      setNotice("Reservasi berhasil dibatalkan.");
      try {
        await Promise.all([loadReservations(), loadSlots()]);
      } catch (refreshError) {
        setError(`Reservasi berhasil dibatalkan, tetapi data terbaru gagal dimuat: ${refreshError.message || "kesalahan jaringan"}`);
      }
    } catch (cancelError) {
      setError(cancelError.message || "Gagal membatalkan reservasi.");
    } finally {
      setUpdatingReservationId(null);
    }
  }

  async function saveUser(event) {
    event.preventDefault();
    if (!userDraft) return;
    if ((!userDraft.id && userDraft.pin.length !== 6) || (userDraft.id && userDraft.pin && userDraft.pin.length !== 6)) {
      setPinError("PIN harus terdiri dari 6 digit.");
      return;
    }
    setPinError("");
    setSaving(true);
    setError("");
    setNotice("");
    const { id, username, pin, role: userRole } = userDraft;
    try {
      if (id) {
        const update = { username: username.trim(), role: userRole };
        if (pin) update.pin = pin;
        await userService.update(token, id, update);
      } else {
        await userService.create(token, {
          username: username.trim(),
          pin,
          role: userRole,
        });
      }
      setUserDraft(null);
      setPinError("");
      await loadUsers();
      setNotice(id ? "Akun berhasil diperbarui." : "Akun berhasil dibuat.");
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan akun.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleUser(userItem) {
    setError("");
    try {
      await userService.update(token, userItem.id, { is_active: !userItem.isActive });
      await loadUsers();
      setNotice(`Akun ${userItem.username} berhasil diperbarui.`);
    } catch (updateError) {
      setError(updateError.message || "Gagal memperbarui akun.");
    }
  }

  async function deleteUser(userItem) {
    if (!window.confirm(`Hapus akun ${userItem.username}?`)) return;
    setError("");
    try {
      await userService.remove(token, userItem.id);
      await loadUsers();
      setNotice(`Akun ${userItem.username} berhasil dihapus.`);
    } catch (deleteError) {
      setError(deleteError.message || "Gagal menghapus akun.");
    }
  }

  async function signOut() {
    try {
      await logout();
      navigate("/", { replace: true, state: { notice: "Anda telah keluar." } });
    } catch {
      navigate("/", {
        replace: true,
        state: { notice: "Sesi lokal telah dihapus, tetapi server gagal memproses logout." },
      });
    }
  }

  const navItems = [
    { id: "overview", label: "Ringkasan" },
    { id: "slots", label: "Peta Parkir" },
    ...(canViewReservations ? [{ id: "reservations", label: "Reservasi" }] : []),
    ...(isAdmin ? [{ id: "users", label: "Pengguna" }] : []),
  ];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = mobileSidebarOpen ? "hidden" : previousOverflow;

    function handleKeyDown(event) {
      if (event.key === "Escape") setMobileSidebarOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileSidebarOpen]);

  function navigateDashboard(nextPage) {
    setLoading(nextPage === "reservations" || nextPage === "users");
    setPage(nextPage);
    setError("");
    setNotice("");
    setMobileSidebarOpen(false);
  }

  return (
    <div className="app-shell">
      {mobileSidebarOpen && <button className="mobile-sidebar-overlay" type="button" aria-label="Tutup navigasi" onClick={() => setMobileSidebarOpen(false)} />}
      <aside className={`sidebar${mobileSidebarOpen ? " is-open" : ""}`}>
        <Link className="brand" to="/">
          <img className="brand-logo" src="/coventown_logo.png" alt="" />
          <span className="brand-copy">
            <strong>COVENTOWN</strong>
            <small>Parking Management</small>
          </span>
        </Link>
        <button className="sidebar-close" type="button" aria-label="Tutup sidebar" onClick={() => setMobileSidebarOpen(false)}>
          &times;
        </button>
        <nav aria-label="Navigasi dashboard">
          {navItems.map((item) => (
            <button className={page === item.id ? "active" : ""} key={item.id} onClick={() => navigateDashboard(item.id)} type="button">
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span>HAK AKSES</span>
          <strong>{isAdmin ? "Administrator" : "Satpam"}</strong>
          <p>{isAdmin ? "Manajemen reservasi dan akun." : "Operasional slot dan pembatalan reservasi."}</p>
        </div>
        <div className="sidebar-footer">
          <button className="support-link" type="button" onClick={refresh}>
            <span>Segarkan data</span>
          </button>
          <button className="sidebar-logout" type="button" onClick={signOut}>
            Keluar
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="header-left">
            <button className="hamburger-btn" type="button" aria-label="Buka navigasi" aria-expanded={mobileSidebarOpen} onClick={() => setMobileSidebarOpen(true)}>
              <span />
              <span />
              <span />
            </button>
            <div className="venue-context">
              <span>LOKASI AKTIF</span>
              <strong>Coventown Parking</strong>
            </div>
          </div>
          <LiveClock />
          <div className="top-actions">
            <div className="profile">
              <div className="avatar">{user?.username?.slice(0, 2).toUpperCase()}</div>
              <div>
                <strong>{user?.username}</strong>
                <span>{isAdmin ? "Administrator" : "Satpam"}</span>
              </div>
              <button className="btn btn-secondary" type="button" onClick={signOut}>
                Keluar
              </button>
            </div>
          </div>
        </header>

        <main>
          {error && (
            <div className="form-error api-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="dashboard-notice" role="status">
              {notice}
            </div>
          )}
          {loading && (
            <p className="loading-line" role="status">
              Memuat data dari API...
            </p>
          )}

          {page === "overview" && (
            <>
              <PageHeader
                title="Ringkasan parkir"
                subtitle={`${new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · Data langsung dari server`}
              >
                <button className="btn btn-secondary" type="button" onClick={refresh} disabled={loading}>
                  Segarkan
                </button>
              </PageHeader>
              <div className="metrics">
                <Metric label="Total slot" value={slots.length} status="total" />
                <Metric label="Tersedia" value={counts.available} status="available" />
                <Metric label="Dipesan" value={counts.reserved} status="reserved" />
                <Metric label="Terisi" value={counts.occupied} status="occupied" />
              </div>
              <section>
                <div className="section-heading">
                  <div>
                    <h2>Peta parkir langsung</h2>
                    <p>Status slot operasional dari API Coventown.</p>
                  </div>
                  <button className="text-link" type="button" onClick={() => setPage("slots")}>
                    Buka peta →
                  </button>
                </div>
                <ParkingControls filter={mapFilter} onChangeFilter={setMapFilter} />
                <ParkingMap
                  filter={mapFilter}
                  motorLoading={loading}
                  motorSlots={motorSlots}
                  onChangeMotorCount={changeMotorCount}
                  onChangeStatus={changeStatus}
                  onClose={() => setSelectedSlot(null)}
                  onSelect={setSelectedSlot}
                  role={role}
                  selected={selectedSlot}
                  slots={slots}
                  updatedAt={updatedAt}
                  updatingMotorSlot={updatingMotorSlot}
                />
              </section>
            </>
          )}

          {page === "slots" && (
            <>
              <PageHeader title="Peta parkir" subtitle={isAdmin ? "Pantau status seluruh slot parkir." : "Perbarui status slot sesuai kondisi operasional."}>
                <div className="map-page-actions">
                  <button className="btn btn-secondary" type="button" onClick={refresh} disabled={loading}>
                    Segarkan
                  </button>
                  <Link className="btn btn-secondary" to="/">
                    Denah publik
                  </Link>
                </div>
              </PageHeader>
              <ParkingControls filter={mapFilter} onChangeFilter={setMapFilter} />
              <ParkingMap
                filter={mapFilter}
                motorLoading={loading}
                motorSlots={motorSlots}
                onChangeMotorCount={changeMotorCount}
                onChangeStatus={changeStatus}
                onClose={() => setSelectedSlot(null)}
                onSelect={setSelectedSlot}
                role={role}
                selected={selectedSlot}
                slots={slots}
                updatedAt={updatedAt}
                updatingMotorSlot={updatingMotorSlot}
              />
            </>
          )}

          {page === "reservations" && canViewReservations && (
            <ReservationsPanel
              date={date}
              isAdmin={isAdmin}
              onDateChange={(nextDate) => {
                setLoading(true);
                setDate(nextDate);
              }}
              reservations={reservations}
              draft={reservationDraft}
              onDraft={setReservationDraft}
              onSave={saveReservation}
              onCancelReservation={cancelReservation}
              onConfirmAttendance={confirmReservationAttendance}
              onRefresh={refreshReservations}
              updatingReservationId={updatingReservationId}
              saving={saving}
            />
          )}

          {page === "users" && isAdmin && (
            <UsersPanel
              users={users}
              draft={userDraft}
              onDraft={(nextDraft) => {
                setUserDraft(nextDraft);
                if (!nextDraft) setPinError("");
              }}
              onSave={saveUser}
              onToggle={toggleUser}
              onDelete={deleteUser}
              saving={saving}
              pinError={pinError}
              setPinError={setPinError}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function Metric({ label, value, status }) {
  return (
    <div className="metric">
      <div className={`metric-icon metric-${status}`} aria-hidden="true" />
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function ParkingControls({ filter, onChangeFilter }) {
  return (
    <div className="parking-map-toolbar">
      <MapFilters value={filter} onChange={onChangeFilter} />
    </div>
  );
}

function ReservationsPanel({ date, isAdmin, onDateChange, reservations, draft, onDraft, onSave, onCancelReservation, onConfirmAttendance, onRefresh, updatingReservationId, saving }) {
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(Date.now());
      onRefresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [onRefresh]);

  const sortedReservations = [...reservations].sort((first, second) => {
    const firstTime = new Date(first.arrivalTime).getTime();
    const secondTime = new Date(second.arrivalTime).getTime();
    const firstIsUpcoming = firstTime >= currentTime;
    const secondIsUpcoming = secondTime >= currentTime;

    if (firstIsUpcoming !== secondIsUpcoming) return firstIsUpcoming ? -1 : 1;
    return firstIsUpcoming ? firstTime - secondTime : secondTime - firstTime;
  });
  const todayDate = today();

  function edit(item) {
    onDraft({
      id: item.id,
      customer_name: item.customerName,
      plate: item.plate,
      assignmentMode: "automatic",
      date: item.arrivalTime.slice(0, 10),
      time: item.arrivalTime.slice(11, 16),
    });
  }

  return (
    <>
      <PageHeader title="Reservasi" subtitle={isAdmin ? "Kelola reservasi dan waktu kedatangan." : "Satpam dapat membatalkan reservasi yang tidak jadi."}>
        {isAdmin && (
          <button className="btn btn-primary" type="button" onClick={() => onDraft(initialReservation())}>
            + Tambah Reservasi
          </button>
        )}
      </PageHeader>
      <div className="table-card">
        <div className="table-tools">
          <strong>Daftar reservasi</strong>
          <label className="compact-field">
            Filter tanggal
            <input type="date" value={date} onChange={(event) => onDateChange(event.target.value)} />
          </label>
        </div>
        <div className="table-scroll">
          <table className="reservation-table">
            <thead>
              <tr>
                <th>Pelanggan</th>
                <th>Plat</th>
                <th>Jenis kendaraan</th>
                <th>Waktu datang</th>
                <th>Slot</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sortedReservations.map((item) => {
                const arrivalDate = new Date(item.arrivalTime);
                const dateKey = `${arrivalDate.getFullYear()}-${String(arrivalDate.getMonth() + 1).padStart(2, "0")}-${String(arrivalDate.getDate()).padStart(2, "0")}`;
                const isToday = dateKey === todayDate;
                const isUpdating = updatingReservationId === item.id;
                const statusLabel = item.supportsAttendanceConfirmation ? RESERVATION_STATUS_LABELS[item.arrivalStatus] : item.isOverdue ? "Terlambat (API lama)" : "Menunggu";
                const dateLabel = arrivalDate.toLocaleDateString("id-ID", { dateStyle: "medium" });
                const timeLabel = arrivalDate.toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                });

                return (
                  <tr key={item.id}>
                    <td>{item.customerName}</td>
                    <td>
                      <span className="plate">{item.plate}</span>
                    </td>
                    <td>{item.vehicleType === "motorcycle" ? "Motor" : "Mobil"}</td>
                    <td>
                      <span className={`reservation-date${isToday ? " reservation-date-today" : ""}`}>
                        {dateLabel}
                        {isToday && <span className="reservation-today-badge">Hari ini</span>}
                      </span>
                      <small>{timeLabel}</small>
                    </td>
                    <td>
                      <span className={`reservation-slot${item.hasParking ? " is-assigned" : item.slotCode ? " is-released" : " is-pending"}`}>
                        {item.slotCode ? `${item.slotCode}${item.hasParking ? "" : " · dilepas"}` : item.hasParking ? "Ditentukan API" : "Menunggu"}
                      </span>
                    </td>
                    <td>
                      <span className={`reservation-status ${RESERVATION_STATUS_CLASSES[item.arrivalStatus]}`}>{statusLabel}</span>
                    </td>
                    <td className="row-actions">
                      {isAdmin && item.arrivalStatus === "pending" && (
                        <>
                          <button className="btn btn-secondary" disabled={isUpdating} type="button" onClick={() => edit(item)}>
                            Ubah
                          </button>
                          <button
                            aria-label="Tiba, tersedia setelah reservasi terlambat"
                            className="btn btn-arrival"
                            disabled
                            title="API hanya menerima konfirmasi kedatangan setelah reservasi berstatus terlambat."
                            type="button"
                          >
                            Tiba
                          </button>
                          <button className="btn btn-danger" disabled={isUpdating} type="button" onClick={() => onCancelReservation(item.id)}>
                            Batal
                          </button>
                        </>
                      )}
                      {isAdmin && item.arrivalStatus === "overdue" && (
                        <>
                          {item.supportsAttendanceConfirmation ? (
                            <>
                              <button className="btn btn-secondary" disabled={isUpdating} type="button" onClick={() => edit(item)}>
                                Ubah
                              </button>
                              <button className="btn btn-arrival" disabled={isUpdating} type="button" onClick={() => onConfirmAttendance(item.id, "arrived")}>
                                Tiba
                              </button>
                              <button className="btn btn-danger" disabled={isUpdating} type="button" onClick={() => onConfirmAttendance(item.id, "no_show")}>
                                Tidak datang
                              </button>
                            </>
                          ) : (
                            <span className="reservation-action-unavailable">API belum mendukung konfirmasi kedatangan</span>
                          )}
                          <button className="btn btn-danger" disabled={isUpdating} type="button" onClick={() => onCancelReservation(item.id)}>
                            Batal
                          </button>
                        </>
                      )}
                      {isAdmin && !["pending", "overdue"].includes(item.arrivalStatus) && (
                        <span className="reservation-action-complete" aria-label="Konfirmasi selesai">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {reservations.length === 0 && (
                <tr>
                  <td colSpan="7">Tidak ada reservasi.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {draft && (
        <AdminFormModal
          title={draft.id ? "Ubah Reservasi" : "Tambah Reservasi"}
          subtitle={draft.id
            ? "Perbarui data reservasi; API saat ini hanya mendukung mobil."
            : "Reservasi melalui API saat ini hanya mendukung mobil; slot ditentukan otomatis."}
          onClose={() => onDraft(null)}
        >
          <form className="form-grid" onSubmit={onSave}>
            <label className="span-2">
              Nama pelanggan
              <input required maxLength="100" value={draft.customer_name} onChange={(event) => onDraft({ ...draft, customer_name: event.target.value })} />
            </label>
            <label>
              Plat kendaraan
              <input required maxLength="20" value={draft.plate} onChange={(event) => onDraft({ ...draft, plate: event.target.value.toUpperCase() })} />
            </label>
            <label>
              Tanggal datang
              <input type="date" required value={draft.date} onChange={(event) => onDraft({ ...draft, date: event.target.value })} />
            </label>
            <label>
              Waktu datang
              <input
                type="text"
                required
                maxLength="5"
                pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                placeholder="HH:mm"
                value={draft.time}
                onChange={(event) => onDraft({ ...draft, time: event.target.value })}
              />
            </label>
            <fieldset className="assignment-mode span-2">
              <legend>Penentuan slot</legend>
              <div role="group" aria-label="Mode penentuan slot">
                <button
                  aria-pressed={(draft.assignmentMode ?? "automatic") === "automatic"}
                  className={`assignment-mode-button${(draft.assignmentMode ?? "automatic") === "automatic" ? " is-active" : ""}`}
                  onClick={() => onDraft({ ...draft, assignmentMode: "automatic" })}
                  type="button"
                >
                  Otomatis
                </button>
                <button aria-pressed="false" className="assignment-mode-button" disabled title="Backend API hanya mendukung penentuan slot otomatis." type="button">
                  Manual
                </button>
              </div>
              <small>Slot dipilih otomatis oleh backend saat reservasi masuk jendela penugasan.</small>
            </fieldset>
            <div className="modal-actions span-2">
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => onDraft(null)}>
                Batal
              </button>
            </div>
          </form>
        </AdminFormModal>
      )}
    </>
  );
}

function UsersPanel({ users, draft, onDraft, onSave, onToggle, onDelete, saving, pinError, setPinError }) {
  return (
    <>
      <PageHeader title="Pengguna" subtitle="Kelola akun admin dan satpam.">
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => {
            setPinError("");
            onDraft({ username: "", pin: "", role: "satpam" });
          }}
        >
          + Tambah Pengguna
        </button>
      </PageHeader>
      <div className="table-card table-scroll">
        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Role</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {users.map((userItem) => (
              <tr key={userItem.id}>
                <td>{userItem.username}</td>
                <td>{userItem.role}</td>
                <td>{userItem.isActive ? "Aktif" : "Nonaktif"}</td>
                <td className="row-actions">
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() => {
                      setPinError("");
                      onDraft({ id: userItem.id, username: userItem.username, pin: "", role: userItem.role });
                    }}
                  >
                    Ubah
                  </button>
                  <button className="btn btn-secondary" type="button" onClick={() => onToggle(userItem)}>
                    {userItem.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                  <button className="btn btn-danger" type="button" onClick={() => onDelete(userItem)}>
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan="4">Belum ada pengguna.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {draft && (
        <AdminFormModal
          title={draft.id ? "Ubah Pengguna" : "Tambah Pengguna"}
          subtitle={draft.id ? "Perbarui akun pengguna yang dipilih." : "Tambahkan akun pengguna baru."}
          onClose={() => onDraft(null)}
        >
          <form className="form-grid" onSubmit={onSave} noValidate>
            <label>
              Username
              <input required minLength="3" maxLength="20" value={draft.username} onChange={(event) => onDraft({ ...draft, username: event.target.value })} />
            </label>
            <label>
              Role
              <select value={draft.role} onChange={(event) => onDraft({ ...draft, role: event.target.value })}>
                <option value="admin">Admin</option>
                <option value="satpam">Satpam</option>
              </select>
            </label>
            <label className="span-2">
              PIN {draft.id ? "(kosongkan jika tidak diubah)" : "(6 digit)"}
              <input
                required={!draft.id}
                inputMode="numeric"
                maxLength="6"
                pattern="[0-9]{6}"
                value={draft.pin}
                aria-invalid={Boolean(pinError)}
                aria-describedby={pinError ? "pin-error" : undefined}
                onChange={(event) => {
                  const pin = event.target.value.replace(/\D/g, "").slice(0, 6);
                  onDraft({ ...draft, pin });
                  setPinError(draft.id || pin.length === 6 ? "" : "PIN harus terdiri dari 6 digit.");
                }}
              />
              {pinError && (
                <span id="pin-error" className="pin-error" role="alert">
                  {pinError}
                </span>
              )}
            </label>
            <div className="modal-actions span-2">
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => onDraft(null)}>
                Batal
              </button>
            </div>
          </form>
        </AdminFormModal>
      )}
    </>
  );
}
