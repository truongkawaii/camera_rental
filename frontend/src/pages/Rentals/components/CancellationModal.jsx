import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { requestRentalCancellation, getRentalCancellationHistory } from '../../../api/client';

const labels = { pending: 'Chờ admin duyệt hủy', approved: 'Đã duyệt hủy', rejected: 'Đã từ chối hủy' };
const formatTime = (value) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

export default function CancellationModal({ rental, isAdmin, onClose, onSaved, toast }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    getRentalCancellationHistory(rental.id).then(response => { if (active) setHistory(response.data); })
      .catch(() => { if (active) setHistoryError('Không tải được lịch sử yêu cầu. Vui lòng đóng và mở lại.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [rental.id]);
  const pending = (history[0] || rental.cancellation_request)?.status === 'pending';
  const cancelled = rental.status === 'cancelled';
  const submit = async (event) => {
    event.preventDefault();
    if (saving || (!isAdmin && !reason.trim())) return;
    setSaving(true);
    try {
      const response = await requestRentalCancellation(rental.id, reason.trim());
      toast.success(response.data.message);
      onSaved();
    } catch (error) { toast.error(error.response?.data?.error || 'Không thể gửi yêu cầu hủy đơn.'); }
    finally { setSaving(false); }
  };
  return (
    <div className="fixed inset-0 bg-black/60 z-[210] flex items-center justify-center p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="cancellation-title" className="bg-white rounded-3xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between gap-3 items-start mb-4">
          <h2 id="cancellation-title" className="font-bold text-lg">{isAdmin ? 'Hủy đơn thuê' : 'Yêu cầu hủy đơn'}</h2>
          <button aria-label="Đóng yêu cầu hủy" onClick={onClose} disabled={saving} className="p-1 text-gray-500"><X size={20} /></button>
        </div>
        <p className="text-sm font-semibold">{rental.code || `#${rental.id}`} · {rental.customer_name}</p>
        <p className="text-sm text-gray-600 mt-2 mb-4">{isAdmin ? 'Admin có thể hủy trực tiếp, không bắt buộc nhập lý do. Hành động sẽ được lưu lịch sử.' : 'Đơn và lịch giữ máy vẫn giữ nguyên cho đến khi admin duyệt hủy.'}</p>
        {!cancelled && (isAdmin || !pending) && (
          <form onSubmit={submit}>
            <label htmlFor="cancellation-reason" className="block text-sm font-semibold mb-2">{isAdmin ? 'Ghi chú hủy (không bắt buộc)' : 'Lý do hủy đơn (bắt buộc)'}</label>
            <textarea id="cancellation-reason" required={!isAdmin} maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} disabled={saving} rows={4} className="w-full border border-gray-300 rounded-xl p-3 text-sm" placeholder="Nhập lý do cụ thể để admin kiểm tra" />
            <button type="submit" disabled={saving || (!isAdmin && !reason.trim()) || loading || Boolean(historyError)} className="w-full mt-3 bg-rose-600 text-white rounded-xl p-3 font-semibold disabled:opacity-50">
              {saving ? 'Đang xử lý...' : isAdmin ? 'Xác nhận hủy đơn' : 'Gửi yêu cầu hủy'}
            </button>
          </form>
        )}
        {pending && !isAdmin && <p className="p-3 bg-amber-50 text-amber-800 rounded-xl text-sm">Yêu cầu hủy đang chờ admin duyệt. Không thể gửi trùng.</p>}
        {cancelled && <p className="text-rose-700 text-sm">Đơn thuê đã được hủy.</p>}
        <div className="mt-5 border-t pt-4">
          <h3 className="font-semibold text-sm mb-3">Lịch sử yêu cầu hủy</h3>
          {loading && <p className="text-sm text-gray-500">Đang tải lịch sử...</p>}
          {historyError && <p role="alert" className="text-sm text-rose-600">{historyError}</p>}
          {!loading && !historyError && history.length === 0 && <p className="text-sm text-gray-500">Chưa có yêu cầu hủy.</p>}
          {history.map(item => (
            <article key={item.id} className="border rounded-xl p-3 text-sm mb-2 space-y-1">
              <p className="font-semibold">{labels[item.status]}{item.is_direct ? ' · Admin hủy trực tiếp' : ''}</p>
              <p className="text-gray-500">{item.requested_by_name} · {formatTime(item.requested_at)}</p>
              <p className="whitespace-pre-wrap break-words">{item.reason || 'Không có lý do (admin hủy trực tiếp)'}</p>
              {item.reviewed_at && <p className="text-gray-500">{item.reviewed_by_name} · {formatTime(item.reviewed_at)}</p>}
              {item.review_note && <p className="whitespace-pre-wrap break-words">Ghi chú duyệt: {item.review_note}</p>}
            </article>
          ))}
          {history.length === 100 && <p className="text-xs text-gray-500">Hiển thị 100 yêu cầu gần nhất.</p>}
        </div>
      </section>
    </div>
  );
}
