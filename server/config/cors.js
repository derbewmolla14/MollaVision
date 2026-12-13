export const createCorsOptions = (environment = process.env) => {
  const configuredOrigins = [environment.CLIENT_URL, environment.CLIENT_URLS]
    .filter(Boolean)
    .flatMap((value) => value.split(','))
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = [...new Set([
    ...configuredOrigins,
    'http://localhost:5173',
    'http://localhost:3000',
  ])].map((origin) => origin.replace(/\/+$/, ''));

  return {
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  };
};
