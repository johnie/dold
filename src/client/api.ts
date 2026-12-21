import { hc } from "hono/client";

import type { RouteType } from "@/index";

export const { api } = hc<RouteType>("/");
