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

async function login(baseUrl, username, portal = 'student') {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: PASSWORD, portal }),
  });
  assert.equal(res.status, 200, `login failed for ${username}`);
  const data = await res.json();
  return data.token;
}

test('integration S04-S05: eligibility, atomic 50-way last-seat race, idempotency, and UC-07 safe swap', async () => {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  const prefix = 'test-s05';
  const raceUsers = Array.from({ length: 50 }, (_, i) => `${prefix}-racer-${i}`);
  const swapUser = `${prefix}-swapper`;
  const allUserIds = [...raceUsers, swapUser];
  const createdCourseCode = `${prefix.toUpperCase()}-101`;
  const raceSectionId = `${prefix}-sec-one-seat`;
  const openSectionId = `${prefix}-sec-open`;
  const fullSectionId = `${prefix}-sec-full`;
  const prereqCourseCode = `${prefix.toUpperCase()}-PREREQ`;

  let app;
  try {
    const now = new Date();
    const pwdHash = hashPassword(PASSWORD);
    await db.collection('user_accounts').insertMany(
      allUserIds.map((uid) => ({
        user_id: uid,
        username: uid,
        email: `${uid}@test.local`,
        display_name_ar: `طالب اختبار ${uid}`,
        primary_actor_role: 'ACT-03',
        password_hash: pwdHash,
        account_status: 'ACTIVE',
        session_version: 1,
        is_synthetic_demo: true,
        created_at: now,
      })),
    );

    await db.collection('courses').insertMany([
      {
        course_id: `${prefix}-c-main`,
        course_code: createdCourseCode,
        title_ar: 'مقرر اختبار التزامن',
        credits: 3,
        year_level: 1,
        prerequisite_codes: [],
        description_ar: 'مقرر معزول لاختبار التزامن',
      },
      {
        course_id: `${prefix}-c-pre`,
        course_code: prereqCourseCode,
        title_ar: 'مقرر يتطلب متطلباً سابقاً',
        credits: 3,
        year_level: 2,
        prerequisite_codes: [createdCourseCode],
        description_ar: 'مقرر معزول لاختبار الأهلية',
      },
    ]);

    const activeTerm = await db.collection('academic_terms').findOne({ is_active: true });
    assert.ok(activeTerm, 'active term must be seeded before running S04-S05 test');

    await db.collection('course_sections').insertMany([
      {
        section_id: raceSectionId,
        term_id: activeTerm.term_id,
        course_code: createdCourseCode,
        section_label: 'R1',
        instructor_name_ar: 'اختبار',
        room_code: 'T-01',
        day_of_week: 'الأحد',
        start_time: '15:00',
        end_time: '16:30',
        capacity: 1,
        enrolled_count: 0,
        status: 'OPEN',
      },
      {
        section_id: openSectionId,
        term_id: activeTerm.term_id,
        course_code: createdCourseCode,
        section_label: 'O1',
        instructor_name_ar: 'اختبار',
        room_code: 'T-02',
        day_of_week: 'الاثنين',
        start_time: '15:00',
        end_time: '16:30',
        capacity: 5,
        enrolled_count: 0,
        status: 'OPEN',
      },
      {
        section_id: fullSectionId,
        term_id: activeTerm.term_id,
        course_code: createdCourseCode,
        section_label: 'F1',
        instructor_name_ar: 'اختبار',
        room_code: 'T-03',
        day_of_week: 'الثلاثاء',
        start_time: '15:00',
        end_time: '16:30',
        capacity: 2,
        enrolled_count: 2,
        status: 'OPEN',
      },
    ]);

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Prerequisite eligibility check (FR-013)
    const swapToken = await login(baseUrl, swapUser);
    const catalogRes = await fetch(`${baseUrl}/api/v1/registration/catalog`, {
      headers: { Authorization: `Bearer ${swapToken}` },
    });
    assert.equal(catalogRes.status, 200);
    const catalogData = await catalogRes.json();
    const prereqItem = catalogData.courses.find((c) => c.courseCode === prereqCourseCode);
    assert.equal(prereqItem.eligible, false, 'course with missing prerequisite must be ineligible');

    // 2. Idempotent double-click enroll (S05)
    const idempKey = `${prefix}-idem-001`;
    const firstEnroll = await fetch(`${baseUrl}/api/v1/registration/enroll`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${swapToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempKey,
      },
      body: JSON.stringify({ sectionId: openSectionId }),
    });
    assert.equal(firstEnroll.status, 200);
    const firstData = await firstEnroll.json();
    const enrollmentId = firstData.enrollmentId;

    const replayEnroll = await fetch(`${baseUrl}/api/v1/registration/enroll`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${swapToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempKey,
      },
      body: JSON.stringify({ sectionId: openSectionId }),
    });
    assert.equal(replayEnroll.status, 200);
    const replayData = await replayEnroll.json();
    assert.equal(replayData.replayed, true);
    const openAfterIdemp = await db.collection('course_sections').findOne({ section_id: openSectionId });
    assert.equal(openAfterIdemp.enrolled_count, 1, 'idempotent replay must not reserve a second seat');

    // 3. UC-07 Failed Atomic Swap into FULL section -> original seat preserved!
    const failedSwap = await fetch(`${baseUrl}/api/v1/registration/swap`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${swapToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enrollmentId, targetSectionId: fullSectionId }),
    });
    assert.equal(failedSwap.status, 409, 'swapping into a full section must return 409');
    const stillOld = await db.collection('course_enrollments').findOne({ enrollment_id: enrollmentId });
    assert.equal(stillOld.section_id, openSectionId, 'original seat must remain intact after failed swap');
    assert.equal(stillOld.swap_count, 0);

    // 4. NFR-013: 50 concurrent requests racing for ONE last seat!
    const tokens = await Promise.all(raceUsers.map((uid) => login(baseUrl, uid)));
    const raceResults = await Promise.all(
      tokens.map((t) =>
        fetch(`${baseUrl}/api/v1/registration/enroll`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ sectionId: raceSectionId }),
        }).then((r) => r.status),
      ),
    );
    const successes = raceResults.filter((s) => s === 200).length;
    const conflicts = raceResults.filter((s) => s === 409).length;
    assert.equal(successes, 1, `expected exactly 1 winner out of 50, got ${successes} (statuses=${raceResults.join(',')})`);
    assert.equal(conflicts, 49, `expected 49 conflicts out of 50, got ${conflicts}`);

    const raceSectionAfter = await db.collection('course_sections').findOne({ section_id: raceSectionId });
    assert.equal(raceSectionAfter.enrolled_count, 1, 'enrolled_count must equal capacity (zero oversubscription)');

    // 5. Drop cleans up seat count
    const dropRes = await fetch(`${baseUrl}/api/v1/registration/enrollments/${enrollmentId}/drop`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${swapToken}` },
    });
    assert.equal(dropRes.status, 200);
    const openAfterDrop = await db.collection('course_sections').findOne({ section_id: openSectionId });
    assert.equal(openAfterDrop.enrolled_count, 0, 'dropping must release the seat atomically');
  } finally {
    if (app) await app.close();
    await db.collection('course_enrollments').deleteMany({ user_id: { $in: allUserIds } });
    await db.collection('idempotency_keys').deleteMany({ user_id: { $in: allUserIds } });
    await db.collection('auth_sessions').deleteMany({ user_id: { $in: allUserIds } });
    await db.collection('audit_logs').deleteMany({ actor_user_id: { $in: allUserIds } });
    await db.collection('course_sections').deleteMany({ course_code: { $in: [createdCourseCode, prereqCourseCode] } });
    await db.collection('courses').deleteMany({ course_code: { $in: [createdCourseCode, prereqCourseCode] } });
    await db.collection('user_accounts').deleteMany({ user_id: { $in: allUserIds } });
    await client.close();
  }
});
