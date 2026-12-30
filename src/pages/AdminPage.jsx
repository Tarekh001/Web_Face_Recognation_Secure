import { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import API_BASE from '../config/api';
import {
  UserCog,
  Pencil,
  Trash2,
  X,
  Plus,
  Eye,
  EyeOff,
  ShieldCheck,
  Fingerprint,
  Search,
  Power,
  Building2,
} from 'lucide-react';
import {
  useModalEscape,
  TableLoadingRow,
  TableErrorRow,
  TablePaginationBar,
  notifyAlert,
  confirmAction,
} from '../components/UiFeedback';

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin_opd: 'Admin OPD',
  operator_perangkat: 'Operator Perangkat',
};

const getRoleBadgeStyle = (role) => {
  if (role === 'super_admin') {
    return {
      backgroundColor: 'var(--role-super-bg)',
      color: 'var(--role-super-text)',
      borderColor: 'var(--role-super-border)',
    };
  }
  if (role === 'operator_perangkat') {
    return {
      backgroundColor: 'var(--role-operator-bg)',
      color: 'var(--role-operator-text)',
      borderColor: 'var(--role-operator-border)',
    };
  }
  return {
    backgroundColor: 'var(--role-admin-bg)',
    color: 'var(--role-admin-text)',
    borderColor: 'var(--role-admin-border)',
  };
};

const MultiUnitScopePicker = ({ opds, selectedIds, onChange, label, helperText }) => {
  const [unitSearch, setUnitSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('ALL');

  const selectedSet = useMemo(() => new Set((selectedIds || []).map(Number)), [selectedIds]);

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return opds.filter((o) => {
      const kat = o.kategori_unit || 'OPD_INDUK';
      if (kategoriFilter !== 'ALL' && kat !== kategoriFilter) return false;
      if (!q) return true;
      return (
        (o.nama || o.nama_opd || '').toLowerCase().includes(q) ||
        (o.kode || o.kode_opd || '').toLowerCase().includes(q)
      );
    });
  }, [opds, unitSearch, kategoriFilter]);

  const toggleUnit = (id) => {
    const numId = Number(id);
    const next = new Set(selectedSet);
    if (next.has(numId)) next.delete(numId);
    else next.add(numId);
    onChange(Array.from(next));
  };

  const selectFiltered = () => {
    const next = new Set(selectedSet);
    filteredUnits.forEach((u) => next.add(Number(u.id)));
    onChange(Array.from(next));
  };

  const clearAll = () => onChange([]);

  return (
    <div className="space-y-2.5 p-3.5 rounded-xl border border-slate-300 bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800 tabular-nums">
          {label || 'Cakupan Unit Terikat'} ({selectedSet.size} dipilih)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={selectFiltered}
            className="text-[11px] font-bold text-blue-800 hover:underline"
          >
            Pilih Semua Tampil ({filteredUnits.length})
          </button>
          {selectedSet.size > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-[11px] font-bold text-red-700 hover:underline"
            >
              Bersihkan
            </button>
          )}
        </div>
      </div>
      {helperText && (
        <p className="text-[11px] text-slate-600 leading-relaxed">{helperText}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Cari nama/kode unit..."
            value={unitSearch}
            onChange={(e) => setUnitSearch(e.target.value)}
            className="gov-input pl-8 text-xs"
          />
        </div>
        <select
          value={kategoriFilter}
          onChange={(e) => setKategoriFilter(e.target.value)}
          className="gov-select text-xs"
          aria-label="Filter kategori unit"
        >
          <option value="ALL">Semua Kategori</option>
          <option value="OPD_INDUK">OPD Induk</option>
          <option value="RSUD">RSUD</option>
          <option value="PUSKESMAS">Puskesmas</option>
          <option value="SEKOLAH">Sekolah</option>
        </select>
      </div>

      <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-300 bg-white divide-y divide-slate-200">
        {filteredUnits.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-600">Tidak ada unit yang cocok.</p>
        ) : (
          filteredUnits.slice(0, 120).map((u) => {
            const checked = selectedSet.has(Number(u.id));
            return (
              <label
                key={u.id}
                className={`flex items-center gap-3 px-3 min-h-[44px] text-xs cursor-pointer transition-colors hover:bg-slate-50 ${
                  checked ? 'bg-blue-50/70' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleUnit(u.id)}
                  className="w-4 h-4 rounded border-slate-500 text-blue-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {u.nama || u.nama_opd}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {u.kategori_unit || 'OPD_INDUK'} | {u.kode || u.kode_opd}
                  </div>
                </div>
              </label>
            );
          })
        )}
        {filteredUnits.length > 120 && (
          <p className="p-2 text-center text-[11px] text-slate-600 bg-slate-50">
            Menampilkan 120 dari {filteredUnits.length} unit. Persempit pencarian untuk menemukan unit spesifik.
          </p>
        )}
      </div>
    </div>
  );
};

const AdminPage = () => {
  const [admins, setAdmins] = useState([]);
  const [opds, setOpds] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [isFetching, setIsFetching] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [showPw, setShowPw] = useState(false);
  const [showEditPw, setShowEditPw] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [form, setForm] = useState({
    nip: '',
    username: '',
    nama_lengkap: '',
    password: '',
    role: 'admin_opd',
    opd_id: '',
    scope_opd_ids: [],
  });

  useModalEscape(showModal, () => setShowModal(false));
  useModalEscape(Boolean(editModal), () => setEditModal(null));

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((a) => {
      if (roleFilter !== 'all' && a.role !== roleFilter) return false;
      if (statusFilter === 'active' && a.is_active === false) return false;
      if (statusFilter === 'inactive' && a.is_active !== false) return false;
      if (!q) return true;
      return (
        (a.nama || '').toLowerCase().includes(q) ||
        (a.nip || '').toLowerCase().includes(q) ||
        (a.username || '').toLowerCase().includes(q) ||
        (a.opd || a.nama_opd || '').toLowerCase().includes(q)
      );
    });
  }, [admins, searchQuery, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAdmins.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAdmins = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredAdmins.slice(start, start + itemsPerPage);
  }, [filteredAdmins, safePage, itemsPerPage]);

  const fetchData = useCallback(async () => {
    setIsFetching(true);
    setErrorMsg('');
    const token = localStorage.getItem('access_token');
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [resAdmin, resOpd] = await Promise.all([
        axios.get(`${API_BASE}/admins?include_coverage=true`, { headers }),
        axios.get(`${API_BASE}/opd`, { headers }),
      ]);
      if (Array.isArray(resAdmin.data)) {
        setAdmins(resAdmin.data);
        setCoverage(null);
      } else {
        setAdmins(Array.isArray(resAdmin.data?.admins) ? resAdmin.data.admins : []);
        setCoverage(resAdmin.data?.coverage || null);
      }
      setOpds(Array.isArray(resOpd.data) ? resOpd.data : []);
    } catch (err) {
      console.error('Gagal mengambil data admin', err);
      setErrorMsg(
        err.response?.data?.error || 'Tidak dapat memuat daftar akun pengelola dari server.'
      );
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (form.role === 'operator_perangkat' && (!form.scope_opd_ids || form.scope_opd_ids.length === 0)) {
      return notifyAlert({
        icon: 'warning',
        title: 'Unit Belum Dipilih',
        text: 'Pilih minimal 1 unit kerja (OPD/Sekolah/Puskesmas) untuk Operator Perangkat.',
      });
    }
    setIsSaving(true);
    const token = localStorage.getItem('access_token');
    try {
      const payload = {
        ...form,
        opd_id: form.role === 'operator_perangkat' ? (form.scope_opd_ids[0] || '') : form.opd_id,
      };
      await axios.post(`${API_BASE}/admin/add`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      notifyAlert({
        icon: 'success',
        title: 'Berhasil',
        text: `Akun ${ROLE_LABELS[form.role]} berhasil dibuat.`,
        timer: 1800,
      });
      setForm({
        nip: '',
        username: '',
        nama_lengkap: '',
        password: '',
        role: 'admin_opd',
        opd_id: '',
        scope_opd_ids: [],
      });
      setShowModal(false);
      setShowPw(false);
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Membuat Akun',
        text:
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Terjadi kesalahan saat membuat akun pengelola.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    if (e) e.preventDefault();
    if (!editModal) return;
    setIsSaving(true);
    const token = localStorage.getItem('access_token');
    try {
      const payload = {
        nama: editModal.nama,
        role: editModal.role,
        opd_id: editModal.opd_id,
        scope_opd_ids: editModal.scope_opd_ids || [],
        is_active: editModal.is_active,
      };
      if (editModal.password) payload.password = editModal.password;
      await axios.put(`${API_BASE}/admins/${editModal.id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      notifyAlert({
        icon: 'success',
        title: 'Tersimpan',
        text: 'Data akun pengelola berhasil diperbarui.',
        timer: 1800,
      });
      setEditModal(null);
      setShowEditPw(false);
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Memperbarui',
        text: err.response?.data?.error || 'Terjadi kesalahan saat menyimpan perubahan.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (a) => {
    const nextActive = a.is_active === false;
    const ok = await confirmAction({
      title: nextActive ? 'Aktifkan Kembali Akun?' : 'Nonaktifkan Akun?',
      text: nextActive
        ? `Akun "${a.nama}" dapat login Web dan membuka Kiosk kembali.`
        : `Akun "${a.nama}" akan langsung kehilangan akses login Web dan Unlock Kiosk (jejak audit tetap tersimpan).`,
      confirmText: nextActive ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan',
      isDanger: !nextActive,
    });
    if (!ok) return;
    const token = localStorage.getItem('access_token');
    try {
      await axios.put(
        `${API_BASE}/admins/${a.id}`,
        { is_active: nextActive },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      notifyAlert({
        icon: 'success',
        title: nextActive ? 'Akun Diaktifkan' : 'Akun Dinonaktifkan',
        timer: 1600,
      });
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Memperbarui Status',
        text: err.response?.data?.error || 'Terjadi kendala saat memperbarui status akun.',
      });
    }
  };

  const handleDelete = async (id, nama) => {
    const ok = await confirmAction({
      title: 'Hapus Permanen Akun?',
      text: `Akun "${nama}" akan dihapus permanen. Untuk pegawai mutasi, disarankan menggunakan tombol Nonaktifkan agar riwayat audit tetap utuh.`,
      confirmText: 'Ya, Hapus Permanen',
    });
    if (!ok) return;
    const token = localStorage.getItem('access_token');
    try {
      await axios.delete(`${API_BASE}/admins/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      notifyAlert({
        icon: 'success',
        title: 'Terhapus',
        text: `Akun "${nama}" berhasil dihapus.`,
        timer: 1600,
      });
      fetchData();
    } catch (err) {
      notifyAlert({
        icon: 'error',
        title: 'Gagal Menghapus',
        text: err.response?.data?.error || 'Terjadi kesalahan saat menghapus akun.',
      });
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Header Standar Konfigurasi */}
      <div className="surface-card p-5 sm:px-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
            <UserCog size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight tabular-nums">
              Manajemen Admin OPD &amp; Operator Perangkat ({admins.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Kelola hak akses operasional Admin OPD (1 atau banyak OPD) serta penugasan multi-unit Operator Perangkat untuk aktivasi &amp; pemeliharaan perangkat kiosk
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowModal(true);
            setShowPw(false);
          }}
          className="gov-btn-primary"
        >
          <Plus size={16} aria-hidden="true" />
          <span>Tambah Admin / Operator</span>
        </button>
      </div>

      {coverage && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="surface-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700 shrink-0">
              <Building2 size={18} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Unit Kerja</p>
              <p className="text-xl font-extrabold text-slate-900 tabular-nums">{coverage.total_units}</p>
            </div>
          </div>
          <div className="surface-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ShieldCheck size={18} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Unit Terkelola Aktif</p>
              <p className="text-xl font-extrabold text-emerald-800 tabular-nums">{coverage.covered_units}</p>
            </div>
          </div>
          <div className="surface-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-center text-amber-800 shrink-0">
              <Building2 size={18} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">Belum Ada Pengelola</p>
              <p className="text-xl font-extrabold text-amber-900 tabular-nums">{coverage.uncovered_units}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tabel Standar Konfigurasi */}
      <div className="surface-card overflow-hidden">
        <div className="gov-table-toolbar">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ['all', 'Semua Peran'],
              ['super_admin', 'Super Admin'],
              ['admin_opd', 'Admin OPD'],
              ['operator_perangkat', 'Operator Perangkat'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={roleFilter === val}
                onClick={() => {
                  setRoleFilter(val);
                  setCurrentPage(1);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                  roleFilter === val
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter status akun"
              className="gov-select w-36 text-xs"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
            <div className="w-full sm:w-64 relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                size={16}
                aria-hidden="true"
              />
              <input
                id="admin-search-input"
                type="text"
                placeholder="Cari NIP, username, nama..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="gov-input pl-9"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="gov-table min-w-[1040px]">
            <thead>
              <tr>
                <th className="w-14 text-center">No</th>
                <th className="whitespace-nowrap">NIP &amp; Biometrik</th>
                <th className="whitespace-nowrap">Username</th>
                <th>Nama &amp; Peran</th>
                <th>Cakupan Unit Kerja</th>
                <th>Status</th>
                <th>Perangkat Terikat</th>
                <th className="w-40 text-center sticky right-0 bg-slate-50 border-l border-slate-200">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {isFetching ? (
                <TableLoadingRow colSpan={8} label="Memuat daftar akun pengelola..." />
              ) : errorMsg ? (
                <TableErrorRow colSpan={8} message={errorMsg} onRetry={fetchData} />
              ) : paginatedAdmins.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 px-4 text-center">
                    <p className="text-sm font-bold text-slate-900">Akun Tidak Ditemukan</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Sesuaikan filter atau tambahkan akun baru melalui tombol di atas.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedAdmins.map((a, i) => {
                  const isActive = a.is_active !== false;
                  const scopeCount = (a.scope_opd_ids || []).length;
                  return (
                    <tr key={a.id} className={!isActive ? 'opacity-70 bg-slate-50/70' : ''}>
                      <td className="text-center text-xs font-mono text-slate-600 tabular-nums">
                        {(safePage - 1) * itemsPerPage + i + 1}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-1 rounded-md border border-slate-300 tabular-nums">
                            {a.nip || '-'}
                          </span>
                          {a.is_face_registered && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold"
                              title="Biometrik wajah terdaftar untuk buka kunci perangkat kiosk"
                            >
                              <Fingerprint size={12} aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-xs font-semibold text-slate-700">
                        {a.username || '-'}
                      </td>
                      <td>
                        <div className="flex flex-col gap-1">
                          <span className="text-slate-900 font-bold">{a.nama}</span>
                          <span
                            style={getRoleBadgeStyle(a.role)}
                            className="inline-flex w-fit items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap"
                          >
                            {a.role === 'super_admin' && <ShieldCheck size={11} aria-hidden="true" />}
                            <span>{ROLE_LABELS[a.role] || a.role}</span>
                          </span>
                        </div>
                      </td>
                      <td>
                        {a.role === 'super_admin' ? (
                          <span className="text-xs font-bold text-slate-700">Akses Global (Semua Unit)</span>
                        ) : a.role === 'operator_perangkat' ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-900 border border-cyan-300 text-[11px] font-bold tabular-nums">
                              {scopeCount} Unit Binaan
                            </span>
                            {a.scope_opds && a.scope_opds.length > 0 && (
                              <p className="text-[11px] text-slate-600 line-clamp-2 max-w-[260px]">
                                {a.scope_opds.map((s) => s.nama).join(', ')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-blue-800 font-semibold text-xs block">{a.opd || '-'}</span>
                            {scopeCount > 1 && (
                              <span className="text-[11px] text-slate-600 tabular-nums">
                                +{scopeCount - 1} unit tambahan
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {isActive ? (
                          <span
                            style={{
                              backgroundColor: 'var(--status-ok-bg)',
                              color: 'var(--status-ok-text)',
                              borderColor: 'var(--status-ok-border)',
                            }}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold border"
                          >
                            Aktif
                          </span>
                        ) : (
                          <span
                            style={{
                              backgroundColor: 'var(--status-inactive-bg)',
                              color: 'var(--status-inactive-text)',
                              borderColor: 'var(--status-inactive-border)',
                            }}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold border"
                          >
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td>
                        {a.bound_devices && a.bound_devices.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {a.bound_devices.map((sn) => (
                              <span
                                key={sn}
                                className="bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2 py-0.5 rounded-md font-mono"
                              >
                                {sn}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-600 text-xs">Belum terikat</span>
                        )}
                      </td>
                      <td className="text-center sticky right-0 bg-white border-l border-slate-200">
                        <div className="flex justify-center gap-1">
                          {a.role !== 'super_admin' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(a)}
                                aria-label={isActive ? `Nonaktifkan ${a.nama}` : `Aktifkan ${a.nama}`}
                                title={isActive ? 'Nonaktifkan Akun (Mutasi)' : 'Aktifkan Kembali'}
                                className={`gov-icon-btn border border-transparent ${
                                  isActive
                                    ? 'text-amber-800 hover:bg-amber-50 hover:border-amber-300'
                                    : 'text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300'
                                }`}
                              >
                                <Power size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditModal({
                                    id: a.id,
                                    nip: a.nip,
                                    username: a.username,
                                    nama: a.nama,
                                    role: a.role,
                                    opd_id: a.opd_id || '',
                                    scope_opd_ids: a.scope_opd_ids || [],
                                    is_active: isActive,
                                    password: '',
                                  });
                                  setShowEditPw(false);
                                }}
                                aria-label={`Ubah akun ${a.nama}`}
                                title="Ubah Akun"
                                className="gov-icon-btn text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200"
                              >
                                <Pencil size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(a.id, a.nama)}
                                aria-label={`Hapus permanen ${a.nama}`}
                                title="Hapus Permanen"
                                className="gov-icon-btn text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200"
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <span className="text-slate-600 text-xs font-medium py-2">Sistem</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePaginationBar
          currentPage={safePage}
          totalItems={filteredAdmins.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(val) => {
            setItemsPerPage(val);
            setCurrentPage(1);
          }}
          unitLabel="akun"
        />
      </div>

      {/* MODAL TAMBAH ADMIN / OPERATOR */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 flex items-center justify-center z-50 p-4 overflow-y-auto"
          onClick={() => setShowModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-add-admin-title"
            className="surface-modal w-full max-w-xl max-h-[90dvh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0B1120] text-white flex justify-between items-center sticky top-0 z-10">
              <h3 id="modal-add-admin-title" className="text-base font-extrabold">
                Tambah Akun Admin / Operator Perangkat
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup dialog"
                className="gov-icon-btn text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div>
                <label htmlFor="add-admin-role" className="text-xs font-bold text-slate-800 mb-1.5 block">
                  Peran Akun <span className="text-red-700">*</span>
                </label>
                <select
                  id="add-admin-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="gov-select"
                >
                  <option value="admin_opd">Admin OPD (Fleksibel 1 atau Banyak OPD)</option>
                  <option value="operator_perangkat">Operator Perangkat (Aktivasi &amp; Pemeliharaan Perangkat Kiosk Multi-Unit)</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-admin-nip" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    NIP Pegawai <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="add-admin-nip"
                    type="text"
                    placeholder="18 digit NIP"
                    required
                    value={form.nip}
                    onChange={(e) => setForm({ ...form, nip: e.target.value })}
                    className="gov-input font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="add-admin-username" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Username Login <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="add-admin-username"
                    type="text"
                    placeholder="operator.perangkat"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="gov-input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="add-admin-nama" className="text-xs font-bold text-slate-800 mb-1.5 block">
                  Nama Lengkap <span className="text-red-700">*</span>
                </label>
                <input
                  id="add-admin-nama"
                  type="text"
                  placeholder="Nama lengkap beserta gelar"
                  required
                  value={form.nama_lengkap}
                  onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                  className="gov-input"
                />
              </div>
              <div>
                <label htmlFor="add-admin-password" className="text-xs font-bold text-slate-800 mb-1.5 block">
                  Kata Sandi <span className="text-red-700">*</span>
                </label>
                <div className="relative">
                  <input
                    id="add-admin-password"
                    type={showPw ? 'text' : 'password'}
                    placeholder="Minimal 6 karakter"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="gov-input pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900"
                  >
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {form.role === 'admin_opd' && (
                <div>
                  <label htmlFor="add-admin-opd" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Instansi OPD Utama <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="add-admin-opd"
                    required
                    value={form.opd_id}
                    onChange={(e) => setForm({ ...form, opd_id: e.target.value })}
                    className="gov-select"
                  >
                    <option value="" disabled>
                      Pilih Instansi OPD
                    </option>
                    {opds.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama} ({o.kategori_unit || 'OPD_INDUK'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <MultiUnitScopePicker
                opds={opds}
                selectedIds={form.scope_opd_ids}
                onChange={(ids) => setForm({ ...form, scope_opd_ids: ids })}
                label={
                  form.role === 'admin_opd'
                    ? 'OPD Tambahan (Opsional Multi-OPD)'
                    : 'Cakupan Unit Terikat (Wajib Min. 1 Unit)'
                }
                helperText={
                  form.role === 'admin_opd'
                    ? 'Opsional: pilih OPD tambahan jika Admin OPD ini juga mengelola unit kerja lain selain Instansi OPD Utama.'
                    : 'Wajib: pilih minimal 1 unit kerja (OPD/Sekolah/Puskesmas) yang dikelola oleh Operator Perangkat.'
                }
              />

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button type="button" onClick={() => setShowModal(false)} className="gov-btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={isSaving} className="gov-btn-primary">
                  {isSaving ? 'Membuat...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UBAH ADMIN / OPERATOR */}
      {editModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 flex items-center justify-center z-50 p-4 overflow-y-auto"
          onClick={() => setEditModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-admin-title"
            className="surface-modal w-full max-w-xl max-h-[90dvh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0B1120] text-white flex justify-between items-center sticky top-0 z-10">
              <h3 id="modal-edit-admin-title" className="text-base font-extrabold">
                Ubah Akun Pengelola
              </h3>
              <button
                type="button"
                onClick={() => setEditModal(null)}
                aria-label="Tutup dialog"
                className="gov-icon-btn text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1.5 block">NIP</label>
                  <input
                    type="text"
                    value={editModal.nip || ''}
                    disabled
                    className="gov-input bg-slate-100 text-slate-600 border-slate-300 font-mono text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1.5 block">Username</label>
                  <input
                    type="text"
                    value={editModal.username || ''}
                    disabled
                    className="gov-input bg-slate-100 text-slate-600 border-slate-300 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="edit-admin-role" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Peran Akun
                  </label>
                  <select
                    id="edit-admin-role"
                    value={editModal.role}
                    onChange={(e) => setEditModal({ ...editModal, role: e.target.value })}
                    className="gov-select"
                  >
                    <option value="admin_opd">Admin OPD (Fleksibel 1 atau Banyak OPD)</option>
                    <option value="operator_perangkat">Operator Perangkat (Aktivasi &amp; Pemeliharaan Perangkat Kiosk Multi-Unit)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-admin-nama" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Nama Lengkap <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="edit-admin-nama"
                    type="text"
                    required
                    value={editModal.nama}
                    onChange={(e) => setEditModal({ ...editModal, nama: e.target.value })}
                    className="gov-input"
                  />
                </div>
              </div>

              {editModal.role === 'admin_opd' && (
                <div>
                  <label htmlFor="edit-admin-opd" className="text-xs font-bold text-slate-800 mb-1.5 block">
                    Instansi OPD Utama
                  </label>
                  <select
                    id="edit-admin-opd"
                    value={editModal.opd_id}
                    onChange={(e) => setEditModal({ ...editModal, opd_id: e.target.value })}
                    className="gov-select"
                  >
                    <option value="">Pilih Instansi OPD</option>
                    {opds.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama} ({o.kategori_unit || 'OPD_INDUK'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <MultiUnitScopePicker
                opds={opds}
                selectedIds={editModal.scope_opd_ids}
                onChange={(ids) => setEditModal({ ...editModal, scope_opd_ids: ids })}
                label={
                  editModal.role === 'admin_opd'
                    ? 'OPD Tambahan (Opsional Multi-OPD)'
                    : 'Cakupan Unit Terikat (Wajib Min. 1 Unit)'
                }
                helperText={
                  editModal.role === 'admin_opd'
                    ? 'Opsional: pilih OPD tambahan jika Admin OPD ini juga mengelola unit kerja lain selain Instansi OPD Utama.'
                    : 'Wajib: pilih minimal 1 unit kerja (OPD/Sekolah/Puskesmas) yang dikelola oleh Operator Perangkat.'
                }
              />

              <div>
                <label htmlFor="edit-admin-password" className="text-xs font-bold text-slate-800 mb-1.5 block">
                  Kata Sandi Baru{' '}
                  <span className="text-slate-600 font-normal">(kosongkan jika tidak diubah)</span>
                </label>
                <div className="relative">
                  <input
                    id="edit-admin-password"
                    type={showEditPw ? 'text' : 'password'}
                    placeholder="Masukkan kata sandi baru"
                    value={editModal.password}
                    onChange={(e) => setEditModal({ ...editModal, password: e.target.value })}
                    className="gov-input pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPw(!showEditPw)}
                    aria-label={showEditPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900"
                  >
                    {showEditPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button type="button" onClick={() => setEditModal(null)} className="gov-btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={isSaving} className="gov-btn-primary">
                  {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
