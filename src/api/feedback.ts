import { NextRequest, NextResponse } from 'next/server';
import { createGitHubIssue } from '../lib/github';
import { sendTelegramNotification } from '../lib/telegram';
import { uploadScreenshotFromDataUrl } from '../lib/storage';
import { triggerAgent } from '../lib/agent';
import { getConfig, validateConfig } from '../lib/config';

export interface FeedbackData {
  description: string;
  category: 'bug' | 'enhancement' | 'question';
  pageUrl?: string;
  screenshot?: string;
  userAgent?: string;
}

interface CreateFeedbackResult {
  success: boolean;
  issueNumber?: number;
  issueUrl?: string;
  agentTriggered?: boolean;
  error?: string;
}

/**
 * Create a feedback submission programmatically
 */
export async function createFeedback(data: FeedbackData): Promise<CreateFeedbackResult> {
  const config = getConfig();
  const validation = validateConfig(config);
  
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(', ') };
  }
  
  try {
    // Upload screenshot if provided
    let screenshotUrl: string | undefined;
    if (data.screenshot) {
      const url = await uploadScreenshotFromDataUrl(data.screenshot);
      if (url) screenshotUrl = url;
    }
    
    // Create GitHub issue
    const issue = await createGitHubIssue(
      data.category,
      data.description,
      screenshotUrl,
      {
        ...(data.pageUrl && { 'Page URL': data.pageUrl }),
        ...(data.userAgent && { 'User Agent': data.userAgent }),
      }
    );
    
    // Send Telegram notification
    await sendTelegramNotification({
      description: data.description,
      category: data.category,
      pageUrl: data.pageUrl,
      screenshotUrl,
      issueUrl: issue.html_url,
    });
    
    // Trigger AI agent if configured
    let agentTriggered = false;
    if (config.agentWebhookUrl) {
      agentTriggered = await triggerAgent({
        type: 'feedback_created',
        issue: {
          number: issue.number,
          title: issue.title,
          body: data.description,
          url: issue.html_url,
          labels: issue.labels.map(l => l.name),
        },
        feedback: {
          category: data.category,
          description: data.description,
          pageUrl: data.pageUrl,
          screenshotUrl,
        },
      });
    }
    
    return {
      success: true,
      issueNumber: issue.number,
      issueUrl: issue.html_url,
      agentTriggered,
    };
  } catch (err) {
    console.error('Feedback creation failed:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}

/**
 * Next.js API route handler for feedback submissions
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const data: FeedbackData = await request.json();
    
    if (!data.description || !data.category) {
      return NextResponse.json(
        { error: 'Description and category are required' },
        { status: 400 }
      );
    }
    
    const result = await createFeedback({
      ...data,
      userAgent: request.headers.get('user-agent') || undefined,
    });
    
    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      success: true,
      issueNumber: result.issueNumber,
      issueUrl: result.issueUrl,
    });
  } catch (err) {
    console.error('Feedback API error:', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(): Promise<NextResponse> {
  const config = getConfig();
  const validation = validateConfig(config);
  
  return NextResponse.json({
    configured: validation.valid,
    features: {
      github: !!config.githubToken && !!config.githubRepo,
      telegram: !!config.telegramBotToken && !!config.telegramChatId,
      screenshots: !!config.s3Endpoint && !!config.s3Bucket,
      agent: !!config.agentWebhookUrl,
    },
  });
}
