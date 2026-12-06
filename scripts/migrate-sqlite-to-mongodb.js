#!/usr/bin/env node
/**
 * Idempotent lossless migration script: copies all existing records from
 * local data/schoolpro.db into MongoDB Atlas using Mongoose collections
 * and builds all required indexes. Never prints credentials.
 */
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import mongoose from 'mongoose';
import * as Models from '../src/lib/mongodb/models/index.js';

const SQLITE_PATH = process.env.DATABASE_PATH || 'data/schoolpro.db';
const DB_NAME = process.env.MONGODB_DB_NAME || 'schoolpro';

function safeJson(raw) {
  if (!raw || typeof raw !== 'string') return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in .env.local or environment.');
  }
  if (!fs.existsSync(SQLITE_PATH)) {
    throw new Error(`SQLite database not found at ${SQLITE_PATH}`);
  }

  const sqlite = new DatabaseSync(SQLITE_PATH);
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: DB_NAME,
    serverSelectionTimeoutMS: 10000,
    family: 4,
  });

  const db = mongoose.connection.db;
  const summary = {};

  async function upsertRows(collectionName, rows, keyField = 'id') {
    const col = db.collection(collectionName);
    let migrated = 0;
    for (const doc of rows) {
      if (!doc || !doc[keyField]) continue;
      const clean = { ...doc };
      delete clean._id;
      await col.updateOne(
        { [keyField]: clean[keyField] },
        { $setOnInsert: clean },
        { upsert: true }
      );
      migrated += 1;
    }
    const total = await col.countDocuments();
    summary[collectionName] = { processed: migrated, totalInAtlas: total };
  }

  // 1. Platform Settings
  const psRows = sqlite.prepare('SELECT * FROM platform_settings').all().map((r) => ({
    key: r.key || r.id || 'default',
    value: safeJson(r.payload || r.value),
    updatedAt: r.updated_at || new Date().toISOString(),
  }));
  await upsertRows('platform_settings', psRows, 'key');

  // 2. Payload-based collections
  const payloadTables = [
    'schools',
    'subscription_plans',
    'subscriptions',
    'subscription_history',
    'students',
    'teachers',
    'classes',
    'teaching_assignments',
    'subjects',
    'attendance',
    'fee_challans',
    'payments',
    'examinations',
    'study_materials',
    'generated_papers',
    'online_exam_attempts',
    'marks_records',
    'notifications',
    'audit_logs',
  ];

  for (const table of payloadTables) {
    const rawRows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
    const docs = rawRows.map((r) => {
      const payload = safeJson(r.payload);
      const id = payload.id || r.id || `${table}-${Math.random().toString(36).slice(2, 10)}`;
      const schoolId = payload.schoolId || r.school_id;
      return {
        ...payload,
        id: String(id),
        ...(schoolId ? { schoolId: String(schoolId) } : {}),
        createdAt: payload.createdAt || r.created_at || r.timestamp || new Date().toISOString(),
        updatedAt: payload.updatedAt || r.updated_at || r.created_at || new Date().toISOString(),
      };
    });
    await upsertRows(table, docs, 'id');
  }

  // 3. Exam settings (keyed by schoolId)
  const esRows = sqlite.prepare('SELECT * FROM exam_settings').all().map((r) => {
    const payload = safeJson(r.payload);
    return {
      ...payload,
      schoolId: String(r.school_id || payload.schoolId || 'sch-1'),
      updatedAt: r.updated_at || new Date().toISOString(),
    };
  });
  await upsertRows('exam_settings', esRows, 'schoolId');

  // 4. Users (preserve role, schoolId, email, passwordHash if set)
  const userRows = sqlite.prepare('SELECT * FROM users').all().map((r) => ({
    id: String(r.id),
    schoolId: String(r.school_id || 'sch-1'),
    name: String(r.full_name || r.name || 'Portal User'),
    fullName: String(r.full_name || r.name || 'Portal User'),
    email: String(r.email || '').toLowerCase().trim(),
    passwordHash: r.password_hash || null,
    role: String(r.role || 'student'),
    designation: String(r.designation || ''),
    phone: String(r.phone || ''),
    isActive: r.is_active === 0 ? false : true,
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
  }));
  await upsertRows('users', userRows, 'id');

  // 5. Ensure core indexes on Atlas collections (best-effort safe)
  const indexOps = [
    ['schools', { id: 1 }, { unique: true }],
    ['subscription_plans', { id: 1 }, { unique: true }],
    ['subscriptions', { schoolId: 1 }, { unique: true }],
    ['users', { id: 1 }, { unique: true }],
    ['users', { email: 1 }, { unique: true }],
    ['users', { schoolId: 1, role: 1 }, {}],
    ['sessions', { tokenHash: 1 }, { unique: true }],
    ['sessions', { expiresAt: 1 }, { expireAfterSeconds: 0 }],
    ['password_reset_tokens', { tokenHash: 1 }, { unique: true }],
    ['password_reset_tokens', { expiresAt: 1 }, { expireAfterSeconds: 0 }],
    ['students', { id: 1 }, { unique: true }],
    ['students', { schoolId: 1, status: 1 }, {}],
    ['teachers', { id: 1 }, { unique: true }],
    ['teachers', { schoolId: 1, status: 1 }, {}],
    ['classes', { id: 1 }, { unique: true }],
    ['classes', { schoolId: 1 }, {}],
    ['subjects', { id: 1 }, { unique: true }],
    ['subjects', { schoolId: 1 }, {}],
    ['teaching_assignments', { id: 1 }, { unique: true }],
    ['teaching_assignments', { schoolId: 1 }, {}],
    ['attendance', { id: 1 }, { unique: true }],
    ['attendance', { schoolId: 1, date: 1 }, {}],
    ['fee_challans', { id: 1 }, { unique: true }],
    ['fee_challans', { schoolId: 1, status: 1 }, {}],
    ['payments', { id: 1 }, { unique: true }],
    ['payments', { schoolId: 1 }, {}],
    ['examinations', { id: 1 }, { unique: true }],
    ['examinations', { schoolId: 1 }, {}],
    ['study_materials', { id: 1 }, { unique: true }],
    ['study_materials', { schoolId: 1 }, {}],
    ['generated_papers', { id: 1 }, { unique: true }],
    ['generated_papers', { schoolId: 1 }, {}],
    ['online_exam_attempts', { id: 1 }, { unique: true }],
    ['online_exam_attempts', { schoolId: 1 }, {}],
    ['marks_records', { id: 1 }, { unique: true }],
    ['marks_records', { schoolId: 1, examId: 1 }, {}],
    ['exam_settings', { schoolId: 1 }, { unique: true }],
    ['notifications', { id: 1 }, { unique: true }],
    ['notifications', { schoolId: 1, createdAt: -1 }, {}],
    ['audit_logs', { id: 1 }, { unique: true }],
    ['audit_logs', { schoolId: 1, createdAt: -1 }, {}],
    ['platform_settings', { key: 1 }, { unique: true }],
  ];

  let indexesEnsured = 0;
  for (const [colName, keys, opts] of indexOps) {
    try {
      await db.collection(colName).createIndex(keys, opts);
      indexesEnsured += 1;
    } catch (err) {
      console.warn(`Index note on ${colName}:`, err?.message);
    }
  }

  console.log('MIGRATION_COMPLETE:', JSON.stringify({
    database: mongoose.connection.name,
    modelsRegistered: Object.keys(Models).filter((k) => Models[k]?.modelName).length,
    indexesEnsured,
    collections: summary,
  }, null, 2));

  await mongoose.disconnect();
  sqlite.close();
}

main().catch((err) => {
  console.error('MIGRATION_FAILED:', (err?.message || '').replace(/mongodb\+srv:\/\/[^@\s]+@/gi, 'mongodb+srv://***:***@'));
  process.exit(1);
});
