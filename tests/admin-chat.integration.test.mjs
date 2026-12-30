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

test('integration: admin staff creation, delegatable permissions matrix, and 8-month staff-only chat with attachments', async () => {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  const p = 'test-admchat';
  const baseUsers = [
    { user_id: `${p}-admin`, role: 'ACT-08', name: 'أدمن اختبار', perms: ['MANAGE_STAFF_ACCOUNTS', 'MANAGE_PERMISSIONS', 'STAFF_CHAT'] },
    { user_id: `${p}-staff1`, role: 'ACT-06', name: 'موظف أول اختبار', perms: ['REVIEW_APPLICATIONS', 'STAFF_CHAT'] },
    { user_id: `${p}-teacher1`, role: 'ACT-05', name: 'د. مدرس أول', perms: ['MANAGE_GRADES_DRAFT', 'STAFF_CHAT'] },
    { user_id: `${p}-student`, role: 'ACT-03', name: 'طالب اختبار', perms: [] },
  ];
  const createdUserIds = [];
  let convId = null;
  let app;

  try {
    const now = new Date();
    const pwdHash = hashPassword(PASSWORD);
    await db.collection('user_accounts').insertMany(
      baseUsers.map((u) => ({
        user_id: u.user_id,
        username: u.user_id,
        email: `${u.user_id}@test.local`,
        display_name_ar: u.name,
        department_ar: 'كلية الهندسة المعلوماتية',
        primary_actor_role: u.role,
        permissions: u.perms,
        password_hash: pwdHash,
        account_status: 'ACTIVE',
        session_version: 1,
        is_synthetic_demo: true,
        created_at: now,
      })),
    );

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    app.useBodyParser('json', { limit: '15mb' });
    await app.listen(0, '127.0.0.1');
    const baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;

    const tAdmin = await login(baseUrl, `${p}-admin`, 'management');
    const tStaff1 = await login(baseUrl, `${p}-staff1`, 'management');
    const tTeacher1 = await login(baseUrl, `${p}-teacher1`, 'management');
    const tStudent = await login(baseUrl, `${p}-student`, 'student');

    // === 1. Delegatable Staff Creation & Permissions Matrix ===
    // Before delegation, staff1 cannot access /admin/staff
    const deniedMatrix = await fetch(`${baseUrl}/api/v1/admin/staff`, {
      headers: { Authorization: `Bearer ${tStaff1}` },
    });
    assert.equal(deniedMatrix.status, 403);

    // Admin grants MANAGE_STAFF_ACCOUNTS to staff1
    const grantRes = await fetch(`${baseUrl}/api/v1/admin/staff/${p}-staff1/permissions`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissions: ['REVIEW_APPLICATIONS', 'STAFF_CHAT', 'MANAGE_STAFF_ACCOUNTS'] }),
    });
    assert.equal(grantRes.status, 200);

    // Now staff1 CAN create a new faculty account!
    const createRes = await fetch(`${baseUrl}/api/v1/admin/staff`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStaff1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `${p}-newfac`,
        email: `${p}-newfac@test.local`,
        displayNameAr: 'د. أستاذ جديد',
        departmentAr: 'قسم الذكاء الاصطناعي',
        role: 'ACT-05',
        password: PASSWORD,
      }),
    });
    assert.equal(createRes.status, 201);
    const createdData = await createRes.json();
    createdUserIds.push(createdData.createdUserId);

    // staff1 STILL cannot modify permissions (only MANAGE_STAFF_ACCOUNTS was delegated)
    const deniedPermEdit = await fetch(`${baseUrl}/api/v1/admin/staff/${createdData.createdUserId}/permissions`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tStaff1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissions: ['STAFF_CHAT'] }),
    });
    assert.equal(deniedPermEdit.status, 403);

    // === 2. Staff & Faculty Chat — ZERO student access ===
    const studentChatDenied = await fetch(`${baseUrl}/api/v1/chat/directory`, {
      headers: { Authorization: `Bearer ${tStudent}` },
    });
    assert.equal(studentChatDenied.status, 403, 'students must NEVER access chat');

    // Directory search finds teacher and excludes student
    const dirRes = await fetch(`${baseUrl}/api/v1/chat/directory?q=${encodeURIComponent('مدرس أول')}`, {
      headers: { Authorization: `Bearer ${tStaff1}` },
    });
    assert.equal(dirRes.status, 200);
    const dirJson = await dirRes.json();
    assert.ok(dirJson.directory.some((d) => d.userId === `${p}-teacher1`));
    assert.equal(dirJson.directory.some((d) => d.userId === `${p}-student`), false);

    // Open conversation & send text + PNG attachment
    const openRes = await fetch(`${baseUrl}/api/v1/chat/conversations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStaff1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ peerUserId: `${p}-teacher1` }),
    });
    assert.equal(openRes.status, 200);
    convId = (await openRes.json()).conversationId;

    // 1x1 PNG base64
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const sendRes = await fetch(`${baseUrl}/api/v1/chat/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStaff1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: 'مرحباً دكتور، مرفق صورة تجريبية.',
        attachment: { fileName: 'sample.png', mimeType: 'image/png', dataBase64: pngBase64 },
      }),
    });
    assert.equal(sendRes.status, 201);
    const thread = await sendRes.json();
    assert.equal(thread.messages.length, 1);
    assert.equal(thread.messages[0].attachments.length, 1);
    const attId = thread.messages[0].attachments[0].attachmentId;

    // Verify expires_at is ~8 months ahead
    const expiresDiffDays =
      (new Date(thread.messages[0].expiresAt).getTime() - new Date(thread.messages[0].createdAt).getTime()) /
      (24 * 60 * 60 * 1000);
    assert.ok(expiresDiffDays >= 240 && expiresDiffDays <= 250, `expected ~244 days TTL, got ${expiresDiffDays}`);

    // Disallowed file type rejected (400)
    const badFileRes = await fetch(`${baseUrl}/api/v1/chat/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tStaff1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: '',
        attachment: { fileName: 'bad.html', mimeType: 'text/html', dataBase64: Buffer.from('<script>').toString('base64') },
      }),
    });
    assert.equal(badFileRes.status, 400);

    // Peer can download attachment with nosniff
    const dlOk = await fetch(`${baseUrl}/api/v1/chat/attachments/${attId}`, {
      headers: { Authorization: `Bearer ${tTeacher1}` },
    });
    assert.equal(dlOk.status, 200);
    assert.equal(dlOk.headers.get('x-content-type-options'), 'nosniff');

    // Non-participant (admin) CANNOT download private chat attachment (403)
    const dlDenied = await fetch(`${baseUrl}/api/v1/chat/attachments/${attId}`, {
      headers: { Authorization: `Bearer ${tAdmin}` },
    });
    assert.equal(dlDenied.status, 403);

    // 8-month history filter excludes messages older than 8 months
    const nineMonthsAgo = new Date(Date.now() - 275 * 24 * 60 * 60 * 1000);
    await db.collection('chat_messages').insertOne({
      message_id: `${p}-old-msg`,
      conversation_id: convId,
      sender_user_id: `${p}-staff1`,
      sender_name_ar: 'موظف قديم',
      sender_role: 'ACT-06',
      body: 'رسالة أقدم من 8 أشهر',
      attachments: [],
      created_at: nineMonthsAgo,
      expires_at: new Date(nineMonthsAgo.getTime() + 244 * 24 * 60 * 60 * 1000),
    });
    const afterOld = await (
      await fetch(`${baseUrl}/api/v1/chat/conversations/${convId}/messages`, {
        headers: { Authorization: `Bearer ${tTeacher1}` },
      })
    ).json();
    assert.equal(afterOld.messages.some((m) => m.messageId === `${p}-old-msg`), false);
  } finally {
    if (app) await app.close();
    const allIds = [...baseUsers.map((u) => u.user_id), ...createdUserIds];
    if (convId) {
      await db.collection('chat_attachments').deleteMany({ conversation_id: convId });
      await db.collection('chat_messages').deleteMany({ conversation_id: convId });
      await db.collection('chat_conversations').deleteMany({ conversation_id: convId });
    }
    await db.collection('auth_sessions').deleteMany({ user_id: { $in: allIds } });
    await db.collection('audit_logs').deleteMany({ actor_user_id: { $in: allIds } });
    await db.collection('user_accounts').deleteMany({ user_id: { $in: allIds } });
    await client.close();
  }
});
