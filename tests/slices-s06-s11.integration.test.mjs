import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes, scryptSync } from 'node:crypto';
import test from 'node:test';
import { NestFactory } from '@nestjs/core';
import { MongoClient } from 'mongodb';
import { AppModule } from '../BE/dist/app.module.js';

const MONGODB_URI = (process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/academic_portal?replicaSet=rs0&directConnection=true').trim();
const PASSWORD = 'TestPassword@2026!';

function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(plain, salt, 64).toString('hex')}`;
}

async function login(baseUrl, username, portal) {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: PASSWORD, portal }),
  });
  assert.equal(res.status, 200, `login failed for ${username}`);
  return (await res.json()).token;
}

test('integration S06-S11: workgroups (UC-15), grades/objections (FR-020-022), and documents separation (POL-10)', async () => {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  const p = 'test-s11';
  const users = [
    { user_id: `${p}-student`, role: 'ACT-03', portal: 'student' },
    { user_id: `${p}-grad`, role: 'ACT-04', portal: 'student' },
    { user_id: `${p}-teacher`, role: 'ACT-05', portal: 'management' },
    { user_id: `${p}-reviewer`, role: 'ACT-06', portal: 'management' },
    { user_id: `${p}-approver`, role: 'ACT-07', portal: 'management' },
  ];
  const userIds = users.map((u) => u.user_id);

  let app;
  let createdWgId = null;
  let createdGradeId = null;
  let createdObjId = null;
  let createdDocReqIds = [];

  try {
    const now = new Date();
    const pwdHash = hashPassword(PASSWORD);
    await db.collection('user_accounts').insertMany(
      users.map((u) => ({
        user_id: u.user_id,
        username: u.user_id,
        email: `${u.user_id}@test.local`,
        display_name_ar: `مستخدم ${u.role}`,
        primary_actor_role: u.role,
        password_hash: pwdHash,
        account_status: 'ACTIVE',
        session_version: 1,
        is_synthetic_demo: true,
        created_at: now,
      })),
    );

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const tStudent = await login(baseUrl, `${p}-student`, 'student');
    const tGrad = await login(baseUrl, `${p}-grad`, 'student');
    const tTeacher = await login(baseUrl, `${p}-teacher`, 'management');
    const tReviewer = await login(baseUrl, `${p}-reviewer`, 'management');
    const tApprover = await login(baseUrl, `${p}-approver`, 'management');

    // === 1. Workgroups (UC-15 / FR-044) ===
    const wgCreate = await fetch(`${baseUrl}/api/v1/workgroups`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tTeacher}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionId: 'sec-test-1',
        courseCode: 'CS102',
        titleAr: 'مجموعة اختبار UC-15',
        maxMembers: 2,
      }),
    });
    assert.equal(wgCreate.status, 201);
    const wgList = (await wgCreate.json()).groups;
    const wg = wgList.find((g) => g.titleAr === 'مجموعة اختبار UC-15');
    assert.ok(wg);
    createdWgId = wg.workgroupId;

    const joinRes = await fetch(`${baseUrl}/api/v1/workgroups/${createdWgId}/join-requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStudent}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteAr: 'طلب انضمام تجريبي' }),
    });
    assert.equal(joinRes.status, 201);
    const jr = (await joinRes.json()).groups.find((g) => g.workgroupId === createdWgId).joinRequests[0];
    assert.ok(jr);

    const approveJoin = await fetch(`${baseUrl}/api/v1/workgroups/join-requests/${jr.joinRequestId}/decide`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tTeacher}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(approveJoin.status, 200);
    const updatedWg = (await approveJoin.json()).groups.find((g) => g.workgroupId === createdWgId);
    assert.equal(updatedWg.memberCount, 1);

    // === 2. Grades & Objections (FR-020 / FR-021 / FR-022) ===
    const draftRes = await fetch(`${baseUrl}/api/v1/grades/manage/draft`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tTeacher}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentUserId: `${p}-student`,
        courseCode: 'TEST-G1',
        courseTitleAr: 'مقرر اختبار العلامات',
        score: 70,
      }),
    });
    assert.equal(draftRes.status, 201);
    createdGradeId = (await draftRes.json()).gradeId;

    // Student MUST NOT see DRAFT grade (FR-020)
    const beforePub = await (
      await fetch(`${baseUrl}/api/v1/grades/my-grades`, { headers: { Authorization: `Bearer ${tStudent}` } })
    ).json();
    assert.equal(beforePub.grades.some((g) => g.gradeId === createdGradeId), false);

    // Reviewer reviews -> ACT-06 cannot publish
    const revRes = await fetch(`${baseUrl}/api/v1/grades/manage/${createdGradeId}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tReviewer}` },
    });
    assert.equal(revRes.status, 200);

    const deniedPub = await fetch(`${baseUrl}/api/v1/grades/manage/${createdGradeId}/publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tReviewer}` },
    });
    assert.equal(deniedPub.status, 403);

    // ACT-07 publishes -> Student now sees it!
    const pubRes = await fetch(`${baseUrl}/api/v1/grades/manage/${createdGradeId}/publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApprover}` },
    });
    assert.equal(pubRes.status, 200);

    const afterPub = await (
      await fetch(`${baseUrl}/api/v1/grades/my-grades`, { headers: { Authorization: `Bearer ${tStudent}` } })
    ).json();
    assert.equal(afterPub.grades.some((g) => g.gradeId === createdGradeId), true);

    // Student files objection -> ACT-07 adjusts grade to 78
    const objRes = await fetch(`${baseUrl}/api/v1/grades/objections`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStudent}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ gradeId: createdGradeId, reasonAr: 'مراجعة جمع درجات السؤال الثاني' }),
    });
    assert.equal(objRes.status, 201);
    createdObjId = (await objRes.json()).objectionId;

    const decRes = await fetch(`${baseUrl}/api/v1/grades/manage/objections/${createdObjId}/decide`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApprover}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'UPHELD_ADJUSTED', adjustedScore: 78, decisionReasonAr: 'ثبت خطأ في جمع الدرجة.' }),
    });
    assert.equal(decRes.status, 200);
    const gradeAfterObj = await db.collection('student_grades').findOne({ grade_id: createdGradeId });
    assert.equal(gradeAfterObj.numeric_score, 78);

    // === 3. Document Requests Separation (POL-10) ===
    // Current student ACT-03 CANNOT request GRADUATION_CERT
    const deniedGradDoc = await fetch(`${baseUrl}/api/v1/documents/requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStudent}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ docTypeCode: 'GRADUATION_CERT', purposeAr: 'محاولة غير مصرح بها' }),
    });
    assert.equal(deniedGradDoc.status, 403);

    // Graduate ACT-04 CAN request GRADUATION_CERT
    const okGradDoc = await fetch(`${baseUrl}/api/v1/documents/requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tGrad}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ docTypeCode: 'GRADUATION_CERT', purposeAr: 'تقديم لوظيفة هندسية' }),
    });
    assert.equal(okGradDoc.status, 201);
    const gradDocId = (await okGradDoc.json()).docRequestId;
    createdDocReqIds.push(gradDocId);

    // ACT-06 CANNOT approve ACT-07-only GRADUATION_CERT
    const deniedApproveDoc = await fetch(`${baseUrl}/api/v1/documents/manage/${gradDocId}/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tReviewer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'APPROVE' }),
    });
    assert.equal(deniedApproveDoc.status, 403);

    // ACT-07 approves -> AWAITING_PICKUP
    const okApproveDoc = await fetch(`${baseUrl}/api/v1/documents/manage/${gradDocId}/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApprover}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'APPROVE' }),
    });
    assert.equal(okApproveDoc.status, 200);
    const docRow = await db.collection('document_requests').findOne({ doc_request_id: gradDocId });
    assert.equal(docRow.status, 'AWAITING_PICKUP');
  } finally {
    if (app) await app.close();
    if (createdWgId) {
      await db.collection('workgroup_join_requests').deleteMany({ workgroup_id: createdWgId });
      await db.collection('workgroups').deleteMany({ workgroup_id: createdWgId });
    }
    if (createdObjId) {
      await db.collection('grade_objections').deleteMany({ objection_id: createdObjId });
    }
    if (createdGradeId) {
      await db.collection('student_grades').deleteMany({ grade_id: createdGradeId });
    }
    if (createdDocReqIds.length > 0) {
      await db.collection('document_requests').deleteMany({ doc_request_id: { $in: createdDocReqIds } });
    }
    await db.collection('service_requests').deleteMany({ requester_user_id: { $in: userIds } });
    await db.collection('auth_sessions').deleteMany({ user_id: { $in: userIds } });
    await db.collection('audit_logs').deleteMany({ actor_user_id: { $in: userIds } });
    await db.collection('user_accounts').deleteMany({ user_id: { $in: userIds } });
    await client.close();
  }
});
