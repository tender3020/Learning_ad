import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../api/router";

/** React 组件之外使用的 tRPC 客户端 */
export function createApiClient(init?: Pick<RequestInit, "keepalive">) {
  return createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: "/api/trpc",
        transformer: superjson,
        headers() {
          const token = localStorage.getItem("yizhi_token");
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
        fetch(url, options) {
          return fetch(url, { ...options, ...init, credentials: "include" });
        },
      }),
    ],
  });
}
