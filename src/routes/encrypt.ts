import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";

import { generateAesKey, encryptMessage, exportKey } from "@/lib/crypto";
import { encryptSchema } from "@/lib/schemas";
import { generateId } from "@/lib/utils";
import type { DoldApp, StoredCiphertext, StoredKey } from "@/types";

const app = new Hono<DoldApp>().post(
  "/",
  zValidator("json", encryptSchema),
  async (c) => {
    try {
      const { message, expirationTtl } = c.req.valid("json");

      const cryptoKey = await generateAesKey();

      const [{ encrypted, iv }, key] = await Promise.all([
        encryptMessage(cryptoKey, message),
        exportKey(cryptoKey),
      ]);

      const id = generateId(32);

      const stored: StoredCiphertext = { encrypted, iv };
      const storedKey: StoredKey = { key };

      await Promise.all([
        c.env.DOLD.put(id, JSON.stringify(stored), { expirationTtl }),
        c.env.DOLD.put(`doldKey:${id}`, JSON.stringify(storedKey), {
          expirationTtl,
        }),
      ]);

      return c.json({ id }, 200);
    } catch {
      return c.json({ error: "Encryption failed" }, 500);
    }
  }
);

export default app;
