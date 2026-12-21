import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import app from "../src/index";

const testApp = {
  request: async (path: string, init?: RequestInit) =>
    await app.request(path, init, env),
};

describe("Encrypt/Decrypt API", () => {
  describe("POST /api/encrypt", () => {
    it("should encrypt a message successfully", async () => {
      const message = "Hello, World!";

      const response = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(200);

      const data: { id: string } = await response.json();

      expect(data.id).toBeTypeOf("string");
      expect(data.id).toHaveLength(32);
      await expect(env.DOLD.get(data.id)).resolves.not.toBeNull();
      await expect(env.DOLD.get(`doldKey:${data.id}`)).resolves.not.toBeNull();
    });

    it("should encrypt with custom expiration TTL", async () => {
      const message = "Test message";
      const expirationTtl = 7200;
      const requestedAt = Math.floor(Date.now() / 1000);

      const response = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ expirationTtl, message }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const respondedAt = Math.ceil(Date.now() / 1000);

      expect(response.status).toBe(200);

      const { id }: { id: string } = await response.json();
      const { keys } = await env.DOLD.list();

      const expirations = keys
        .filter((key) => key.name === id || key.name === `doldKey:${id}`)
        .map((key) => key.expiration);

      expect(expirations).toHaveLength(2);

      for (const expiration of expirations) {
        expect(expiration).toBeGreaterThanOrEqual(requestedAt + expirationTtl);
        expect(expiration).toBeLessThanOrEqual(respondedAt + expirationTtl);
      }
    });

    it("should return 400 for empty message", async () => {
      const response = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: "" }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });

    it("should return 400 for missing message", async () => {
      const response = await testApp.request("/api/encrypt", {
        body: JSON.stringify({}),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });

    it("should return 400 for invalid JSON", async () => {
      const response = await testApp.request("/api/encrypt", {
        body: "invalid json",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });

    it("should handle non-string message", async () => {
      const response = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: 123 }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });
  });

  describe("POST /api/decrypt", () => {
    it("should decrypt a message successfully", async () => {
      const originalMessage = "Hello, World!";

      const encryptResponse = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: originalMessage }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const { id }: { id: string } = await encryptResponse.json();

      const decryptResponse = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(decryptResponse.status).toBe(200);

      const decryptedData: { message: string } = await decryptResponse.json();

      expect(decryptedData.message).toBe(originalMessage);
      await expect(env.DOLD.get(id)).resolves.toBeNull();
      await expect(env.DOLD.get(`doldKey:${id}`)).resolves.toBeNull();
    });

    it("should handle special characters and unicode", async () => {
      const originalMessage = "Hello! Special chars: áéíóú, 中文, русский";

      const encryptResponse = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: originalMessage }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const { id }: { id: string } = await encryptResponse.json();

      const decryptResponse = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(decryptResponse.status).toBe(200);

      const decryptedData: { message: string } = await decryptResponse.json();

      expect(decryptedData.message).toBe(originalMessage);
    });

    it("should handle long messages", async () => {
      const originalMessage = "A".repeat(5000);

      const encryptResponse = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: originalMessage }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const { id }: { id: string } = await encryptResponse.json();

      const decryptResponse = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(decryptResponse.status).toBe(200);

      const decryptedData: { message: string } = await decryptResponse.json();

      expect(decryptedData.message).toBe(originalMessage);
    });

    it("should return 404 for non-existent secret", async () => {
      const response = await testApp.request("/api/decrypt", {
        body: JSON.stringify({
          id: "nonexistent_id_that_does_not_exist",
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(404);

      const data: { error: string } = await response.json();

      expect(data).toHaveProperty("error");
      expect(data.error).toBe("Secret not found or has expired");
    });

    it("should return 400 for invalid id length", async () => {
      const response = await testApp.request("/api/decrypt", {
        body: JSON.stringify({
          id: "short",
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });

    it("should return 400 for missing fields", async () => {
      const response = await testApp.request("/api/decrypt", {
        body: JSON.stringify({}),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(400);
    });

    it("should delete data after successful decryption (one-time use)", async () => {
      const originalMessage = "One-time secret";

      const encryptResponse = await testApp.request("/api/encrypt", {
        body: JSON.stringify({ message: originalMessage }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const { id }: { id: string } = await encryptResponse.json();

      const firstDecryptResponse = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(firstDecryptResponse.status).toBe(200);

      const secondDecryptResponse = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(secondDecryptResponse.status).toBe(404);
    });
  });

  describe("Edge cases and error handling", () => {
    it("should handle corrupted stored data", async () => {
      const id = "corrupted_data_id_padded_to_32chr";

      await env.DOLD.put(id, "corrupted-json");
      await env.DOLD.put(`doldKey:${id}`, "corrupted-key");

      const response = await testApp.request("/api/decrypt", {
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      expect(response.status).toBe(500);

      const data: { error: string } = await response.json();

      expect(data).toHaveProperty("error");
      expect(data.error).toBe(
        "Decryption failed. The secret may have been tampered with or is invalid."
      );
    });
  });
});
