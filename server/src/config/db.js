const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

let memoryServer = null;

/**
 * Connect to MongoDB via MONGO_URI, falling back to an embedded MongoMemoryServer
 * in local/dev mode if no external MongoDB instance is reachable.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cfms_salem';
  const useMemoryMode = (process.env.USE_MEMORY_DB || 'auto').toLowerCase();

  if (useMemoryMode !== 'true') {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 2500,
      });
      console.log(`[DB] Connected to MongoDB: ${mongoUri}`);
      return { mode: 'external', uri: mongoUri };
    } catch (err) {
      if (useMemoryMode === 'false') {
        throw err;
      }
      console.warn(`[DB] External MongoDB not reachable (${err.message}). Starting embedded MongoDB...`);
    }
  }

  const { MongoMemoryServer } = require('mongodb-memory-server');
  const dbDir = path.join(__dirname, '../../.data/mongodb');
  fs.mkdirSync(dbDir, { recursive: true });

  try {
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'cfms_salem',
        dbPath: dbDir,
        storageEngine: 'wiredTiger',
      },
    });
  } catch (persistErr) {
    console.warn(`[DB] Persistent memory-server init failed (${persistErr.message}), using ephemeral storage.`);
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'cfms_salem' },
    });
  }

  const memUri = memoryServer.getUri('cfms_salem');
  await mongoose.connect(memUri);
  console.log(`[DB] Connected to embedded MongoDB: ${memUri}`);
  return { mode: 'memory', uri: memUri };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
