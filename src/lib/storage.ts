import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getConfig } from './config';

let s3Client: S3Client | null = null;

function getS3Client(): S3Client | null {
  const config = getConfig();
  
  if (!config.s3Endpoint || !config.s3AccessKeyId || !config.s3SecretAccessKey) {
    return null;
  }
  
  if (!s3Client) {
    s3Client = new S3Client({
      region: config.s3Region || 'auto',
      endpoint: config.s3Endpoint,
      credentials: {
        accessKeyId: config.s3AccessKeyId,
        secretAccessKey: config.s3SecretAccessKey,
      },
      forcePathStyle: true, // Required for most S3-compatible services
    });
  }
  
  return s3Client;
}

export async function uploadScreenshot(
  buffer: Buffer,
  filename: string,
  contentType: string
): Promise<string | null> {
  const config = getConfig();
  const client = getS3Client();
  
  if (!client || !config.s3Bucket) {
    console.log('S3 storage not configured, skipping upload');
    return null;
  }
  
  const key = `feedback/${filename}`;
  
  try {
    await client.send(new PutObjectCommand({
      Bucket: config.s3Bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }));
    
    if (config.s3PublicUrl) {
      return `${config.s3PublicUrl}/${key}`;
    }
    
    // Fallback URL construction
    return `${config.s3Endpoint}/${config.s3Bucket}/${key}`;
  } catch (err) {
    console.error('S3 upload failed:', err);
    return null;
  }
}

export async function uploadScreenshotFromDataUrl(dataUrl: string): Promise<string | null> {
  if (!dataUrl.startsWith('data:image')) return null;
  
  const matches = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) return null;
  
  const ext = matches[1] === 'webp' ? 'webp' : 'png';
  const data = matches[2];
  const filename = `screenshot-${Date.now()}.${ext}`;
  const buffer = Buffer.from(data, 'base64');
  const contentType = ext === 'webp' ? 'image/webp' : 'image/png';
  
  return uploadScreenshot(buffer, filename, contentType);
}
