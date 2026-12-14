import { createRepo } from '../server/repo/index.js';
import { createExpressApp } from '../server/app.js';

// Vercel Serverless Function entrypoint for /api/*
// Uses Supabase PostgreSQL automatically when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured,
// and safely falls back to ephemeral in-memory SQLite preview mode when env vars aren't bound yet.
let cachedApp = null;

function getApp() {
  if (!cachedApp) {
    const hasSupabase = Boolean(
      process.env.SUPABASE_URL &&
        (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.TT_BRIDGE_SECRET)
    );
    const repo = createRepo({
      sqlitePath: hasSupabase ? undefined : ':memory:'
    });
    cachedApp = createExpressApp(repo);
  }
  return cachedApp;
}

export default function handler(req, res) {
  return getApp()(req, res);
}
