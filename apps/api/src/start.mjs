import { createApiServer } from "./server.mjs";
const port = Number(process.env.PORT ?? 4180);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
createApiServer().listen(port, "127.0.0.1", () => console.log("Quincestone API listening on localhost:" + port));
