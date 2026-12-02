import type { AdminSourceDetail } from "@/server/admin";
import { SOURCE_TYPE_OPTIONS } from "../_lib/labels";
import { SelectField, TextArea, TextField } from "./form";

/** Fields of the source form (shared by "new source", "edit source" and "create and link"). */
export function SourceFields({ source }: { source?: AdminSourceDetail }) {
  return (
    <>
      <SelectField name="type" label="Tür" required defaultValue={source?.type ?? "BOOK"} options={SOURCE_TYPE_OPTIONS} />
      <TextField name="title" label="Başlık" required defaultValue={source?.title} hint="Kitap, makale ya da sayfa adı." />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="author" label="Yazar" defaultValue={source?.author} />
        <TextField name="publisher" label="Yayıncı / kurum" defaultValue={source?.publisher} />
        <TextField name="year" label="Yıl" inputMode="numeric" defaultValue={source?.year} />
        <TextField name="accessedAt" label="Erişim tarihi" type="date" defaultValue={source?.accessedAt} hint="Çevrimiçi kaynağı en son kontrol ettiğiniz gün." />
      </div>
      <TextField name="url" label="Bağlantı" type="url" defaultValue={source?.url} hint="http:// veya https:// ile başlamalı." />
      <TextArea name="notes" label="Notlar" rows={3} defaultValue={source?.notes} />
    </>
  );
}
