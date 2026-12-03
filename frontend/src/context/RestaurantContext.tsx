import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { RestaurantInfo } from '../types/api';

const OFFICIAL_PUBLIC_DETAILS = {
  alamat: 'Jl. Janti, Kademangan, Sidowayah, Kec. Polanharjo, Kabupaten Klaten, Jawa Tengah',
  kisaran_harga: 'Rp25.000 – Rp50.000 per orang',
  jam_operasional: {
    buka: '08.00',
    tutup: '17.00',
    zona_waktu: 'WIB',
    label: 'Setiap hari, pukul 08.00 – 17.00 WIB',
  },
  kontak: {
    whatsapp: '6281995267651',
    telepon_display: '+62 819-9526-7651',
    whatsapp_url: 'https://wa.me/6281995267651',
  },
  media_sosial: [
    {
      platform: 'Instagram',
      handle: '@mazaya.resto',
      url: 'https://www.instagram.com/mazaya.resto?utm_source=ig_web_button_share_sheet&fqnt=ZDNlZDc0MzIxNw==',
    },
    {
      platform: 'TikTok',
      handle: '@mazaya.resto',
      url: 'https://www.tiktok.com/@mazaya.resto?is_from_webapp=1&sender_device=pc',
    },
  ],
};

const FALLBACK_RESTAURANT: RestaurantInfo = {
  profil: {
    nama: 'Mazaya Resto & Swimming Pool',
    deskripsi:
      'Restoran keluarga yang menyajikan kombinasi hidangan lokal dan western dimasak segar (cooked to order), dilengkapi area kolam renang, gazebo, dan ruang acara.',
    jam_operasional: OFFICIAL_PUBLIC_DETAILS.jam_operasional,
  },
  alamat: OFFICIAL_PUBLIC_DETAILS.alamat,
  kisaran_harga: OFFICIAL_PUBLIC_DETAILS.kisaran_harga,
  lokasi: { lat: -7.6079, lng: 110.6545 },
  fasilitas: [
    'Kolam Renang (Swimming Pool)',
    'Gazebo & Area Outdoor',
    'Ruang Indoor Ber-AC',
    'Area Parkir Luas',
    'Mushola & Tempat Wudhu',
    'Toilet Bersih & Ruang Bilas',
    'Wi-Fi Gratis',
    'Venue Acara Khusus (Pernikahan, Gathering, Ulang Tahun)',
  ],
  faq: [],
  kontak: {
    ...OFFICIAL_PUBLIC_DETAILS.kontak,
    email: 'info@restoranmazaya.id',
  },
  media_sosial: OFFICIAL_PUBLIC_DETAILS.media_sosial,
  galeri: [],
};

interface RestaurantContextValue {
  info: RestaurantInfo;
  loading: boolean;
}

const RestaurantContext = createContext<RestaurantContextValue>({
  info: FALLBACK_RESTAURANT,
  loading: true,
});

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [info, setInfo] = useState<RestaurantInfo>(FALLBACK_RESTAURANT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<RestaurantInfo>('/public/restaurant')
      .then((res) => {
        if (active && res.data) {
          setInfo({
            ...res.data,
            profil: {
              ...res.data.profil,
              jam_operasional: OFFICIAL_PUBLIC_DETAILS.jam_operasional,
            },
            alamat: OFFICIAL_PUBLIC_DETAILS.alamat,
            kisaran_harga: OFFICIAL_PUBLIC_DETAILS.kisaran_harga,
            kontak: {
              ...res.data.kontak,
              ...OFFICIAL_PUBLIC_DETAILS.kontak,
            },
            media_sosial: OFFICIAL_PUBLIC_DETAILS.media_sosial,
          });
        }
      })
      .catch(() => {
        // Keep structured fallback with official Mazaya details
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <RestaurantContext.Provider value={{ info, loading }}>
      {children}
    </RestaurantContext.Provider>
  );
};

export function useRestaurant(): RestaurantContextValue {
  return useContext(RestaurantContext);
}
