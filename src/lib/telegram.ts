import { getConfig } from './config';

export async function sendTelegram(method: string, body: Record<string, unknown>) {
  const config = getConfig();
  if (!config.telegramBotToken) return null;
  
  const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function sendTelegramNotification(feedback: {
  description: string;
  category: string;
  pageUrl?: string;
  screenshotUrl?: string;
  issueUrl?: string;
}) {
  const config = getConfig();
  if (!config.telegramBotToken || !config.telegramChatId) return;
  
  const categoryEmoji = {
    bug: '🐛',
    enhancement: '✨',
    question: '❓',
  }[feedback.category] || '📝';
  
  const caption = [
    `${categoryEmoji} *${feedback.category.toUpperCase()}*`,
    '',
    feedback.description,
    '',
    feedback.issueUrl ? `🔗 ${feedback.issueUrl}` : '',
  ].filter(Boolean).join('\n');
  
  try {
    if (feedback.screenshotUrl) {
      const photoRes = await sendTelegram('sendPhoto', {
        chat_id: config.telegramChatId,
        photo: feedback.screenshotUrl,
        caption: caption,
        parse_mode: 'Markdown',
      });
      
      if (!photoRes?.ok) {
        await sendTelegram('sendMessage', {
          chat_id: config.telegramChatId,
          text: caption + (feedback.screenshotUrl ? `\n\n📸 ${feedback.screenshotUrl}` : ''),
          parse_mode: 'Markdown',
        });
      }
    } else {
      await sendTelegram('sendMessage', {
        chat_id: config.telegramChatId,
        text: caption,
        parse_mode: 'Markdown',
      });
    }
  } catch (err) {
    console.error('Telegram notification failed:', err);
  }
}

export async function downloadTelegramFile(fileId: string): Promise<Buffer | null> {
  const config = getConfig();
  if (!config.telegramBotToken) return null;
  
  try {
    const fileInfo = await sendTelegram('getFile', { file_id: fileId });
    if (!fileInfo?.ok) return null;
    
    const fileUrl = `https://api.telegram.org/file/bot${config.telegramBotToken}/${fileInfo.result.file_path}`;
    const res = await fetch(fileUrl);
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (err) {
    console.error('Failed to download Telegram file:', err);
    return null;
  }
}
