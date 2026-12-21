const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const app = require('../server');
const User = require('../models/User');
const { requireCitizen } = require('../middleware/roleGuard');
const { canManageTarget, CAN_CREATE_ROLE } = require('../controllers/staffController');

console.log('--- Running 5-Tier RBAC, Citizen Block & Staff Management Tests ---');

// 1. Test requireCitizen middleware
{
  const makeMockRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (payload) => {
      res.body = payload;
      return res;
    };
    return res;
  };

  let nextCalled = false;
  requireCitizen({ user: { role: 'citizen' } }, makeMockRes(), () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true, 'citizen must be allowed on citizen-only routes');
  console.log('✓ Test 1 Passed: requireCitizen allows role === "citizen"');

  for (const staffRole of ['super_admin', 'managing_officer', 'ward_officer', 'field_officer']) {
    const res = makeMockRes();
    let blockedNext = false;
    requireCitizen({ user: { role: staffRole } }, res, () => { blockedNext = true; });
    assert.strictEqual(blockedNext, false, `${staffRole} must be blocked on citizen-only routes`);
    assert.strictEqual(res.statusCode, 403, `${staffRole} must receive 403 Forbidden`);
    assert(res.body.message.includes('Municipal Staff'), 'Should return clear staff rejection message');
  }
  console.log('✓ Test 2 Passed: requireCitizen blocks all 4 staff roles with 403 Forbidden');
}

// 2. Test CAN_CREATE_ROLE matrix
{
  assert.deepStrictEqual(CAN_CREATE_ROLE.super_admin, ['managing_officer', 'ward_officer', 'field_officer']);
  assert.deepStrictEqual(CAN_CREATE_ROLE.managing_officer, ['ward_officer', 'field_officer']);
  assert.deepStrictEqual(CAN_CREATE_ROLE.ward_officer, ['field_officer']);
  assert.strictEqual(CAN_CREATE_ROLE.field_officer, undefined);
  console.log('✓ Test 3 Passed: CAN_CREATE_ROLE matrix matches strict 5-tier hierarchy');
}

// 3. Test canManageTarget hierarchy checks
async function runAsyncTests() {
  const wardA = new mongoose.Types.ObjectId();
  const wardB = new mongoose.Types.ObjectId();

  // Stub User.findOne for ward_officer lookup
  const origFindOne = User.findOne;
  User.findOne = async ({ firebaseUid }) => {
    if (firebaseUid === 'ward-a-uid') return { firebaseUid, role: 'ward_officer', wardId: wardA };
    return null;
  };

  try {
    const superAdmin = { uid: 'sa-uid', role: 'super_admin' };
    const managing = { uid: 'mo-uid', role: 'managing_officer' };
    const wardOfficerA = { uid: 'ward-a-uid', role: 'ward_officer', wardId: wardA };
    const fieldA = { firebaseUid: 'field-a-uid', role: 'field_officer', wardId: wardA };
    const fieldB = { firebaseUid: 'field-b-uid', role: 'field_officer', wardId: wardB };
    const managingTarget = { firebaseUid: 'mo-target-uid', role: 'managing_officer' };
    const wardTarget = { firebaseUid: 'wo-target-uid', role: 'ward_officer', wardId: wardA };
    const citizenTarget = { firebaseUid: 'cit-uid', role: 'citizen' };

    // Super admin checks
    assert.strictEqual((await canManageTarget(superAdmin, managingTarget)).ok, true);
    assert.strictEqual((await canManageTarget(superAdmin, wardTarget)).ok, true);
    assert.strictEqual((await canManageTarget(superAdmin, fieldA)).ok, true);
    assert.strictEqual((await canManageTarget(superAdmin, { firebaseUid: 'sa-uid', role: 'super_admin' })).ok, false);
    assert.strictEqual((await canManageTarget(superAdmin, citizenTarget)).ok, false);

    // Managing officer checks
    assert.strictEqual((await canManageTarget(managing, wardTarget)).ok, true);
    assert.strictEqual((await canManageTarget(managing, fieldA)).ok, true);
    assert.strictEqual((await canManageTarget(managing, managingTarget)).ok, false);
    assert.strictEqual((await canManageTarget(managing, { firebaseUid: 'sa-uid', role: 'super_admin' })).ok, false);

    // Ward officer checks
    assert.strictEqual((await canManageTarget(wardOfficerA, fieldA)).ok, true);
    assert.strictEqual((await canManageTarget(wardOfficerA, fieldB)).ok, false, 'Ward officer cannot manage field officer in another ward');
    assert.strictEqual((await canManageTarget(wardOfficerA, wardTarget)).ok, false, 'Ward officer cannot manage peer ward officer');
    assert.strictEqual((await canManageTarget(wardOfficerA, managingTarget)).ok, false, 'Ward officer cannot manage managing officer');

    // Field officer checks
    assert.strictEqual((await canManageTarget({ uid: 'f-uid', role: 'field_officer' }, fieldB)).ok, false);
    console.log('✓ Test 4 Passed: canManageTarget strictly enforces hierarchy & ward boundaries');
  } finally {
    User.findOne = origFindOne;
  }

  // 4. Verify registered Express routes via route inspection
  const staffRoutes = [];
  const topRoutes = [];
  app._router.stack.forEach((mw) => {
    if (mw.route) {
      topRoutes.push({ path: mw.route.path, methods: Object.keys(mw.route.methods) });
    } else if (mw.name === 'router' && mw.handle.stack) {
      const mount = String(mw.regexp);
      if (mount.includes('staff')) {
        mw.handle.stack.forEach((h) => {
          if (h.route) {
            staffRoutes.push({ path: '/api/staff' + h.route.path, methods: Object.keys(h.route.methods) });
          }
        });
      }
    }
  });

  const requiredStaff = [
    ['post', '/api/staff/'],
    ['post', '/api/staff/create'],
    ['get', '/api/staff/'],
    ['patch', '/api/staff/:id'],
    ['patch', '/api/staff/:id/reset-password'],
    ['patch', '/api/staff/:id/revoke'],
    ['patch', '/api/staff/:id/restore'],
    ['get', '/api/staff/:id/history'],
  ];

  for (const [method, path] of requiredStaff) {
    const found = staffRoutes.find((r) => r.path === path && r.methods.includes(method));
    assert(found, `Missing required staff route: ${method.toUpperCase()} ${path}`);
  }
  console.log('✓ Test 5 Passed: All 8 staff management routes registered');

  assert(topRoutes.some((r) => r.path === '/api/departments' && r.methods.includes('get')), 'Missing GET /api/departments alias');
  assert(topRoutes.some((r) => r.path === '/api/wards' && r.methods.includes('get')), 'Missing GET /api/wards alias');
  console.log('✓ Test 6 Passed: GET /api/departments and GET /api/wards aliases registered');

  // 5. Quick HTTP checks (auth guards on new endpoints)
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  const reqStatus = (method, path) =>
    new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port, path, method }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.end();
    });

  try {
    assert.strictEqual(await reqStatus('POST', '/api/staff/create'), 401);
    assert.strictEqual(await reqStatus('PATCH', '/api/staff/abc/reset-password'), 401);
    assert.strictEqual(await reqStatus('PATCH', '/api/staff/abc/restore'), 401);
    console.log('✓ Test 7 Passed: Unauthenticated requests to new staff endpoints return 401');
  } finally {
    server.close();
  }

  console.log('\nAll 5-Tier RBAC, Citizen Block & Staff Management tests passed!');
  process.exit(0);
}

runAsyncTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
