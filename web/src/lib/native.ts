import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from "@capacitor/core";

export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Inisialisasi khusus APK: ikon status bar terang (header berlatar biru), bar navigasi mengikuti tema sistem. */
export function initNative(): void {
  if (!isNative()) return;
  SystemBars.setStyle({ style: SystemBarsStyle.Dark, bar: SystemBarType.StatusBar }).catch(() => undefined);
}

export type SaveResult = "shared" | "downloaded" | "cancelled";

/**
 * Simpan/unduh berkas teks.
 * - Web: unduhan blob biasa.
 * - APK: WebView Android TIDAK menangani unduhan blob:, jadi tulis ke cache lalu buka lembar "Bagikan"
 *   (pengguna dapat memilih Simpan ke Drive/Files, WhatsApp, Email, dsb).
 */
export async function saveTextFile(filename: string, text: string, mime = "text/csv"): Promise<SaveResult> {
  if (isNative()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const { uri } = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: filename, url: uri, dialogTitle: "Simpan atau bagikan berkas" });
      return "shared";
    } catch (e) {
      if (/cancel/i.test(String((e as Error)?.message))) return "cancelled";
      throw e;
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
