const downloadPath = "/api/admin/qr/sheet";

export function PrintSheetDownload() {
  return (
    <a className="rounded-md border px-4 py-2 font-medium" href={downloadPath} download>
      Baskı sayfasını indir
    </a>
  );
}
