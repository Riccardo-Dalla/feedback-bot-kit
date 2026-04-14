'use strict';

var chunkNKYDZYSJ_js = require('./chunk-NKYDZYSJ.js');
var server = require('next/server');

async function createFeedback(data) {
  const config = chunkNKYDZYSJ_js.getConfig();
  const validation = chunkNKYDZYSJ_js.validateConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(", ") };
  }
  try {
    let screenshotUrl;
    if (data.screenshot) {
      const url = await chunkNKYDZYSJ_js.uploadScreenshotFromDataUrl(data.screenshot);
      if (url) screenshotUrl = url;
    }
    const issue = await chunkNKYDZYSJ_js.createGitHubIssue(
      data.category,
      data.description,
      screenshotUrl,
      {
        ...data.pageUrl && { "Page URL": data.pageUrl },
        ...data.userAgent && { "User Agent": data.userAgent }
      }
    );
    await chunkNKYDZYSJ_js.sendTelegramNotification({
      description: data.description,
      category: data.category,
      pageUrl: data.pageUrl,
      screenshotUrl,
      issueUrl: issue.html_url
    });
    let agentTriggered = false;
    if (config.agentWebhookUrl) {
      agentTriggered = await chunkNKYDZYSJ_js.triggerAgent({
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
      return server.NextResponse.json(
        { error: "Description and category are required" },
        { status: 400 }
      );
    }
    const result = await createFeedback({
      ...data,
      userAgent: request.headers.get("user-agent") || void 0
    });
    if (!result.success) {
      return server.NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }
    return server.NextResponse.json({
      success: true,
      issueNumber: result.issueNumber,
      issueUrl: result.issueUrl
    });
  } catch (err) {
    console.error("Feedback API error:", err);
    return server.NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
async function GET() {
  const config = chunkNKYDZYSJ_js.getConfig();
  const validation = chunkNKYDZYSJ_js.validateConfig(config);
  return server.NextResponse.json({
    configured: validation.valid,
    features: {
      github: !!config.githubToken && !!config.githubRepo,
      telegram: !!config.telegramBotToken && !!config.telegramChatId,
      screenshots: !!config.s3Endpoint && !!config.s3Bucket,
      agent: !!config.agentWebhookUrl
    }
  });
}

exports.GET = GET;
exports.POST = POST;
exports.createFeedback = createFeedback;
