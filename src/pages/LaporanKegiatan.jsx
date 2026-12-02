import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import API_BASE from '../config/api';
import {
  ClipboardList,
  Search,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RotateCcw,
  MapPin,
  Users,
  Building2,
  SlidersHorizontal,
  X,
  ArrowUpDown,
  Globe,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { getInitials } from '../components/AttendancePhotoModal';
import {
  ErrorBanner,
  TableLoadingRow,
  TableErrorRow,
  notifyAlert,
} from '../components/UiFeedback';

const getAuthHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
});

const formatLocalYmd = (dateObj) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getPresetDates = (preset) => {
  const now = new Date();
  const today = formatLocalYmd(now);
  if (preset === 'today') {
    return { start: today, end: today };
  }
  if (preset === '7d') {
    const past = new Date(now);
    past.setDate(past.getDate() - 6);
    return { start: formatLocalYmd(past), end: today };
  }
  if (preset === 'month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: formatLocalYmd(first), end: today };
  }
  return { start: '', end: '' };
};

const LaporanKegiatan = () => {
  const userRole = localStorage.getItem('user_role');
  const isSuperAdmin = userRole === 'super_admin';

  const [data, setData] = useState([]);
  const [kegiatanList, setKegiatanList] = useState([]);
  const [availableDevices, setAvailableDevices] = useState([]);
  const [availableOpds, setAvailableOpds] = useState([]);
  const [summary, setSummary] = useState({
    total_hadir: 0,
    total_asn: 0,
    total_non_asn: 0,
    total_opd: 0,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Filter & Search States
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selectedKegiatan, setSelectedKegiatan] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedOpd, setSelectedOpd] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('');
  const [selectedCakupan, setSelectedCakupan] = useState('');
  const [selectedDevice, setSelectedDevice] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    axios
      .get(`${API_BASE}/kegiatan`, getAuthHeaders())
      .then((res) => setKegiatanList(Array.isArray(res.data) ? res.data : res.data?.data || []))
      .catch(() => {});
  }, []);

  const buildQueryParams = useCallback(
    (override = {}) => {
      const params = new URLSearchParams({
        page: String(override.page ?? page),
        per_page: String(override.per_page ?? perPage),
        sort: override.sort ?? sortBy,
      });
      if (selectedKegiatan) params.set('kegiatan_id', selectedKegiatan);
      if (startDate) params.set('start_date', startDate);
      if (endDate) params.set('end_date', endDate);
      if (selectedOpd) params.set('opd_id', selectedOpd);
      if (selectedKategori) params.set('kategori', selectedKategori);
      if (selectedCakupan) params.set('cakupan', selectedCakupan);
      if (selectedDevice) params.set('device_sn', selectedDevice);
      if (searchDebounced) params.set('search', searchDebounced);
      return params;
    },
    [
      page,
      perPage,
      sortBy,
      selectedKegiatan,
      startDate,
      endDate,
      selectedOpd,
      selectedKategori,
      selectedCakupan,
      selectedDevice,
      searchDebounced,
    ]
  );

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const params = buildQueryParams();
      const res = await axios.get(`${API_BASE}/report/kegiatan?${params}`, getAuthHeaders());
      setData(res.data.data || []);
      setTotalPages(res.data.total_pages || 1);
      setTotalRecords(res.data.total_records || 0);
      if (res.data.summary) {
        setSummary(res.data.summary);
      }
      if (res.data.filter_options) {
        setAvailableDevices(res.data.filter_options.devices || []);
        setAvailableOpds(res.data.filter_options.opds || []);
      }
    } catch (err) {
      console.error('Gagal mengambil laporan kegiatan:', err);
      setErrorMsg(
        err.response?.data?.error || 'Tidak dapat memuat laporan kehadiran kegiatan dari server.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleResetFilters = () => {
    setSelectedKegiatan('');
    setStartDate('');
    setEndDate('');
    setSelectedOpd('');
    setSelectedKategori('');
    setSelectedCakupan('');
    setSelectedDevice('');
    setSortBy('newest');
    setSearch('');
    setSearchDebounced('');
    setPage(1);
  };

  const applyDatePreset = (preset) => {
    const { start, end } = getPresetDates(preset);
    setStartDate(start);
    setEndDate(end);
    setPage(1);
  };

  const todayBounds = getPresetDates('today');
  const sevenDayBounds = getPresetDates('7d');
  const monthBounds = getPresetDates('month');
  const activePreset =
    startDate === todayBounds.start && endDate === todayBounds.end
      ? 'today'
      : startDate === sevenDayBounds.start && endDate === sevenDayBounds.end
        ? '7d'
        : startDate === monthBounds.start && endDate === monthBounds.end
          ? 'month'
          : '';

  const handleExport = async () => {
    if (totalRecords === 0) {
      return notifyAlert({
        icon: 'info',
        title: 'Data Kosong',
        text: 'Belum ada data kehadiran kegiatan untuk diekspor.',
      });
    }
    setIsExporting(true);
    try {
      const params = buildQueryParams({ page: 1, per_page: 99999 });
      const res = await axios.get(`${API_BASE}/report/kegiatan?${params}`, getAuthHeaders());
      const allRows = res.data?.data || [];
      if (allRows.length === 0) {
        return notifyAlert({
          icon: 'info',
          title: 'Data Kosong',
          text: 'Tidak ada baris data yang cocok untuk diekspor.',
        });
      }

      const headers = [
        'No',
        'NIP / NIK',
        'Nama Pegawai',
        'Kategori',
        'Instansi OPD',
        'Nama Kegiatan',
        'Cakupan',
        'Waktu Scan',
        'Perangkat Kiosk',
      ];
      const rows = allRows.map((r, i) => [
        i + 1,
        r.nip,
        r.nama_lengkap,
        r.kategori || 'ASN',
        r.opd,
        r.nama_kegiatan,
        r.cakupan || (r.is_global ? 'Global' : 'Internal'),
        r.waktu_scan,
        r.device_sn || '-',
      ]);
      const csvContent = [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Laporan_Presensi_Kegiatan_${formatLocalYmd(new Date())}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Mengekspor CSV',
        text: err.response?.data?.error || err.message,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const selectedKegiatanObj = kegiatanList.find(
    (k) => String(k.id) === String(selectedKegiatan)
  );
  const selectedOpdObj = availableOpds.find((o) => String(o.id) === String(selectedOpd));
  const showOpdFilter = isSuperAdmin || availableOpds.length > 1;

  const advancedFilterCount = [
    selectedKegiatan,
    startDate,
    endDate,
    selectedOpd,
    selectedKategori,
    selectedCakupan,
    selectedDevice,
    sortBy !== 'newest' ? sortBy : '',
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(search || advancedFilterCount > 0);

  const activeFilterChips = [
    search && {
      key: 'search',
      label: `Cari: "${search}"`,
      onRemove: () => {
        setSearch('');
        setSearchDebounced('');
        setPage(1);
      },
    },
    selectedKegiatan && {
      key: 'kegiatan',
      label: `Kegiatan: ${selectedKegiatanObj?.nama_kegiatan || `#${selectedKegiatan}`}`,
      onRemove: () => {
        setSelectedKegiatan('');
        setPage(1);
      },
    },
    (startDate || endDate) && {
      key: 'tanggal',
      label: `Tanggal: ${startDate || '...'} s.d. ${endDate || '...'}`,
      onRemove: () => {
        setStartDate('');
        setEndDate('');
        setPage(1);
      },
    },
    selectedOpd && {
      key: 'opd',
      label: `OPD: ${selectedOpdObj?.nama_opd || `#${selectedOpd}`}`,
      onRemove: () => {
        setSelectedOpd('');
        setPage(1);
      },
    },
    selectedKategori && {
      key: 'kategori',
      label: `Kategori: ${selectedKategori === 'non_asn' ? 'Non-ASN' : 'ASN'}`,
      onRemove: () => {
        setSelectedKategori('');
        setPage(1);
      },
    },
    selectedCakupan && {
      key: 'cakupan',
      label: `Cakupan: ${selectedCakupan === 'global' ? 'Global' : 'Internal'}`,
      onRemove: () => {
        setSelectedCakupan('');
        setPage(1);
      },
    },
    selectedDevice && {
      key: 'device',
      label: `Kiosk: ${selectedDevice}`,
      onRemove: () => {
        setSelectedDevice('');
        setPage(1);
      },
    },
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Ringkasan Berhierarki */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        <div className="md:col-span-2 lg:col-span-5 surface-card p-5 border-l-4 border-l-blue-700 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-800">
              Total Kehadiran Kegiatan
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <Users size={17} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                {(summary.total_hadir ?? totalRecords).toLocaleString('id-ID')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 tabular-nums">
                  {(summary.total_asn ?? 0).toLocaleString('id-ID')} ASN
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300 tabular-nums">
                  {(summary.total_non_asn ?? 0).toLocaleString('id-ID')} Non-ASN
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-1.5">
              Jumlah rekaman presensi kegiatan sesuai filter aktif
            </p>
          </div>
        </div>

        <div className="lg:col-span-4 surface-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Cakupan Filter Aktif
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ClipboardList size={17} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <p
              className="text-base font-extrabold text-slate-900 truncate"
              title={selectedKegiatanObj?.nama_kegiatan || 'Semua Kegiatan'}
            >
              {selectedKegiatanObj ? selectedKegiatanObj.nama_kegiatan : 'Semua Kegiatan'}
            </p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {startDate || endDate
                ? `Periode: ${startDate || 'awal'} s.d. ${endDate || 'hari ini'}`
                : isSuperAdmin
                  ? 'Menampilkan rekap seluruh OPD Pemerintah Daerah'
                  : 'Mencakup peserta tamu pada acara OPD Anda dan pegawai OPD Anda pada undangan'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-3 surface-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Instansi Terwakili
            </span>
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700 shrink-0">
              <Building2 size={17} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {(summary.total_opd ?? 0).toLocaleString('id-ID')} OPD
            </span>
            <p className="text-xs text-slate-600 mt-1 tabular-nums">
              Dari {kegiatanList.length.toLocaleString('id-ID')} agenda terdaftar
            </p>
          </div>
        </div>
      </div>

      {/* Bilah Pencarian, Filter Lengkap, dan Ekspor */}
      <div className="surface-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="laporan-kegiatan-search"
              className="block text-xs font-bold text-slate-800 mb-1.5"
            >
              Cari Pegawai atau Nama Kegiatan
            </label>
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                size={15}
                aria-hidden="true"
              />
              <input
                id="laporan-kegiatan-search"
                type="text"
                placeholder="Cari nama pegawai, NIP/NIK, atau nama kegiatan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="gov-input pl-9"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              aria-expanded={showMobileFilters}
              className="md:hidden gov-btn-secondary text-xs"
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Filter Lanjutan</span>
              {advancedFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-blue-700 text-white text-[11px] font-mono font-bold tabular-nums">
                  {advancedFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button type="button" onClick={handleResetFilters} className="gov-btn-secondary text-xs">
                <RotateCcw size={15} aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={totalRecords === 0 || isExporting}
              className="gov-btn-primary text-xs"
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              <span>{isExporting ? 'Mengekspor...' : 'Ekspor CSV'}</span>
            </button>
          </div>
        </div>

        {/* Kontainer Filter Lengkap (Selalu tampil >= md, dapat diperluas pada mobile) */}
        <div
          className={`${showMobileFilters ? 'block' : 'hidden md:block'} space-y-3.5 pt-3 border-t border-slate-200`}
        >
          {/* Pintasan Rentang Tanggal Cepat */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 mr-1">Rentang Cepat:</span>
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari Terakhir' },
              { id: 'month', label: 'Bulan Ini' },
            ].map((p) => {
              const isActive = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => applyDatePreset(p.id)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    isActive
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Grid Filter Multi-Kriteria (Responsif 1 -> 2 -> 4 kolom) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div>
              <label
                htmlFor="laporan-kegiatan-select"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Pilih Kegiatan
              </label>
              <div className="relative">
                <CalendarDays
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <select
                  id="laporan-kegiatan-select"
                  value={selectedKegiatan}
                  onChange={(e) => {
                    setSelectedKegiatan(e.target.value);
                    setPage(1);
                  }}
                  className="gov-select pl-9"
                >
                  <option value="">Semua Kegiatan</option>
                  {kegiatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kegiatan} ({k.tanggal_mulai})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="laporan-start-date"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Dari Tanggal
              </label>
              <input
                id="laporan-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="gov-input font-mono tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="laporan-end-date"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Sampai Tanggal
              </label>
              <input
                id="laporan-end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="gov-input font-mono tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="laporan-device-select"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Perangkat Kiosk
              </label>
              <div className="relative">
                <MapPin
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <select
                  id="laporan-device-select"
                  value={selectedDevice}
                  onChange={(e) => {
                    setSelectedDevice(e.target.value);
                    setPage(1);
                  }}
                  className="gov-select pl-9"
                >
                  <option value="">Semua Perangkat</option>
                  {availableDevices.map((sn) => (
                    <option key={sn} value={sn}>
                      {sn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showOpdFilter && (
              <div>
                <label
                  htmlFor="laporan-opd-select"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  Instansi OPD Peserta
                </label>
                <div className="relative">
                  <Building2
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                    size={15}
                    aria-hidden="true"
                  />
                  <select
                    id="laporan-opd-select"
                    value={selectedOpd}
                    onChange={(e) => {
                      setSelectedOpd(e.target.value);
                      setPage(1);
                    }}
                    className="gov-select pl-9"
                  >
                    <option value="">Semua Instansi OPD</option>
                    {availableOpds.map((opd) => (
                      <option key={opd.id} value={opd.id}>
                        {opd.nama_opd}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="laporan-kategori-select"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Kategori Pegawai
              </label>
              <div className="relative">
                <UserCheck
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <select
                  id="laporan-kategori-select"
                  value={selectedKategori}
                  onChange={(e) => {
                    setSelectedKategori(e.target.value);
                    setPage(1);
                  }}
                  className="gov-select pl-9"
                >
                  <option value="">Semua Kategori</option>
                  <option value="asn">ASN</option>
                  <option value="non_asn">Non-ASN</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="laporan-cakupan-select"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Cakupan Kegiatan
              </label>
              <div className="relative">
                <Globe
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <select
                  id="laporan-cakupan-select"
                  value={selectedCakupan}
                  onChange={(e) => {
                    setSelectedCakupan(e.target.value);
                    setPage(1);
                  }}
                  className="gov-select pl-9"
                >
                  <option value="">Semua Cakupan</option>
                  <option value="global">Global (Lintas OPD)</option>
                  <option value="internal">Internal OPD</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="laporan-sort-select"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Urutkan Data
              </label>
              <div className="relative">
                <ArrowUpDown
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  size={15}
                  aria-hidden="true"
                />
                <select
                  id="laporan-sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="gov-select pl-9"
                >
                  <option value="newest">Waktu Terbaru</option>
                  <option value="oldest">Waktu Terlama</option>
                  <option value="name_asc">Nama Pegawai (A-Z)</option>
                  <option value="kegiatan_asc">Nama Kegiatan (A-Z)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Chip Filter Aktif */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
            <span className="text-xs font-bold text-slate-700">Filter Aktif:</span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                aria-label={`Hapus filter ${chip.label}`}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-300 hover:bg-blue-100 transition-colors"
              >
                <span>{chip.label}</span>
                <X size={13} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Data Kehadiran Kegiatan: Tabel Desktop (>= md) & Kartu Mobile (< md) */}
      <div className="surface-card overflow-hidden">
        {/* Tabel Desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="gov-table">
            <thead>
              <tr>
                <th scope="col" className="w-14 text-center">No</th>
                <th scope="col">Pegawai</th>
                <th scope="col">Instansi OPD</th>
                <th scope="col">Nama Kegiatan</th>
                <th scope="col">Waktu Scan</th>
                <th scope="col" className="text-center">Perangkat Kiosk</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoadingRow colSpan={6} label="Memuat data kehadiran kegiatan..." />
              ) : errorMsg ? (
                <TableErrorRow colSpan={6} message={errorMsg} onRetry={fetchReport} />
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 px-4">
                    <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">
                      <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600 mb-1">
                        <ClipboardList size={22} aria-hidden="true" />
                      </div>
                      <p className="text-slate-900 font-bold text-sm sm:text-base">
                        Belum Ada Data Kehadiran Kegiatan
                      </p>
                      <p className="text-slate-600 text-xs leading-relaxed">
                        {hasActiveFilters
                          ? 'Tidak ditemukan rekaman kehadiran yang cocok dengan kombinasi filter atau pencarian Anda.'
                          : 'Data kehadiran akan tercatat secara otomatis ketika pegawai memindai wajah pada kegiatan aktif.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                data.map((row, idx) => {
                  const isNonAsn = row.kategori === 'Non-ASN';
                  return (
                    <tr key={row.id || idx}>
                      <td className="text-center text-xs font-mono text-slate-600 tabular-nums">
                        {(page - 1) * perPage + idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                            {getInitials(row.nama_lengkap)}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 block leading-snug">
                              {row.nama_lengkap}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-xs text-slate-600 tabular-nums">
                                {row.nip}
                              </span>
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold border ${
                                  isNonAsn
                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                                }`}
                              >
                                {row.kategori || 'ASN'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2
                            size={13}
                            className="text-slate-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{row.opd || '-'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-800 border border-blue-300">
                            <CalendarDays size={12} aria-hidden="true" />
                            <span>{row.nama_kegiatan}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600">
                            {row.cakupan || (row.is_global ? 'Global' : 'Internal')}
                            {row.opd_pembuat_nama ? ` (${row.opd_pembuat_nama})` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        {row.waktu_scan}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-300">
                          <MapPin size={11} className="text-slate-600" aria-hidden="true" />
                          <span>{row.device_sn || '-'}</span>
                        </span>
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
          {isLoading ? (
            <div
              className="flex flex-col items-center justify-center py-12 px-4 gap-2 text-slate-700"
              role="status"
            >
              <Loader2 size={22} className="animate-spin text-blue-700" aria-hidden="true" />
              <span className="text-xs font-semibold">Memuat data kehadiran kegiatan...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-4">
              <ErrorBanner message={errorMsg} onRetry={fetchReport} />
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-12 px-4 flex flex-col items-center gap-2">
              <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600 mb-1">
                <ClipboardList size={22} aria-hidden="true" />
              </div>
              <p className="text-slate-900 font-bold text-sm">Belum Ada Data Kehadiran Kegiatan</p>
              <p className="text-slate-600 text-xs leading-relaxed max-w-xs">
                {hasActiveFilters
                  ? 'Tidak ditemukan rekaman kehadiran yang cocok dengan kombinasi filter Anda.'
                  : 'Data kehadiran akan tampil setelah pegawai memindai wajah pada kegiatan aktif.'}
              </p>
            </div>
          ) : (
            data.map((row, idx) => {
              const isNonAsn = row.kategori === 'Non-ASN';
              return (
                <article key={row.id || idx} className="p-4 space-y-2.5 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                        {getInitials(row.nama_lengkap)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-slate-900 truncate">
                          {row.nama_lengkap}
                        </p>
                        <p className="text-xs font-mono text-slate-600 tabular-nums">{row.nip}</p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border shrink-0 ${
                        isNonAsn
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-blue-50 text-blue-800 border-blue-200'
                      }`}
                    >
                      {row.kategori || 'ASN'}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Building2 size={13} className="text-slate-600 shrink-0" aria-hidden="true" />
                    <span>{row.opd || '-'}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-800 border border-blue-300">
                      <CalendarDays size={12} aria-hidden="true" />
                      <span>{row.nama_kegiatan}</span>
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                      {row.cakupan || (row.is_global ? 'Global' : 'Internal')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {row.waktu_scan}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-300">
                      <MapPin size={11} className="text-slate-600" aria-hidden="true" />
                      <span>{row.device_sn || '-'}</span>
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Bilah Paginasi */}
        <div className="p-4 sm:px-6 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-between items-center gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-slate-700 font-medium tabular-nums">
              Menampilkan baris{' '}
              <span className="font-bold text-slate-900">
                {data.length > 0 ? (page - 1) * perPage + 1 : 0}
              </span>{' '}
              s.d.{' '}
              <span className="font-bold text-slate-900">
                {Math.min(page * perPage, totalRecords)}
              </span>{' '}
              dari <span className="font-bold text-slate-900">{totalRecords}</span> data kehadiran
            </p>
            <div className="flex items-center gap-2 sm:pl-3 sm:border-l border-slate-300">
              <label
                htmlFor="laporan-kegiatan-perpage"
                className="text-xs text-slate-700 font-semibold"
              >
                Baris per halaman:
              </label>
              <select
                id="laporan-kegiatan-perpage"
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="min-h-[44px] px-3 py-1.5 text-xs font-bold border border-slate-500 rounded-lg bg-white text-slate-900 tabular-nums"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="gov-btn-secondary text-xs"
              >
                <ChevronLeft size={15} aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
              <span className="px-3 py-2 text-xs font-bold text-slate-800 tabular-nums">
                Hal. {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="gov-btn-secondary text-xs"
              >
                <span>Berikutnya</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LaporanKegiatan;
