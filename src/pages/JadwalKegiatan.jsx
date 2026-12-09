import { useEffect, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import {
  CalendarDays,
  Plus,
  Trash2,
  X,
  MapPin,
  Users,
  Building2,
  Globe,
  Search,
  Loader2,
  Navigation,
  ShieldCheck,
  Eye,
  Pencil,
  Lock,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import API_BASE from '../config/api';
import {
  useModalEscape,
  ErrorBanner,
  TableLoadingRow,
  TableErrorRow,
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

const DEFAULT_CENTER = [-6.2088, 106.8456];

const getAuthHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
});

const EMPTY_FORM = {
  nama_kegiatan: '',
  keterangan: '',
  alamat_lokasi: '',
  latitude_target: '',
  longitude_target: '',
  radius_toleransi: 100,
  tanggal_mulai: '',
  tanggal_selesai: '',
  jam_mulai: '',
  jam_selesai: '',
};

const MapController = ({ position, radius, onMapClick }) => {
  const map = useMap();

  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
      map.flyTo([e.latlng.lat, e.latlng.lng], map.getZoom());
    },
  });

  useEffect(() => {
    if (position[0] !== 0 && position[1] !== 0) {
      map.flyTo(position, 16, { duration: 0.8 });
    }
  }, [position, map]);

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

const JadwalKegiatan = () => {
  const userRole = localStorage.getItem('user_role');
  const isSuperAdmin = userRole === 'super_admin';

  const [activeTab, setActiveTab] = useState(() => (isSuperAdmin ? 'global' : 'internal'));
  const [kegiatanList, setKegiatanList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Create / Edit Modal State
  const [showForm, setShowForm] = useState(false);
  const [editingKegiatan, setEditingKegiatan] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Read-only Detail Modal State
  const [detailKegiatan, setDetailKegiatan] = useState(null);

  // OPD Invitation State
  const [opdList, setOpdList] = useState([]);
  const [selectedOpdIds, setSelectedOpdIds] = useState([]);
  const [opdSearch, setOpdSearch] = useState('');
  const [isLoadingOpd, setIsLoadingOpd] = useState(false);
  const [opdError, setOpdError] = useState('');
  const [isGlobalToggle, setIsGlobalToggle] = useState(false);

  const resetForm = useCallback(() => {
    setShowForm(false);
    setEditingKegiatan(null);
    setFormData(EMPTY_FORM);
    setSelectedOpdIds([]);
    setOpdSearch('');
    setIsGlobalToggle(false);
  }, []);

  useModalEscape(showForm, resetForm);
  useModalEscape(Boolean(detailKegiatan), () => setDetailKegiatan(null));

  const formatDate = (d) => {
    if (!d) return '-';
    try {
      return new Date(d + 'T00:00:00').toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return d;
    }
  };

  const canManageRow = (row) => {
    if (typeof row?.can_manage === 'boolean') return row.can_manage;
    return isSuperAdmin;
  };

  const fetchKegiatan = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.get(`${API_BASE}/kegiatan`, getAuthHeaders());
      setKegiatanList(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch (err) {
      console.error('Gagal mengambil data kegiatan:', err);
      setErrorMsg(
        err.response?.data?.error || 'Tidak dapat memuat daftar jadwal kegiatan dari server.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKegiatan();
  }, [fetchKegiatan]);

  const fetchOpdList = useCallback(async () => {
    setIsLoadingOpd(true);
    setOpdError('');
    const token = localStorage.getItem('access_token');
    try {
      const res = await axios.get(`${API_BASE}/opd?scope=global`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = res.data?.data || res.data;
      setOpdList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Gagal mengambil daftar OPD:', err);
      setOpdList([]);
      setOpdError('Daftar instansi OPD tidak dapat dimuat.');
    } finally {
      setIsLoadingOpd(false);
    }
  }, []);

  useEffect(() => {
    if (showForm) {
      fetchOpdList();
    }
  }, [showForm, fetchOpdList]);

  const openCreationModal = () => {
    setEditingKegiatan(null);
    setFormData(EMPTY_FORM);
    setIsGlobalToggle(isSuperAdmin && activeTab === 'global');
    setSelectedOpdIds([]);
    setOpdSearch('');
    setShowForm(true);
  };

  const openEditModal = (row) => {
    setDetailKegiatan(null);
    setEditingKegiatan(row);
    setFormData({
      nama_kegiatan: row.nama_kegiatan || '',
      keterangan: row.keterangan || '',
      alamat_lokasi: row.alamat_lokasi || '',
      latitude_target: row.latitude_target ?? '',
      longitude_target: row.longitude_target ?? '',
      radius_toleransi: row.radius_toleransi ?? 100,
      tanggal_mulai: row.tanggal_mulai || '',
      tanggal_selesai: row.tanggal_selesai || '',
      jam_mulai: row.jam_mulai || '',
      jam_selesai: row.jam_selesai || '',
    });
    setIsGlobalToggle(isSuperAdmin ? Boolean(row.is_global) : false);
    setSelectedOpdIds(Array.isArray(row.invited_opds) ? row.invited_opds.map((o) => o.id) : []);
    setOpdSearch('');
    setShowForm(true);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNumberChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value === '' ? '' : Number(value) }));
  };

  const handleMapInteraction = (lat, lng) => {
    setFormData((prev) => ({
      ...prev,
      latitude_target: parseFloat(lat.toFixed(6)),
      longitude_target: parseFloat(lng.toFixed(6)),
    }));
  };

  const handleGeocode = async () => {
    const alamat = formData.alamat_lokasi.trim();
    if (!alamat) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Masukkan alamat lokasi terlebih dahulu.',
      });
    }
    setIsGeocoding(true);
    try {
      const res = await axios.get(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(alamat)}&limit=1`
      );
      if (res.data && res.data.length > 0) {
        const { lat, lon } = res.data[0];
        setFormData((prev) => ({
          ...prev,
          latitude_target: parseFloat(parseFloat(lat).toFixed(6)),
          longitude_target: parseFloat(parseFloat(lon).toFixed(6)),
        }));
      } else {
        notifyAlert({
          icon: 'info',
          title: 'Lokasi Tidak Ditemukan',
          text: 'Alamat tidak ditemukan pada peta OpenStreetMap. Silakan klik titik koordinat secara langsung di peta.',
        });
      }
    } catch (err) {
      notifyAlert({ icon: 'error', title: 'Gagal Pencarian Alamat', text: err.message });
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleToggleOpd = (opdId) => {
    setSelectedOpdIds((prev) =>
      prev.includes(opdId) ? prev.filter((id) => id !== opdId) : [...prev, opdId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nama_kegiatan.trim()) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Nama kegiatan wajib diisi.',
      });
    }
    if (!formData.tanggal_mulai || !formData.tanggal_selesai) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Tanggal mulai dan tanggal selesai wajib diisi.',
      });
    }
    if (formData.tanggal_selesai < formData.tanggal_mulai) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
      });
    }
    if (formData.jam_mulai && formData.jam_selesai && formData.jam_selesai <= formData.jam_mulai) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Jam selesai harus lebih besar dari jam mulai.',
      });
    }

    const effectiveIsGlobal = isSuperAdmin ? isGlobalToggle : false;
    if (isSuperAdmin && !effectiveIsGlobal && selectedOpdIds.length === 0) {
      return notifyAlert({
        icon: 'warning',
        title: 'Peringatan',
        text: 'Pilih minimal satu instansi OPD yang diundang.',
      });
    }

    setIsSubmitting(true);
    try {
      const payload = {
        nama_kegiatan: formData.nama_kegiatan.trim(),
        keterangan: formData.keterangan.trim(),
        alamat_lokasi: formData.alamat_lokasi.trim(),
        latitude_target:
          formData.latitude_target !== '' ? Number(formData.latitude_target) : null,
        longitude_target:
          formData.longitude_target !== '' ? Number(formData.longitude_target) : null,
        radius_toleransi: Number(formData.radius_toleransi) || 100,
        tanggal_mulai: formData.tanggal_mulai,
        tanggal_selesai: formData.tanggal_selesai,
        jam_mulai: formData.jam_mulai || null,
        jam_selesai: formData.jam_selesai || null,
        is_global: effectiveIsGlobal,
        invited_opd_ids: effectiveIsGlobal ? [] : selectedOpdIds,
      };

      if (editingKegiatan) {
        await axios.put(`${API_BASE}/kegiatan/${editingKegiatan.id}`, payload, getAuthHeaders());
        notifyAlert({
          icon: 'success',
          title: 'Berhasil',
          text: 'Jadwal kegiatan berhasil diperbarui.',
          timer: 1800,
        });
      } else {
        await axios.post(`${API_BASE}/kegiatan`, payload, getAuthHeaders());
        notifyAlert({
          icon: 'success',
          title: 'Berhasil',
          text: 'Jadwal kegiatan berhasil ditambahkan.',
          timer: 1800,
        });
      }
      resetForm();
      fetchKegiatan();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: editingKegiatan ? 'Gagal Memperbarui' : 'Gagal Menambahkan',
        text: err.response?.data?.error || err.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id, nama) => {
    const ok = await confirmAction({
      title: 'Hapus Jadwal Kegiatan?',
      text: `Kegiatan "${nama}" akan dihapus secara permanen dari jadwal.`,
      confirmText: 'Ya, Hapus',
    });
    if (!ok) return;
    try {
      await axios.delete(`${API_BASE}/kegiatan/${id}`, getAuthHeaders());
      notifyAlert({
        icon: 'success',
        title: 'Terhapus',
        text: 'Jadwal kegiatan berhasil dihapus.',
        timer: 1500,
      });
      fetchKegiatan();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Menghapus',
        text: err.response?.data?.error || err.message,
      });
    }
  };

  const filteredOpdList = opdList.filter((o) => {
    const nama = (o.nama_opd || o.nama || '').toLowerCase();
    const kode = (o.kode_opd || o.kode || '').toLowerCase();
    const search = opdSearch.toLowerCase();
    return nama.includes(search) || kode.includes(search);
  });

  const mapPosition = [
    formData.latitude_target !== '' ? Number(formData.latitude_target) : DEFAULT_CENTER[0],
    formData.longitude_target !== '' ? Number(formData.longitude_target) : DEFAULT_CENTER[1],
  ];

  const globalEvents = kegiatanList.filter((k) => k.is_global === true);
  const internalEvents = kegiatanList.filter((k) => k.is_global !== true);
  const activeEvents = activeTab === 'global' ? globalEvents : internalEvents;

  const renderHostBadge = (row) => {
    const manageable = canManageRow(row);
    if (row.is_global) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-300">
          <Globe size={11} aria-hidden="true" />
          <span>Global Pemda</span>
        </span>
      );
    }
    if (manageable && !isSuperAdmin) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
          <CheckCircle2 size={11} aria-hidden="true" />
          <span>Penyelenggara: OPD Anda</span>
        </span>
      );
    }
    if (!manageable) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
          <Building2 size={11} aria-hidden="true" />
          <span>Undangan dari {row.opd_pembuat_nama || 'OPD Penyelenggara'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
        <Building2 size={11} aria-hidden="true" />
        <span>Penyelenggara: {row.opd_pembuat_nama || 'OPD'}</span>
      </span>
    );
  };

  const renderRowActions = (row) => {
    const manageable = canManageRow(row);
    return (
      <div className="flex flex-wrap items-center justify-center md:justify-end gap-2">
        <button
          type="button"
          onClick={() => setDetailKegiatan(row)}
          aria-label={`Lihat detail kegiatan ${row.nama_kegiatan}`}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 active:bg-slate-200 active:translate-y-px rounded-lg transition-all border border-slate-400"
        >
          <Eye size={14} aria-hidden="true" />
          <span>Detail</span>
        </button>

        {manageable ? (
          <>
            <button
              type="button"
              onClick={() => openEditModal(row)}
              aria-label={`Edit kegiatan ${row.nama_kegiatan}`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 active:translate-y-px rounded-lg transition-all border border-blue-300"
            >
              <Pencil size={14} aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => handleDelete(row.id, row.nama_kegiatan)}
              aria-label={`Hapus kegiatan ${row.nama_kegiatan}`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 active:bg-red-200 active:translate-y-px rounded-lg transition-all border border-red-300"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Hapus</span>
            </button>
          </>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg border border-slate-300 select-none"
            title="Kegiatan ini dikelola oleh penyelenggara dan hanya dapat dilihat"
          >
            <Lock size={13} aria-hidden="true" />
            <span>Hanya Baca</span>
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Kontrol Tab */}
      <div className="surface-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
            <CalendarDays size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
              Jadwal Kegiatan Luar Kantor ({kegiatanList.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Kelola jadwal kegiatan dinas luar dan area geofencing{' '}
              {isSuperAdmin ? 'seluruh OPD Pemerintah Daerah' : 'instansi OPD Anda serta undangan masuk'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
          <div
            role="tablist"
            aria-label="Cakupan Jadwal Kegiatan"
            className="inline-flex flex-wrap gap-1.5 bg-slate-100 border border-slate-300 p-1 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'global'}
              onClick={() => setActiveTab('global')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-md text-xs font-bold transition-all active:translate-y-px ${
                activeTab === 'global'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Globe size={15} aria-hidden="true" />
              <span>Lintas OPD</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${
                  activeTab === 'global'
                    ? 'bg-blue-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-300'
                }`}
              >
                {globalEvents.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'internal'}
              onClick={() => setActiveTab('internal')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-md text-xs font-bold transition-all active:translate-y-px ${
                activeTab === 'internal'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Building2 size={15} aria-hidden="true" />
              <span>Internal OPD</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${
                  activeTab === 'internal'
                    ? 'bg-blue-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-300'
                }`}
              >
                {internalEvents.length}
              </span>
            </button>
          </div>

          <button type="button" onClick={openCreationModal} className="gov-btn-primary text-xs">
            <Plus size={16} aria-hidden="true" />
            <span>{isSuperAdmin ? 'Buat Kegiatan' : 'Tambah Kegiatan Internal'}</span>
          </button>
        </div>
      </div>

      {/* Daftar Jadwal Kegiatan: Tabel Desktop (>= md) & Kartu Mobile (< md) */}
      <div className="surface-card overflow-hidden">
        {/* Tampilan Desktop / Tablet */}
        <div className="hidden md:block overflow-x-auto">
          <table className="gov-table">
            <thead>
              <tr>
                <th scope="col" className="w-12 text-center">No</th>
                <th scope="col">Nama, Penyelenggara, dan Lokasi</th>
                <th scope="col">Jadwal dan Radius</th>
                <th scope="col" className="text-center">Cakupan dan Kehadiran</th>
                <th scope="col" className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoadingRow colSpan={5} label="Memuat jadwal kegiatan dinas luar..." />
              ) : errorMsg ? (
                <TableErrorRow colSpan={5} message={errorMsg} onRetry={fetchKegiatan} />
              ) : activeEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-16 px-4">
                    <div className="flex flex-col items-center gap-2.5 max-w-md mx-auto">
                      <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600">
                        <CalendarDays size={22} aria-hidden="true" />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {activeTab === 'global'
                          ? 'Belum Ada Kegiatan Lintas OPD'
                          : 'Belum Ada Kegiatan Internal OPD'}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeTab === 'global'
                          ? 'Kegiatan global yang dijadwalkan untuk seluruh instansi akan tampil di tabel ini.'
                          : 'Jadwalkan kegiatan dinas luar internal agar pegawai dapat melakukan presensi berbasis lokasi.'}
                      </p>
                      {(isSuperAdmin || activeTab === 'internal') && (
                        <button
                          type="button"
                          onClick={openCreationModal}
                          className="gov-btn-primary text-xs mt-1"
                        >
                          <Plus size={15} aria-hidden="true" />
                          <span>
                            {isSuperAdmin
                              ? 'Buat Kegiatan Pertama'
                              : 'Tambah Kegiatan Internal Pertama'}
                          </span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                activeEvents.map((row, idx) => (
                  <tr key={row.id || idx}>
                    <td className="text-center text-slate-600 font-mono text-xs tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3.5 max-w-md">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        {renderHostBadge(row)}
                      </div>
                      <span className="font-bold text-slate-900 text-sm block leading-snug">
                        {row.nama_kegiatan}
                      </span>
                      {row.keterangan && (
                        <span className="text-xs text-slate-600 block mt-0.5 line-clamp-2">
                          {row.keterangan}
                        </span>
                      )}
                      {row.alamat_lokasi && (
                        <span className="text-xs text-slate-700 flex items-center gap-1.5 mt-1">
                          <MapPin size={12} className="text-blue-700 shrink-0" aria-hidden="true" />
                          <span className="truncate">{row.alamat_lokasi}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 tabular-nums">
                        {formatDate(row.tanggal_mulai)}
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums">
                        s.d. {formatDate(row.tanggal_selesai)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {(row.jam_mulai || row.jam_selesai) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 text-slate-800 border border-slate-300 tabular-nums">
                            <Clock size={11} aria-hidden="true" />
                            <span>
                              {row.jam_mulai || '-'} s.d. {row.jam_selesai || '-'}
                            </span>
                          </span>
                        )}
                        {row.radius_toleransi && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-50 text-blue-800 border border-blue-300 tabular-nums">
                            Radius {row.radius_toleransi} m
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
                          row.is_global
                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                            : 'bg-amber-50 text-amber-900 border-amber-300'
                        }`}
                      >
                        <Building2 size={12} aria-hidden="true" />
                        <span>
                          {row.is_global ? 'Semua OPD' : `${row.jumlah_opd_diundang ?? 0} OPD`}
                        </span>
                      </span>
                      <span className="block mt-1.5 text-xs text-emerald-800 font-bold tabular-nums">
                        <Users size={12} className="inline mr-1" aria-hidden="true" />
                        {row.jumlah_hadir ?? 0} Hadir
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">{renderRowActions(row)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Tampilan Kartu Mobile (< md) */}
        <div className="md:hidden divide-y divide-slate-200">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 gap-2 text-slate-700" role="status">
              <Loader2 size={22} className="animate-spin text-blue-700" aria-hidden="true" />
              <span className="text-xs font-semibold">Memuat jadwal kegiatan dinas luar...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-4">
              <ErrorBanner message={errorMsg} onRetry={fetchKegiatan} />
            </div>
          ) : activeEvents.length === 0 ? (
            <div className="text-center py-12 px-4 flex flex-col items-center gap-2.5">
              <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600">
                <CalendarDays size={22} aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {activeTab === 'global'
                  ? 'Belum Ada Kegiatan Lintas OPD'
                  : 'Belum Ada Kegiatan Internal OPD'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed max-w-xs">
                {activeTab === 'global'
                  ? 'Kegiatan global yang dijadwalkan untuk seluruh instansi akan tampil di sini.'
                  : 'Jadwalkan kegiatan dinas luar internal agar pegawai dapat melakukan presensi berbasis lokasi.'}
              </p>
            </div>
          ) : (
            activeEvents.map((row, idx) => (
              <article key={row.id || idx} className="p-4 space-y-3 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {renderHostBadge(row)}
                  <span className="text-xs font-bold text-emerald-800 tabular-nums inline-flex items-center gap-1">
                    <Users size={12} aria-hidden="true" />
                    {row.jumlah_hadir ?? 0} Hadir
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                    {row.nama_kegiatan}
                  </h3>
                  {row.keterangan && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{row.keterangan}</p>
                  )}
                  {row.alamat_lokasi && (
                    <p className="text-xs text-slate-700 flex items-start gap-1.5 mt-1.5">
                      <MapPin size={13} className="text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{row.alamat_lokasi}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold bg-slate-100 text-slate-800 border border-slate-300 tabular-nums">
                    <CalendarDays size={12} aria-hidden="true" />
                    {formatDate(row.tanggal_mulai)} s.d. {formatDate(row.tanggal_selesai)}
                  </span>
                  {(row.jam_mulai || row.jam_selesai) && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-mono font-bold bg-slate-100 text-slate-800 border border-slate-300 tabular-nums">
                      <Clock size={12} aria-hidden="true" />
                      {row.jam_mulai || '-'} s.d. {row.jam_selesai || '-'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-bold bg-amber-50 text-amber-900 border border-amber-300">
                    <Building2 size={12} aria-hidden="true" />
                    {row.is_global ? 'Semua OPD' : `${row.jumlah_opd_diundang ?? 0} OPD`}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                  {renderRowActions(row)}
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      {/* MODAL DETAIL JADWAL KEGIATAN (HANYA BACA UNTUK SEMUA PERAN) */}
      {detailKegiatan && (
        <div
          className="fixed inset-0 z-[9999] flex items-start justify-center bg-slate-900/60 overflow-y-auto py-6 px-4"
          onClick={() => setDetailKegiatan(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-detail-kegiatan-title"
            className="surface-modal w-full max-w-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-slate-900 text-white">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Detail Jadwal Kegiatan
                </p>
                <h2
                  id="modal-detail-kegiatan-title"
                  className="text-base font-extrabold truncate mt-0.5"
                >
                  {detailKegiatan.nama_kegiatan}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailKegiatan(null)}
                aria-label="Tutup detail kegiatan"
                className="gov-icon-btn text-slate-300 hover:text-white hover:bg-slate-800 shrink-0"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renderHostBadge(detailKegiatan)}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 tabular-nums">
                  <Users size={13} aria-hidden="true" />
                  <span>{detailKegiatan.jumlah_hadir ?? 0} Peserta Hadir</span>
                </span>
              </div>

              {detailKegiatan.keterangan && (
                <div className="surface-panel p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Keterangan Kegiatan
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {detailKegiatan.keterangan}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="surface-panel p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Jadwal Pelaksanaan
                  </p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatDate(detailKegiatan.tanggal_mulai)} s.d.{' '}
                    {formatDate(detailKegiatan.tanggal_selesai)}
                  </p>
                  <p className="text-xs text-slate-700 font-mono mt-1 tabular-nums">
                    Pukul: {detailKegiatan.jam_mulai || '00:00'} s.d.{' '}
                    {detailKegiatan.jam_selesai || '23:59'} WIB
                  </p>
                </div>

                <div className="surface-panel p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Lokasi dan Geofencing
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {detailKegiatan.alamat_lokasi || 'Lokasi belum dicantumkan'}
                  </p>
                  <p className="text-xs text-slate-700 font-mono mt-1 tabular-nums">
                    Radius: {detailKegiatan.radius_toleransi ?? 100} meter
                    {detailKegiatan.latitude_target != null &&
                    detailKegiatan.longitude_target != null
                      ? ` (${detailKegiatan.latitude_target}, ${detailKegiatan.longitude_target})`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="surface-panel p-3.5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Instansi OPD Terundang
                </p>
                {detailKegiatan.is_global ? (
                  <p className="text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                    Kegiatan Global: Seluruh instansi OPD dapat mengikuti kegiatan ini.
                  </p>
                ) : Array.isArray(detailKegiatan.invited_opds) &&
                  detailKegiatan.invited_opds.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {detailKegiatan.invited_opds.map((opd) => (
                      <span
                        key={opd.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white text-slate-800 border border-slate-300"
                      >
                        <Building2 size={12} className="text-blue-700 shrink-0" aria-hidden="true" />
                        <span>{opd.nama_opd}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">Tidak ada daftar OPD terundang.</p>
                )}
              </div>

              {!canManageRow(detailKegiatan) && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex items-start gap-2.5">
                  <Lock size={16} className="text-amber-900 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs text-amber-950 leading-relaxed">
                    Kegiatan ini dibuat oleh <b>{detailKegiatan.opd_pembuat_nama}</b>. Instansi Anda
                    tercatat sebagai peserta undangan sehingga perubahan dan penghapusan hanya dapat
                    dilakukan oleh penyelenggara atau Super Admin.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDetailKegiatan(null)}
                  className="gov-btn-secondary"
                >
                  Tutup
                </button>
                {canManageRow(detailKegiatan) && (
                  <button
                    type="button"
                    onClick={() => openEditModal(detailKegiatan)}
                    className="gov-btn-primary"
                  >
                    <Pencil size={15} aria-hidden="true" />
                    <span>Edit Kegiatan</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PEMBUATAN / EDIT JADWAL KEGIATAN */}
      {showForm && (
        <div
          className="fixed inset-0 z-[9999] flex items-start justify-center bg-slate-900/60 overflow-y-auto py-6 px-4"
          onClick={resetForm}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-kegiatan-title"
            className="surface-modal w-full max-w-3xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-slate-900 text-white">
              <h2 id="modal-kegiatan-title" className="text-base font-extrabold flex items-center gap-2.5">
                {editingKegiatan ? (
                  <>
                    <Pencil size={18} aria-hidden="true" />
                    <span>Edit Jadwal Kegiatan</span>
                  </>
                ) : isSuperAdmin ? (
                  <>
                    <Globe size={18} aria-hidden="true" />
                    <span>Buat Jadwal Kegiatan</span>
                  </>
                ) : (
                  <>
                    <Building2 size={18} aria-hidden="true" />
                    <span>Buat Kegiatan Internal OPD</span>
                  </>
                )}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                aria-label="Tutup formulir kegiatan"
                className="gov-icon-btn text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
              <div>
                <label
                  htmlFor="kegiatan-nama"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  Nama Kegiatan <span className="text-red-700">*</span>
                </label>
                <input
                  id="kegiatan-nama"
                  type="text"
                  name="nama_kegiatan"
                  value={formData.nama_kegiatan}
                  onChange={handleInputChange}
                  placeholder={
                    isSuperAdmin
                      ? 'Contoh: Apel Gabungan ASN Pemerintah Daerah'
                      : 'Contoh: Rapat Koordinasi Dinas'
                  }
                  className="gov-input"
                />
              </div>

              <div>
                <label
                  htmlFor="kegiatan-ket"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  Keterangan Kegiatan
                </label>
                <textarea
                  id="kegiatan-ket"
                  name="keterangan"
                  value={formData.keterangan}
                  onChange={handleInputChange}
                  rows={2}
                  placeholder="Tuliskan deskripsi singkat atau instruksi pakaian dinas..."
                  className="gov-input resize-none"
                />
              </div>

              {/* Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="kegiatan-tgl-mulai"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Tanggal Mulai <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="kegiatan-tgl-mulai"
                    type="date"
                    name="tanggal_mulai"
                    value={formData.tanggal_mulai}
                    onChange={handleInputChange}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="kegiatan-tgl-selesai"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Tanggal Selesai <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="kegiatan-tgl-selesai"
                    type="date"
                    name="tanggal_selesai"
                    value={formData.tanggal_selesai}
                    onChange={handleInputChange}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Batas Jam */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="kegiatan-jam-mulai"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Jam Mulai
                  </label>
                  <input
                    id="kegiatan-jam-mulai"
                    type="time"
                    name="jam_mulai"
                    value={formData.jam_mulai}
                    onChange={handleInputChange}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="kegiatan-jam-selesai"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Jam Selesai
                  </label>
                  <input
                    id="kegiatan-jam-selesai"
                    type="time"
                    name="jam_selesai"
                    value={formData.jam_selesai}
                    onChange={handleInputChange}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Seksi A: Geofencing Peta Lokasi */}
              <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin size={15} className="text-blue-700" aria-hidden="true" />
                    <span>Geofencing: Peta Lokasi Kegiatan</span>
                  </p>
                  <span className="text-xs text-slate-600">
                    Klik pada peta atau geser pin untuk menentukan koordinat
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="kegiatan-alamat" className="sr-only">
                      Alamat Lokasi Kegiatan
                    </label>
                    <input
                      id="kegiatan-alamat"
                      type="text"
                      name="alamat_lokasi"
                      value={formData.alamat_lokasi}
                      onChange={handleInputChange}
                      placeholder="Ketik alamat lokasi (contoh: Pusat Pemerintahan Tigaraksa)..."
                      className="gov-input"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGeocode}
                    disabled={isGeocoding}
                    className="gov-btn-primary text-xs shrink-0"
                  >
                    {isGeocoding ? (
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Navigation size={15} aria-hidden="true" />
                    )}
                    <span>Cari Alamat</span>
                  </button>
                </div>

                <div
                  className="rounded-lg overflow-hidden border border-slate-400 relative z-0 w-full"
                  style={{ height: 220 }}
                >
                  <MapContainer
                    center={mapPosition}
                    zoom={15}
                    scrollWheelZoom
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapController
                      position={mapPosition}
                      radius={Number(formData.radius_toleransi) || 100}
                      onMapClick={handleMapInteraction}
                    />
                  </MapContainer>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="kegiatan-lat"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      Latitude
                    </label>
                    <input
                      id="kegiatan-lat"
                      type="number"
                      step="any"
                      name="latitude_target"
                      value={formData.latitude_target}
                      onChange={handleNumberChange}
                      placeholder="-6.2088"
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kegiatan-lng"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      Longitude
                    </label>
                    <input
                      id="kegiatan-lng"
                      type="number"
                      step="any"
                      name="longitude_target"
                      value={formData.longitude_target}
                      onChange={handleNumberChange}
                      placeholder="106.8456"
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kegiatan-radius"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      Radius Toleransi (meter)
                    </label>
                    <input
                      id="kegiatan-radius"
                      type="number"
                      name="radius_toleransi"
                      value={formData.radius_toleransi}
                      onChange={handleNumberChange}
                      min={10}
                      className="gov-input font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Seksi B: Cakupan & Undangan OPD */}
              <div className="space-y-3">
                <p className="block text-xs font-bold text-slate-800">
                  Cakupan Undangan Instansi OPD
                </p>

                {isSuperAdmin ? (
                  <div className="p-1 bg-slate-100 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-1 border border-slate-300">
                    <button
                      type="button"
                      aria-pressed={isGlobalToggle}
                      onClick={() => setIsGlobalToggle(true)}
                      className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-md text-xs font-bold transition-all active:translate-y-px ${
                        isGlobalToggle
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Globe size={15} aria-hidden="true" />
                      <span>Semua OPD (Global)</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={!isGlobalToggle}
                      onClick={() => setIsGlobalToggle(false)}
                      className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-md text-xs font-bold transition-all active:translate-y-px ${
                        !isGlobalToggle
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Building2 size={15} aria-hidden="true" />
                      <span>Pilih OPD Tertentu</span>
                      {!isGlobalToggle && selectedOpdIds.length > 0 && (
                        <span className="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-blue-900 text-white rounded tabular-nums">
                          {selectedOpdIds.length}
                        </span>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3 flex items-start gap-2.5">
                    <CheckCircle2
                      size={16}
                      className="text-emerald-800 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="text-xs text-emerald-950 leading-relaxed">
                      Instansi OPD Anda otomatis diikutsertakan sebagai penyelenggara. Centang OPD
                      lain di bawah bila ingin mengundang instansi tamu.
                    </p>
                  </div>
                )}

                {(!isSuperAdmin || !isGlobalToggle) && (
                  <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                    <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
                      <div>
                        <label htmlFor="opd-invite-search" className="sr-only">
                          Cari Nama atau Kode OPD
                        </label>
                        <div className="relative">
                          <Search
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                            size={15}
                            aria-hidden="true"
                          />
                          <input
                            id="opd-invite-search"
                            type="text"
                            placeholder="Cari nama atau kode OPD..."
                            value={opdSearch}
                            onChange={(e) => setOpdSearch(e.target.value)}
                            className="gov-input pl-9 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-700 tabular-nums">
                          Terpilih: <b className="text-blue-800">{selectedOpdIds.length}</b> dari{' '}
                          {filteredOpdList.length} OPD
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOpdIds(filteredOpdList.map((o) => o.id))}
                            className="min-h-[44px] px-3 py-1.5 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-lg transition-colors"
                          >
                            Pilih Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedOpdIds([])}
                            className="min-h-[44px] px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-400 rounded-lg transition-colors"
                          >
                            Reset Pilihan
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-2">
                      <ErrorBanner message={opdError} onRetry={fetchOpdList} />
                    </div>

                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-200">
                      {isLoadingOpd ? (
                        <div
                          className="flex flex-col items-center justify-center py-10 gap-2 text-slate-700"
                          role="status"
                        >
                          <Loader2
                            size={20}
                            className="animate-spin text-blue-700"
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold">Memuat daftar OPD...</span>
                        </div>
                      ) : filteredOpdList.length > 0 ? (
                        filteredOpdList.map((o) => {
                          const isSel = selectedOpdIds.includes(o.id);
                          return (
                            <label
                              key={o.id}
                              className={`flex items-center justify-between gap-3 min-h-[44px] px-3.5 py-2 transition-colors ${
                                isSel ? 'bg-blue-50' : 'hover:bg-slate-50'
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isSel}
                                  onChange={() => handleToggleOpd(o.id)}
                                  className="w-4 h-4 rounded accent-blue-700 shrink-0"
                                />
                                <span
                                  className={`text-xs truncate ${
                                    isSel ? 'text-blue-950 font-bold' : 'text-slate-800 font-medium'
                                  }`}
                                >
                                  {o.nama_opd || o.nama}
                                </span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded shrink-0">
                                {o.kode_opd || o.kode || '-'}
                              </span>
                            </label>
                          );
                        })
                      ) : (
                        <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                          <Building2
                            size={22}
                            className="text-slate-600 mb-2"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-bold text-slate-900">
                            Instansi OPD Tidak Ditemukan
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {opdSearch
                              ? `Tidak ada hasil pencarian untuk "${opdSearch}".`
                              : 'Data instansi OPD belum tersedia.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {isSuperAdmin && isGlobalToggle && (
                  <div className="bg-blue-50 border border-blue-300 rounded-xl p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 border border-blue-200 text-blue-800 flex items-center justify-center shrink-0">
                      <ShieldCheck size={18} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-blue-950">
                        Kegiatan Global (Seluruh OPD)
                      </p>
                      <p className="text-xs text-blue-900 mt-0.5 leading-relaxed">
                        Seluruh personel ASN dan Non-ASN dari semua instansi OPD yang terdaftar dapat
                        melakukan presensi pada kegiatan ini.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Tombol Simpan / Batal */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button type="button" onClick={resetForm} className="gov-btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={isSubmitting} className="gov-btn-primary">
                  {isSubmitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      {editingKegiatan ? (
                        <Pencil size={15} aria-hidden="true" />
                      ) : (
                        <Plus size={15} aria-hidden="true" />
                      )}
                      <span>{editingKegiatan ? 'Simpan Perubahan' : 'Simpan Kegiatan'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default JadwalKegiatan;
