// TR / EN texts of the "save offline" screens (T18). Same layout as `features/audio-player/copy.ts`.
import type { Locale } from "@/lib/i18n/config";
import type { OfflineErrorCode } from "@/lib/offline/store";

export interface OfflineCopy {
  /** Place page button. */
  save: string;
  saveHint: string;
  saving: (percent: number) => string;
  savingAnnouncement: (percent: number) => string;
  saved: string;
  savedAnnouncement: string;
  savedHint: string;
  remove: string;
  removedAnnouncement: string;
  cancel: string;
  retry: string;
  needsConnection: string;
  progressLabel: string;
  errors: Record<OfflineErrorCode, string>;

  /** Home page panel. */
  panelHeading: string;
  panelIntro: string;
  panelOpen: string;
  panelClose: string;
  listLabel: string;
  loadingList: string;
  listFailed: string;
  listEmpty: string;
  selectAll: string;
  clearSelection: string;
  saveSelected: (count: number) => string;
  savingMany: (done: number, total: number) => string;
  audioMeta: (duration: string) => string;
  textOnly: string;
  removeLabel: (title: string) => string;
  savedCount: (count: number, size: string) => string;
  storageLine: (used: string, free: string | null) => string;
  persistedNote: string;
  dataSaverNote: string;

  /** Offline page. */
  savedListHeading: string;
  savedListEmpty: string;
  savedListHint: string;
}

const COPY: Record<Locale, OfflineCopy> = {
  tr: {
    save: "Çevrimdışı kaydet",
    saveHint: "Metin ve sesli anlatım bu cihaza indirilir; internet olmadan da açılır.",
    saving: (percent) => `İndiriliyor… %${percent}`,
    savingAnnouncement: (percent) => `İndiriliyor, yüzde ${percent}`,
    saved: "Çevrimdışı kaydedildi",
    savedAnnouncement: "Bu yapı çevrimdışı kullanım için kaydedildi.",
    savedHint: "İnternet olmadan da açılır ve çalar.",
    remove: "Kaldır",
    removedAnnouncement: "Bu yapı cihazdan kaldırıldı.",
    cancel: "İptal",
    retry: "Tekrar dene",
    needsConnection: "Kaydetmek için internete bağlanın.",
    progressLabel: "İndirme durumu",
    errors: {
      page: "Sayfa kaydedilemedi.",
      file: "Bazı dosyalar indirilemedi.",
      audio: "Ses dosyası indirilemedi.",
      quota: "Cihazda yeterli yer yok.",
      network: "Bağlantı koptu.",
      aborted: "İndirme iptal edildi.",
    },

    panelHeading: "Çevrimdışı rota",
    panelIntro:
      "Sokakta internet zayıfsa yapıları önceden kaydedin. Metin ve sesli anlatımlar uçak modunda da açılır.",
    panelOpen: "Yapıları seç",
    panelClose: "Listeyi kapat",
    listLabel: "Çevrimdışı kaydedilebilecek yapılar",
    loadingList: "Liste yükleniyor…",
    listFailed: "Liste alınamadı. Bağlantınızı kontrol edip tekrar deneyin.",
    listEmpty: "Kaydedilecek yapı henüz yok.",
    selectAll: "Tümünü seç",
    clearSelection: "Seçimi kaldır",
    saveSelected: (count) => `Seçilenleri kaydet (${count})`,
    savingMany: (done, total) => `${total} yapıdan ${done} tanesi kaydedildi`,
    audioMeta: (duration) => `Sesli anlatım · ${duration}`,
    textOnly: "Yalnızca metin",
    removeLabel: (title) => `${title} yapısını cihazdan kaldır`,
    savedCount: (count, size) => `${count} yapı kayıtlı · ${size}`,
    storageLine: (used, free) =>
      free ? `Bu cihazda ${used} kullanılıyor · yaklaşık ${free} boş` : `Bu cihazda ${used} kullanılıyor`,
    persistedNote: "Tarayıcı bu kayıtları yer daralınca silmeyecek.",
    dataSaverNote: "Veri tasarrufu açık: indirmeler yalnızca siz isteyince başlar.",

    savedListHeading: "Cihazınıza kaydedilen yapılar",
    savedListEmpty: "Henüz çevrimdışı kaydedilmiş yapı yok.",
    savedListHint: "İnternet varken ana sayfadaki “Çevrimdışı rota” bölümünden yapıları kaydedebilirsiniz.",
  },
  en: {
    save: "Save for offline",
    saveHint: "The text and the audio guide are downloaded to this device and open without internet.",
    saving: (percent) => `Downloading… ${percent}%`,
    savingAnnouncement: (percent) => `Downloading, ${percent} percent`,
    saved: "Saved for offline",
    savedAnnouncement: "This place is saved for offline use.",
    savedHint: "It opens and plays without internet.",
    remove: "Remove",
    removedAnnouncement: "This place was removed from the device.",
    cancel: "Cancel",
    retry: "Try again",
    needsConnection: "Connect to the internet to save.",
    progressLabel: "Download progress",
    errors: {
      page: "The page could not be saved.",
      file: "Some files could not be downloaded.",
      audio: "The audio file could not be downloaded.",
      quota: "There is not enough space on this device.",
      network: "The connection was lost.",
      aborted: "The download was cancelled.",
    },

    panelHeading: "Offline route",
    panelIntro:
      "Where the signal is weak, save places in advance. Text and audio guides also open in airplane mode.",
    panelOpen: "Choose places",
    panelClose: "Close the list",
    listLabel: "Places you can save for offline use",
    loadingList: "Loading the list…",
    listFailed: "The list could not be loaded. Check your connection and try again.",
    listEmpty: "There are no places to save yet.",
    selectAll: "Select all",
    clearSelection: "Clear selection",
    saveSelected: (count) => `Save selected (${count})`,
    savingMany: (done, total) => `${done} of ${total} places saved`,
    audioMeta: (duration) => `Audio guide · ${duration}`,
    textOnly: "Text only",
    removeLabel: (title) => `Remove ${title} from this device`,
    savedCount: (count, size) => `${count} saved · ${size}`,
    storageLine: (used, free) =>
      free ? `${used} used on this device · about ${free} free` : `${used} used on this device`,
    persistedNote: "The browser will not delete these when space runs low.",
    dataSaverNote: "Data Saver is on: downloads only start when you ask for them.",

    savedListHeading: "Places saved on this device",
    savedListEmpty: "No places are saved for offline use yet.",
    savedListHint: "While online, save places from the “Offline route” section on the home page.",
  },
};

export function getOfflineCopy(locale: Locale): OfflineCopy {
  return COPY[locale];
}
