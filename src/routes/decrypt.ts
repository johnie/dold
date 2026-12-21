import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";

import { decryptMessage, importKey } from "@/lib/crypto";
import {
  decryptSchema,
  storedCiphertextSchema,
  storedKeySchema,
} from "@/lib/schemas";
import type { DoldApp } from "@/types";

const app = new Hono<DoldApp>().post(
  "/",
  zValidator("json", decryptSchema),
  async (c) => {
    try {
      const { id } = c.req.valid("json");

      const [ciphertext, keyData] = await Promise.all([
        c.env.DOLD.get(id, "json"),
        c.env.DOLD.get(`doldKey:${id}`, "json"),
      ]);

      if (ciphertext === null || keyData === null) {
        return c.json({ error: "Secret not found or has expired" }, 404);
      }

      const { encrypted, iv } = storedCiphertextSchema.parse(ciphertext);
      const { key } = storedKeySchema.parse(keyData);

      const cryptoKey = await importKey(key);
      const decryptedMessage = await decryptMessage(cryptoKey, encrypted, iv);

      await Promise.all([
        c.env.DOLD.delete(id),
        c.env.DOLD.delete(`doldKey:${id}`),
      ]);

      return c.json({ message: decryptedMessage }, 200);
    } catch {
      return c.json(
        {
          error:
            "Decryption failed. The secret may have been tampered with or is invalid.",
        },
        500
      );
    }
  }
);

export default app;
