import type { DoldApp } from "../src/types";

declare global {
  namespace Cloudflare {
    interface Env {
      DOLD: DoldApp["Bindings"]["DOLD"];
    }
  }
}
