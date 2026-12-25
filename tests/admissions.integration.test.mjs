import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { randomBytes, scryptSync } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../BE/dist/app.module.js';

const TEST_URI = process.env.MONGODB_URI ?? '';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo@2026!';

function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(plain, salt, 64).toString('hex')}`;
}

async function login(base, username, portal) {
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: DEMO_PASSWORD, portal }),
  });
  assert.equal(res.status, 200, `Login failed for ${username}`);
  return (await res.json()).token;
}

test('integration S03: full admission flow, internal note isolation, SoD, and FR-008 originals gate', { skip: !TEST_URI }, async () => {
  const client = new MongoClient(TEST_URI);
  await client.connect();
  const db = client.db();

  const uid = 'test-s03-student';
  const reqId = 'test-s03-req';
  const appId = 'test-s03-app';
  const refId = 'test-s03-ref';
  const now = new Date();

  try {
    // Cleanup prior run
    await Promise.all([
      db.collection('user_accounts').deleteMany({ user_id: uid }),
      db.collection('auth_sessions').deleteMany({ user_id: uid }),
      db.collection('central_referrals').deleteMany({ referral_id: refId }),
      db.collection('service_requests').deleteMany({ request_id: reqId }),
      db.collection('admission_applications').deleteMany({ application_id: appId }),
      db.collection('application_doc_items').deleteMany({ application_id: appId }),
      db.collection('original_doc_verifications').deleteMany({ application_id: appId }),
      db.collection('request_visible_replies').deleteMany({ request_id: reqId }),
      db.collection('request_internal_notes').deleteMany({ request_id: reqId }),
      db.collection('audit_logs').deleteMany({ entity_id: appId }),
    ]);

    await db.collection('user_accounts').insertOne({
      user_id: uid,
      username: 's03.applicant',
      email: 's03.applicant@test.local',
      display_name_ar: 'طالب اختبار S03',
      primary_actor_role: 'ACT-02',
      password_hash: hashPassword(DEMO_PASSWORD),
      account_status: 'ACTIVE',
      session_version: 1,
      is_synthetic_demo: true,
      created_at: now,
    });
    await db.collection('central_referrals').insertOne({
      referral_id: refId,
      referral_no: 'REF-T-9999',
      academic_year: '2026-2027',
      full_name_ar: 'طالب اختبار S03',
      admission_category: 'تجريبي',
      national_id_masked: '•••••••0001',
      status: 'CLAIMED',
    });
    await db.collection('service_requests').insertOne({
      request_id: reqId,
      request_no: 'REQ-T-9999',
      request_type: 'ADMISSION',
      requester_user_id: uid,
      status: 'DRAFT',
      is_reply_open: true,
      created_at: now,
      updated_at: now,
    });
    await db.collection('admission_applications').insertOne({
      application_id: appId,
      request_id: reqId,
      request_no: 'REQ-T-9999',
      referral_id: refId,
      applicant_user_id: uid,
      applicant_name_ar: 'طالب اختبار S03',
      status: 'DRAFT',
      university_no: null,
      approved_by_user_id: null,
      approved_by_name_ar: null,
      approved_at: null,
      created_at: now,
      updated_at: now,
    });
    await db.collection('application_doc_items').insertMany([
      {
        app_doc_item_id: 't-item-1',
        application_id: appId,
        doc_code: 'HIGH_SCHOOL_CERT',
        doc_title_ar: 'الشهادة الثانوية',
        is_required: true,
        requires_physical_original: true,
        digital_status: 'NOT_UPLOADED',
        original_status: 'PENDING_DELIVERY',
        file_name: null,
        file_size_kb: null,
        version_no: 0,
        updated_after_review: false,
        rejection_reason: null,
        uploaded_at: null,
      },
      {
        app_doc_item_id: 't-item-2',
        application_id: appId,
        doc_code: 'PERSONAL_PHOTO',
        doc_title_ar: 'صورة شخصية',
        is_required: true,
        requires_physical_original: false,
        digital_status: 'NOT_UPLOADED',
        original_status: 'NOT_REQUIRED',
        file_name: null,
        file_size_kb: null,
        version_no: 0,
        updated_after_review: false,
        rejection_reason: null,
        uploaded_at: null,
      },
    ]);

    const app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const base = (await app.getUrl()) + '/api/v1';

    try {
      const studentTok = await login(base, 's03.applicant', 'student');
      const reviewerTok = await login(base, 'reviewer', 'management');
      const approverTok = await login(base, 'approver', 'management');

      // 1. Submit blocked when required docs missing
      const earlySubmit = await fetch(`${base}/admissions/my-application/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentTok}` },
      });
      assert.equal(earlySubmit.status, 400);

      // 2. Upload both items and submit
      for (const itemId of ['t-item-1', 't-item-2']) {
        const up = await fetch(`${base}/admissions/my-application/items/${itemId}/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentTok}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: `${itemId}.pdf`, fileSizeKb: 220 }),
        });
        assert.equal(up.status, 200);
      }
      const sub = await fetch(`${base}/admissions/my-application/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentTok}` },
      });
      assert.equal(sub.status, 200);
      assert.equal((await sub.json()).application.status, 'SUBMITTED');

      // 3. Add isolated internal note -> MUST NOT leak to student!
      const noteRes = await fetch(`${base}/admissions/queue/${appId}/internal-notes`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'SECRET_INTERNAL_AUDIT_NOTE_XYZ' }),
      });
      assert.equal(noteRes.status, 200);

      const studentView = await (
        await fetch(`${base}/admissions/my-application`, { headers: { Authorization: `Bearer ${studentTok}` } })
      ).json();
      assert.ok(!JSON.stringify(studentView).includes('SECRET_INTERNAL_AUDIT_NOTE_XYZ'));
      assert.equal(studentView.application.internalNotes, undefined);

      // 4. Reviewer attempts final approval -> 403 Separation of Duties
      const revApprove = await fetch(`${base}/admissions/queue/${appId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}` },
      });
      assert.equal(revApprove.status, 403);

      // 5. Reject without reason -> 400; reject with reason -> RETURNED_FOR_CORRECTION
      const badRej = await fetch(`${base}/admissions/queue/${appId}/digital-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 't-item-1', decision: 'REJECTED_MISSING', reason: '' }),
      });
      assert.equal(badRej.status, 400);

      // Accept photo, reject cert with reason
      await fetch(`${base}/admissions/queue/${appId}/digital-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 't-item-2', decision: 'ACCEPTED' }),
      });
      const rej = await fetch(`${base}/admissions/queue/${appId}/digital-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 't-item-1', decision: 'REJECTED_MISSING', reason: 'الصورة غير واضحة' }),
      });
      assert.equal((await rej.json()).status, 'RETURNED_FOR_CORRECTION');

      // Overwriting ACCEPTED item MUST fail (409 — FR-007)
      const overwriteAccepted = await fetch(`${base}/admissions/my-application/items/t-item-2/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: 'overwrite.pdf', fileSizeKb: 100 }),
      });
      assert.equal(overwriteAccepted.status, 409);

      // Re-upload rejected item & resubmit & accept
      await fetch(`${base}/admissions/my-application/items/t-item-1/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: 'cert-v2.pdf', fileSizeKb: 300 }),
      });
      await fetch(`${base}/admissions/my-application/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentTok}` },
      });
      const acc = await fetch(`${base}/admissions/queue/${appId}/digital-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 't-item-1', decision: 'ACCEPTED' }),
      });
      assert.equal((await acc.json()).status, 'AWAITING_ORIGINALS');

      // 6. Approver attempts approval BEFORE physical originals matched -> 409 FR-008 Gate!
      const blockedApprove = await fetch(`${base}/admissions/queue/${appId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${approverTok}` },
      });
      assert.equal(blockedApprove.status, 409);

      // 7. Reviewer verifies physical original with receipt -> ORIGINALS_VERIFIED_PENDING_APPROVAL
      const ver = await fetch(`${base}/admissions/queue/${appId}/verify-original`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${reviewerTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: 't-item-1', status: 'RECEIVED_VERIFIED', receiptNo: 'RCP-TEST-999' }),
      });
      assert.equal((await ver.json()).status, 'ORIGINALS_VERIFIED_PENDING_APPROVAL');

      // 8. Approver approves -> APPROVED, university_no assigned, role ACT-02 -> ACT-03, old session revoked!
      const okApprove = await fetch(`${base}/admissions/queue/${appId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${approverTok}` },
      });
      assert.equal(okApprove.status, 200);
      const approved = await okApprove.json();
      assert.equal(approved.status, 'APPROVED');
      assert.equal(approved.universityNo, 'ITE-2026-9999');

      // Old ACT-02 session MUST be revoked (401)
      const oldMe = await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${studentTok}` } });
      assert.equal(oldMe.status, 401);

      // Verify promoted role in DB
      const promoted = await db.collection('user_accounts').findOne({ user_id: uid });
      assert.equal(promoted.primary_actor_role, 'ACT-03');
    } finally {
      await app.close();
    }
  } finally {
    await Promise.all([
      db.collection('user_accounts').deleteMany({ user_id: uid }),
      db.collection('auth_sessions').deleteMany({ user_id: uid }),
      db.collection('central_referrals').deleteMany({ referral_id: refId }),
      db.collection('service_requests').deleteMany({ request_id: reqId }),
      db.collection('admission_applications').deleteMany({ application_id: appId }),
      db.collection('application_doc_items').deleteMany({ application_id: appId }),
      db.collection('original_doc_verifications').deleteMany({ application_id: appId }),
      db.collection('request_visible_replies').deleteMany({ request_id: reqId }),
      db.collection('request_internal_notes').deleteMany({ request_id: reqId }),
      db.collection('audit_logs').deleteMany({ entity_id: appId }),
    ]);
    await client.close();
  }
});
