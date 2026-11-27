const express = require('express');
const { pool } = require('../utils/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { RentalCancellationError, canRequestCancellation, requestCancellation, reviewCancellation } = require('../services/rentalCancellationService');
const router = express.Router();
const handleError = (res, error) => {
  if (error instanceof RentalCancellationError) return res.status(error.statusCode).json({ error: error.message });
  console.error('Rental cancellation error:', error);
  return res.status(500).json({ error: 'Không thể xử lý yêu cầu hủy đơn. Vui lòng thử lại.' });
};

// Mounted before /:id in rentals.js; queue is global to admins and paginated.
router.get('/cancellation-requests', authenticate, requireAdmin, async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 20;
  try {
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM rental_cancellation_requests cr
      JOIN rentals r ON r.id=cr.rental_id WHERE cr.status='pending' AND r.is_deleted=false`);
    const result = await pool.query(`SELECT cr.*, r.code AS rental_code, r.status AS rental_status,
      r.total_price, c.name AS customer_name, COALESCE(u.full_name,u.username) AS requested_by_name
      FROM rental_cancellation_requests cr JOIN rentals r ON r.id=cr.rental_id
      LEFT JOIN customers c ON c.id=r.customer_id LEFT JOIN users u ON u.id=cr.requested_by
      WHERE cr.status='pending' AND r.is_deleted=false ORDER BY cr.requested_at,cr.id LIMIT $1 OFFSET $2`, [limit, (page - 1) * limit]);
    res.json({ data: result.rows, total: count.rows[0].total, page, totalPages: Math.ceil(count.rows[0].total / limit) });
  } catch (error) { handleError(res, error); }
});
router.get('/:id/cancellation-requests', authenticate, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'Mã đơn không hợp lệ.' });
  try {
    const rental = await pool.query('SELECT * FROM rentals WHERE id=$1 AND is_deleted=false', [id]);
    if (!rental.rows.length) return res.status(404).json({ error: 'Không tìm thấy đơn thuê.' });
    if (!canRequestCancellation(req.user, rental.rows[0])) return res.status(403).json({ error: 'Bạn không có quyền xem yêu cầu hủy của đơn này.' });
    const result = await pool.query(`SELECT cr.*, COALESCE(u.full_name,u.username) AS requested_by_name,
      COALESCE(reviewer.full_name,reviewer.username) AS reviewed_by_name FROM rental_cancellation_requests cr
      LEFT JOIN users u ON u.id=cr.requested_by LEFT JOIN users reviewer ON reviewer.id=cr.reviewed_by
      WHERE cr.rental_id=$1 ORDER BY cr.id DESC LIMIT 100`, [id]);
    res.json(result.rows);
  } catch (error) { handleError(res, error); }
});
router.post('/:id/cancellation-requests', authenticate, async (req, res) => {
  try {
    const result = await requestCancellation(req.params.id, req.user, req.body.reason);
    res.status(result.cancellation_request.status === 'pending' ? 202 : 200).json(result);
  } catch (error) { handleError(res, error); }
});
router.post('/:id/cancellation-requests/:requestId/review', authenticate, requireAdmin, async (req, res) => {
  try { res.json(await reviewCancellation(req.params.id, req.params.requestId, req.user, req.body.decision, req.body.review_note)); }
  catch (error) { handleError(res, error); }
});
// Old clients cannot bypass approval by PATCHing the status directly.
router.patch('/:id/status', authenticate, async (req, res, next) => {
  if (req.body.status !== 'cancelled') return next();
  try {
    const result = await requestCancellation(req.params.id, req.user, req.body.reason);
    res.status(result.cancellation_request.status === 'pending' ? 202 : 200).json({ ...result.rental, cancellation_request: result.cancellation_request, message: result.message });
  } catch (error) { handleError(res, error); }
});
module.exports = router;
