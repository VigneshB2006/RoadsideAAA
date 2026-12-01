import http from "http";
import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { verifyAuthSchemaIndexes } from "./scripts/migrate-auth-schema";
import { initSocket } from "./socket";

async function bootstrap() {
  await connectDatabase();
  try {
    const authIndexVerification = await verifyAuthSchemaIndexes();
    if (authIndexVerification.issues.length > 0) {
      console.warn(
        "[auth-schema] index verification found issues; starting API without running a migration",
        JSON.stringify(authIndexVerification, null, 2),
      );
    } else {
      console.log(
        "[auth-schema] startup index verification passed",
        JSON.stringify(authIndexVerification, null, 2),
      );
    }
  } catch (error) {
    const errorRecord = typeof error === "object" && error !== null ? error : undefined;
    const errorCode = errorRecord && "code" in errorRecord &&
      (typeof errorRecord.code === "number" || typeof errorRecord.code === "string")
      ? errorRecord.code
      : "unavailable";
    console.warn(
      "[auth-schema] index inspection failed; starting API without running a migration",
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode,
      },
    );
  }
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
