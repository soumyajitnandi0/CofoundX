import mongoose from "mongoose";
import { env } from "../config/env.js";

let memoryServerInstance: { stop: () => Promise<boolean | void>; getUri: () => string } | null = null;

export async function connectDatabase(overrideUri?: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  let uri = overrideUri ?? env.MONGODB_URI;

  if (!overrideUri && env.USE_IN_MEMORY_DB) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mongod = await MongoMemoryServer.create();
    memoryServerInstance = mongod;
    uri = mongod.getUri();
  }

  await mongoose.connect(uri, {
    autoIndex: true,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
