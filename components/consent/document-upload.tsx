"use client";

import * as React from "react";
import { FileUp, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { api } from "@/lib/api/client";
import type { Order, UploadedDocument } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";

const ACCEPT = ".pdf,.jpg,.jpeg,.png";
const MAX = 15 * 1024 * 1024;

async function sha256Hex(file: File): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Consent-gated uploader. The file is hashed in the browser (SHA-256) for tamper
 * evidence; in this reference build only metadata + hash are sent to the API.
 */
export function DocumentUpload({
  order,
  uploadedBy,
  onUploaded,
  defaultKind = "PROPERTY_DOCUMENT",
}: {
  order: Order;
  uploadedBy: UploadedDocument["uploadedBy"];
  onUploaded: (o: Order) => void;
  defaultKind?: UploadedDocument["kind"];
}) {
  const { t } = useI18n();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [kind, setKind] = React.useState<UploadedDocument["kind"]>(defaultKind);
  const [authorised, setAuthorised] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const consentActive = !order.consent.withdrawnAt && order.consent.purposes.includes("TITLE_VERIFICATION");

  if (!consentActive) {
    return (
      <p className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
        <Lock className="size-4" /> Uploads disabled — the buyer&apos;s DPDP consent for this order is not active.
      </p>
    );
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX) return setError("File is larger than 15 MB.");
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return setError("Only PDF, JPG or PNG files are accepted.");
    setBusy(true);
    try {
      const sha256 = await sha256Hex(file);
      const res = await api<{ order: Order }>(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: { action: "ADD_DOCUMENT", name: file.name, kind, sizeBytes: file.size, sha256, uploadedBy },
      });
      onUploaded(res.order);
      setAuthorised(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as UploadedDocument["kind"])} className="h-9 w-48" aria-label="Document type">
          <option value="PROPERTY_DOCUMENT">Property document</option>
          <option value="ID_PROOF">ID proof (mask Aadhaar)</option>
          <option value="SURVEY_SKETCH">Survey sketch</option>
          <option value="OTHER">Other</option>
        </NativeSelect>
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="outline" disabled={!authorised || busy} onClick={() => inputRef.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <FileUp />} {t("tracker.upload")}
        </Button>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox id={`auth-${order.id}-${uploadedBy}`} checked={authorised} onCheckedChange={(v) => setAuthorised(v === true)} className="mt-0.5" />
        <label htmlFor={`auth-${order.id}-${uploadedBy}`} className="cursor-pointer text-xs leading-snug text-muted-foreground">
          I confirm I am authorised to share this document (e.g. the seller has permitted sharing their ID), and it will be processed only under the
          consent recorded on {new Date(order.consent.grantedAt).toLocaleDateString("en-IN")}.
        </label>
      </div>
      {error && <p className="text-xs text-flag">{error}</p>}
    </div>
  );
}
