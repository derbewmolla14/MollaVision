export const createCorsOptions = (environment = process.env) => {
  const configuredOrigins = [environment.CORS_ORIGIN, environment.CLIENT_URL, environment.CLIENT_URLS]
    .filter(Boolean)
    .flatMap((value) => value.split(','))
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = [...new Set([
    ...configuredOrigins,
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:3001',
  ])].map((origin) => origin.replace(/\/+$/, ''));

  return {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      callback(null, allowedOrigins.includes(origin) ? origin : false);
    },
    credentials: true,
  };
};
