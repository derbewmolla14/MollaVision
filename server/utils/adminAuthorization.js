export const isBootstrapAdmin = (user, configuredEmail = process.env.ADMIN_EMAIL) => (
  Boolean(configuredEmail)
  && user?.email?.toLowerCase() === configuredEmail.trim().toLowerCase()
);

export const canManageTarget = (actor, target, configuredEmail = process.env.ADMIN_EMAIL) => (
  (target.role !== 'admin' && target.email.toLowerCase() !== configuredEmail?.trim().toLowerCase())
  || isBootstrapAdmin(actor, configuredEmail)
);
