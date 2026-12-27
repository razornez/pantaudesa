/**
 * The village-website scraper sometimes stored menu text ("Statistik Penduduk") or two
 * people at once ("Sutarji Sekretaris Desa Misdi") as the name of the village head.
 * Naming the wrong person is worse than naming nobody, so such values are rejected.
 */
const NOT_IN_A_NAME = new RegExp(
  "(sekretaris|sekertaris)|\\b(" +
    [
      "desa", "kepala", "tidak", "belum", "rekap", "kaur", "kasi", "seksi", "urusan", "perangkat", "pimpinan",
      "babinsa", "bhabinkamtibmas", "bpd", "lpm", "lembaga", "anggota", "pemerintah\\w*", "pemdes", "kecamatan", "kabupaten", "kelurahan",
      "wilayah", "peta", "statistik", "penduduk", "kependudukan", "masyarakat", "warga", "visi", "misi", "sejarah", "profil", "struktur",
      "organisasi", "sotk", "tupoksi", "tugas", "fungsi", "kabar", "berita", "artikel", "agenda", "informasi", "info", "ppid", "dokumen",
      "peraturan", "keputusan", "produk", "hukum", "potensi", "layanan", "pelayanan", "pengaduan", "kontak", "website", "konten", "index",
      "selengkapnya", "tautan", "unduh", "login", "menu", "beranda", "foto", "galeri", "sambutan", "assalamu\\w*", "prestasi", "keuangan",
      "anggaran", "apbdes", "realisasi", "laporan", "tahun", "pembangunan", "hadir", "dan", "atau", "read", "more",
    ].join("|") +
    ")\\b",
  "i",
);

export function isPlausiblePersonName(value: string): boolean {
  const name = value.trim();
  return name.length >= 3 && name.length <= 60 && /^\p{L}/u.test(name) && !/\d/.test(name) && !NOT_IN_A_NAME.test(name);
}
