import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiDownload, FiLock } from 'react-icons/fi';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { certificateAPI } from '../services/api';

const CertificateCard = ({ certificate }) => (
  <article className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{certificate.title}</h2>
        {certificate.progress && <p className="mt-1 text-sm text-slate-600">Lessons: {certificate.progress.completed}/{certificate.progress.required}</p>}
        {certificate.requiredTimeMinutes > 0 && <p className="text-sm text-slate-600">Study time: {certificate.studiedMinutes}/{certificate.requiredTimeMinutes} minutes</p>}
        {certificate.exam && <p className="text-sm text-slate-600">Best exam score: {Number(certificate.exam.bestPercentage).toFixed(1)}% · {certificate.exam.attempts} attempt(s)</p>}
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${certificate.eligible ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>
        {certificate.eligible ? 'Eligible' : certificate.revoked ? 'Revoked' : 'Locked'}
      </span>
    </div>
    {certificate.moduleTime?.length > 0 && <ul className="mt-3 space-y-1 text-xs text-slate-500">{certificate.moduleTime.map((item) => <li key={item.module}>{item.module}: {item.studiedMinutes}/{item.requiredMinutes} minutes</li>)}</ul>}
    {certificate.reasons.length > 0 && <ul className="mt-4 space-y-1 text-sm text-amber-800">{certificate.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul>}
    {certificate.requiredCourses && <ul className="mt-4 space-y-1 text-sm text-slate-600">{certificate.requiredCourses.map((course) => <li key={course.label}>{course.passed ? '✓' : '○'} {course.label}</li>)}</ul>}
    <Link to={`/certificates/${encodeURIComponent(certificate.slug)}`} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
      {certificate.eligible ? <FiDownload /> : <FiLock />}
      {certificate.eligible ? 'Open certificate' : 'View requirements'}
    </Link>
  </article>
);

const CertificateDocument = ({ certificate, user, certificateUrl }) => {
  const issuedDate = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <>
      <div className="container-custom py-10 print:hidden">
        <Link to="/certificates" className="mb-6 inline-flex items-center gap-2 font-medium text-blue-600 hover:text-blue-700">
          <FiArrowLeft size={18} />
          Back to certificates
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">Achievement unlocked</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">{certificate.title} certificate</h1>
            <p className="mt-2 text-slate-600">Eligibility requirements are satisfied.</p>
          </div>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700">
            <FiDownload size={18} />
            Print / Save PDF
          </button>
        </div>
      </div>
      <div className="certificate-page container-custom pb-16 print:p-0">
        <article className="certificate relative mx-auto max-w-4xl overflow-hidden bg-[#fbfaf5] px-6 py-10 text-center text-slate-900 shadow-[0_18px_60px_rgba(15,23,42,0.16)] sm:px-14 sm:py-14 lg:px-24 lg:py-16">
          <div className="pointer-events-none absolute inset-4 border border-[#c9b983] sm:inset-6" />
          <div className="pointer-events-none absolute inset-7 border border-[#e4dcc2] sm:inset-9" />
          <div className="relative flex justify-end">
            <div className="flex flex-col items-center gap-1 text-[#173d5d]">
              <QRCodeSVG value={certificateUrl} size={72} bgColor="#fbfaf5" fgColor="#173d5d" includeMargin />
              <span className="text-[9px] font-semibold uppercase tracking-wider">Scan to view</span>
            </div>
          </div>
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border-4 border-[#b99955] text-2xl font-bold text-[#173d5d] shadow-inner">
            <span className="absolute -top-5 text-xl text-[#b99955]">✦</span>
            <img src="/mollavission.png" alt="MollaVision" />
          </div>
          <p className="relative mt-3 text-sm font-bold tracking-[0.3em] text-[#173d5d]">MOLLAVISION</p>
          <div className="relative mt-12">
            <p className="font-serif text-4xl font-bold uppercase tracking-wide text-[#173d5d] sm:text-5xl">Certificate</p>
            <p className="mt-1 font-serif text-2xl uppercase tracking-[0.18em] text-[#173d5d] sm:text-3xl">of completion</p>
            <div className="mx-auto mt-5 h-px w-24 bg-[#b99955]" />
          </div>
          <p className="relative mt-12 font-serif text-lg text-slate-700 sm:text-xl">This is to certify that</p>
          <h2 className="relative mt-5 break-words font-serif text-3xl font-bold uppercase tracking-wide text-[#10253b] sm:text-4xl">{user?.name || 'MollaVision Learner'}</h2>
          <div className="relative mx-auto mt-3 h-px max-w-lg bg-[#b99955]" />
          <p className="relative mx-auto mt-8 max-w-2xl font-serif text-lg leading-relaxed text-slate-700 sm:text-xl">
            has successfully completed<br />
            <span className="font-bold text-[#173d5d]">{certificate.title}</span><br />
            at MollaVision
          </p>
          <p className="relative mx-auto mt-8 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">This certificate was issued after meeting the course access, lesson completion, study-time, and final exam requirements.</p>
          <p className="relative mt-8 font-serif text-base text-slate-700">Issued on {issuedDate}</p>
          <div className="relative mt-12 flex flex-col items-center justify-between gap-10 sm:flex-row sm:items-end sm:gap-8">
            <div className="mx-auto sm:mx-0"><div className="certificate-seal flex h-28 w-28 items-center justify-center rounded-full"><img src="/mollavision-signaturs.png" alt="MollaVision executive signature" className="mx-auto h-28 w-28 max-w-[260px] object-contain" /></div></div>
            <div className="min-w-0 flex-1 sm:max-w-xs"><img src="/mollavision-signature.png" alt="MollaVision executive signature" className="mx-auto h-16 w-full max-w-[260px] object-contain" /><div className="mt-1 border-t border-slate-700 pt-2 text-sm text-slate-700">Chief Executive Officer, MollaVision</div></div>
          </div>
          <p className="relative mt-10 text-xs tracking-widest text-slate-500">CERTIFICATE ID: MV-{user?.id?.slice(-8).toUpperCase() || 'LEARNER'}-{certificate.slug.toUpperCase()}</p>
        </article>
      </div>
    </>
  );
};

const Certificates = () => {
  const { certificateId } = useParams();
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    certificateAPI.mine()
      .then(({ data }) => {
        if (active) setOverview(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load certificate eligibility.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const certificate = useMemo(() => {
    if (!overview || !certificateId) return null;
    if (certificateId === 'full-stack') return overview.fullStack;
    return overview.courses?.find((item) => item.slug === certificateId) || null;
  }, [overview, certificateId]);

  if (loading) return <div className="container-custom py-16 text-slate-600">Checking certificate requirements...</div>;
  if (error) return <div className="container-custom py-16"><p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p></div>;

  if (certificateId && certificate?.eligible) {
    return <CertificateDocument certificate={certificate} user={user} certificateUrl={window.location.href} />;
  }

  if (certificateId) {
    return (
      <div className="container-custom min-h-[60vh] py-16">
        <Link to="/certificates" className="inline-flex items-center gap-2 font-medium text-blue-600"><FiArrowLeft /> Back to certificates</Link>
        <h1 className="mt-8 text-3xl font-bold text-slate-900">{certificate?.title || 'Certificate unavailable'}</h1>
        <p className="mt-2 text-slate-600">Downloads remain locked until every requirement is satisfied.</p>
        {certificate?.reasons?.length > 0 && <ul className="mt-5 space-y-2 rounded-xl bg-amber-50 p-5 text-sm text-amber-900">{certificate.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul>}
        {!certificate && <p className="mt-4 text-slate-600">This certificate is not available in your account.</p>}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="container-custom py-10">
        <Link to="/dashboard" className="mb-6 inline-flex items-center gap-2 font-medium text-blue-600 hover:text-blue-700"><FiArrowLeft size={18} /> Back to Dashboard</Link>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">Achievement eligibility</p>
        <h1 className="mt-2 text-4xl font-bold text-slate-900">Your certificates</h1>
        <p className="mt-2 max-w-2xl text-slate-600">Certificates unlock automatically when course access, lesson completion, configured study time, and the 60% final exam threshold are met.</p>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {overview?.courses?.map((item) => <CertificateCard key={item.courseId} certificate={item} />)}
          {overview?.fullStack && <CertificateCard certificate={overview.fullStack} />}
          {!overview?.courses?.length && <p className="rounded-xl bg-white p-5 text-slate-600">No published courses are available for certificate tracking.</p>}
        </div>
      </div>
    </div>
  );
};

export default Certificates;
