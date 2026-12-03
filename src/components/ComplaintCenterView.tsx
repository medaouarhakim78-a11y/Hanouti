import React, { useState } from 'react';
import { CheckCircle2, Mail, Search } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getComplaintStatusLabel } from '../i18n/translations';
import type { Complaint } from '../types/marketplace';

export const ComplaintCenterView: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    complaints,
    submitComplaint,
    trackComplaintByCode,
  } = useMarketplace();

  const [tab, setTab] = useState<'submit' | 'track'>('submit');
  const [reporterName, setReporterName] = useState(currentUser?.fullName ?? '');
  const [reporterEmail, setReporterEmail] = useState(currentUser?.email ?? '');
  const [orderId, setOrderId] = useState('');
  const [category, setCategory] = useState<Complaint['category']>('order');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [createdComplaint, setCreatedComplaint] = useState<Complaint | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [lookupCode, setLookupCode] = useState('');
  const [trackedResult, setTrackedResult] = useState<Complaint | null>(null);
  const [trackedNotFound, setTrackedNotFound] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await submitComplaint({
      reporterName,
      reporterEmail,
      orderId,
      category,
      subject,
      details,
    });
    setSubmitting(false);
    if (res) {
      setCreatedComplaint(res);
      setSubject('');
      setDetails('');
      setOrderId('');
    }
  };

  const handleTrackSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackedNotFound(false);
    if (!lookupCode.trim()) {
      setTrackedResult(null);
      return;
    }
    const found = await trackComplaintByCode(lookupCode.trim());
    setTrackedResult(found);
    setTrackedNotFound(!found);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">{t.complaintsTitle}</h1>
        <p className="text-sm text-[#52635B]">
          {language === 'ar'
            ? 'أرسل شكوى أو استفساراً حول أي طلب أو متجر وتابع حالة معالجتها برمز المتابعة.'
            : 'Submit a complaint regarding an order, merchant, or listing and track its resolution.'}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('submit')}
          className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
            tab === 'submit'
              ? 'bg-[#0B3B2C] text-white'
              : 'bg-white border border-[#E2E7E4] text-[#52635B]'
          }`}
        >
          {t.submitComplaintTab}
        </button>
        <button
          type="button"
          onClick={() => setTab('track')}
          className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
            tab === 'track'
              ? 'bg-[#0B3B2C] text-white'
              : 'bg-white border border-[#E2E7E4] text-[#52635B]'
          }`}
        >
          {t.trackComplaintTab} ({complaints.length})
        </button>
      </div>

      {tab === 'submit' && (
        <div className="space-y-6">
          {createdComplaint && (
            <div className="bg-[#EBF3EF] border border-[#0B3B2C]/25 rounded-xl p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#0B3B2C] shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-bold text-[#0B3B2C]">
                  {language === 'ar' ? 'تم استلام الشكوى بنجاح' : 'Complaint Registered'}
                </p>
                <p className="text-[#111C17]">
                  {language === 'ar' ? 'رمز المتابعة الخاص بك:' : 'Tracking Reference:'}{' '}
                  <span className="font-mono-tabular font-bold">
                    {createdComplaint.trackingCode}
                  </span>
                </p>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t.fullName}</label>
                <input
                  type="text"
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t.email}</label>
                <input
                  type="email"
                  required
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {t.complaintCategory}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Complaint['category'])}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
                >
                  <option value="order">{language === 'ar' ? 'مشكلة في طلب' : 'Order Issue'}</option>
                  <option value="merchant">{language === 'ar' ? 'تاجر أو متجر' : 'Merchant Conduct'}</option>
                  <option value="product">{language === 'ar' ? 'جودة منتج' : 'Product Quality'}</option>
                  <option value="service">{language === 'ar' ? 'جودة خدمة' : 'Service Quality'}</option>
                  <option value="platform">{language === 'ar' ? 'تقنية / المنصة' : 'Platform Feedback'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {t.relatedOrderOptional}
                </label>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="HNT-2026-..."
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.subject}</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.details}</label>
              <textarea
                rows={4}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full p-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{t.submitComplaintBtn}</span>
            </button>
          </form>
        </div>
      )}

      {tab === 'track' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleTrackSearch(e)}
            className="flex gap-2 bg-white border border-[#E2E7E4] rounded-xl p-2"
          >
            <div className="flex items-center gap-2 flex-1 px-2">
              <Search className="w-4 h-4 text-[#52635B]" />
              <input
                type="search"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder={t.trackingCodePrompt}
                className="w-full py-1.5 text-sm font-mono-tabular focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
            >
              {t.searchTrackingBtn}
            </button>
          </form>

          {trackedNotFound && (
            <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 text-sm text-[#52635B]">
              {language === 'ar'
                ? 'لم يتم العثور على شكوى بهذا الرمز.'
                : 'No complaint found with that tracking code.'}
            </div>
          )}

          {trackedResult && (
            <article className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-sm font-bold text-[#0B3B2C]">
                  {trackedResult.trackingCode}
                </span>
                <span className="text-xs font-semibold text-[#8E6B16]">
                  {getComplaintStatusLabel(trackedResult.status, language)}
                </span>
              </div>
              <h3 className="text-base font-bold text-[#111C17]">{trackedResult.subject}</h3>
              <p className="text-sm text-[#52635B]">{trackedResult.details}</p>
              {trackedResult.adminNote && (
                <div className="p-3.5 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] text-xs sm:text-sm text-[#111C17]">
                  <span className="font-semibold text-[#0B3B2C]">
                    {language === 'ar' ? 'رد الإدارة: ' : 'Admin Resolution: '}
                  </span>
                  {trackedResult.adminNote}
                </div>
              )}
            </article>
          )}

          <div className="space-y-3">
            {complaints.map((c) => (
              <article
                key={c.trackingCode}
                className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular text-sm font-bold text-[#0B3B2C]">
                    {c.trackingCode}
                  </span>
                  <span className="text-xs font-semibold text-[#8E6B16]">
                    {getComplaintStatusLabel(c.status, language)}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#111C17]">{c.subject}</h3>
                <p className="text-sm text-[#52635B]">{c.details}</p>
                {c.adminNote && (
                  <div className="p-3.5 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] text-xs sm:text-sm text-[#111C17]">
                    <span className="font-semibold text-[#0B3B2C]">
                      {language === 'ar' ? 'رد الإدارة: ' : 'Admin Resolution: '}
                    </span>
                    {c.adminNote}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </main>
  );
};
