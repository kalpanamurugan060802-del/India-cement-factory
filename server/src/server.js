require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { seedIfEmpty } = require('./seed/seedData');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDB();
  await seedIfEmpty();

  app.listen(PORT, () => {
    console.log(`[CFMS Server] Running on http://localhost:${PORT}`);
    console.log('[CFMS Server] Health check: http://localhost:' + PORT + '/api/health');
  });
}

startServer().catch((err) => {
  console.error('[CFMS Server] Failed to start:', err);
  process.exit(1);
});
