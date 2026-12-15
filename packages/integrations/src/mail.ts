// Contrato del backend. El adaptador ya está ligado a una conexión autorizada.
export type MailPage = {
  changes: Array<
    | { kind: "removed"; id: string }
    | {
        kind: "message";
        id: string;
        receivedAt: string;
        sender: string;
        subject: string;
        hasAttachments: boolean;
      }
  >;
  checkpoint: { kind: "next" | "delta"; opaque: string };
};

export interface MailProvider {
  page(folder: string, from: { sinceUtc: string } | MailPage["checkpoint"]): Promise<MailPage>;
  // Solo después de aplicar la lista de remitentes y plantillas permitidos.
  content(id: string): Promise<{
    body: { format: "text" | "html"; value: string };
    attachments: Array<{ id: string; mime: string; size: number }>;
  }>;
  attachment(messageId: string, id: string, maxBytes: number): Promise<Uint8Array>;
  disconnect(): Promise<void>;
}
