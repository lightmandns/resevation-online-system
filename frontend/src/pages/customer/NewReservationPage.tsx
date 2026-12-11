import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Info,
  MessageCircle,
  PartyPopper,
  Search,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { BlockAvailability, ServiceOptions } from '../../types/api';
import {
  buildWhatsAppLink,
  formatCurrency,
  getTodayLocalDate,
  getTomorrowLocalDate,
  toWibIso,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { FloorplanMap } from '../../components/reservation/FloorplanMap';
import { SkeletonStatGrid } from '../../components/ui/Skeleton';

interface CreatedReservationResponse {
  reservasi_id: string;
  status: string;
  invoice: {
    nominal_dp: number;
    ketentuan: string;
  };
}

function extractBlocksArray(payload: unknown): BlockAvailability[] {
  if (Array.isArray(payload)) return payload as BlockAvailability[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.blocks)) return obj.blocks as BlockAvailability[];
    if (Array.isArray(obj.rows)) return obj.rows as BlockAvailability[];
    if (Array.isArray(obj.items)) return obj.items as BlockAvailability[];
    if (Array.isArray(obj.data)) return obj.data as BlockAvailability[];
  }
  return [];
}

const MIN_DURATION_HOURS = 3;

function parseValidDuration(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < MIN_DURATION_HOURS) return null;
  return num;
}

export const NewReservationPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('layanan') === 'khusus' ? 'khusus' : 'reguler';

  const { info } = useRestaurant();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'reguler' | 'khusus'>(initialMode);
  const [serviceOptions, setServiceOptions] = useState<ServiceOptions | null>(null);

  // Regular reservation state — synchronous local date
  const [visitDate, setVisitDate] = useState<string>(() => getTomorrowLocalDate());
  const [visitTime, setVisitTime] = useState<string>('12:00');
  const [durationHours, setDurationHours] = useState<string>(String(MIN_DURATION_HOURS));
  const [guestCount, setGuestCount] = useState<number>(4);

  const [blocks, setBlocks] = useState<BlockAvailability[]>([]);
  const [checkedSchedule, setCheckedSchedule] = useState<string | null>(null);
  const [checkedDuration, setCheckedDuration] = useState<number>(MIN_DURATION_HOURS);
  const [checkingBlocks, setCheckingBlocks] = useState(false);
  const [selectedBlocks, setSelectedBlocks] = useState<BlockAvailability[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Special reservation inquiry state (Direct WhatsApp Admin — no preview box)
  const [specialName, setSpecialName] = useState<string>(() => user?.nama || '');
  const [specialEventType, setSpecialEventType] = useState('Pernikahan / Lamaran');
  const [specialDate, setSpecialDate] = useState<string>(() => getTomorrowLocalDate());
  const [specialGuests, setSpecialGuests] = useState<number>(50);
  const [specialNotes, setSpecialNotes] = useState('');

  useEffect(() => {
    if (user?.nama && !specialName) {
      setSpecialName(user.nama);
    }
  }, [user?.nama, specialName]);

  useEffect(() => {
    api
      .get<ServiceOptions>('/reservations/service-options')
      .then((res) => setServiceOptions(res.data))
      .catch(() => {
        // Fallback to official public restaurant WhatsApp info
      });
  }, []);

  const fetchBlocksForSchedule = useCallback(
    async (dateStr: string, timeStr: string, durasi: number) => {
      setErrorMsg('');
      if (!dateStr || !timeStr) {
        setErrorMsg('Pilih tanggal dan jam kedatangan terlebih dahulu.');
        return;
      }
      if (!Number.isInteger(durasi) || durasi < MIN_DURATION_HOURS) {
        setErrorMsg(`Lama reservasi minimal ${MIN_DURATION_HOURS} jam (bilangan bulat).`);
        return;
      }
      const iso = toWibIso(dateStr, timeStr);
      if (new Date(iso).getTime() <= Date.now()) {
        setErrorMsg('Pilih tanggal dan jam reservasi di masa depan.');
        return;
      }

      setCheckingBlocks(true);
      setSelectedBlocks([]);
      try {
        const res = await api.get<BlockAvailability[]>('/blocks/availability', {
          jadwal: iso,
          durasi_jam: durasi,
        });
        const list = extractBlocksArray(res.data);
        setBlocks(list);
        setCheckedSchedule(iso);
        setCheckedDuration(durasi);
        if (list.length === 0) {
          setErrorMsg('Belum ada blok meja aktif yang tersedia pada jadwal tersebut.');
        }
      } catch (err) {
        setBlocks([]);
        setCheckedSchedule(null);
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memeriksa ketersediaan blok meja.');
      } finally {
        setCheckingBlocks(false);
      }
    },
    []
  );

  // Automatically load available blocks on mount when opening Regular mode
  useEffect(() => {
    if (mode === 'reguler' && !checkedSchedule) {
      void fetchBlocksForSchedule(visitDate, visitTime, MIN_DURATION_HOURS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const switchMode = (next: 'reguler' | 'khusus') => {
    setMode(next);
    setSearchParams(next === 'khusus' ? { layanan: 'khusus' } : {});
  };

  const handleCheckAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDuration = parseValidDuration(durationHours);
    if (parsedDuration === null) {
      setErrorMsg(`Lama reservasi minimal ${MIN_DURATION_HOURS} jam (bilangan bulat).`);
      return;
    }
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      setErrorMsg('Jumlah tamu minimal 1 orang.');
      return;
    }
    await fetchBlocksForSchedule(visitDate, visitTime, parsedDuration);
  };

  const totalCapacity = selectedBlocks.reduce((sum, b) => sum + Number(b.kapasitas || 0), 0);
  const totalDp = selectedBlocks.reduce((sum, b) => sum + Number(b.nominal_dp || 0), 0);
  const minRequiredGuests = selectedBlocks.length > 0 ? Math.ceil(totalCapacity * 0.5) : 0;
  const minSelectedBlockCapacity =
    selectedBlocks.length > 0
      ? Math.min(...selectedBlocks.map((b) => Number(b.kapasitas || 0)))
      : 0;

  const capacityEnough = selectedBlocks.length > 0 && totalCapacity >= guestCount;
  const meetsMinOccupancy = selectedBlocks.length > 0 && guestCount * 2 >= totalCapacity;
  const hasRedundantBlock =
    selectedBlocks.length > 1 && totalCapacity - minSelectedBlockCapacity >= guestCount;
  const canAddMoreBlocks = totalCapacity < guestCount;
  const isCapacityValid =
    selectedBlocks.length > 0 && capacityEnough && meetsMinOccupancy && !hasRedundantBlock;

  const capacityValidationError = (() => {
    if (selectedBlocks.length === 0) return '';
    if (!capacityEnough) {
      return `Total kapasitas blok terpilih (${totalCapacity} orang) belum mencukupi untuk ${guestCount} tamu. Tambahkan blok meja lain.`;
    }
    if (hasRedundantBlock) {
      return `Pilihan blok berlebih untuk ${guestCount} tamu karena kapasitas masih mencukupi jika 1 blok dikurangi. Batalkan blok berlebih terlebih dahulu.`;
    }
    if (!meetsMinOccupancy) {
      return `Jumlah tamu (${guestCount} orang) kurang dari batas minimal 50% kapasitas blok terpilih (minimal ${minRequiredGuests} orang untuk kapasitas ${totalCapacity} orang). Ubah jumlah tamu atau pilih blok lain.`;
    }
    return '';
  })();

  const getBlockAddError = (block: BlockAvailability): string | null => {
    const alreadySelected = selectedBlocks.some((b) => b.blok_id === block.blok_id);
    if (alreadySelected) return null;

    if (!canAddMoreBlocks) {
      return `Kapasitas blok yang dipilih (${totalCapacity} orang) sudah mencukupi untuk ${guestCount} tamu. Penambahan blok tidak diperbolehkan — batalkan blok yang sudah dipilih jika ingin mengganti area.`;
    }

    const nextBlocks = [...selectedBlocks, block];
    const nextTotalCapacity = totalCapacity + Number(block.kapasitas || 0);
    const nextMinBlockCapacity = Math.min(...nextBlocks.map((b) => Number(b.kapasitas || 0)));

    if (nextTotalCapacity >= guestCount) {
      if (nextBlocks.length > 1 && nextTotalCapacity - nextMinBlockCapacity >= guestCount) {
        return `Menambahkan ${block.kode || block.nama_blok} (${block.kapasitas} org) membuat kombinasi blok berlebih untuk ${guestCount} tamu. Batalkan blok sebelumnya jika ingin memilih blok ini saja.`;
      }
      if (guestCount * 2 < nextTotalCapacity) {
        const nextMinGuests = Math.ceil(nextTotalCapacity * 0.5);
        return `${block.kode || block.nama_blok} memiliki kapasitas ${block.kapasitas} orang (total menjadi ${nextTotalCapacity} orang, minimal ${nextMinGuests} tamu atau 50% kapasitas). Tidak sesuai untuk ${guestCount} tamu.`;
      }
    }

    return null;
  };

  const handleToggleBlock = (block: BlockAvailability) => {
    setErrorMsg('');
    const exists = selectedBlocks.some((b) => b.blok_id === block.blok_id);
    if (exists) {
      setSelectedBlocks((prev) => prev.filter((b) => b.blok_id !== block.blok_id));
      return;
    }

    const addError = getBlockAddError(block);
    if (addError) {
      setErrorMsg(addError);
      toast.error(addError);
      return;
    }

    setSelectedBlocks((prev) => [...prev, block]);
  };

  const handleCreateRegular = async () => {
    setErrorMsg('');
    const parsedDuration = parseValidDuration(durationHours);
    if (parsedDuration === null) {
      setErrorMsg(`Lama reservasi minimal ${MIN_DURATION_HOURS} jam (bilangan bulat).`);
      return;
    }
    if (!checkedSchedule) {
      setErrorMsg('Silakan cek ketersediaan area terlebih dahulu.');
      return;
    }
    if (selectedBlocks.length === 0) {
      setErrorMsg('Pilih minimal satu blok meja yang tersedia.');
      return;
    }
    if (!isCapacityValid) {
      setErrorMsg(
        capacityValidationError ||
          'Pilihan blok meja belum memenuhi aturan kapasitas reservasi.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<CreatedReservationResponse>('/reservations', {
        jenis_layanan: 'Reguler',
        jadwal_reservasi: checkedSchedule,
        durasi_jam: checkedDuration,
        jumlah_tamu: guestCount,
        blok_ids: selectedBlocks.map((b) => b.blok_id),
      });
      toast.success('Reservasi berhasil dibuat! Silakan selesaikan pembayaran DP.');
      navigate(`/reservasi/${res.data.reservasi_id}/bayar?jenis=DP`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat reservasi.');
    } finally {
      setSubmitting(false);
    }
  };

  // Prioritize official WhatsApp Admin number (+62 819-9526-7651) over legacy seed placeholder
  const backendWa = serviceOptions?.whatsapp_admin?.nomor;
  const waNumber =
    backendWa && backendWa !== '6281234567890'
      ? backendWa
      : info.kontak.whatsapp || '6281995267651';

  const handleContactAdminSpecial = (e: React.FormEvent) => {
    e.preventDefault();
    const pemesan = specialName.trim() || user?.nama || 'Pelanggan';
    const message = [
      `Halo Admin ${info.profil.nama},`,
      `Saya *${pemesan}* ingin mengajukan *Reservasi Layanan Khusus*.`,
      `• Jenis Acara: ${specialEventType}`,
      `• Rencana Tanggal: ${specialDate}`,
      `• Perkiraan Jumlah Tamu: ${specialGuests} orang`,
      specialNotes.trim() ? `• Catatan Kebutuhan: ${specialNotes.trim()}` : '',
      `Mohon informasi ketersediaan tempat, paket menu, serta estimasi biayanya. Terima kasih.`,
    ]
      .filter(Boolean)
      .join('\n');

    const waUrl = buildWhatsAppLink(waNumber, message);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <PageTransition className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/reservasi"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-600 hover:text-sage-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Reservasi Saya
          </Link>
          <h1 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
            Buat Reservasi Kunjungan
          </h1>
          <p className="mt-1 text-sm text-sage-600">
            Pilih jenis layanan yang sesuai — makan reguler dengan pilihan area &amp; suasana atau
            acara khusus bersama Admin Mazaya.
          </p>
        </div>
      </div>

      {/* Mode Switcher: Reguler vs Khusus */}
      <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => switchMode('reguler')}
          className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
            mode === 'reguler'
              ? 'border-sage-700 bg-sage-700 text-cream-50 shadow-card'
              : 'border-cream-300 bg-cream-50 text-sage-900 hover:border-sage-500'
          }`}
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              mode === 'reguler' ? 'bg-gold-400 text-sage-900' : 'bg-sage-100 text-sage-800'
            }`}
          >
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] opacity-80">
              Pemesanan Online Langsung
            </span>
            <h2 className="font-serif text-xl">Reservasi Reguler</h2>
            <p className="mt-1 text-xs opacity-85">
              Pilih tanggal, jam, cek pilihan area &amp; blok meja secara real-time, lalu bayar DP
              secara online.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchMode('khusus')}
          className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
            mode === 'khusus'
              ? 'border-gold-500 bg-gradient-to-br from-gold-100 to-cream-50 text-sage-900 ring-2 ring-gold-400/40 shadow-card'
              : 'border-cream-300 bg-cream-50 text-sage-900 hover:border-gold-400'
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-white">
            <PartyPopper className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-700">
              Via WhatsApp Admin
            </span>
            <h2 className="font-serif text-xl">Reservasi Layanan Khusus</h2>
            <p className="mt-1 text-xs text-sage-600">
              Untuk Pernikahan, Gathering Perusahaan, Ulang Tahun, atau kebutuhan dekorasi &amp;
              ballroom khusus.
            </p>
          </div>
        </button>
      </div>

      {mode === 'reguler' ? (
        <div className="space-y-6">
          {/* Step 1: Date, Time, Duration & Guests */}
          <form onSubmit={handleCheckAvailability} className="surface-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="section-kicker">Langkah 1</span>
                <h2 className="font-serif text-2xl text-sage-900">
                  Tentukan Jadwal &amp; Jumlah Tamu
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-sage-800">
                <Clock className="h-3.5 w-3.5" />
                Jam operasional: {info.profil.jam_operasional.buka} –{' '}
                {info.profil.jam_operasional.tutup} WIB
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="label-field" htmlFor="res-date">
                  Tanggal Kunjungan
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                  <input
                    id="res-date"
                    type="date"
                    min={getTodayLocalDate()}
                    value={visitDate}
                    onChange={(e) => {
                      setVisitDate(e.target.value);
                      setCheckedSchedule(null);
                      setSelectedBlocks([]);
                    }}
                    required
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="label-field" htmlFor="res-time">
                  Jam Kedatangan (WIB)
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                  <input
                    id="res-time"
                    type="time"
                    value={visitTime}
                    onChange={(e) => {
                      setVisitTime(e.target.value);
                      setCheckedSchedule(null);
                      setSelectedBlocks([]);
                    }}
                    required
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="label-field" htmlFor="res-duration">
                  Lama Reservasi (Jam)
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                  <input
                    id="res-duration"
                    type="number"
                    min={MIN_DURATION_HOURS}
                    step={1}
                    value={durationHours}
                    onChange={(e) => {
                      setDurationHours(e.target.value);
                      setCheckedSchedule(null);
                      setSelectedBlocks([]);
                    }}
                    required
                    className="input-field pl-10"
                  />
                </div>
                {durationHours !== '' && parseValidDuration(durationHours) === null && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    Minimal {MIN_DURATION_HOURS} jam (bilangan bulat).
                  </p>
                )}
              </div>

              <div>
                <label className="label-field" htmlFor="res-guests">
                  Jumlah Tamu (Orang)
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                  <input
                    id="res-guests"
                    type="number"
                    min={1}
                    max={500}
                    value={guestCount}
                    onChange={(e) => {
                      setGuestCount(Math.max(1, Number(e.target.value) || 1));
                      setErrorMsg('');
                    }}
                    required
                    className="input-field pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-sage-600">
                <Info className="h-4 w-4 text-gold-600" />
                Jadwal dikirim otomatis dalam format zona waktu WIB (+07:00).
              </p>
              <button type="submit" disabled={checkingBlocks} className="btn-primary">
                <Search className="h-4 w-4" />
                {checkingBlocks ? 'Memeriksa Ketersediaan...' : 'Cek Area & Blok Tersedia'}
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 2: Interactive Floorplan & Spacious Vertical Block Cards */}
          {checkingBlocks && <SkeletonStatGrid count={4} />}

          {!checkingBlocks && checkedSchedule && blocks.length > 0 && (
            <div className="space-y-6">
              <FloorplanMap
                blocks={blocks}
                selectedIds={selectedBlocks.map((b) => b.blok_id)}
                onToggleBlock={handleToggleBlock}
                guestCount={guestCount}
                canAddMoreBlocks={canAddMoreBlocks}
                getBlockAddError={getBlockAddError}
              />

              {/* Step 3: Booking Confirmation Summary */}
              <div className="surface-card border-gold-300 bg-gradient-to-r from-sage-800 to-sage-700 p-6 text-cream-50">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-300">
                      Ringkasan Pilihan Anda
                    </p>
                    <h3 className="font-serif text-2xl text-cream-50">
                      {selectedBlocks.length > 0
                        ? selectedBlocks.map((b) => b.kode || b.nama_blok).join(' + ')
                        : 'Belum ada blok meja dipilih'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-cream-100/90">
                      <span>
                        Durasi:{' '}
                        <strong className="text-cream-50">{checkedDuration} jam</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Kapasitas terpilih:{' '}
                        <strong className={isCapacityValid ? 'text-emerald-300' : 'text-amber-300'}>
                          {totalCapacity} kursi untuk {guestCount} tamu
                          {selectedBlocks.length > 0 ? ` (min. ${minRequiredGuests} tamu)` : ''}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Total DP:{' '}
                        <strong className="text-gold-300">{formatCurrency(totalDp)}</strong>
                      </span>
                    </div>
                    {selectedBlocks.length > 0 && capacityValidationError && (
                      <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>{capacityValidationError}</span>
                      </div>
                    )}
                    {isCapacityValid && (
                      <p className="text-xs font-semibold text-emerald-300">
                        ✓ Kapasitas blok mencukupi dan memenuhi batas minimal 50% tamu. Penambahan blok dikunci.
                      </p>
                    )}
                    <p className="text-[11px] text-cream-100/75">
                      Catatan: Jadwal &amp; jam reservasi yang sudah dibuat bersifat final dan tidak
                      dapat diubah oleh pihak mana pun. Blok meja ditahan sementara hingga
                      pembayaran DP selesai, dan transaksi DP tidak dapat di-refund.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCreateRegular}
                    disabled={submitting || !isCapacityValid}
                    className="btn-gold shrink-0 px-7 py-3.5"
                  >
                    {submitting ? 'Memproses Reservasi...' : 'Konfirmasi & Lanjut Bayar DP'}
                    {!submitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Special Reservation Form — Same Full Container Width & Padding as Regular Reservation */
        <div className="space-y-6">
          <form onSubmit={handleContactAdminSpecial} className="surface-card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="section-kicker">Layanan Acara Besar &amp; Privat</span>
                <h2 className="mt-1 font-serif text-2xl text-sage-900">
                  Formulir Reservasi Layanan Khusus
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-sage-800">
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Admin: {info.kontak.telepon_display || `+${waNumber}`}
              </span>
            </div>

            <p className="mb-5 text-sm leading-relaxed text-sage-600">
              Lengkapi detail rencana acara Anda di bawah ini. Saat menekan tombol{' '}
              <strong>Hubungi Admin</strong>, pesan otomatis akan langsung terisi di WhatsApp Admin
              Mazaya.
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="sp-name">
                    Nama Pemesan
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                    <input
                      id="sp-name"
                      type="text"
                      required
                      value={specialName}
                      onChange={(e) => setSpecialName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className="input-field pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="label-field" htmlFor="sp-event">
                    Jenis Acara / Layanan
                  </label>
                  <select
                    id="sp-event"
                    value={specialEventType}
                    onChange={(e) => setSpecialEventType(e.target.value)}
                    className="input-field"
                  >
                    <option value="Pernikahan / Lamaran">Pernikahan / Lamaran</option>
                    <option value="Gathering Perusahaan / Rapat">
                      Gathering Perusahaan / Rapat
                    </option>
                    <option value="Ulang Tahun / Syukuran">Ulang Tahun / Syukuran</option>
                    <option value="Arisan / Reuni Komunitas">Arisan / Reuni Komunitas</option>
                    <option value="Acara Khusus Lainnya">Acara Khusus Lainnya</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="sp-date">
                    Rencana Tanggal Acara
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                    <input
                      id="sp-date"
                      type="date"
                      required
                      min={getTodayLocalDate()}
                      value={specialDate}
                      onChange={(e) => setSpecialDate(e.target.value)}
                      className="input-field pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-field" htmlFor="sp-guests">
                    Perkiraan Jumlah Tamu (Orang)
                  </label>
                  <div className="relative">
                    <Users className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                    <input
                      id="sp-guests"
                      type="number"
                      required
                      min={10}
                      max={1000}
                      value={specialGuests}
                      onChange={(e) => setSpecialGuests(Number(e.target.value) || 20)}
                      className="input-field pl-10"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="label-field" htmlFor="sp-notes">
                  Catatan Kebutuhan Tambahan (Opsional)
                </label>
                <textarea
                  id="sp-notes"
                  rows={4}
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  placeholder="Contoh: Membutuhkan ruang ballroom, proyektor, sound system, dekorasi, dan paket prasmanan Nusantara..."
                  className="input-field"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="flex items-center gap-1.5 text-xs text-sage-600">
                  <Info className="h-4 w-4 text-gold-600" />
                  Setelah kesepakatan di WhatsApp, Admin akan mencatat jadwal acara Anda ke sistem.
                </p>
                <button type="submit" className="btn-primary px-6 py-3 text-sm">
                  <MessageCircle className="h-4 w-4" />
                  Hubungi Admin via WhatsApp
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </PageTransition>
  );
};