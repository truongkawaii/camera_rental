const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DB_AUTO_INIT = 'false';
const { canRequestCancellation } = require('../services/rentalCancellationService');

test('rental cancellation permissions honor active role and existing rental assignments', () => {
  const rental = { user_id: 11, handover_user_id: 12 };
  for (const role of ['admin', 'camera_manager']) assert.equal(canRequestCancellation({ id: 99, roles: [role] }, rental), true);
  assert.equal(canRequestCancellation({ id: 11, roles: ['saler'] }, rental), true);
  assert.equal(canRequestCancellation({ id: 99, roles: ['saler'] }, rental), false);
  assert.equal(canRequestCancellation({ id: 12, roles: ['driver'] }, rental), true);
  assert.equal(canRequestCancellation({ id: 99, roles: ['driver'] }, rental), false);
  assert.equal(canRequestCancellation({ id: 12, roles: ['saler', 'driver'] }, rental), true);
  for (const role of ['investor', 'unknown']) assert.equal(canRequestCancellation({ id: 11, roles: [role] }, rental), false);
  assert.equal(canRequestCancellation({ id: 99, roles: ['admin', 'saler'], activeRole: 'saler' }, rental), false);
  assert.equal(canRequestCancellation({ id: 11, roles: ['admin', 'saler'], activeRole: 'saler' }, rental), true);
  assert.equal(canRequestCancellation({ id: 11, roles: ['admin', 'investor'], activeRole: 'investor' }, rental), false);
  assert.equal(canRequestCancellation({ id: 99, role: 'admin' }, rental), true);
});
