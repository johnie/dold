import { z } from "zod";

import { DEFAULT_TTL, MAX_MESSAGE_LENGTH } from "@/constants";
import type { StoredCiphertext, StoredKey } from "@/types";

export const encryptSchema = z
  .object({
    expirationTtl: z.number().min(300).optional().default(DEFAULT_TTL),
    message: z.string().min(1, "Message is required").max(MAX_MESSAGE_LENGTH),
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
