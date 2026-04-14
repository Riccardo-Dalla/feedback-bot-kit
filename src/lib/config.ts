export interface FeedbackConfig {
  // GitHub
  githubToken: string;
  githubRepo: string; // format: "owner/repo"
  
  // Telegram (optional)
  telegramBotToken?: string;
  telegramChatId?: string;
  
  // S3-compatible storage for screenshots (optional)
  // Works with Cloudflare R2, AWS S3, MinIO, Backblaze B2, etc.
  s3Endpoint?: string;      // e.g., "https://xxx.r2.cloudflarestorage.com" or "https://s3.amazonaws.com"
  s3AccessKeyId?: string;
  s3SecretAccessKey?: string;
  s3Bucket?: string;
  s3Region?: string;        // default: "auto"
  s3PublicUrl?: string;     // Public URL prefix for uploaded files
  
  // AI Agent trigger (optional)
  agentWebhookUrl?: string;
  agentWebhookSecret?: string;
}

export function getConfig(): FeedbackConfig {
  // Support both new S3_* vars and legacy CLOUDFLARE_* vars for backwards compatibility
  const s3Endpoint = process.env.S3_ENDPOINT || 
    (process.env.CLOUDFLARE_ACCOUNT_ID ? `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  
  return {
    githubToken: process.env.GITHUB_TOKEN || '',
    githubRepo: process.env.GITHUB_REPO || '',
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID,
    s3Endpoint,
    s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    s3Bucket: process.env.S3_BUCKET || process.env.CLOUDFLARE_R2_BUCKET,
    s3Region: process.env.S3_REGION || 'auto',
    s3PublicUrl: process.env.S3_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL,
    agentWebhookUrl: process.env.FEEDBACK_AGENT_WEBHOOK_URL,
    agentWebhookSecret: process.env.FEEDBACK_AGENT_WEBHOOK_SECRET,
  };
}

export function validateConfig(config: FeedbackConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!config.githubToken) errors.push('GITHUB_TOKEN is required');
  if (!config.githubRepo) errors.push('GITHUB_REPO is required');
  
  return { valid: errors.length === 0, errors };
}
