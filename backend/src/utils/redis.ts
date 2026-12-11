import "dotenv/config";
import { createClient } from "redis";

export const redis = createClient({ url: process.env.REDIS_URL });

redis.on("error", (error) => console.error("Redis error:", error.message));

export async function connectRedis(): Promise<void> {
  if (!redis.isOpen) await redis.connect();
  console.log("Redis connected");
}
