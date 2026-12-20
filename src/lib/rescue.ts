export type RescueGeo = { lat: number; lng: number; accuracy: number | null };
export type RescueMessage = {
  side: "visitor" | "family";
  text: string;
  at: string;
};
export type RescueIncident = {
  id: string;
  started_at: string;
  expires_at: string;
  acknowledged_at: string | null;
  leaving_at: string | null;
  closed_at: string | null;
  queued: boolean;
  geo: RescueGeo | null;
  messages: RescueMessage[];
};
export type FamilyIncident = RescueIncident & { person: string };

export type VisitorCommand =
  | { action: "read" }
  | { action: "start"; key: string; text: string; geo?: RescueGeo }
  | { action: "reply"; id: string; key: string; text: string };
export type FamilyCommand =
  | { action: "ack" | "leave" | "close"; id: string }
  | { action: "reply"; id: string; key: string; text: string };

export function rescueStage(row: RescueIncident) {
  if (row.closed_at) return "closed";
  if (row.leaving_at) return "leaving";
  if (row.acknowledged_at) return "acknowledged";
  return "sent";
}

export function rescueMap(geo: RescueGeo) {
  return `https://maps.google.com/?q=${geo.lat.toFixed(6)},${geo.lng.toFixed(6)}`;
}
