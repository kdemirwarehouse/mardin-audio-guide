import type { Locale } from "@/lib/i18n/config";
import { formatAudioTime, formatPlaybackRate } from "./format";

export interface AudioPlayerCopy {
  playingOverline: string;
  pausedOverline: string;
  loadingOverline: string;
  errorOverline: string;
  defaultMeta: string;
  playVerb: string;
  pauseVerb: string;
  loadingVerb: string;
  retryVerb: string;
  scrubberLabel: string;
  scrubberValueText: (elapsed: number, duration: number) => string;
  speedButtonLabel: (rate: number) => string;
  speedChangedAnnouncement: (rate: number) => string;
  playingAnnouncement: string;
  pausedAnnouncement: string;
  regionLabel: (title: string) => string;
  miniRegionLabel: (title: string) => string;
  miniPlayingLabel: string;
  miniPausedLabel: string;
  miniLoadingLabel: string;
  miniCloseLabel: string;
  miniExpandLabel: (title: string) => string;
  miniDismissedAnnouncement: string;
  mediaArtist: string;
  errorNetwork: string;
  errorDecode: string;
  errorUnsupported: string;
  errorPlayback: string;
}

const AUDIO_COPY: Record<Locale, AudioPlayerCopy> = {
  tr: {
    playingOverline: "ŞİMDİ ÇALIYOR",
    pausedOverline: "DİNLEMEYE DEVAM ET",
    loadingOverline: "YÜKLENİYOR",
    errorOverline: "SES YÜKLENEMEDİ",
    defaultMeta: "Sesli anlatım",
    playVerb: "Oynat",
    pauseVerb: "Duraklat",
    loadingVerb: "Yükleniyor",
    retryVerb: "Tekrar dene",
    scrubberLabel: "Sesli anlatım konumu",
    scrubberValueText: (elapsed, duration) =>
      `${formatAudioTime(elapsed)} / ${formatAudioTime(duration)}`,
    speedButtonLabel: (rate) => `Oynatma hızı: ${formatPlaybackRate(rate)}`,
    speedChangedAnnouncement: (rate) => `Oynatma hızı ${formatPlaybackRate(rate)} olarak ayarlandı`,
    playingAnnouncement: "Sesli anlatım oynatılıyor",
    pausedAnnouncement: "Sesli anlatım duraklatıldı",
    regionLabel: (title) => `Sesli anlatım oynatıcı: ${title}`,
    miniRegionLabel: (title) => `Mini oynatıcı: ${title}`,
    miniPlayingLabel: "Şimdi çalıyor",
    miniPausedLabel: "Duraklatıldı",
    miniLoadingLabel: "Yükleniyor",
    miniCloseLabel: "Mini oynatıcıyı kapat",
    miniExpandLabel: (title) => `Büyük oynatıcıya git: ${title}`,
    miniDismissedAnnouncement: "Ses duraklatıldı, mini oynatıcı kapatıldı",
    mediaArtist: "Mardin Sesli Rehber",
    errorNetwork: "Ses dosyası yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.",
    errorDecode: "Ses dosyası çözümlenemedi. Sayfayı okumaya devam edebilirsiniz.",
    errorUnsupported: "Bu tarayıcı ses dosyasını oynatamıyor. Metni okuyabilirsiniz.",
    errorPlayback: "Ses oynatılamadı. Tekrar deneyin veya metni okumaya devam edin.",
  },
  en: {
    playingOverline: "NOW PLAYING",
    pausedOverline: "CONTINUE LISTENING",
    loadingOverline: "LOADING",
    errorOverline: "AUDIO UNAVAILABLE",
    defaultMeta: "Audio guide",
    playVerb: "Play",
    pauseVerb: "Pause",
    loadingVerb: "Loading",
    retryVerb: "Try again",
    scrubberLabel: "Audio narration position",
    scrubberValueText: (elapsed, duration) =>
      `${formatAudioTime(elapsed)} / ${formatAudioTime(duration)}`,
    speedButtonLabel: (rate) => `Playback speed: ${formatPlaybackRate(rate)}`,
    speedChangedAnnouncement: (rate) => `Playback speed set to ${formatPlaybackRate(rate)}`,
    playingAnnouncement: "Audio guide playing",
    pausedAnnouncement: "Audio guide paused",
    regionLabel: (title) => `Audio player: ${title}`,
    miniRegionLabel: (title) => `Mini player: ${title}`,
    miniPlayingLabel: "Now playing",
    miniPausedLabel: "Paused",
    miniLoadingLabel: "Loading",
    miniCloseLabel: "Close mini player",
    miniExpandLabel: (title) => `Go to full audio player: ${title}`,
    miniDismissedAnnouncement: "Audio paused, mini player closed",
    mediaArtist: "Mardin Audio Guide",
    errorNetwork: "Could not load audio. Check your connection and try again.",
    errorDecode: "This audio file could not be decoded. You can keep reading the guide.",
    errorUnsupported: "This browser cannot play the audio format. You can read the guide below.",
    errorPlayback: "Audio could not be played. Try again or continue reading the guide.",
  },
};

export function getAudioPlayerCopy(locale: Locale): AudioPlayerCopy {
  return AUDIO_COPY[locale];
}
