import { NextRequest, NextResponse } from 'next/server';
import { sendTelegram, downloadTelegramFile } from '../lib/telegram';
import { createGitHubIssue, listGitHubIssues, closeGitHubIssue } from '../lib/github';
import { uploadScreenshot } from '../lib/storage';
import { triggerAgent } from '../lib/agent';
import { getConfig } from '../lib/config';

interface TelegramUpdate {
  message?: {
    chat: { id: number };
    from?: { id: number; username?: string; first_name?: string };
    text?: string;
    photo?: { file_id: string }[];
    reply_to_message?: { text?: string };
  };
  callback_query?: {
    id: string;
    from: { id: number };
    message: { chat: { id: number }; message_id: number; text?: string };
    data: string;
  };
}

interface PendingFeedback {
  type: string;
  chatId: number;
  messageId: number;
}

const pendingFeedback = new Map<number, PendingFeedback>();

export async function POST(request: NextRequest): Promise<NextResponse> {
  const config = getConfig();
  
  if (!config.telegramBotToken) {
    return NextResponse.json({ error: 'Bot not configured' }, { status: 500 });
  }

  try {
    const update: TelegramUpdate = await request.json();
    
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    } else if (update.message) {
      await handleMessage(update.message);
    }
    
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Telegram webhook error:', err);
    return NextResponse.json({ ok: true });
  }
}

async function handleMessage(msg: NonNullable<TelegramUpdate['message']>) {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text?.trim() || '';
  
  // Handle photo messages (screenshot submission)
  if (msg.photo && userId) {
    const pending = pendingFeedback.get(userId);
    if (pending) {
      await handlePhotoSubmission(chatId, msg.photo, pending);
      return;
    }
  }
  
  // Handle commands
  if (text.startsWith('/')) {
    const [cmd, ...args] = text.split(/\s+/);
    
    switch (cmd.toLowerCase()) {
      case '/start':
        await sendTelegram('sendMessage', {
          chat_id: chatId,
          text: `🤖 *Feedback Bot*\n\nCommands:\n• /new - Submit feedback\n• /issues - List open issues\n• /close <num> - Close an issue`,
          parse_mode: 'Markdown',
        });
        break;
        
      case '/new':
        await sendTelegram('sendMessage', {
          chat_id: chatId,
          text: 'Select feedback type:',
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🐛 Bug', callback_data: 'type:bug' },
                { text: '✨ Enhancement', callback_data: 'type:enhancement' },
                { text: '❓ Question', callback_data: 'type:question' },
              ],
            ],
          },
        });
        break;
        
      case '/issues':
        await handleIssuesList(chatId, args[0]);
        break;
        
      case '/close':
        if (args[0]) {
          await handleCloseIssue(chatId, parseInt(args[0], 10));
        } else {
          await sendTelegram('sendMessage', {
            chat_id: chatId,
            text: 'Usage: /close <issue_number>',
          });
        }
        break;
    }
    return;
  }
  
  // Handle description reply
  if (userId && msg.reply_to_message?.text?.includes('Describe the')) {
    const pending = pendingFeedback.get(userId);
    if (pending && text) {
      await handleDescriptionSubmission(chatId, userId, text, pending);
    }
  }
}

async function handleCallbackQuery(query: NonNullable<TelegramUpdate['callback_query']>) {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data;
  const messageId = query.message.message_id;
  
  await sendTelegram('answerCallbackQuery', { callback_query_id: query.id });
  
  if (data.startsWith('type:')) {
    const type = data.split(':')[1];
    const emoji = type === 'bug' ? '🐛' : type === 'enhancement' ? '✨' : '❓';
    
    pendingFeedback.set(userId, { type, chatId, messageId });
    
    await sendTelegram('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: `${emoji} *${type.toUpperCase()}* selected`,
      parse_mode: 'Markdown',
    });
    
    await sendTelegram('sendMessage', {
      chat_id: chatId,
      text: `Describe the ${type}:`,
      reply_markup: { force_reply: true },
    });
  }
}

async function handleDescriptionSubmission(
  chatId: number,
  userId: number,
  description: string,
  pending: PendingFeedback
) {
  pendingFeedback.delete(userId);
  
  await sendTelegram('sendMessage', {
    chat_id: chatId,
    text: '📸 Add a screenshot? Send a photo now or tap Skip.',
    reply_markup: {
      inline_keyboard: [[
        { text: 'Skip', callback_data: `submit:${pending.type}:${description.slice(0, 100)}` },
      ]],
    },
  });
  
  pendingFeedback.set(userId, {
    ...pending,
    type: `${pending.type}:${description}`,
  });
}

async function handlePhotoSubmission(
  chatId: number,
  photos: { file_id: string }[],
  pending: PendingFeedback
) {
  const [type, description] = pending.type.split(':');
  
  if (!description) {
    await sendTelegram('sendMessage', { chat_id: chatId, text: 'Please send description first.' });
    return;
  }
  
  await sendTelegram('sendMessage', { chat_id: chatId, text: '⏳ Creating issue...' });
  
  let screenshotUrl: string | undefined;
  const largestPhoto = photos[photos.length - 1];
  const photoBuffer = await downloadTelegramFile(largestPhoto.file_id);
  
  if (photoBuffer) {
    screenshotUrl = await uploadScreenshot(photoBuffer, `telegram-${Date.now()}.jpg`, 'image/jpeg') || undefined;
  }
  
  const issue = await createGitHubIssue(type, description, screenshotUrl, {
    Source: 'Telegram Bot',
  });
  
  pendingFeedback.delete(pending.chatId);
  
  await triggerAgentIfConfigured(issue, type, description, screenshotUrl);
  
  await sendTelegram('sendMessage', {
    chat_id: chatId,
    text: `✅ Issue #${issue.number} created!\n🔗 ${issue.html_url}`,
  });
}

async function handleIssuesList(chatId: number, filter?: string) {
  const { issues, total } = await listGitHubIssues(filter);
  
  if (issues.length === 0) {
    await sendTelegram('sendMessage', {
      chat_id: chatId,
      text: filter ? `No open ${filter} issues.` : 'No open issues.',
    });
    return;
  }
  
  const header = filter 
    ? `📋 *${total} ${filter} issues* (showing ${issues.length}):\n\n`
    : `📋 *${total} open issues* (showing ${issues.length}):\n\n`;
  
  const list = issues.map(i => `• #${i.number}: ${i.title.slice(0, 50)}`).join('\n');
  
  await sendTelegram('sendMessage', {
    chat_id: chatId,
    text: header + list,
    parse_mode: 'Markdown',
  });
}

async function handleCloseIssue(chatId: number, issueNumber: number) {
  if (isNaN(issueNumber)) {
    await sendTelegram('sendMessage', { chat_id: chatId, text: 'Invalid issue number.' });
    return;
  }
  
  const success = await closeGitHubIssue(issueNumber);
  
  await sendTelegram('sendMessage', {
    chat_id: chatId,
    text: success ? `✅ Issue #${issueNumber} closed.` : `❌ Failed to close issue #${issueNumber}.`,
  });
}

async function triggerAgentIfConfigured(
  issue: { number: number; title: string; html_url: string; labels: { name: string }[] },
  type: string,
  description: string,
  screenshotUrl?: string
) {
  const config = getConfig();
  if (!config.agentWebhookUrl) return;
  
  await triggerAgent({
    type: 'feedback_created',
    issue: {
      number: issue.number,
      title: issue.title,
      body: description,
      url: issue.html_url,
      labels: issue.labels.map(l => l.name),
    },
    feedback: {
      category: type,
      description,
      screenshotUrl,
    },
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const config = getConfig();
  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  
  if (!config.telegramBotToken) {
    return NextResponse.json({ error: 'TELEGRAM_BOT_TOKEN not set' }, { status: 500 });
  }
  
  if (action === 'setup') {
    const origin = url.origin;
    const webhookUrl = `${origin}${url.pathname}`;
    
    const result = await fetch(
      `https://api.telegram.org/bot${config.telegramBotToken}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message', 'callback_query'],
        }),
      }
    ).then(r => r.json());
    
    return NextResponse.json(result);
  }
  
  if (action === 'info') {
    const result = await fetch(
      `https://api.telegram.org/bot${config.telegramBotToken}/getWebhookInfo`
    ).then(r => r.json());
    
    return NextResponse.json(result);
  }
  
  return NextResponse.json({
    status: 'ok',
    commands: ['setup', 'info'],
  });
}
