import { config } from '../config.js';
import { createSqliteRepo } from './sqliteRepo.js';
import { createSupabaseRepo } from './supabaseRepo.js';

export function createRepo({ sqlitePath } = {}) {
  if (!sqlitePath && config.supabaseUrl && config.supabaseServiceKey) {
    return createSupabaseRepo(config.supabaseUrl, config.supabaseServiceKey);
  }
  return createSqliteRepo(sqlitePath || config.sqlitePath);
}
