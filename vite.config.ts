import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage } from "node:http";
import chatHandler from "./api/chat";

const SERVER_ENV_KEYS = ["GROQ_API_KEY", "GROQ_MODEL", "GROQ_BASE_URL"] as const;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Mounts the production `/api/chat` handler in the Vite dev server so
 * `npm run dev` behaves like a Vercel deployment without extra tooling.
 */
function apiDevPlugin(): Plugin {
  return {
    name: "omni-live-api",
    configureServer(server) {
      server.middlewares.use("/api/chat", (req, res) => {
        void (async () => {
          try {
            const controller = new AbortController();
            res.on("close", () => {
              if (!res.writableEnded) controller.abort();
            });

            const headers = new Headers();
            if (req.headers["content-type"]) {
              headers.set("content-type", req.headers["content-type"]);
            }
            if (req.headers["content-length"]) {
              headers.set("content-length", req.headers["content-length"]);
            }

            const method = req.method ?? "GET";
            const hasBody = method !== "GET" && method !== "HEAD";
            let body: ArrayBuffer | undefined;
            if (hasBody) {
              const raw = await readBody(req);
              body = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
            }
            const request = new Request("http://localhost/api/chat", {
              method,
              headers,
              body,
              signal: controller.signal,
            });

            const response = await chatHandler(request);
            res.statusCode = response.status;
            response.headers.forEach((value, key) => {
              if (["content-encoding", "content-length", "transfer-encoding"].includes(key)) {
                return;
              }
              res.setHeader(key, value);
            });
            res.setHeader("cache-control", "no-cache, no-transform");

            if (!response.body) {
              res.end();
              return;
            }

            const reader = response.body.getReader();
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              res.write(Buffer.from(value));
            }
            res.end();
          } catch (error) {
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader("content-type", "application/json; charset=utf-8");
            }
            const message = error instanceof Error ? error.message : "Unknown error";
            res.end(JSON.stringify({ error: `Dev API error: ${message}` }));
          }
        })();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  for (const key of SERVER_ENV_KEYS) {
    if (!process.env[key] && env[key]) {
      process.env[key] = env[key];
    }
  }

  return {
    plugins: [react(), apiDevPlugin()],
    build: {
      target: "es2022",
      cssCodeSplit: true,
    },
  };
});
