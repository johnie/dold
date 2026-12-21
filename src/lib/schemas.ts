import { z } from "zod";

import type { StoredCiphertext, StoredKey } from "@/types";

export const TTL_OPTIONS = [
  { label: "5 minutes", value: 300 },
  { label: "1 hour", value: 3600 },
  { label: "24 hours", value: 86_400 },
  { label: "7 days", value: 604_800 },
] as const;

export const encryptSchema = z
  .object({
    expirationTtl: z.number().min(300).optional().default(3600),
    message: z.string().min(1, "Message is required").max(5000),
  })
  .strict();

export const decryptSchema = z
  .object({
    id: z.string().min(32, "ID is required"),
  })
  .strict();

export const storedCiphertextSchema = z.object({
  encrypted: z.string(),
  iv: z.string(),
}) satisfies z.ZodType<StoredCiphertext>;

export const storedKeySchema = z.object({
  key: z.object({
    alg: z.string().optional(),
    ext: z.boolean().optional(),
    k: z.string(),
    key_ops: z.array(z.string()).optional(),
    kty: z.literal("oct"),
  }),
}) satisfies z.ZodType<StoredKey>;

export type EncryptInput = z.infer<typeof encryptSchema>;

export type DecryptInput = z.infer<typeof decryptSchema>;
