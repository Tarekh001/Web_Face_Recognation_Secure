import { useState, useEffect, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import API_BASE from '../config/api';
import {
  Building2,
  Pencil,
  Trash2,
  X,
  Plus,
  Search,
  MapPin,
  Navigation,
  Loader2,
  RotateCcw,
  Users,
  Hospital,
  GraduationCap,
  HeartPulse,
  Compass,
} from 'lucide-react';
import {
  useModalEscape,
  ErrorBanner,
  TableLoadingRow,
  TableErrorRow,
  TablePaginationBar,
  notifyAlert,
  confirmAction,
} from '../components/UiFeedback';

// Fix Leaflet default marker icon (Vite bundler)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Pusat Pemerintahan Kabupaten Tangerang (Tigaraksa)
const DEFAULT_CENTER = [-6.2655, 106.4806];

const KATEGORI_META = {
  OPD_INDUK: {
    label: 'OPD Induk',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-300',
    icon: Building2,
  },
  RSUD: {
    label: 'RSUD',
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-300',
    icon: Hospital,
  },
  PUSKESMAS: {
    label: 'Puskesmas',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    icon: HeartPulse,
  },
  SEKOLAH: {
    label: 'Sekolah',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: GraduationCap,
  },
};

const EMPTY_FORM = {
  id: null,
  kode_opd: '',
  nama_opd: '',
  kategori_unit: 'OPD_INDUK',
  parent_opd_id: '',
  alamat_opd: '',
  latitude: '',
  longitude: '',
  radius_meter: 100,
  max_devices: 2,
};

const OpdMapController = ({ hasCoords, position, radius, onMapClick }) => {
  const map = useMap();

  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
      map.flyTo([e.latlng.lat, e.latlng.lng], Math.max(map.getZoom(), 16));
    },
  });

  useEffect(() => {
    if (hasCoords) {
      map.flyTo(position, 16, { duration: 0.6 });
    } else {
      map.setView(DEFAULT_CENTER, 12);
    }
  }, [hasCoords, position, map]);

  if (!hasCoords) return null;

  return (
    <>
      <Marker
        position={position}
        draggable
        eventHandlers={{
          dragend(e) {
            const { lat, lng } = e.target.getLatLng();
            onMapClick(lat, lng);
          },
        }}
      />
      {radius > 0 && (
        <Circle
          center={position}
          radius={radius}
          pathOptions={{ color: '#1D4ED8', fillColor: '#1D4ED8', fillOpacity: 0.12, weight: 2 }}
        />
      )}
    </>
  );
};

const OpdPage = () => {
  const [opds, setOpds] = useState([]);
  const [isFetching, setIsFetching] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Unified Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Filter & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('ALL');
  const [coordFilter, setCoordFilter] = useState('ALL'); // ALL | SET | UNSET
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setIsEditing(false);
    setForm(EMPTY_FORM);
  }, []);

  useModalEscape(modalOpen, closeModal);

  const fetchData = useCallback(async () => {
    setIsFetching(true);
    setErrorMsg('');
    const token = localStorage.getItem('access_token');
    try {
      const res = await axios.get(`${API_BASE}/opd`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOpds(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Gagal mengambil data OPD', err);
      setErrorMsg(
        err.response?.data?.error || 'Tidak dapat memuat daftar instansi OPD dari server.'
      );
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const categoryCounts = useMemo(() => {
    const counts = { ALL: opds.length, OPD_INDUK: 0, RSUD: 0, PUSKESMAS: 0, SEKOLAH: 0 };
    let withCoords = 0;
    for (const o of opds) {
      const kat = o.kategori_unit || 'OPD_INDUK';
      if (counts[kat] !== undefined) counts[kat] += 1;
      if (o.latitude != null && o.longitude != null) withCoords += 1;
    }
    return { ...counts, withCoords };
  }, [opds]);

  const indukOptions = useMemo(
    () => opds.filter((o) => (o.kategori_unit || 'OPD_INDUK') === 'OPD_INDUK'),
    [opds]
  );

  const filteredOpds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opds.filter((o) => {
      const kat = o.kategori_unit || 'OPD_INDUK';
      if (kategoriFilter !== 'ALL' && kat !== kategoriFilter) return false;
      const hasCoords = o.latitude != null && o.longitude != null;
      if (coordFilter === 'SET' && !hasCoords) return false;
      if (coordFilter === 'UNSET' && hasCoords) return false;
      if (!q) return true;
      const nama = (o.nama_opd || o.nama || '').toLowerCase();
      const kode = (o.kode_opd || o.kode || '').toLowerCase();
      const alamat = (o.alamat_opd || '').toLowerCase();
      const parent = (o.parent_opd_nama || '').toLowerCase();
      return nama.includes(q) || kode.includes(q) || alamat.includes(q) || parent.includes(q);
    });
  }, [opds, searchQuery, kategoriFilter, coordFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOpds.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOpds = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredOpds.slice(start, start + itemsPerPage);
  }, [filteredOpds, safePage, itemsPerPage]);

  const openCreateModal = () => {
    setIsEditing(false);
    setForm({
      ...EMPTY_FORM,
      kategori_unit: kategoriFilter !== 'ALL' ? kategoriFilter : 'OPD_INDUK',
    });
    setModalOpen(true);
  };

  const openEditModal = (o) => {
    setIsEditing(true);
    setForm({
      id: o.id,
      kode_opd: o.kode_opd || o.kode || '',
      nama_opd: o.nama_opd || o.nama || '',
      kategori_unit: o.kategori_unit || 'OPD_INDUK',
      parent_opd_id: o.parent_opd_id ? String(o.parent_opd_id) : '',
      alamat_opd: o.alamat_opd || '',
      latitude: o.latitude != null ? String(o.latitude) : '',
      longitude: o.longitude != null ? String(o.longitude) : '',
      radius_meter: o.radius_meter || 100,
      max_devices: o.max_devices || 2,
    });
    setModalOpen(true);
  };

  const handleMapClick = (lat, lng) => {
    setForm((prev) => ({
      ...prev,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    }));
  };

  const handleGeocode = async () => {
    const q = (form.alamat_opd || form.nama_opd || '').trim();
    if (!q) {
      return notifyAlert({
        icon: 'warning',
        title: 'Masukkan Alamat atau Nama Unit',
        text: 'Isi alamat kantor terlebih dahulu untuk mencari koordinat pada peta.',
      });
    }
    setIsGeocoding(true);
    try {
      const res = await axios.get(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          `${q}, Kabupaten Tangerang`
        )}&limit=1`
      );
      if (res.data && res.data.length > 0) {
        const { lat, lon } = res.data[0];
        setForm((prev) => ({
          ...prev,
          latitude: parseFloat(lat).toFixed(6),
          longitude: parseFloat(lon).toFixed(6),
        }));
      } else {
        notifyAlert({
          icon: 'info',
          title: 'Lokasi Tidak Ditemukan',
          text: 'Alamat tidak ditemukan secara otomatis. Silakan klik titik lokasi secara langsung pada peta.',
        });
      }
    } catch (err) {
      notifyAlert({ icon: 'error', title: 'Gagal Mencari Alamat', text: err.message });
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const hasLat = String(form.latitude).trim() !== '';
    const hasLng = String(form.longitude).trim() !== '';
    if (hasLat !== hasLng) {
      return notifyAlert({
        icon: 'warning',
        title: 'Koordinat Belum Lengkap',
        text: 'Latitude dan Longitude harus diisi berpasangan atau dikosongkan keduanya.',
      });
    }

    setIsSaving(true);
    const token = localStorage.getItem('access_token');
    const payload = {
      kode_opd: form.kode_opd.trim(),
      nama_opd: form.nama_opd.trim(),
      kategori_unit: form.kategori_unit,
      parent_opd_id: form.parent_opd_id ? Number(form.parent_opd_id) : null,
      alamat_opd: form.alamat_opd.trim() || null,
      latitude: hasLat ? Number(form.latitude) : null,
      longitude: hasLng ? Number(form.longitude) : null,
      radius_meter: Number(form.radius_meter) || 100,
      max_devices: Math.max(1, Math.min(50, Number(form.max_devices) || 2)),
    };

    try {
      if (isEditing && form.id) {
        await axios.put(`${API_BASE}/opd/${form.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        notifyAlert({
          icon: 'success',
          title: 'Tersimpan',
          text: 'Perubahan data unit OPD dan lokasi berhasil disimpan.',
          timer: 1600,
        });
      } else {
        await axios.post(`${API_BASE}/opd`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        notifyAlert({
          icon: 'success',
          title: 'Berhasil',
          text: 'Unit instansi OPD baru berhasil ditambahkan.',
          timer: 1600,
        });
      }
      closeModal();
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: isEditing ? 'Gagal Memperbarui OPD' : 'Gagal Menambahkan OPD',
        text: err.response?.data?.error || 'Terjadi kesalahan saat menyimpan data OPD.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id, nama) => {
    const ok = await confirmAction({
      title: 'Hapus Unit OPD?',
      text: `Unit "${nama}" akan dihapus secara permanen dari master OPD.`,
      confirmText: 'Ya, Hapus',
    });
    if (!ok) return;
    const token = localStorage.getItem('access_token');
    try {
      await axios.delete(`${API_BASE}/opd/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      notifyAlert({
        icon: 'success',
        title: 'Terhapus',
        text: `Unit "${nama}" telah dihapus.`,
        timer: 1500,
      });
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Menghapus OPD',
        text:
          err.response?.data?.error ||
          'Pastikan tidak ada pegawai SPOT, user, atau perangkat yang masih terikat pada unit ini.',
      });
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setKategoriFilter('ALL');
    setCoordFilter('ALL');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() || kategoriFilter !== 'ALL' || coordFilter !== 'ALL'
  );

  const modalHasCoords =
    String(form.latitude).trim() !== '' &&
    String(form.longitude).trim() !== '' &&
    !Number.isNaN(Number(form.latitude)) &&
    !Number.isNaN(Number(form.longitude));
  const modalMapPos = modalHasCoords
    ? [Number(form.latitude), Number(form.longitude)]
    : DEFAULT_CENTER;

  const renderKategoriBadge = (katKey) => {
    const meta = KATEGORI_META[katKey] || KATEGORI_META.OPD_INDUK;
    const IconComp = meta.icon;
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${meta.badgeClass}`}
      >
        <IconComp size={11} aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
    );
  };

  return (
    <div className="w-full space-y-5">
      {/* Header Standar Konfigurasi */}
      <div className="surface-card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
            <Building2 size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight tabular-nums">
              Master Data OPD dan Unit Kerja ({opds.length.toLocaleString('id-ID')})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Kelola OPD Induk, RSUD, Puskesmas, Sekolah, serta titik koordinat kantor (
              <span className="font-semibold text-slate-800 tabular-nums">
                {categoryCounts.withCoords} dari {opds.length}
              </span>{' '}
              unit terpetakan)
            </p>
          </div>
        </div>
        <button type="button" onClick={openCreateModal} className="gov-btn-primary shrink-0">
          <Plus size={16} aria-hidden="true" />
          <span>Tambah Unit OPD</span>
        </button>
      </div>

      {/* Ringkasan & Filter Cepat Per Kategori */}
      {/* <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {[
          { key: 'ALL', label: 'Semua Unit', count: categoryCounts.ALL, icon: Compass },
          { key: 'OPD_INDUK', label: 'OPD Induk', count: categoryCounts.OPD_INDUK, icon: Building2 },
          { key: 'RSUD', label: 'RSUD', count: categoryCounts.RSUD, icon: Hospital },
          { key: 'PUSKESMAS', label: 'Puskesmas', count: categoryCounts.PUSKESMAS, icon: HeartPulse },
          { key: 'SEKOLAH', label: 'Sekolah', count: categoryCounts.SEKOLAH, icon: GraduationCap },
        ].map((item) => {
          const active = kategoriFilter === item.key;
          const IconComp = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setKategoriFilter(item.key);
                setCurrentPage(1);
              }}
              className={`text-left surface-card p-4 min-h-[44px] transition-all border ${
                active
                  ? 'border-blue-700 ring-2 ring-blue-700/15 bg-blue-50/40'
                  : 'hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  {item.label}
                </span>
                <IconComp
                  size={15}
                  className={active ? 'text-blue-700' : 'text-slate-600'}
                  aria-hidden="true"
                />
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                {item.count.toLocaleString('id-ID')}
              </p>
            </button>
          );
        })}
      </div> */}

      {/* Tabel & Kartu Responsif Master OPD */}
      <div className="surface-card overflow-hidden">
        <div className="gov-table-toolbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 w-full items-end">
            <div className="sm:col-span-2 lg:col-span-5">
              <label htmlFor="opd-search-input" className="block text-xs font-bold text-slate-800 mb-1">
                Cari Unit Kerja
              </label>
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={16}
                  aria-hidden="true"
                />
                <input
                  id="opd-search-input"
                  type="text"
                  placeholder="Cari kode, nama OPD, sekolah, atau alamat..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="gov-input pl-9"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="opd-kategori-select" className="block text-xs font-bold text-slate-800 mb-1">
                Kategori Unit
              </label>
              <select
                id="opd-kategori-select"
                value={kategoriFilter}
                onChange={(e) => {
                  setKategoriFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="gov-select"
              >
                <option value="ALL">Semua Kategori</option>
                <option value="OPD_INDUK">OPD Induk</option>
                <option value="RSUD">RSUD</option>
                <option value="PUSKESMAS">UPTD Puskesmas</option>
                <option value="SEKOLAH">Sekolah (SKB / TK / SD / SMP)</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="opd-coord-select" className="block text-xs font-bold text-slate-800 mb-1">
                Status Koordinat
              </label>
              <select
                id="opd-coord-select"
                value={coordFilter}
                onChange={(e) => {
                  setCoordFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="gov-select"
              >
                <option value="ALL">Semua Status</option>
                <option value="SET">Sudah Ada Koordinat</option>
                <option value="UNSET">Belum Ada Koordinat</option>
              </select>
            </div>

            <div className="lg:col-span-2 flex items-center justify-between lg:justify-end gap-2">
              {hasActiveFilters ? (
                <button type="button" onClick={handleResetFilters} className="gov-btn-secondary w-full lg:w-auto text-xs">
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="text-xs font-semibold text-slate-700 tabular-nums py-2.5">
                  Total <b className="text-slate-900">{filteredOpds.length}</b> unit
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabel Desktop (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="gov-table">
            <thead>
              <tr>
                <th scope="col" className="w-14 text-center">No</th>
                <th scope="col">Kode dan Kategori</th>
                <th scope="col">Nama Resmi Instansi</th>
                <th scope="col" className="text-center">Pegawai SPOT</th>
                <th scope="col">Koordinat Kantor</th>
                <th scope="col" className="w-32 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isFetching ? (
                <TableLoadingRow colSpan={6} label="Memuat daftar instansi OPD..." />
              ) : errorMsg ? (
                <TableErrorRow colSpan={6} message={errorMsg} onRetry={fetchData} />
              ) : paginatedOpds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 px-4 text-center">
                    <p className="text-sm font-bold text-slate-900">
                      {hasActiveFilters ? 'Unit OPD Tidak Ditemukan' : 'Belum Ada Data Instansi OPD'}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {hasActiveFilters
                        ? 'Tidak ada unit yang cocok dengan kata kunci atau filter kategori yang dipilih.'
                        : 'Klik tombol "Tambah Unit OPD" di bagian atas untuk mendaftarkan unit baru.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedOpds.map((o, i) => {
                  const nama = o.nama_opd || o.nama;
                  const kode = o.kode_opd || o.kode;
                  const hasCoords = o.latitude != null && o.longitude != null;
                  return (
                    <tr key={o.id}>
                      <td className="text-center text-xs font-mono text-slate-600 tabular-nums">
                        {(safePage - 1) * itemsPerPage + i + 1}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {/* {renderKategoriBadge(o.kategori_unit)} */}
                          <span className="inline-block font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-300 tabular-nums">
                            {kode}
                          </span>
                        </div>
                      </td>
                      <td>
                        <p className="font-bold text-slate-900 leading-snug">{nama}</p>
                        {o.parent_opd_nama && (
                          <p className="text-xs text-slate-600 mt-0.5">
                            Pembina: {o.parent_opd_nama}
                          </p>
                        )}
                        {o.alamat_opd && (
                          <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1">
                            <MapPin size={11} className="shrink-0 text-slate-500" aria-hidden="true" />
                            <span>{o.alamat_opd}</span>
                          </p>
                        )}
                      </td>
                      <td className="text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 tabular-nums">
                          <Users size={12} className="text-blue-700" aria-hidden="true" />
                          <span>{(o.jumlah_pegawai_spot ?? 0).toLocaleString('id-ID')}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        {hasCoords ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-300 tabular-nums">
                              <MapPin size={11} aria-hidden="true" />
                              <span>
                                {Number(o.latitude).toFixed(5)}, {Number(o.longitude).toFixed(5)}
                              </span>
                            </span>
                            <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                              Radius {o.radius_meter ?? 100} m
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                            Belum Diatur
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <div className="flex justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(o)}
                            aria-label={`Ubah instansi dan koordinat ${nama}`}
                            title="Ubah OPD dan Koordinat"
                            className="gov-icon-btn text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200"
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(o.id, nama)}
                            aria-label={`Hapus instansi ${nama}`}
                            title="Hapus OPD"
                            className="gov-icon-btn text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200"
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Kartu Mobile (< md) */}
        <div className="md:hidden divide-y divide-slate-200">
          {isFetching ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 gap-2 text-slate-700" role="status">
              <Loader2 size={22} className="animate-spin text-blue-700" aria-hidden="true" />
              <span className="text-xs font-semibold">Memuat daftar instansi OPD...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-4">
              <ErrorBanner message={errorMsg} onRetry={fetchData} />
            </div>
          ) : paginatedOpds.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-bold text-slate-900">
                {hasActiveFilters ? 'Unit OPD Tidak Ditemukan' : 'Belum Ada Data Instansi OPD'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {hasActiveFilters
                  ? 'Sesuaikan kata kunci atau filter kategori untuk melihat hasil.'
                  : 'Klik "Tambah Unit OPD" untuk mendaftarkan unit baru.'}
              </p>
            </div>
          ) : (
            paginatedOpds.map((o) => {
              const nama = o.nama_opd || o.nama;
              const kode = o.kode_opd || o.kode;
              const hasCoords = o.latitude != null && o.longitude != null;
              return (
                <article key={o.id} className="p-4 space-y-2.5 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {renderKategoriBadge(o.kategori_unit)}
                    <span className="font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-300 tabular-nums">
                      {kode}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{nama}</h3>
                    {o.parent_opd_nama && (
                      <p className="text-xs text-slate-600 mt-0.5">Pembina: {o.parent_opd_nama}</p>
                    )}
                    {o.alamat_opd && (
                      <p className="text-xs text-slate-600 mt-1">{o.alamat_opd}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-800 border border-slate-300 font-bold tabular-nums">
                      <Users size={12} className="text-blue-700" aria-hidden="true" />
                      {(o.jumlah_pegawai_spot ?? 0).toLocaleString('id-ID')} Pegawai SPOT
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold border ${hasCoords
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300 font-mono tabular-nums'
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                    >
                      <MapPin size={11} aria-hidden="true" />
                      {hasCoords
                        ? `${Number(o.latitude).toFixed(4)}, ${Number(o.longitude).toFixed(4)}`
                        : 'Koordinat Belum Diatur'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEditModal(o)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-300"
                    >
                      <Pencil size={14} aria-hidden="true" />
                      <span>Ubah dan Lokasi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(o.id, nama)}
                      aria-label={`Hapus instansi ${nama}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-300"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <TablePaginationBar
          currentPage={safePage}
          totalItems={filteredOpds.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(val) => {
            setItemsPerPage(val);
            setCurrentPage(1);
          }}
          unitLabel="unit kerja"
        />
      </div>

      {/* Modal Tambah / Ubah OPD + Pemilih Koordinat Peta */}
      {modalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 flex items-start justify-center z-[9999] overflow-y-auto py-6 px-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-opd-form-title"
            className="surface-modal w-full max-w-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 bg-[#0B1120] text-white flex justify-between items-center">
              <h3 id="modal-opd-form-title" className="text-base font-extrabold">
                {isEditing ? 'Ubah Unit OPD dan Koordinat Kantor' : 'Tambah Unit Instansi OPD Baru'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup dialog formulir OPD"
                className="gov-icon-btn text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="opd-kode-input" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Kode Unit OPD <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="opd-kode-input"
                    type="text"
                    placeholder="Contoh: 031700000000000"
                    required
                    value={form.kode_opd}
                    onChange={(e) => setForm({ ...form, kode_opd: e.target.value })}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="opd-kategori-input" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Kategori Unit <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="opd-kategori-input"
                    value={form.kategori_unit}
                    onChange={(e) => setForm({ ...form, kategori_unit: e.target.value })}
                    className="gov-select"
                  >
                    <option value="OPD_INDUK">OPD Induk</option>
                    <option value="RSUD">RSUD</option>
                    <option value="PUSKESMAS">UPTD Puskesmas</option>
                    <option value="SEKOLAH">Sekolah (SKB / TK / SD / SMP)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="opd-nama-input" className="text-xs font-bold text-slate-800 mb-1.5 block">
                  Nama Resmi Instansi <span className="text-red-700">*</span>
                </label>
                <input
                  id="opd-nama-input"
                  type="text"
                  placeholder="Contoh: Dinas Komunikasi dan Informatika"
                  required
                  value={form.nama_opd}
                  onChange={(e) => setForm({ ...form, nama_opd: e.target.value })}
                  className="gov-input"
                />
              </div>

              {form.kategori_unit !== 'OPD_INDUK' && (
                <div>
                  <label htmlFor="opd-parent-input" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    OPD Induk Pembina
                  </label>
                  <select
                    id="opd-parent-input"
                    value={form.parent_opd_id}
                    onChange={(e) => setForm({ ...form, parent_opd_id: e.target.value })}
                    className="gov-select"
                  >
                    <option value="">Tidak Ditentukan</option>
                    {indukOptions
                      .filter((ind) => ind.id !== form.id)
                      .map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.nama_opd || ind.nama}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Pemilih Lokasi & Koordinat Kantor */}
              <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin size={15} className="text-blue-700" aria-hidden="true" />
                    <span>Lokasi dan Koordinat Kantor (Opsional)</span>
                  </p>
                  {modalHasCoords && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, latitude: '', longitude: '' }))}
                      className="min-h-[44px] px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-400 rounded-lg"
                    >
                      Kosongkan Koordinat
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="opd-alamat-input" className="sr-only">
                      Alamat Kantor OPD
                    </label>
                    <input
                      id="opd-alamat-input"
                      type="text"
                      value={form.alamat_opd}
                      onChange={(e) => setForm({ ...form, alamat_opd: e.target.value })}
                      placeholder="Masukkan alamat kantor atau nama tempat untuk dicari di peta..."
                      className="gov-input"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGeocode}
                    disabled={isGeocoding}
                    className="gov-btn-secondary text-xs shrink-0"
                  >
                    {isGeocoding ? (
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Navigation size={15} aria-hidden="true" />
                    )}
                    <span>Cari di Peta</span>
                  </button>
                </div>

                <div
                  className="rounded-lg overflow-hidden border border-slate-400 relative z-0 w-full"
                  style={{ height: 210 }}
                >
                  <MapContainer
                    center={modalMapPos}
                    zoom={modalHasCoords ? 16 : 12}
                    scrollWheelZoom
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <OpdMapController
                      hasCoords={modalHasCoords}
                      position={modalMapPos}
                      radius={Number(form.radius_meter) || 100}
                      onMapClick={handleMapClick}
                    />
                  </MapContainer>
                </div>
                <p className="text-[11px] text-slate-600">
                  Klik titik lokasi langsung pada peta untuk menempatkan pin koordinat, atau biarkan
                  kosong jika belum tersedia.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="opd-lat-input" className="block text-xs font-bold text-slate-800 mb-1">
                      Latitude
                    </label>
                    <input
                      id="opd-lat-input"
                      type="number"
                      step="any"
                      placeholder="Kosong"
                      value={form.latitude}
                      onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="opd-lng-input" className="block text-xs font-bold text-slate-800 mb-1">
                      Longitude
                    </label>
                    <input
                      id="opd-lng-input"
                      type="number"
                      step="any"
                      placeholder="Kosong"
                      value={form.longitude}
                      onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="opd-radius-input" className="block text-xs font-bold text-slate-800 mb-1">
                      Radius (meter)
                    </label>
                    <input
                      id="opd-radius-input"
                      type="number"
                      min={10}
                      max={50000}
                      value={form.radius_meter}
                      onChange={(e) => setForm({ ...form, radius_meter: e.target.value })}
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>
                <div className="mt-3 max-w-[220px]">
                  <label htmlFor="opd-max-devices-input" className="block text-xs font-bold text-slate-800 mb-1">
                    Kuota Perangkat Kiosk
                  </label>
                  <input
                    id="opd-max-devices-input"
                    type="number"
                    min={1}
                    max={50}
                    value={form.max_devices}
                    onChange={(e) => setForm({ ...form, max_devices: e.target.value })}
                    className="gov-input font-mono text-xs tabular-nums"
                  />
                  <p className="text-[11px] text-slate-600 mt-1">
                    Maksimal tablet aktif/pending per unit (default 2).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button type="button" onClick={closeModal} className="gov-btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={isSaving} className="gov-btn-primary">
                  {isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan Unit OPD'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OpdPage;
