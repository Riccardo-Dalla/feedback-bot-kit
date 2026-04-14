import { getConfig, validateConfig, uploadScreenshotFromDataUrl, createGitHubIssue, sendTelegramNotification, triggerAgent } from './chunk-VTLJIBDU.mjs';
import { NextResponse } from 'next/server';

async function createFeedback(data) {
  const config = getConfig();
  const validation = validateConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(", ") };
  }
  try {
    let screenshotUrl;
    if (data.screenshot) {
      const url = await uploadScreenshotFromDataUrl(data.screenshot);
      if (url) screenshotUrl = url;
    }
    const issue = await createGitHubIssue(
      data.category,
      data.description,
      screenshotUrl,
      {
        ...data.pageUrl && { "Page URL": data.pageUrl },
        ...data.userAgent && { "User Agent": data.userAgent }
      }
    );
    await sendTelegramNotification({
      description: data.description,
      category: data.category,
      pageUrl: data.pageUrl,
      screenshotUrl,
      issueUrl: issue.html_url
    });
    let agentTriggered = false;
    if (config.agentWebhookUrl) {
      agentTriggered = await triggerAgent({
        type: "feedback_created",
        issue: {
          number: issue.number,
          title: issue.title,
          body: data.description,
          url: issue.html_url,
          labels: issue.labels.map((l) => l.name)
        },
        feedback: {
          category: data.category,
          description: data.description,
          pageUrl: data.pageUrl,
          screenshotUrl
        }
      });
    }
    return {
      success: true,
      issueNumber: issue.number,
      issueUrl: issue.html_url,
      agentTriggered
    };
  } catch (err) {
    console.error("Feedback creation failed:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error"
    };
  }
}
async function POST(request) {
  try {
    const data = await request.json();
    if (!data.description || !data.category) {
      return NextResponse.json(
        { error: "Description and category are required" },
        { status: 400 }
      );
    }
    const result = await createFeedback({
      ...data,
      userAgent: request.headers.get("user-agent") || void 0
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
      issueUrl: result.issueUrl
    });
  } catch (err) {
    console.error("Feedback API error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
async function GET() {
  const config = getConfig();
  const validation = validateConfig(config);
  return NextResponse.json({
    configured: validation.valid,
    features: {
      github: !!config.githubToken && !!config.githubRepo,
      telegram: !!config.telegramBotToken && !!config.telegramChatId,
      screenshots: !!config.s3Endpoint && !!config.s3Bucket,
      agent: !!config.agentWebhookUrl
    }
  });
}

export { GET, POST, createFeedback };
