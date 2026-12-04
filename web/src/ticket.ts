// Signalements (bug, idée de jeu…) : formulaire de Tool Proj (outil de Paname Dev), affiché dans l'appli.
// Le lien du formulaire est secret : il n'est PAS dans le dépôt (public). Il est fourni à la construction du site par le secret
// GitHub `TICKET_FORM_URL` (variable `VITE_TICKET_URL`). Sans lui, l'appli garde les anciens liens vers GitHub.
const BASE: string = import.meta.env.VITE_TICKET_URL ?? "";

export type TicketKind = "bug" | "idea" | "suggestion" | "question";

/** Le formulaire est-il disponible ? */
export const ticketFormAvailable = /^https:\/\/toolproj\.panamedev\.fr\/ticket\.html\?p=[0-9a-f]+$/.test(BASE);

/** Adresse à intégrer dans la fenêtre : sans pied de page, type présélectionné, thème de l'appareil. */
export function ticketUrl(kind: TicketKind, dark: boolean): string {
  return `${BASE}&embed=1&type=${kind}&theme=${dark ? "dark" : "light"}`;
}

export const TICKET_ORIGIN = "https://toolproj.panamedev.fr";

/** Message envoyé par le formulaire quand le ticket est parti ; on ne croit que celui de Tool Proj. */
export function isSentMessage(origin: string, data: unknown): boolean {
  const d = data as { source?: unknown; type?: unknown } | null;
  return origin === TICKET_ORIGIN && !!d && d.source === "toolproj-ticket" && d.type === "sent";
}
