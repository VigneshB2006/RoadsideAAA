import http from "http";
import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { initSocket } from "./socket";

async function bootstrap() {
  await connectDatabase();
  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.PORT, () => {
    console.log(`Roadside AAA API & Socket.IO listening on port ${env.PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start API", error);
  process.exit(1);
});
