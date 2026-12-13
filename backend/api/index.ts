import type { IncomingMessage, ServerResponse } from "http";
import app from "../src/app";
import { connectRedis } from "../src/utils/redis";

/**
 * Vercel entry point: every request reaches this one function (see
 * vercel.json). It plays the part of server.ts, which is only for running
 * locally: there is no app.listen, Vercel calls this for each request.
 * Redis is connected once per warm instance (connectRedis does nothing when
 * it is already open); the PostgreSQL pool connects on its first query.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await connectRedis();
  app(req, res);
}
