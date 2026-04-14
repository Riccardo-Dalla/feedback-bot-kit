'use strict';

var chunkNKYDZYSJ_js = require('./chunk-NKYDZYSJ.js');
var server = require('next/server');

var pendingFeedback = /* @__PURE__ */ new Map();
async function POST(request) {
  const config = chunkNKYDZYSJ_js.getConfig();
  if (!config.telegramBotToken) {
    return server.NextResponse.json({ error: "Bot not configured" }, { status: 500 });
  }
  try {
    const update = await request.json();
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    } else if (update.message) {
      await handleMessage(update.message);
    }
    return server.NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return server.NextResponse.json({ ok: true });
  }
}
async function handleMessage(msg) {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text?.trim() || "";
  if (msg.photo && userId) {
    const pending = pendingFeedback.get(userId);
    if (pending) {
      await handlePhotoSubmission(chatId, msg.photo, pending);
      return;
    }
  }
  if (text.startsWith("/")) {
    const [cmd, ...args] = text.split(/\s+/);
    switch (cmd.toLowerCase()) {
      case "/start":
        await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
          chat_id: chatId,
          text: `\u{1F916} *Feedback Bot*

Commands:
\u2022 /new - Submit feedback
\u2022 /issues - List open issues
\u2022 /close <num> - Close an issue`,
          parse_mode: "Markdown"
        });
        break;
      case "/new":
        await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
          chat_id: chatId,
          text: "Select feedback type:",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "\u{1F41B} Bug", callback_data: "type:bug" },
                { text: "\u2728 Enhancement", callback_data: "type:enhancement" },
                { text: "\u2753 Question", callback_data: "type:question" }
              ]
            ]
          }
        });
        break;
      case "/issues":
        await handleIssuesList(chatId, args[0]);
        break;
      case "/close":
        if (args[0]) {
          await handleCloseIssue(chatId, parseInt(args[0], 10));
        } else {
          await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "Usage: /close <issue_number>"
          });
        }
        break;
    }
    return;
  }
  if (userId && msg.reply_to_message?.text?.includes("Describe the")) {
    const pending = pendingFeedback.get(userId);
    if (pending && text) {
      await handleDescriptionSubmission(chatId, userId, text, pending);
    }
  }
}
async function handleCallbackQuery(query) {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data;
  const messageId = query.message.message_id;
  await chunkNKYDZYSJ_js.sendTelegram("answerCallbackQuery", { callback_query_id: query.id });
  if (data.startsWith("type:")) {
    const type = data.split(":")[1];
    const emoji = type === "bug" ? "\u{1F41B}" : type === "enhancement" ? "\u2728" : "\u2753";
    pendingFeedback.set(userId, { type, chatId, messageId });
    await chunkNKYDZYSJ_js.sendTelegram("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: `${emoji} *${type.toUpperCase()}* selected`,
      parse_mode: "Markdown"
    });
    await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
      chat_id: chatId,
      text: `Describe the ${type}:`,
      reply_markup: { force_reply: true }
    });
  }
}
async function handleDescriptionSubmission(chatId, userId, description, pending) {
  pendingFeedback.delete(userId);
  await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
    chat_id: chatId,
    text: "\u{1F4F8} Add a screenshot? Send a photo now or tap Skip.",
    reply_markup: {
      inline_keyboard: [[
        { text: "Skip", callback_data: `submit:${pending.type}:${description.slice(0, 100)}` }
      ]]
    }
  });
  pendingFeedback.set(userId, {
    ...pending,
    type: `${pending.type}:${description}`
  });
}
async function handlePhotoSubmission(chatId, photos, pending) {
  const [type, description] = pending.type.split(":");
  if (!description) {
    await chunkNKYDZYSJ_js.sendTelegram("sendMessage", { chat_id: chatId, text: "Please send description first." });
    return;
  }
  await chunkNKYDZYSJ_js.sendTelegram("sendMessage", { chat_id: chatId, text: "\u23F3 Creating issue..." });
  let screenshotUrl;
  const largestPhoto = photos[photos.length - 1];
  const photoBuffer = await chunkNKYDZYSJ_js.downloadTelegramFile(largestPhoto.file_id);
  if (photoBuffer) {
    screenshotUrl = await chunkNKYDZYSJ_js.uploadScreenshot(photoBuffer, `telegram-${Date.now()}.jpg`, "image/jpeg") || void 0;
  }
  const issue = await chunkNKYDZYSJ_js.createGitHubIssue(type, description, screenshotUrl, {
    Source: "Telegram Bot"
  });
  pendingFeedback.delete(pending.chatId);
  await triggerAgentIfConfigured(issue, type, description, screenshotUrl);
  await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
    chat_id: chatId,
    text: `\u2705 Issue #${issue.number} created!
\u{1F517} ${issue.html_url}`
  });
}
async function handleIssuesList(chatId, filter) {
  const { issues, total } = await chunkNKYDZYSJ_js.listGitHubIssues(filter);
  if (issues.length === 0) {
    await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
      chat_id: chatId,
      text: filter ? `No open ${filter} issues.` : "No open issues."
    });
    return;
  }
  const header = filter ? `\u{1F4CB} *${total} ${filter} issues* (showing ${issues.length}):

` : `\u{1F4CB} *${total} open issues* (showing ${issues.length}):

`;
  const list = issues.map((i) => `\u2022 #${i.number}: ${i.title.slice(0, 50)}`).join("\n");
  await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
    chat_id: chatId,
    text: header + list,
    parse_mode: "Markdown"
  });
}
async function handleCloseIssue(chatId, issueNumber) {
  if (isNaN(issueNumber)) {
    await chunkNKYDZYSJ_js.sendTelegram("sendMessage", { chat_id: chatId, text: "Invalid issue number." });
    return;
  }
  const success = await chunkNKYDZYSJ_js.closeGitHubIssue(issueNumber);
  await chunkNKYDZYSJ_js.sendTelegram("sendMessage", {
    chat_id: chatId,
    text: success ? `\u2705 Issue #${issueNumber} closed.` : `\u274C Failed to close issue #${issueNumber}.`
  });
}
async function triggerAgentIfConfigured(issue, type, description, screenshotUrl) {
  const config = chunkNKYDZYSJ_js.getConfig();
  if (!config.agentWebhookUrl) return;
  await chunkNKYDZYSJ_js.triggerAgent({
    type: "feedback_created",
    issue: {
      number: issue.number,
      title: issue.title,
      body: description,
      url: issue.html_url,
      labels: issue.labels.map((l) => l.name)
    },
    feedback: {
      category: type,
      description,
      screenshotUrl
    }
  });
}
async function GET(request) {
  const config = chunkNKYDZYSJ_js.getConfig();
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  if (!config.telegramBotToken) {
    return server.NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not set" }, { status: 500 });
  }
  if (action === "setup") {
    const origin = url.origin;
    const webhookUrl = `${origin}${url.pathname}`;
    const result = await fetch(
      `https://api.telegram.org/bot${config.telegramBotToken}/setWebhook`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ["message", "callback_query"]
        })
      }
    ).then((r) => r.json());
    return server.NextResponse.json(result);
  }
  if (action === "info") {
    const result = await fetch(
      `https://api.telegram.org/bot${config.telegramBotToken}/getWebhookInfo`
    ).then((r) => r.json());
    return server.NextResponse.json(result);
  }
  return server.NextResponse.json({
    status: "ok",
    commands: ["setup", "info"]
  });
}

exports.GET = GET;
exports.POST = POST;
