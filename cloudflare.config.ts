import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "dold",
    compatibilityDate: "2026-12-21",
    entrypoint: "./src/index.tsx",
    env: {
      DOLD: bindings.kv({
        id: "a48ba4dc336c420b8e26ff511e82be23",
      }),
    },
  },
});
