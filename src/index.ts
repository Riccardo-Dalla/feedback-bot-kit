// Components
export { FeedbackButton } from './components/FeedbackButton';
export type { FeedbackButtonProps } from './components/FeedbackButton';

// API handlers
export { POST as feedbackHandler, GET as feedbackStatusHandler, createFeedback } from './api/feedback';
export type { FeedbackData } from './api/feedback';

export { POST as telegramWebhookHandler, GET as telegramWebhookSetup } from './api/telegram-webhook';

// Lib functions for custom integrations
export { createGitHubIssue, listGitHubIssues, closeGitHubIssue } from './lib/github';
export type { GitHubIssue } from './lib/github';

export { sendTelegramNotification, downloadTelegramFile } from './lib/telegram';

export { uploadScreenshot, uploadScreenshotFromDataUrl } from './lib/storage';

export { triggerAgent, triggerGitHubAction } from './lib/agent';
export type { AgentTriggerPayload } from './lib/agent';

export { getConfig, validateConfig } from './lib/config';
export type { FeedbackConfig } from './lib/config';
