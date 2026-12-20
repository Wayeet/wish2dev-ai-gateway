import { env } from './config/env.config.js';
import { createApp } from './app.js';
import { userService } from './services/user.service.js';

async function main() {
  await userService.ensureInitialAdmin(env.ADMIN_USERNAME, env.ADMIN_PASSWORD, env.ADMIN_RESET_PASSWORD);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 AI-Gateway-Dashboard läuft auf Port ${env.PORT}`);
    console.log(`   LiteLLM: ${env.LITELLM_BASE_URL}`);
    console.log(`   Branding: ${env.BRANDING_CONFIG_PATH}`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} empfangen – fahre herunter …`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('Start fehlgeschlagen:', error);
  process.exit(1);
});
