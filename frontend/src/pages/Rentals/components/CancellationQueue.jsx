import React, { useEffect, useState } from 'react';
import { getRentalCancellationQueue, reviewRentalCancellation } from '../../../api/client';

export default function CancellationQueue({ refreshKey, onChanged, toast, STATUS_MAP }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selection, setSelection] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getRentalCancellationQueue(page).then(response => {
      if (!active) return;
      if (page > 1 && response.data.data.length === 0) { setPage(page - 1); return; }
      setResult(response.data);
    }).catch(() => { if (active) setError('Không tải được yêu cầu hủy.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, refreshKey, reload]);
  const review = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await reviewRentalCancellation(selection.request.rental_id, selection.request.id, selection.decision, note.trim());
      toast.success(response.data.message);
      setSelection(null);
      setReload(value => value + 1);
      onChanged();
    } catch (failure) {
      toast.error(failure.response?.data?.error || 'Không thể duyệt yêu cầu hủy.');
      if (failure.response?.status === 409) { setSelection(null); setReload(value => value + 1); onChanged(); }
    } finally { setSaving(false); }
  };
  return (
    <section className="bg-white border border-amber-200 rounded-2xl p-4">
      <button className="font-semibold text-amber-800 w-full text-left" aria-expanded={open} onClick={() => setOpen(value => !value)}>Duyệt hủy đơn {loading ? '(đang tải...)' : `(${result.total} chờ duyệt)`} · {open ? 'Thu gọn' : 'Xem yêu cầu'}</button>
      <button disabled={loading || saving} onClick={() => setReload(value => value + 1)} className="text-xs text-slate-600 underline mt-2 disabled:opacity-50">Tải lại yêu cầu</button>
      {error && <p role="alert" className="text-rose-600 text-sm mt-2">{error} <button onClick={() => setReload(value => value + 1)} className="underline">Thử lại</button></p>}
      {open && !error && <div className="mt-4 space-y-3">
        {!loading && result.data.length === 0 && <p className="text-sm text-gray-500">Không có yêu cầu hủy đang chờ duyệt.</p>}
        {result.data.map(request => (
          <article key={request.id} className="border rounded-xl p-4 text-sm space-y-2">
            <p className="font-semibold">{request.rental_code || `#${request.rental_id}`} · {request.customer_name}</p>
            <p>Trạng thái hiện tại: {STATUS_MAP[request.rental_status]?.label || request.rental_status} · Giá trị: {Number(request.total_price).toLocaleString('vi-VN')} đ</p>
            <p className="text-gray-500">{request.requested_by_name} · {new Date(request.requested_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
            <p className="whitespace-pre-wrap break-words">Lý do: {request.reason}</p>
            <div className="flex gap-2">
              <button disabled={loading || saving} onClick={() => { setSelection({ request, decision: 'approved' }); setNote(''); }} className="bg-rose-600 text-white rounded-lg px-4 py-2 disabled:opacity-50">Duyệt hủy</button>
              <button disabled={loading || saving} onClick={() => { setSelection({ request, decision: 'rejected' }); setNote(''); }} className="bg-slate-100 rounded-lg px-4 py-2 disabled:opacity-50">Từ chối</button>
            </div>
          </article>
        ))}
        {result.totalPages > 1 && <div className="flex items-center gap-3 text-sm">
          <button disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)} className="disabled:opacity-40">Trang trước</button>
          <span>{page}/{result.totalPages}</span>
          <button disabled={page >= result.totalPages || loading} onClick={() => setPage(value => value + 1)} className="disabled:opacity-40">Trang sau</button>
        </div>}
      </div>}
      {selection && <div className="fixed inset-0 bg-black/60 z-[220] flex items-center justify-center p-4">
        <form onSubmit={review} role="dialog" aria-modal="true" aria-labelledby="review-cancellation-title" className="bg-white rounded-3xl p-6 w-full max-w-lg space-y-4">
          <h2 id="review-cancellation-title" className="font-bold">{selection.decision === 'approved' ? 'Xác nhận duyệt hủy đơn' : 'Từ chối yêu cầu hủy'}</h2>
          <p className="text-sm">{selection.request.rental_code || `#${selection.request.rental_id}`} · {selection.request.customer_name}</p>
          <p className="text-sm whitespace-pre-wrap break-words">Lý do: {selection.request.reason}</p>
          <p className="text-sm text-gray-600">{selection.decision === 'approved' ? 'Đơn sẽ chuyển sang Đã hủy và giải phóng lịch giữ máy.' : 'Đơn thuê giữ nguyên trạng thái. Nhân viên có thể gửi yêu cầu mới với lý do khác.'}</p>
          <label className="block text-sm">Ghi chú duyệt (không bắt buộc)
            <textarea maxLength={2000} value={note} disabled={saving} onChange={event => setNote(event.target.value)} rows={3} className="block w-full border rounded-xl p-3 mt-2" />
          </label>
          <div className="flex gap-3">
            <button type="button" disabled={saving} onClick={() => setSelection(null)} className="px-4 py-2 bg-gray-100 rounded-xl">Quay lại</button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-rose-600 text-white rounded-xl disabled:opacity-50">{saving ? 'Đang xử lý...' : 'Xác nhận'}</button>
          </div>
        </form>
      </div>}
    </section>
  );
}
