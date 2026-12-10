import 'dotenv/config';
import { inArray, notInArray } from 'drizzle-orm';
import { getDb, blokmeja, reservasiBlok } from '../db/index.js';

const FLOORPLAN_BLOCKS = [
  {
    nama_blok: 'Gazebo 1',
    kapasitas: 6,
    nominal_dp: 150000,
    deskripsi:
      'Gazebo kayu teduh di sisi barat dekat area taman, cocok untuk keluarga kecil dengan sirkulasi udara alami.',
    link_foto: '/img/acara-1.png',
  },
  {
    nama_blok: 'Gazebo 2',
    kapasitas: 8,
    nominal_dp: 175000,
    deskripsi:
      'Gazebo lesehan nyaman di tengah deretan taman, ideal untuk kumpul santai bersama sahabat atau keluarga.',
    link_foto: '/img/acara-2.png',
  },
  {
    nama_blok: 'Gazebo 3',
    kapasitas: 8,
    nominal_dp: 175000,
    deskripsi:
      'Gazebo semi-privat dekat musala dan jalur kolam renang, suasana tenang dengan pemandangan hijau.',
    link_foto: '/img/acara-3.png',
  },
  {
    nama_blok: 'Gazebo 2F',
    kapasitas: 10,
    nominal_dp: 250000,
    deskripsi:
      'Gazebo lantai 2 dengan sudut pandang luas menghadap area kolam renang dan taman Mazaya.',
    link_foto: '/img/pool-1.png',
  },
  {
    nama_blok: 'Terrace 1',
    kapasitas: 6,
    nominal_dp: 125000,
    deskripsi:
      'Area teras terbuka di sisi selatan dekat akses masuk, cocok untuk bersantap sore yang santai.',
    link_foto: '/img/mazaya-front.jpg',
  },
  {
    nama_blok: 'Terrace 2',
    kapasitas: 6,
    nominal_dp: 135000,
    deskripsi:
      'Area teras semi-outdoor menghadap taman bundar dan gazebo, nyaman untuk diskusi maupun makan malam.',
    link_foto: '/img/acara-4.png',
  },
  {
    nama_blok: 'Wide Dining 1',
    kapasitas: 20,
    nominal_dp: 350000,
    deskripsi:
      'Ruang makan luas di sisi kiri dekat area parkir, dilengkapi meja panjang untuk rombongan atau arisan.',
    link_foto: '/img/background.png',
  },
  {
    nama_blok: 'Wide Dining 2',
    kapasitas: 24,
    nominal_dp: 400000,
    deskripsi:
      'Ruang makan utama berkapasitas besar di sisi kanan, ideal untuk acara keluarga besar dan gathering.',
    link_foto: '/img/pool-2.png',
  },
];

async function main() {
  const db = await getDb();
  const targetNames = FLOORPLAN_BLOCKS.map((b) => b.nama_blok);

  await db.transaction(async (tx) => {
    const oldBlocks = await tx
      .select({ blok_id: blokmeja.blok_id, nama_blok: blokmeja.nama_blok })
      .from(blokmeja)
      .where(notInArray(blokmeja.nama_blok, targetNames));

    if (oldBlocks.length > 0) {
      const oldIds = oldBlocks.map((b) => b.blok_id);
      await tx.delete(reservasiBlok).where(inArray(reservasiBlok.blok_id, oldIds));
      await tx.delete(blokmeja).where(inArray(blokmeja.blok_id, oldIds));
      console.log(`Deleted ${oldBlocks.length} old block(s):`, oldBlocks.map((b) => b.nama_blok));
    }

    const existingNow = await tx
      .select({ nama_blok: blokmeja.nama_blok })
      .from(blokmeja);
    const existingSet = new Set(existingNow.map((b) => b.nama_blok.toLowerCase()));

    for (const b of FLOORPLAN_BLOCKS) {
      if (!existingSet.has(b.nama_blok.toLowerCase())) {
        await tx.insert(blokmeja).values({
          nama_blok: b.nama_blok,
          kapasitas: b.kapasitas,
          nominal_dp: b.nominal_dp,
          deskripsi: b.deskripsi,
          link_foto: b.link_foto,
          status_ketersediaan: 'Tersedia',
          is_active: true,
        });
      }
    }
  });

  const finalBlocks = await db.select().from(blokmeja);
  console.log(
    `Final blocks (${finalBlocks.length}):`,
    finalBlocks.map((b) => ({
      nama_blok: b.nama_blok,
      kapasitas: b.kapasitas,
      nominal_dp: Number(b.nominal_dp),
      is_active: b.is_active,
    }))
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to reset blocks:', err);
  process.exit(1);
});
