import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { connectDatabase } from '../config/db.js';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.join(serverDirectory, '..', '.env');
const rootEnvPath = path.join(serverDirectory, '..', '..', '.env');
dotenv.config({ path: fs.existsSync(serverEnvPath) ? serverEnvPath : rootEnvPath });

const bootstrapAdmin = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in the backend environment.');
  }

  await connectDatabase();
  const existingUser = await User.findOne({ email }).select('+passwordHash');
  if (existingUser) {
    if (existingUser.role !== 'admin') {
      if (!existingUser.passwordHash || !(await bcrypt.compare(password, existingUser.passwordHash))) {
        throw new Error('An account already uses ADMIN_EMAIL. Its existing password must match ADMIN_PASSWORD before it can be promoted.');
      }
      existingUser.role = 'admin';
      existingUser.status = 'active';
      await existingUser.save();
      console.log(`Existing account verified and promoted to administrator: ${email}`);
      return;
    }
    console.log(`Administrator already exists; password left unchanged: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    await User.create({ name: 'Administrator', email, passwordHash, role: 'admin' });
    console.log(`Initial administrator created: ${email}`);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existingAdmin = await User.findOne({ email });
    if (existingAdmin?.role !== 'admin') throw error;
    console.log(`Administrator account was created concurrently; no password was changed: ${email}`);
  }
};

bootstrapAdmin()
  .catch((error) => {
    console.error(`Admin bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.connection.close());
