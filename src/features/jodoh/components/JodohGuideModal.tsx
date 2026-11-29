import { AppDialog } from '@/components/ui/AppDialog';

interface JodohGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function JodohGuideModal({ isOpen, onClose }: JodohGuideModalProps) {
  if (!isOpen) return null;

  return (
    <AppDialog
      title="Panduan Tenung Tripramana"
      description="Tenung Tripramana menguraikan kondisi pertemuan pasangan berdasarkan wewaran kelahiran."
      closeLabel="Tutup Panduan"
      onClose={onClose}
    >
      <div className="space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Cara Menggunakan</h3>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Isi nama Anda dan pasangan bila diperlukan. Nama hanya menjadi label profil.</li>
            <li>Pilih tanggal lahir kedua orang.</li>
            <li>Tekan Hitung Tripramana, lalu baca narasi kondisi dan rincian perhitungannya.</li>
          </ol>
        </section>
        <section className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Rumus Tripramana</h3>
          <ol className="list-decimal space-y-1 pl-5 tabular-nums">
            <li>Hitung neptu dari urip Saptawara dan Pancawara, lalu tambahkan urip Sadwara masing-masing orang.</li>
            <li>Jumlahkan nilai kedua orang, lalu cari sisa pembagian 16.</li>
            <li>Cocokkan sisa dengan kondisi Tripramana. Sisa 0 dibaca sebagai kondisi 16.</li>
          </ol>
        </section>
        <section className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50 p-4 tabular-nums dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Contoh Perhitungan</h3>
          <p>Total dari (17 + 5) dan (10 + 3) adalah 35. Sisa pembagian 16 adalah 3.</p>
          <p>Keterangan kondisi 3 berbunyi “Sering mendapat malu dan kecewa”.</p>
        </section>
      </div>
    </AppDialog>
  );
}
