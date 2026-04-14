import * as react_jsx_runtime from 'react/jsx-runtime';
export { FeedbackData, createFeedback, POST as feedbackHandler, GET as feedbackStatusHandler } from './api/feedback.mjs';
export { POST as telegramWebhookHandler, GET as telegramWebhookSetup } from './api/telegram-webhook.mjs';
import 'next/server';

interface FeedbackButtonProps {
    apiEndpoint?: string;
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
    buttonLabel?: string;
    categories?: {
        value: string;
        label: string;
        emoji?: string;
    }[];
    enableScreenshots?: boolean;
    onSubmit?: (data: {
        category: string;
        description: string;
        screenshotUrl?: string;
    }) => void;
    onError?: (error: Error) => void;
    className?: string;
}
declare function FeedbackButton({ apiEndpoint, position, buttonLabel, categories, enableScreenshots, onSubmit, onError, className, }: FeedbackButtonProps): react_jsx_runtime.JSX.Element | null;

interface GitHubIssue {
    number: number;
    title: string;
    html_url: string;
    labels: {
        name: string;
    }[];
}
declare function createGitHubIssue(type: string, description: string, screenshotUrl?: string, metadata?: Record<string, string>): Promise<GitHubIssue>;
declare function listGitHubIssues(filter?: string): Promise<{
    issues: GitHubIssue[];
    total: number;
}>;
declare function closeGitHubIssue(issueNumber: number): Promise<boolean>;

declare function sendTelegramNotification(feedback: {
    description: string;
    category: string;
    pageUrl?: string;
    screenshotUrl?: string;
    issueUrl?: string;
}): Promise<void>;
declare function downloadTelegramFile(fileId: string): Promise<Buffer | null>;

declare function uploadScreenshot(buffer: Buffer, filename: string, contentType: string): Promise<string | null>;
declare function uploadScreenshotFromDataUrl(dataUrl: string): Promise<string | null>;

interface AgentTriggerPayload {
    type: 'feedback_created' | 'feedback_labeled';
    issue: {
        number: number;
        title: string;
        body: string;
        url: string;
        labels: string[];
    };
    feedback: {
        category: string;
        description: string;
        pageUrl?: string;
        screenshotUrl?: string;
    };
}
/**
 * Triggers an AI agent (e.g., Cursor, GitHub Actions) to handle feedback.
 * Set FEEDBACK_AGENT_WEBHOOK_URL to enable.
 *
 * Example webhook endpoints:
 * - Cursor Background Agent: Your MCP server endpoint
 * - GitHub Actions: Repository dispatch webhook
 * - Custom: Any HTTP endpoint that accepts POST
 */
declare function triggerAgent(payload: AgentTriggerPayload): Promise<boolean>;
/**
 * Trigger GitHub Actions workflow dispatch
 */
declare function triggerGitHubAction(workflowId: string, inputs: Record<string, string>): Promise<boolean>;

interface FeedbackConfig {
    githubToken: string;
    githubRepo: string;
    telegramBotToken?: string;
    telegramChatId?: string;
    s3Endpoint?: string;
    s3AccessKeyId?: string;
    s3SecretAccessKey?: string;
    s3Bucket?: string;
    s3Region?: string;
    s3PublicUrl?: string;
    agentWebhookUrl?: string;
    agentWebhookSecret?: string;
}
declare function getConfig(): FeedbackConfig;
declare function validateConfig(config: FeedbackConfig): {
    valid: boolean;
    errors: string[];
};

export { type AgentTriggerPayload, FeedbackButton, type FeedbackButtonProps, type FeedbackConfig, type GitHubIssue, closeGitHubIssue, createGitHubIssue, downloadTelegramFile, getConfig, listGitHubIssues, sendTelegramNotification, triggerAgent, triggerGitHubAction, uploadScreenshot, uploadScreenshotFromDataUrl, validateConfig };
