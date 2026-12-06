/**
 * Active backend data provider selector.
 * Defaults to 'sqlite' (data/schoolpro.db) so all existing records stay active
 * until MongoDB Atlas credentials (MONGODB_URI) are supplied by the user.
 */
import { isMongoConfigured, getMongoReadinessSummary } from '../mongodb/config';

export function getActiveDataProvider() {
  const requested = String(process.env.DATA_PROVIDER || 'sqlite').trim().toLowerCase();
  if (requested === 'mongodb' && isMongoConfigured()) {
    return 'mongodb';
  }
  return 'sqlite';
}

export function getDatabaseReadinessSummary() {
  return getMongoReadinessSummary();
}
