import 'dotenv/config';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const app = createApp({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:4200' });

app.listen(port, '0.0.0.0', () => {
  console.log(`Midyearreview AI API listening on http://0.0.0.0:${port}`);
});
