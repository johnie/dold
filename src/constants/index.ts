export const APP_NAME = "Dold";

export const MAX_MESSAGE_LENGTH = 5000;
export const DEFAULT_TTL = 3600;

export const TTL_OPTIONS = [
  { label: "5 minutes", value: 300 },
  { label: "1 hour", value: DEFAULT_TTL },
  { label: "24 hours", value: 86_400 },
  { label: "7 days", value: 604_800 },
] as const;
