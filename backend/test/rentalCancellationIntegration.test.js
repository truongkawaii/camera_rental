const test = require('node:test');
const assert = require('node:assert/strict');

test('rental cancellation approval is authorized, audited, atomic and cannot be bypassed', { skip: !process.env.PB_TEST_DATABASE_URL }, async t => {
  const url = new URL(process.env.PB_TEST_DATABASE_URL);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '55439');
  assert.equal(url.pathname, '/camera_rental_test');
  process.env.DB_AUTO_INIT = 'false';
  process.env.DATABASE_URL = url.toString();
  const { pool, initDB } = require('../utils/db');
  const { RENTAL_CANCELLATION_SCHEMA } = require('../utils/rentalCancellationSchema');
  const jwt = require('jsonwebtoken');
  const app = require('../app');
  const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const users = {};
  const rentalIds = [];
  let equipmentId, customerId;
  const request = async (actor, path, method = 'POST', body = {}, activeRole) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/rentals${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...(actor ? { Authorization: `Bearer ${jwt.sign({ id: users[actor], roles: actor === 'dual' ? ['admin','saler'] : [actor] }, process.env.JWT_SECRET || 'fallback_secret')}` } : {}), ...(activeRole ? { 'X-Active-Role': activeRole } : {}) },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, data: await response.json() };
  };
  const createRental = async (status = 'pending', creator = 'saler') => {
    const result = await pool.query(`INSERT INTO rentals(customer_id,equipment_id,user_id,handover_user_id,start_date,end_date,status,total_price)
      VALUES($1,$2,$3,$4,'2027-01-01','2027-01-02',$5,200000) RETURNING id`, [customerId, equipmentId, users[creator], users.driver, status]);
    rentalIds.push(result.rows[0].id);
    return result.rows[0].id;
  };
  const state = async id => (await pool.query('SELECT * FROM rentals WHERE id=$1', [id])).rows[0];
  const history = async id => (await pool.query('SELECT * FROM rental_cancellation_requests WHERE rental_id=$1 ORDER BY id', [id])).rows;
  try {
    process.env.DB_INIT_THROW = 'true';
    await initDB();
    // Exercise the utils/db.js initialization DDL on top of schema.sql, proving idempotence.
    await pool.query(RENTAL_CANCELLATION_SCHEMA);
    for (const name of ['admin','camera_manager','saler','driver','investor','outsider','dual']) {
      users[name] = (await pool.query('INSERT INTO users(username,password,full_name) VALUES($1,$2,$3) RETURNING id', [`cancel_${name}_${Date.now()}`, 'unused-test-password', name])).rows[0].id;
    }
    customerId = (await pool.query("INSERT INTO customers(name) VALUES('Cancellation test customer') RETURNING id")).rows[0].id;
    equipmentId = (await pool.query("INSERT INTO equipment(name,price_per_day) VALUES('Cancellation test camera',100000) RETURNING id")).rows[0].id;

    await t.test('reason is required; invalid roles and unauthorized rentals cannot submit', async () => {
      const id = await createRental();
      assert.equal((await request(null, `/${id}/cancellation-requests`)).status, 401);
      for (const reason of [undefined, '', '   ', 123, 'x'.repeat(2001)]) {
        assert.equal((await request('saler', `/${id}/cancellation-requests`, 'POST', { reason })).status, 400);
      }
      for (const actor of ['investor', 'outsider']) assert.equal((await request(actor, `/${id}/cancellation-requests`, 'POST', { reason: 'Lý do' })).status, 403);
      const other = await createRental('pending', 'admin');
      assert.equal((await request('saler', `/${other}/cancellation-requests`, 'POST', { reason: 'Không phải đơn của mình' })).status, 403);
      await pool.query('UPDATE rentals SET handover_user_id=NULL WHERE id=$1', [other]);
      assert.equal((await request('driver', `/${other}/status`, 'PATCH', { status: 'cancelled', reason: 'Không được phân công' })).status, 403);
      assert.equal((await request('saler', `/${other}/cancellation-requests`, 'GET')).status, 403);
      assert.equal((await state(id)).status, 'pending');
      assert.equal((await history(id)).length, 0);
    });
    await t.test('sale requests preserve rental, price, payments and availability until approval', async () => {
      const id = await createRental();
      await pool.query('UPDATE rentals SET paid_amount=50000 WHERE id=$1', [id]);
      const before = await state(id);
      const sent = await request('saler', `/${id}/cancellation-requests`, 'POST', { reason: '  Khách đổi lịch  ', status: 'approved', reviewed_by: users.saler });
      assert.equal(sent.status, 202);
      assert.equal(sent.data.cancellation_request.reason, 'Khách đổi lịch');
      assert.equal(sent.data.cancellation_request.status, 'pending');
      assert.equal(sent.data.cancellation_request.reviewed_by, null);
      const after = await state(id);
      assert.deepEqual(after, before);
      const reserved = await pool.query("SELECT id FROM rentals WHERE id=$1 AND status NOT IN ('cancelled','completed') AND is_deleted=false", [id]);
      assert.equal(reserved.rowCount, 1);
      const detail = await request('saler', `/${id}`, 'GET');
      assert.equal(detail.status, 200);
      assert.equal(detail.data.cancellation_request.status, 'pending');
      assert.equal((await request('camera_manager', `/${id}/cancellation-requests`, 'POST', { reason: 'Trùng yêu cầu' })).status, 409);
      const pending = sent.data.cancellation_request.id;
      for (const actor of ['saler', 'camera_manager', 'driver']) {
        assert.equal((await request(actor, `/${id}/cancellation-requests/${pending}/review`, 'POST', { decision: 'approved' })).status, 403);
      }
      assert.equal((await request('admin', `/${id}/cancellation-requests/${pending}/review`, 'POST', { decision: 'approved' })).status, 200);
      assert.equal((await state(id)).status, 'cancelled');
      assert.equal((await state(id)).total_price, before.total_price);
      assert.equal((await state(id)).paid_amount, before.paid_amount);
      const reviewed = (await history(id))[0];
      assert.equal(reviewed.reviewed_by, users.admin);
      assert.equal(reviewed.status, 'approved');
      assert.ok(reviewed.reviewed_at);
      assert.equal((await request('admin', `/${id}/cancellation-requests/${pending}/review`, 'POST', { decision: 'approved' })).status, 409);
      const logs = await pool.query("SELECT details FROM activity_logs WHERE entity_type='rental' AND entity_id=$1 AND details->'cancellation_request' IS NOT NULL", [id]);
      assert.equal(logs.rowCount, 2);
    });
    await t.test('manager and assigned driver request; reject, resubmit and stale review are safe', async () => {
      for (const actor of ['camera_manager','driver']) {
        const id = await createRental('active');
        const first = await request(actor, `/${id}/status`, 'PATCH', { status: 'cancelled', reason: 'Khách yêu cầu hủy' });
        assert.equal(first.status, 202);
        assert.equal(first.data.status, 'active');
        const firstId = first.data.cancellation_request.id;
        const rejected = await request('admin', `/${id}/cancellation-requests/${firstId}/review`, 'POST', { decision: 'rejected', review_note: 'Cần đối soát thanh toán' });
        assert.equal(rejected.status, 200);
        assert.equal((await state(id)).status, 'active');
        const second = await request(actor, `/${id}/cancellation-requests`, 'POST', { reason: 'Đã đối soát' });
        assert.equal(second.status, 202);
        assert.equal((await request('admin', `/${id}/cancellation-requests/${firstId}/review`, 'POST', { decision: 'approved' })).status, 409);
        assert.equal((await state(id)).status, 'active');
        assert.equal((await request('admin', `/${id}/status`, 'PATCH', { status: 'cancelled' })).status, 200);
        assert.equal((await history(id)).length, 2);
        assert.equal((await history(id))[1].status, 'approved');
      }
    });
    await t.test('admin cancels without reason; generic PUT and active-role switching cannot bypass approval', async () => {
      const id = await createRental();
      for (const actor of ['camera_manager','driver','saler']) {
        const result = await request(actor, `/${id}`, 'PUT', { status: 'cancelled', cancellation_request: { status: 'approved' } });
        assert.equal(result.status, 403);
      }
      assert.equal((await state(id)).status, 'pending');
      const dualId = await createRental('pending', 'dual');
      assert.equal((await request('dual', `/${dualId}/status`, 'PATCH', { status: 'cancelled' }, 'saler')).status, 400);
      const dualRequest = await request('dual', `/${dualId}/status`, 'PATCH', { status: 'cancelled', reason: 'Đang là sale' }, 'saler');
      assert.equal(dualRequest.status, 202);
      assert.equal((await request('dual', `/${dualId}/cancellation-requests/${dualRequest.data.cancellation_request.id}/review`, 'POST', { decision: 'approved' }, 'saler')).status, 403);
      const direct = await request('admin', `/${id}/status`, 'PATCH', { status: 'cancelled' });
      assert.equal(direct.status, 200);
      assert.equal(direct.data.status, 'cancelled');
      assert.equal(direct.data.cancellation_request.is_direct, true);
      assert.equal(direct.data.cancellation_request.reason, null);
      assert.equal((await request('admin', `/${id}/status`, 'PATCH', { status: 'cancelled' })).status, 409);
      for (const actor of ['camera_manager','driver','saler']) {
        assert.equal((await request(actor, `/${id}/status`, 'PATCH', { status: 'pending' })).status, 403);
        assert.equal((await request(actor, `/${id}`, 'PUT', { status: 'pending' })).status, 403);
      }
      assert.equal((await state(id)).status, 'cancelled');

    });
    await t.test('admin generic PUT cancellation records its decision and completed cancellations retain event timestamps', async () => {
      const id = await createRental();
      const result = await request('admin', `/${id}`, 'PUT', { status: 'cancelled' });
      assert.equal(result.status, 200, JSON.stringify(result.data));
      assert.equal((await state(id)).status, 'cancelled');
      assert.equal((await history(id))[0].is_direct, true);
      const completedId = await createRental('completed');
      await pool.query("UPDATE rentals SET returned_at='2026-11-27T04:00:00Z' WHERE id=$1", [completedId]);
      const before = await state(completedId);
      const sent = await request('saler', `/${completedId}/cancellation-requests`, 'POST', { reason: 'Cần hủy đơn đã hoàn tất' });
      assert.equal(sent.status, 202);
      assert.equal((await state(completedId)).status, 'completed');
      const decision = await request('admin', `/${completedId}/cancellation-requests/${sent.data.cancellation_request.id}/review`, 'POST', { decision: 'approved' });
      assert.equal(decision.status, 200, JSON.stringify(decision.data));
      assert.equal((await state(completedId)).status, 'cancelled');
      assert.deepEqual((await state(completedId)).returned_at, before.returned_at);
    });
    await t.test('audit failure rolls back both the cancellation and the approval record', async () => {
      const id = await createRental();
      await pool.query(`ALTER TABLE activity_logs ADD CONSTRAINT cancellation_test_audit_failure
        CHECK (details->'cancellation_request'->>'reason' IS DISTINCT FROM 'simulate-audit-error')`);
      try {
        const result = await request('admin', `/${id}/cancellation-requests`, 'POST', { reason: 'simulate-audit-error' });
        assert.equal(result.status, 500);
        assert.equal((await state(id)).status, 'pending');
        assert.equal((await history(id)).length, 0);
      } finally {
        await pool.query('ALTER TABLE activity_logs DROP CONSTRAINT cancellation_test_audit_failure');
      }
    });
    await t.test('concurrent requests and decisions commit once; queue and history enforce admin access', async () => {
      const id = await createRental();
      const sent = await Promise.all(['saler','camera_manager'].map(actor => request(actor, `/${id}/cancellation-requests`, 'POST', { reason: 'Yêu cầu đồng thời' })));
      assert.deepEqual(sent.map(value => value.status).sort(), [202,409]);
      assert.equal((await history(id)).length, 1);
      const pending = (await history(id))[0];
      for (const actor of ['saler','camera_manager','driver','investor']) assert.equal((await request(actor, '/cancellation-requests', 'GET')).status, 403);
      const queue = await request('admin', '/cancellation-requests', 'GET');
      assert.equal(queue.status, 200);
      assert.ok(queue.data.data.some(row => row.id === pending.id));
      const decisions = await Promise.all(['approved','rejected'].map(decision => request('admin', `/${id}/cancellation-requests/${pending.id}/review`, 'POST', { decision })));
      assert.deepEqual(decisions.map(value => value.status).sort(), [200,409]);
      const final = (await history(id))[0];
      assert.equal((await state(id)).status, final.status === 'approved' ? 'cancelled' : 'pending');
      const records = await request('saler', `/${id}/cancellation-requests`, 'GET');
      assert.equal(records.status, 200);
      assert.equal(records.data[0].reviewed_by_name, 'admin');
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
    await pool.query('DELETE FROM rental_cancellation_requests WHERE rental_id=ANY($1::int[])', [rentalIds]);
    await pool.query("DELETE FROM activity_logs WHERE entity_type='rental' AND entity_id=ANY($1::int[])", [rentalIds]);
    await pool.query('DELETE FROM rentals WHERE id=ANY($1::int[])', [rentalIds]);
    if (equipmentId) await pool.query('DELETE FROM equipment WHERE id=$1', [equipmentId]);
    if (customerId) await pool.query('DELETE FROM customers WHERE id=$1', [customerId]);
    await pool.query('DELETE FROM users WHERE id=ANY($1::int[])', [Object.values(users)]);
    await pool.end();
  }
});
