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

test('integration: lab groups atomic invite accept (CANCELLED_AUTO), project accept lock, override, and post-deadline transfer', async () => {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  const p = 'test-labgrp';
  const courseCode = 'TEST-LAB-99';
  const users = [
    { user_id: `${p}-inst`, role: 'ACT-05', portal: 'management', name: 'د. عملي' },
    { user_id: `${p}-a`, role: 'ACT-03', portal: 'student', name: 'طالب أ' },
    { user_id: `${p}-b`, role: 'ACT-03', portal: 'student', name: 'طالب ب' },
    { user_id: `${p}-c`, role: 'ACT-03', portal: 'student', name: 'طالب ج' },
    { user_id: `${p}-d`, role: 'ACT-03', portal: 'student', name: 'طالب د' },
  ];
  const userIds = users.map((u) => u.user_id);
  let app;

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

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;

    const tInst = await login(baseUrl, `${p}-inst`, 'management');
    const tA = await login(baseUrl, `${p}-a`, 'student');
    const tB = await login(baseUrl, `${p}-b`, 'student');
    const tC = await login(baseUrl, `${p}-c`, 'student');

    // 1. Instructor configures lab rules (min 2, max 3, deadline +7 days)
    const futureDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const cfgRes = await fetch(`${baseUrl}/api/v1/lab-groups/courses/${courseCode}/config`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tInst}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseTitleAr: 'مادة عملي اختبارية',
        minSize: 2,
        maxSize: 3,
        instructionsAr: 'تعليمات اختبارية',
        joinDeadline: futureDeadline,
        published: true,
      }),
    });
    assert.equal(cfgRes.status, 200);

    // 2. Student A creates Group 1, Student B creates Group 2
    const g1Res = await fetch(`${baseUrl}/api/v1/lab-groups/courses/${courseCode}/groups`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ titleAr: 'غروب 1' }),
    });
    assert.equal(g1Res.status, 201);
    const g1Id = (await g1Res.json()).groupId;

    const g2Res = await fetch(`${baseUrl}/api/v1/lab-groups/courses/${courseCode}/groups`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ titleAr: 'غروب 2' }),
    });
    assert.equal(g2Res.status, 201);
    const g2Id = (await g2Res.json()).groupId;

    // 3. BOTH Group 1 and Group 2 invite Student C
    const inv1 = await (
      await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/invite`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tA}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentUserId: `${p}-c` }),
      })
    ).json();
    const inv2 = await (
      await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g2Id}/invite`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tB}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentUserId: `${p}-c` }),
      })
    ).json();

    // 4. Student C accepts Group 1 -> Group 2 invite MUST become CANCELLED_AUTO!
    const accRes = await fetch(`${baseUrl}/api/v1/lab-groups/memberships/${inv1.membershipId}/respond`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tC}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'ACCEPT' }),
    });
    assert.equal(accRes.status, 200);
    const accJson = await accRes.json();
    assert.equal(accJson.cancelledAutoCount, 1);
    const inv2After = await db.collection('lab_group_members').findOne({ membership_id: inv2.membershipId });
    assert.equal(inv2After.status, 'CANCELLED_AUTO');

    // 5. Project proposal: submit -> revision -> resubmit -> ACCEPTED (locked!)
    const sub1 = await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/project`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectTitleAr: 'نظام إدارة مكتبة',
        projectDescriptionAr: 'وصف أولي لمشروع المكتبة الذكية.',
        submit: true,
      }),
    });
    assert.equal(sub1.status, 200);

    const revRes = await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/project/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tInst}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'REVISION_REQUESTED', feedbackAr: 'وضّح آلية البحث داخل المكتبة.' }),
    });
    assert.equal(revRes.status, 200);

    const acceptProj = await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/project/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tInst}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'ACCEPTED', feedbackAr: 'مشروع ممتاز ومعتمد.' }),
    });
    assert.equal(acceptProj.status, 200);

    // Student CANNOT edit project after ACCEPTED (409)
    const editLocked = await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/project`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectTitleAr: 'محاولة تغيير بعد القبول', projectDescriptionAr: 'وصف جديد بعد القبول.' }),
    });
    assert.equal(editLocked.status, 409);

    // 6. Instructor creates manual OVERRIDE group with 1 student bypassing minSize=2
    const ovRes = await fetch(`${baseUrl}/api/v1/lab-groups/courses/${courseCode}/groups`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tInst}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ titleAr: 'غروب فردي استثنائي', isOverride: true, memberUserIds: [`${p}-d`] }),
    });
    assert.equal(ovRes.status, 201);
    const ovGroup = (await ovRes.json()).groups.find((g) => g.titleAr === 'غروب فردي استثنائي');
    assert.equal(ovGroup.status, 'OVERRIDE_BY_INSTRUCTOR');
    assert.equal(ovGroup.joinedCount, 1);

    // 7. Close deadline -> Student self-leave denied (403), transfer request allowed!
    await db.collection('lab_group_configs').updateOne(
      { course_code: courseCode },
      { $set: { join_deadline: new Date(Date.now() - 60_000) } },
    );

    const deniedLeave = await fetch(`${baseUrl}/api/v1/lab-groups/groups/${g1Id}/leave`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tC}` },
    });
    assert.equal(deniedLeave.status, 403);

    const trfRes = await fetch(`${baseUrl}/api/v1/lab-groups/courses/${courseCode}/transfers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tC}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ toGroupId: g2Id, reasonAr: 'طلب نقل استثنائي بعد انتهاء المهلة.' }),
    });
    assert.equal(trfRes.status, 201);
  } finally {
    if (app) await app.close();
    await db.collection('lab_transfer_requests').deleteMany({ course_code: courseCode });
    await db.collection('lab_group_members').deleteMany({ course_code: courseCode });
    await db.collection('lab_groups').deleteMany({ course_code: courseCode });
    await db.collection('lab_group_configs').deleteMany({ course_code: courseCode });
    await db.collection('auth_sessions').deleteMany({ user_id: { $in: userIds } });
    await db.collection('audit_logs').deleteMany({ actor_user_id: { $in: userIds } });
    await db.collection('user_accounts').deleteMany({ user_id: { $in: userIds } });
    await client.close();
  }
});
