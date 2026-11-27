const { pool } = require('../utils/db');
const { hasRole } = require('../middleware/auth');
const { recalculateSalerMonthTier } = require('./commissionService');
const { getVNMonth } = require('./salesTierService');

class RentalCancellationError extends Error {
  constructor(statusCode, message) { super(message); this.statusCode = statusCode; }
}
const fail = (status, message) => { throw new RentalCancellationError(status, message); };
const positiveId = (value) => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) fail(400, 'Mã đơn hoặc yêu cầu không hợp lệ.');
  return id;
};
const text = (value, required = false) => {
  if (value !== undefined && value !== null && typeof value !== 'string') fail(400, 'Lý do và ghi chú phải là văn bản.');
  const result = (value || '').trim();
  if (required && !result) fail(400, 'Vui lòng nhập lý do hủy đơn.');
  if (result.length > 2000) fail(400, 'Lý do và ghi chú không được quá 2000 ký tự.');
  return result || null;
};

// Use the active role, including when an admin account has switched to staff.
const canRequestCancellation = (user, rental) => {
  if (hasRole(user, 'investor')) return false;
  if (hasRole(user, 'admin', 'camera_manager')) return true;
  return (hasRole(user, 'saler') && Number(rental.user_id) === Number(user.id)) ||
    (hasRole(user, 'driver') && Number(rental.handover_user_id) === Number(user.id));
};

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const value = await work(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

async function lockRental(client, id) {
  const result = await client.query('SELECT * FROM rentals WHERE id=$1 AND is_deleted=false FOR UPDATE', [id]);
  if (!result.rows.length) fail(404, 'Không tìm thấy đơn thuê.');
  return result.rows[0];
}
async function pendingRequest(client, id) {
  const result = await client.query("SELECT * FROM rental_cancellation_requests WHERE rental_id=$1 AND status='pending' FOR UPDATE", [id]);
  return result.rows[0];
}
async function audit(client, rental, user, action, description, request) {
  // Unlike best-effort UI activity logging, this audit must commit with the decision.
  await client.query(`INSERT INTO activity_logs
    (action, entity_type, entity_id, description, details, is_suspicious, inserted_by, updated_by)
    VALUES ($1, 'rental', $2, $3, $4, false, $5, $5)`,
  [action, rental.id, `${description} ${rental.code || '#' + rental.id}`, JSON.stringify({ cancellation_request: request, previous_status: rental.status }), user.id]);
}
async function applyCancellation(client, rental, user) {
  if (rental.status === 'cancelled') fail(409, 'Đơn thuê đã được hủy.');
  const result = await client.query('UPDATE rentals SET status=\'cancelled\', updated_at=NOW(), updated_by=$2 WHERE id=$1 RETURNING *', [rental.id, user.id]);
  if (rental.status === 'completed' && rental.returned_at) {
    await recalculateSalerMonthTier(client, rental.user_id, getVNMonth(rental.returned_at), user.id);
  }
  return result.rows[0];
}

async function recordAdminCancellation(client, rental, user, reasonValue, pending) {
  if (!hasRole(user, 'admin')) fail(403, 'Chỉ admin được hủy trực tiếp.');
  const reason = text(reasonValue);
  const existing = pending === undefined ? await pendingRequest(client, rental.id) : pending;
  let request;
  if (existing) {
    const result = await client.query(`UPDATE rental_cancellation_requests SET status='approved', reviewed_by=$2,
      reviewed_at=NOW(), review_note=$3 WHERE id=$1 RETURNING *`, [existing.id, user.id, reason]);
    request = result.rows[0];
  } else {
    const result = await client.query(`INSERT INTO rental_cancellation_requests
      (rental_id, requested_by, reason, rental_status_at_request, status, is_direct, reviewed_by, reviewed_at)
      VALUES ($1,$2,$3,$4,'approved',true,$2,NOW()) RETURNING *`, [rental.id, user.id, reason, rental.status]);
    request = result.rows[0];
  }
  await audit(client, rental, user, 'UPDATE', 'Admin hủy đơn thuê', request);
  return request;
}

async function requestCancellation(rentalId, user, reasonValue) {
  const id = positiveId(rentalId);
  const admin = hasRole(user, 'admin');
  const reason = text(reasonValue, !admin);
  return inTransaction(async client => {
    const rental = await lockRental(client, id);
    if (!canRequestCancellation(user, rental)) fail(403, 'Bạn không có quyền yêu cầu hủy đơn thuê này.');
    if (rental.status === 'cancelled') fail(409, 'Đơn thuê đã được hủy.');
    const pending = await pendingRequest(client, id);
    if (!admin && pending) fail(409, 'Đơn thuê đã có yêu cầu hủy đang chờ admin duyệt.');
    let request;
    let updatedRental = rental;
    if (admin) {
      updatedRental = await applyCancellation(client, rental, user);
      request = await recordAdminCancellation(client, rental, user, reason, pending || null);
    } else {
      const result = await client.query(`INSERT INTO rental_cancellation_requests
        (rental_id, requested_by, reason, rental_status_at_request) VALUES ($1,$2,$3,$4) RETURNING *`, [id, user.id, reason, rental.status]);
      request = result.rows[0];
    }
    if (!admin) await audit(client, rental, user, 'CREATE', 'Yêu cầu hủy đơn thuê', request);
    return { rental: updatedRental, cancellation_request: request, message: admin ? 'Đã hủy đơn thuê.' : 'Đã gửi yêu cầu hủy, chờ admin duyệt. Đơn thuê vẫn giữ nguyên trạng thái.' };
  });
}

async function reviewCancellation(rentalId, requestId, user, decision, noteValue) {
  if (!hasRole(user, 'admin')) fail(403, 'Chỉ admin được duyệt yêu cầu hủy đơn.');
  const id = positiveId(rentalId);
  const targetId = positiveId(requestId);
  if (!['approved', 'rejected'].includes(decision)) fail(400, 'Kết quả duyệt không hợp lệ.');
  const note = text(noteValue);
  return inTransaction(async client => {
    const rental = await lockRental(client, id);
    const pending = await pendingRequest(client, id);
    if (!pending || Number(pending.id) !== targetId) fail(409, 'Yêu cầu này đã được xử lý hoặc không còn chờ duyệt. Vui lòng tải lại.');
    const updatedRental = decision === 'approved' ? await applyCancellation(client, rental, user) : rental;
    const result = await client.query(`UPDATE rental_cancellation_requests SET status=$2, reviewed_by=$3,
      reviewed_at=NOW(), review_note=$4 WHERE id=$1 RETURNING *`, [targetId, decision, user.id, note]);
    await audit(client, rental, user, 'UPDATE', decision === 'approved' ? 'Duyệt hủy đơn thuê' : 'Từ chối yêu cầu hủy đơn thuê', result.rows[0]);
    return { rental: updatedRental, cancellation_request: result.rows[0], message: decision === 'approved' ? 'Đã duyệt hủy đơn thuê.' : 'Đã từ chối yêu cầu hủy. Đơn thuê giữ nguyên trạng thái.' };
  });
}

module.exports = { RentalCancellationError, canRequestCancellation, requestCancellation, reviewCancellation, recordAdminCancellation };
