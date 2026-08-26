import { apiGet, apiSend } from "./api";

export interface KeyStatus {
  custom: boolean;
  last4?: string;
  defaultAvailable: boolean;
}

export interface KeysStatus {
  openrouter: KeyStatus;
  fal: KeyStatus;
}

export function fetchKeys(): Promise<KeysStatus> {
  return apiGet<KeysStatus>("/keys");
}

/** Empty string clears a key back to the app default; omitted leaves it. */
export function saveKeys(patch: {
  openrouterKey?: string;
  falKey?: string;
}): Promise<KeysStatus> {
  return apiSend<KeysStatus>("PUT", "/keys", patch);
}
