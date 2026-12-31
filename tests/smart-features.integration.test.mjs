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

test('integration: all 10 smart university features (notifications, QR verify, clearance, waitlist, degree audit, dynamic QR attendance, excuses, exams, office hours, early alerts)', async () => {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  const p = 'test-smart10';
  const users = [
    { user_id: `${p}-student`, role: 'ACT-03', portal: 'student', name: 'طالب ذكي' },
    { user_id: `${p}-teacher`, role: 'ACT-05', portal: 'management', name: 'د. ذكي' },
    { user_id: `${p}-approver`, role: 'ACT-07', portal: 'management', name: 'د. معتمد' },
  ];
  const userIds = users.map((u) => u.user_id);
  let app;
  let verifyCode = null;
  let attSessionId = null;
  let excuseId = null;
  let wlId = null;
  let examId = null;
  let slotId = null;

  try {
    const now = new Date();
    const pwdHash = hashPassword(PASSWORD);
    await db.collection('user_accounts').insertMany(
      users.map((u) => ({
        user_id: u.user_id,
        username: u.user_id,
        email: `${u.user_id}@test.local`,
        display_name_ar: u.name,
        primary_actor_role: u.role,
        password_hash: pwdHash,
        account_status: 'ACTIVE',
        session_version: 1,
        is_synthetic_demo: true,
        created_at: now,
      })),
    );
    await db.collection('student_passed_courses').insertOne({
      user_id: `${p}-student`,
      course_code: 'CS101',
      passed_term_id: 'term-2025-2',
    });

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;

    const tStu = await login(baseUrl, `${p}-student`, 'student');
    const tTch = await login(baseUrl, `${p}-teacher`, 'management');
    const tApp = await login(baseUrl, `${p}-approver`, 'management');

    // 1. QR Verifiable Document (public check works without auth!)
    const issueRes = await fetch(`${baseUrl}/api/v1/verification/issue`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApp}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentUserId: `${p}-student`, docTitleAr: 'وثيقة دوام موثقة' }),
    });
    assert.equal(issueRes.status, 201);
    verifyCode = (await issueRes.json()).verifyCode;

    const pubCheck = await (await fetch(`${baseUrl}/api/v1/verification/public/${verifyCode}`)).json();
    assert.equal(pubCheck.valid, true);

    // 2. Graduation Clearance (5 departments -> DEANSHIP restricted to ACT-07)
    for (const dept of ['LIBRARY', 'LABS', 'FINANCE', 'STUDENT_AFFAIRS']) {
      const r = await fetch(`${baseUrl}/api/v1/verification/clearance/manage/${p}-student`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tApp}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ department: dept, status: 'CLEARED' }),
      });
      assert.equal(r.status, 200);
    }
    const finalClear = await (
      await fetch(`${baseUrl}/api/v1/verification/clearance/manage/${p}-student`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tApp}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ department: 'DEANSHIP', status: 'CLEARED' }),
      })
    ).json();
    assert.equal(finalClear.overallStatus, 'CLEARANCE_COMPLETE');

    // 3. Notifications Center + Broadcast
    const brRes = await fetch(`${baseUrl}/api/v1/notifications/broadcast`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApp}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: `${p}-student`, titleAr: 'تنبيه اختبار', bodyAr: 'تم نشر إعلان جديد.', category: 'ACADEMIC' }),
    });
    assert.equal(brRes.status, 201);
    const myNtf = await (await fetch(`${baseUrl}/api/v1/notifications/my`, { headers: { Authorization: `Bearer ${tStu}` } })).json();
    assert.ok(myNtf.unreadCount >= 1);

    // 4. Intelligent Waitlist + Bump + Confirm (uses seeded sec-cs102-c)
    const wlJoin = await fetch(`${baseUrl}/api/v1/waitlist/join`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStu}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sectionId: 'sec-cs102-c' }),
    });
    assert.equal(wlJoin.status, 201);
    wlId = (await wlJoin.json()).waitlistId;

    const bumpRes = await fetch(`${baseUrl}/api/v1/waitlist/sections/sec-cs102-c/bump`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tApp}` },
    });
    assert.equal(bumpRes.status, 200);

    const confRes = await fetch(`${baseUrl}/api/v1/waitlist/${wlId}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStu}` },
    });
    assert.equal(confRes.status, 200);

    // 5. Degree Audit & What-If Simulator
    const auditAi = await (
      await fetch(`${baseUrl}/api/v1/waitlist/degree-audit?major=AI`, { headers: { Authorization: `Bearer ${tStu}` } })
    ).json();
    assert.equal(auditAi.selectedMajor, 'AI');
    assert.ok(auditAi.progressPct > 0);

    // 6. Dynamic Rotating QR Attendance + Reject fake token
    const openAtt = await (
      await fetch(`${baseUrl}/api/v1/attendance/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tTch}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseCode: 'TEST-ATT', sectionId: 'sec-t1' }),
      })
    ).json();
    attSessionId = openAtt.sessionId;

    const badCheck = await fetch(`${baseUrl}/api/v1/attendance/sessions/${attSessionId}/check-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStu}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'WRONG000' }),
    });
    assert.equal(badCheck.status, 403);

    const okCheck = await fetch(`${baseUrl}/api/v1/attendance/sessions/${attSessionId}/check-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStu}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: openAtt.currentToken }),
    });
    assert.equal(okCheck.status, 200);

    // 7. Excuse Petition auto-syncs ABSENT -> EXCUSED
    await db.collection('attendance_records').insertOne({
      record_id: `${p}-abs-1`,
      session_id: `${p}-sess-old`,
      course_code: 'TEST-ATT',
      student_user_id: `${p}-student`,
      student_name_ar: 'طالب ذكي',
      status: 'ABSENT',
      excuse_id: null,
      checked_in_at: now,
    });
    const excRes = await (
      await fetch(`${baseUrl}/api/v1/attendance/excuses`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tStu}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseCode: 'TEST-ATT', excuseType: 'MEDICAL', reasonAr: 'تقرير طبي رسمي معتمد.' }),
      })
    ).json();
    excuseId = excRes.excuseId;

    const decExc = await (
      await fetch(`${baseUrl}/api/v1/attendance/excuses/${excuseId}/decide`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tTch}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'APPROVED' }),
      })
    ).json();
    assert.equal(decExc.syncedRecordsCount, 1);

    // 8. Exam Seating & Proctoring
    const exRes = await (
      await fetch(`${baseUrl}/api/v1/campus-ops/exams`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tApp}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseCode: 'TEST-EXM', examDate: '2027-01-25', roomCode: 'HALL-Z' }),
      })
    ).json();
    const myEx = exRes.exams.find((x) => x.courseCode === 'TEST-EXM');
    assert.ok(myEx);
    examId = myEx.examId;

    // 9. Office Hours Booking
    const ohCreate = await (
      await fetch(`${baseUrl}/api/v1/campus-ops/office-hours`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tTch}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ dayOfWeek: 'الخميس', startTime: '12:00', endTime: '13:00', maxStudents: 2 }),
      })
    ).json();
    slotId = ohCreate.slots.find((s) => s.instructorNameAr === 'د. ذكي')?.slotId;
    assert.ok(slotId);
    const ohBook = await fetch(`${baseUrl}/api/v1/campus-ops/office-hours/${slotId}/book`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStu}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicAr: 'مراجعة مشروع العملي' }),
    });
    assert.equal(ohBook.status, 200);

    // 10. Early Alert Automated Scan
    const scanRes = await (
      await fetch(`${baseUrl}/api/v1/campus-ops/early-alerts/run`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tApp}` },
      })
    ).json();
    assert.ok(scanRes.alerts.some((a) => a.student_user_id === `${p}-student`));
  } finally {
    if (app) await app.close();
    if (verifyCode) await db.collection('document_verifications').deleteMany({ verify_code: verifyCode });
    await db.collection('graduation_clearances').deleteMany({ student_user_id: { $in: userIds } });
    await db.collection('notifications').deleteMany({ user_id: { $in: userIds } });
    if (wlId) await db.collection('section_waitlists').deleteMany({ waitlist_id: wlId });
    if (attSessionId) await db.collection('attendance_sessions').deleteMany({ session_id: attSessionId });
    await db.collection('attendance_records').deleteMany({ student_user_id: { $in: userIds } });
    if (excuseId) await db.collection('excuse_petitions').deleteMany({ excuse_id: excuseId });
    if (examId) await db.collection('exam_schedules').deleteMany({ exam_id: examId });
    if (slotId) await db.collection('office_hour_slots').deleteMany({ slot_id: slotId });
    await db.collection('early_alerts').deleteMany({ student_user_id: { $in: userIds } });
    await db.collection('student_passed_courses').deleteMany({ user_id: { $in: userIds } });
    await db.collection('auth_sessions').deleteMany({ user_id: { $in: userIds } });
    await db.collection('user_accounts').deleteMany({ user_id: { $in: userIds } });
    await client.close();
  }
});
