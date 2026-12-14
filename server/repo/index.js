import { config } from '../config.js';
import { createSqliteRepo } from './sqliteRepo.js';
import { createSupabaseRepo } from './supabaseRepo.js';

export function createRepo({ sqlitePath } = {}) {
  if (!sqlitePath && config.supabaseUrl && (config.supabaseServiceKey || config.bridgeSecret)) {
    return createSupabaseRepo(config.supabaseUrl, config.supabaseServiceKey, config.bridgeSecret);
  }
  return createSqliteRepo(sqlitePath || config.sqlitePath);
}
