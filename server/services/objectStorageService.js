import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

let client;

const getStorageConfig = () => ({
  endpoint: process.env.S3_ENDPOINT?.trim(),
  region: process.env.S3_REGION?.trim() || 'auto',
  bucket: process.env.S3_BUCKET?.trim(),
  accessKeyId: process.env.S3_ACCESS_KEY_ID?.trim(),
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  publicBaseUrl: process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, ''),
});

export const isObjectStorageConfigured = () => {
  const config = getStorageConfig();
  return Boolean(
    config.endpoint
    && config.bucket
    && config.accessKeyId
    && config.secretAccessKey
    && config.publicBaseUrl
  );
};

export const uploadPublicObject = async ({ key, body, contentType }) => {
  const config = getStorageConfig();
  if (!isObjectStorageConfigured()) {
    const error = new Error('Configure S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_PUBLIC_BASE_URL to enable profile image uploads.');
    error.status = 503;
    throw error;
  }

  if (!client) {
    client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  await client.send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));

  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return `${config.publicBaseUrl}/${encodedKey}`;
};
