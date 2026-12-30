import app from './app.js';
import connectDB from './config/db.js';
import { initLeaderboardCron } from './cron/leaderboard.cron.js';
import { startAnalyticsCronJobs } from './analytics/cron/aggregateDaily.js';

const PORT = process.env.PORT || 5000;

// Only accept requests once the database can serve them.
await connectDB();

// Initialize Cron Jobs
initLeaderboardCron();
startAnalyticsCronJobs();

app.listen(PORT, process.env.API_BIND_HOST || '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
