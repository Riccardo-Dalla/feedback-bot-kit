'use strict';

var clientS3 = require('@aws-sdk/client-s3');

// src/lib/config.ts
function getConfig() {
  const s3Endpoint = process.env.S3_ENDPOINT || (process.env.CLOUDFLARE_ACCOUNT_ID ? `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com` : void 0);
  return {
    githubToken: process.env.GITHUB_TOKEN || "",
    githubRepo: process.env.GITHUB_REPO || "",
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID,
    s3Endpoint,
    s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    s3Bucket: process.env.S3_BUCKET || process.env.CLOUDFLARE_R2_BUCKET,
    s3Region: process.env.S3_REGION || "auto",
    s3PublicUrl: process.env.S3_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL,
    agentWebhookUrl: process.env.FEEDBACK_AGENT_WEBHOOK_URL,
    agentWebhookSecret: process.env.FEEDBACK_AGENT_WEBHOOK_SECRET
  };
}
function validateConfig(config) {
  const errors = [];
  if (!config.githubToken) errors.push("GITHUB_TOKEN is required");
  if (!config.githubRepo) errors.push("GITHUB_REPO is required");
  return { valid: errors.length === 0, errors };
}

// src/lib/github.ts
async function githubApi(endpoint, options = {}) {
  const config = getConfig();
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      "Authorization": `Bearer ${config.githubToken}`,
      "Accept": "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      ...options.headers
    }
  });
  return res.json();
}
async function createGitHubIssue(type, description, screenshotUrl, metadata) {
  const config = getConfig();
  const emoji = type === "bug" ? "\u{1F41B}" : type === "enhancement" ? "\u2728" : "\u2753";
  const title = `[${emoji} ${type.toUpperCase()}] ${description.slice(0, 50)}${description.length > 50 ? "..." : ""}`;
  let body = `## ${emoji} ${type.charAt(0).toUpperCase() + type.slice(1)}

${description}

`;
  if (screenshotUrl) {
    body += `### Screenshot

![Screenshot](${screenshotUrl})

`;
  }
  if (metadata && Object.keys(metadata).length > 0) {
    body += `### Metadata

`;
    for (const [key, value] of Object.entries(metadata)) {
      body += `- **${key}**: ${value}
`;
    }
    body += "\n";
  }
  body += `---
_Submitted via Feedback Bot_`;
  const result = await githubApi(`/repos/${config.githubRepo}/issues`, {
    method: "POST",
    body: JSON.stringify({
      title,
      body,
      labels: [type, "user-feedback"]
    })
  });
  return result;
}
async function listGitHubIssues(filter) {
  const config = getConfig();
  const labelMap = {
    "feedback": "user-feedback",
    "user-feedback": "user-feedback"
  };
  const label = filter ? labelMap[filter] || filter : void 0;
  let endpoint = `/repos/${config.githubRepo}/issues?state=open&per_page=100&sort=created&direction=desc`;
  if (label) {
    endpoint += `&labels=${encodeURIComponent(label)}`;
  }
  const result = await githubApi(endpoint);
  if (!Array.isArray(result)) return { issues: [], total: 0 };
  const allIssues = result.filter((item) => !item.pull_request).map((issue) => ({
    number: issue.number,
    title: issue.title,
    html_url: issue.html_url,
    labels: issue.labels
  }));
  return {
    issues: allIssues.slice(0, 10),
    total: allIssues.length
  };
}
async function closeGitHubIssue(issueNumber) {
  const config = getConfig();
  try {
    await githubApi(`/repos/${config.githubRepo}/issues/${issueNumber}/comments`, {
      method: "POST",
      body: JSON.stringify({ body: "Closed via Feedback Bot" })
    });
    const result = await githubApi(`/repos/${config.githubRepo}/issues/${issueNumber}`, {
      method: "PATCH",
      body: JSON.stringify({ state: "closed" })
    });
    return result.state === "closed";
  } catch {
    return false;
  }
}

// src/lib/telegram.ts
async function sendTelegram(method, body) {
  const config = getConfig();
  if (!config.telegramBotToken) return null;
  const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return res.json();
}
async function sendTelegramNotification(feedback) {
  const config = getConfig();
  if (!config.telegramBotToken || !config.telegramChatId) return;
  const categoryEmoji = {
    bug: "\u{1F41B}",
    enhancement: "\u2728",
    question: "\u2753"
  }[feedback.category] || "\u{1F4DD}";
  const caption = [
    `${categoryEmoji} *${feedback.category.toUpperCase()}*`,
    "",
    feedback.description,
    "",
    feedback.issueUrl ? `\u{1F517} ${feedback.issueUrl}` : ""
  ].filter(Boolean).join("\n");
  try {
    if (feedback.screenshotUrl) {
      const photoRes = await sendTelegram("sendPhoto", {
        chat_id: config.telegramChatId,
        photo: feedback.screenshotUrl,
        caption,
        parse_mode: "Markdown"
      });
      if (!photoRes?.ok) {
        await sendTelegram("sendMessage", {
          chat_id: config.telegramChatId,
          text: caption + (feedback.screenshotUrl ? `

\u{1F4F8} ${feedback.screenshotUrl}` : ""),
          parse_mode: "Markdown"
        });
      }
    } else {
      await sendTelegram("sendMessage", {
        chat_id: config.telegramChatId,
        text: caption,
        parse_mode: "Markdown"
      });
    }
  } catch (err) {
    console.error("Telegram notification failed:", err);
  }
}
async function downloadTelegramFile(fileId) {
  const config = getConfig();
  if (!config.telegramBotToken) return null;
  try {
    const fileInfo = await sendTelegram("getFile", { file_id: fileId });
    if (!fileInfo?.ok) return null;
    const fileUrl = `https://api.telegram.org/file/bot${config.telegramBotToken}/${fileInfo.result.file_path}`;
    const res = await fetch(fileUrl);
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (err) {
    console.error("Failed to download Telegram file:", err);
    return null;
  }
}
var s3Client = null;
function getS3Client() {
  const config = getConfig();
  if (!config.s3Endpoint || !config.s3AccessKeyId || !config.s3SecretAccessKey) {
    return null;
  }
  if (!s3Client) {
    s3Client = new clientS3.S3Client({
      region: config.s3Region || "auto",
      endpoint: config.s3Endpoint,
      credentials: {
        accessKeyId: config.s3AccessKeyId,
        secretAccessKey: config.s3SecretAccessKey
      },
      forcePathStyle: true
      // Required for most S3-compatible services
    });
  }
  return s3Client;
}
async function uploadScreenshot(buffer, filename, contentType) {
  const config = getConfig();
  const client = getS3Client();
  if (!client || !config.s3Bucket) {
    console.log("S3 storage not configured, skipping upload");
    return null;
  }
  const key = `feedback/${filename}`;
  try {
    await client.send(new clientS3.PutObjectCommand({
      Bucket: config.s3Bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType
    }));
    if (config.s3PublicUrl) {
      return `${config.s3PublicUrl}/${key}`;
    }
    return `${config.s3Endpoint}/${config.s3Bucket}/${key}`;
  } catch (err) {
    console.error("S3 upload failed:", err);
    return null;
  }
}
async function uploadScreenshotFromDataUrl(dataUrl) {
  if (!dataUrl.startsWith("data:image")) return null;
  const matches = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) return null;
  const ext = matches[1] === "webp" ? "webp" : "png";
  const data = matches[2];
  const filename = `screenshot-${Date.now()}.${ext}`;
  const buffer = Buffer.from(data, "base64");
  const contentType = ext === "webp" ? "image/webp" : "image/png";
  return uploadScreenshot(buffer, filename, contentType);
}

// src/lib/agent.ts
async function triggerAgent(payload) {
  const config = getConfig();
  if (!config.agentWebhookUrl) {
    return false;
  }
  try {
    const headers = {
      "Content-Type": "application/json"
    };
    if (config.agentWebhookSecret) {
      headers["Authorization"] = `Bearer ${config.agentWebhookSecret}`;
    }
    const res = await fetch(config.agentWebhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: payload.type,
        ...payload,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      })
    });
    if (!res.ok) {
      console.error("Agent trigger failed:", res.status, await res.text());
      return false;
    }
    console.log("Agent triggered successfully");
    return true;
  } catch (err) {
    console.error("Agent trigger error:", err);
    return false;
  }
}
async function triggerGitHubAction(workflowId, inputs) {
  const config = getConfig();
  try {
    const res = await fetch(
      `https://api.github.com/repos/${config.githubRepo}/actions/workflows/${workflowId}/dispatches`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${config.githubToken}`,
          "Accept": "application/vnd.github.v3+json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ref: "main",
          inputs
        })
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

exports.closeGitHubIssue = closeGitHubIssue;
exports.createGitHubIssue = createGitHubIssue;
exports.downloadTelegramFile = downloadTelegramFile;
exports.getConfig = getConfig;
exports.listGitHubIssues = listGitHubIssues;
exports.sendTelegram = sendTelegram;
exports.sendTelegramNotification = sendTelegramNotification;
exports.triggerAgent = triggerAgent;
exports.triggerGitHubAction = triggerGitHubAction;
exports.uploadScreenshot = uploadScreenshot;
exports.uploadScreenshotFromDataUrl = uploadScreenshotFromDataUrl;
exports.validateConfig = validateConfig;
