/**
 * Reusable tenant-scoped Firestore Admin repository for Next.js API routes.
 * Preserves exact multi-tenant school isolation (`schools/{schoolId}/{subcollection}`).
 */
import { getFirebaseAdminServices } from './admin';
import { tenantCollectionPath, ROOT_COLLECTIONS } from './collections';

export const firestoreRepository = {
  async listTenantDocs(schoolId, subcollection, { orderByField = 'createdAt', direction = 'desc', limitCount = 500 } = {}) {
    const { db } = await getFirebaseAdminServices();
    const ref = db.collection(tenantCollectionPath(schoolId, subcollection));
    const snap = await ref.orderBy(orderByField, direction).limit(limitCount).get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  },

  async getTenantDoc(schoolId, subcollection, docId) {
    const { db } = await getFirebaseAdminServices();
    const snap = await db.collection(tenantCollectionPath(schoolId, subcollection)).doc(docId).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  },

  async upsertTenantDoc(schoolId, subcollection, docId, data) {
    const { db } = await getFirebaseAdminServices();
    const now = new Date().toISOString();
    const payload = {
      ...data,
      id: docId,
      schoolId,
      updatedAt: now,
      createdAt: data.createdAt || now,
    };
    await db.collection(tenantCollectionPath(schoolId, subcollection)).doc(docId).set(payload, { merge: true });
    return payload;
  },

  async batchUpsertTenantDocs(schoolId, subcollection, items) {
    const { db } = await getFirebaseAdminServices();
    const batch = db.batch();
    const now = new Date().toISOString();
    const colRef = db.collection(tenantCollectionPath(schoolId, subcollection));
    const saved = [];
    for (const item of items) {
      const id = String(item.id || `${subcollection}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const payload = { ...item, id, schoolId, updatedAt: now, createdAt: item.createdAt || now };
      batch.set(colRef.doc(id), payload, { merge: true });
      saved.push(payload);
    }
    await batch.commit();
    return saved;
  },

  async deleteTenantDoc(schoolId, subcollection, docId) {
    const { db } = await getFirebaseAdminServices();
    await db.collection(tenantCollectionPath(schoolId, subcollection)).doc(docId).delete();
    return { deletedId: docId };
  },

  async listRootDocs(collectionName, { limitCount = 250 } = {}) {
    if (!Object.values(ROOT_COLLECTIONS).includes(collectionName)) {
      throw new Error(`Unsupported root collection: ${collectionName}`);
    }
    const { db } = await getFirebaseAdminServices();
    const snap = await db.collection(collectionName).limit(limitCount).get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  },
};
