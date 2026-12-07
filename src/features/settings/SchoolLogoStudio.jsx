'use client';

import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import {
  Upload,
  Trash2,
  Square,
  Circle,
  Save,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import { SchoolLogo, hasCustomSchoolLogo } from '../../components/shared/SchoolLogo';
import { processAndCompressLogo } from '../../lib/imageCompressor';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  generateSchoolAbbreviation,
  normalizeSchoolAbbreviation,
  getEffectiveSchoolMobileLogo,
} from '../../lib/schoolBranding';

export const SchoolLogoStudio = forwardRef(function SchoolLogoStudio(
  {
    school,
    isReadOnly = false,
    primaryColor = '#4F46E5',
    secondaryColor = '#141A3B',
    onDraftChange,
    onPendingChange,
  },
  ref
) {
  const {
    uploadSchoolLogo,
    updateSchoolLogoShape,
    removeSchoolLogo,
    uploadSchoolMobileBranding,
    updateSchoolMobileBranding,
    resetSchoolMobileBranding,
  } = useSchoolData();
  const fileInputRef = useRef(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // 1. Main website / document school logo state
  const savedLogoUrl = hasCustomSchoolLogo(school?.logoUrl) ? school.logoUrl : '';
  const savedShape = school?.logoShape === 'circle' ? 'circle' : 'square';

  const [draftLogoUrl, setDraftLogoUrl] = useState(savedLogoUrl);
  const [draftShape, setDraftShape] = useState(savedShape);
  const [autoCompress, setAutoCompress] = useState(true);
  const [compressionInfo, setCompressionInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // 2. Dedicated School Mobile App Branding (PWA) state
  const suggestedAbbreviation = generateSchoolAbbreviation(school?.name);
  const savedShortName = normalizeSchoolAbbreviation(school?.appShortName, school?.name);
  const hasSeparateMobileLogo = hasCustomSchoolLogo(school?.mobileAppLogoUrl);
  const savedMobileLogoUrl = hasSeparateMobileLogo ? school.mobileAppLogoUrl : '';
  const savedMobileShape = hasSeparateMobileLogo
    ? school?.mobileAppLogoShape === 'circle'
      ? 'circle'
      : 'square'
    : savedShape;

  const [draftShortName, setDraftShortName] = useState(savedShortName);
  const [draftMobileLogoUrl, setDraftMobileLogoUrl] = useState('');
  const [draftMobileShape, setDraftMobileShape] = useState(savedMobileShape);
  const [mobileCompressionInfo, setMobileCompressionInfo] = useState(null);
  const [mobileError, setMobileError] = useState('');
  const [mobileBusy, setMobileBusy] = useState(false);

  useEffect(() => {
    const nextUrl = hasCustomSchoolLogo(school?.logoUrl) ? school.logoUrl : '';
    const nextShape = school?.logoShape === 'circle' ? 'circle' : 'square';
    setDraftLogoUrl(nextUrl);
    setDraftShape(nextShape);
    setCompressionInfo(null);
    setError('');
  }, [school?.id, school?.logoUrl, school?.logoShape]);

  useEffect(() => {
    setDraftShortName(savedShortName);
    setDraftMobileLogoUrl('');
    setDraftMobileShape(savedMobileShape);
    setMobileCompressionInfo(null);
    setMobileError('');
  }, [school?.id, savedShortName, savedMobileLogoUrl, savedMobileShape]);

  useEffect(() => {
    onDraftChange?.({ logoUrl: draftLogoUrl, logoShape: draftShape });
  }, [draftLogoUrl, draftShape, onDraftChange]);

  const logoChanged = draftLogoUrl !== savedLogoUrl;
  const shapeChanged = draftShape !== savedShape;
  const hasPendingLogo = Boolean(draftLogoUrl && logoChanged);
  const hasAnyChange = hasPendingLogo || shapeChanged;

  const normalizedDraftShort = draftShortName.trim().toUpperCase();
  const mobileChanged =
    Boolean(draftMobileLogoUrl) ||
    normalizedDraftShort !== savedShortName ||
    draftMobileShape !== savedMobileShape;

  useEffect(() => {
    onPendingChange?.({
      hasPendingLogo: hasAnyChange,
      hasPendingMobile: mobileChanged,
    });
  }, [hasAnyChange, mobileChanged, onPendingChange]);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setCompressionInfo(null);

    const result = await processAndCompressLogo(file, { autoCompress });
    if (!result.success) {
      setError(result.error || 'Invalid logo file. Maximum size is 50 KB (PNG, JPG, JPEG, WebP).');
      return;
    }

    setDraftLogoUrl(result.dataUrl);
    setCompressionInfo({
      sizeKb: result.sizeKb,
      originalSizeKb: result.originalSizeKb,
      compressed: result.compressed,
      mimeType: result.mimeType,
    });
  };

  const handleMobileLogoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMobileError('');
    setMobileCompressionInfo(null);

    const result = await processAndCompressLogo(file, { autoCompress });
    if (!result.success) {
      setMobileError(
        result.error || 'Invalid mobile app logo. Maximum size is 50 KB (PNG, JPG, JPEG, WebP).'
      );
      return;
    }

    setDraftMobileLogoUrl(result.dataUrl);
    setMobileCompressionInfo({
      sizeKb: result.sizeKb,
      originalSizeKb: result.originalSizeKb,
      compressed: result.compressed,
    });
  };

  const handleSaveLogoAndShape = async () => {
    if (isReadOnly || !school?.id) return;
    setError('');
    setBusy(true);

    if (hasPendingLogo) {
      const res = await uploadSchoolLogo(school.id, {
        logoDataUrl: draftLogoUrl,
        logoShape: draftShape,
      });
      if (!res.success) {
        setError(res.error || 'Failed to save logo.');
      } else {
        setCompressionInfo(null);
      }
    } else if (shapeChanged) {
      const res = await updateSchoolLogoShape(school.id, draftShape);
      if (!res.success) {
        setError(res.error || 'Failed to update logo shape.');
      }
    }
    setBusy(false);
  };

  const handleRemoveLogo = async () => {
    if (isReadOnly || !school?.id) return;
    setError('');
    if (!savedLogoUrl && draftLogoUrl) {
      setDraftLogoUrl('');
      setCompressionInfo(null);
      return;
    }
    setBusy(true);
    const res = await removeSchoolLogo(school.id);
    if (!res.success) {
      setError(res.error || 'Could not remove school logo.');
    } else {
      setDraftLogoUrl('');
      setCompressionInfo(null);
    }
    setBusy(false);
  };

  const handleSaveMobileBranding = async () => {
    if (isReadOnly || !school?.id) return;
    setMobileError('');
    setMobileBusy(true);

    const res = draftMobileLogoUrl
      ? await uploadSchoolMobileBranding(school.id, {
          logoDataUrl: draftMobileLogoUrl,
          mobileAppLogoShape: draftMobileShape,
          appShortName: draftShortName.trim(),
        })
      : await updateSchoolMobileBranding(school.id, {
          appShortName: draftShortName.trim(),
          mobileAppLogoShape: draftMobileShape,
        });

    if (!res.success) {
      setMobileError(res.error || 'Failed to save mobile app branding.');
    } else {
      setDraftMobileLogoUrl('');
      setMobileCompressionInfo(null);
    }
    setMobileBusy(false);
  };

  const handleResetMobileBranding = async (resetAll) => {
    if (isReadOnly || !school?.id) return;
    setMobileError('');
    if (!resetAll && draftMobileLogoUrl && !savedMobileLogoUrl) {
      setDraftMobileLogoUrl('');
      setMobileCompressionInfo(null);
      return;
    }
    setMobileBusy(true);
    const res = await resetSchoolMobileBranding(school.id, { resetAll });
    if (!res.success) {
      setMobileError(res.error || 'Could not reset mobile app branding.');
    } else {
      setDraftMobileLogoUrl('');
      setMobileCompressionInfo(null);
    }
    setMobileBusy(false);
  };

  useImperativeHandle(
    ref,
    () => ({
      hasPendingChanges: () => hasAnyChange || mobileChanged,
      savePendingBranding: async () => {
        if (isReadOnly || !school?.id) return { ok: true };
        let ok = true;
        if (hasAnyChange) {
          setError('');
          setBusy(true);
          const res = hasPendingLogo
            ? await uploadSchoolLogo(school.id, {
                logoDataUrl: draftLogoUrl,
                logoShape: draftShape,
              })
            : await updateSchoolLogoShape(school.id, draftShape);
          setBusy(false);
          if (!res?.success) {
            setError(res?.error || 'Failed to save school logo.');
            ok = false;
          } else {
            setCompressionInfo(null);
          }
        }
        if (mobileChanged) {
          setMobileError('');
          setMobileBusy(true);
          const res = draftMobileLogoUrl
            ? await uploadSchoolMobileBranding(school.id, {
                logoDataUrl: draftMobileLogoUrl,
                mobileAppLogoShape: draftMobileShape,
                appShortName: draftShortName.trim(),
              })
            : await updateSchoolMobileBranding(school.id, {
                appShortName: draftShortName.trim(),
                mobileAppLogoShape: draftMobileShape,
              });
          setMobileBusy(false);
          if (!res?.success) {
            setMobileError(res?.error || 'Failed to save mobile app branding.');
            ok = false;
          } else {
            setDraftMobileLogoUrl('');
            setMobileCompressionInfo(null);
          }
        }
        return { ok };
      },
    }),
    [
      isReadOnly,
      school?.id,
      hasAnyChange,
      hasPendingLogo,
      draftLogoUrl,
      draftShape,
      mobileChanged,
      draftMobileLogoUrl,
      draftMobileShape,
      draftShortName,
      uploadSchoolLogo,
      updateSchoolLogoShape,
      uploadSchoolMobileBranding,
      updateSchoolMobileBranding,
    ]
  );

  const handleCopyInstallLink = () => {
    if (typeof window === 'undefined' || !school?.id) return;
    const url = `${window.location.origin}/?schoolId=${encodeURIComponent(school.id)}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }).catch(() => {});
  };

  const savedMeta = school?.logoMeta || null;
  const effectiveMobile = getEffectiveSchoolMobileLogo(school);
  const previewMobileLogoUrl = draftMobileLogoUrl || savedMobileLogoUrl || draftLogoUrl || '';
  const previewMobileShape = draftMobileLogoUrl || savedMobileLogoUrl ? draftMobileShape : draftShape;
  const previewShortLabel = (draftShortName.trim() || suggestedAbbreviation).toUpperCase();

  return (
    <div className="pb-5 border-b border-[#E5E7EB] dark:border-[#2D2A45] space-y-5">
      {/* SECTION A: Main School Logo (Portal, Certificates, Challans, Reports) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs">
              School Main Logo (Portal &amp; Printed Documents)
            </label>
            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
              PNG, JPG, JPEG, or WebP · Strict <strong>50 KB max</strong> (auto-compressed if larger)
            </p>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
            MAX 50 KB
          </span>
        </div>

        {/* Main Preview + Upload Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
          <SchoolLogo
            school={school}
            logoUrl={draftLogoUrl}
            logoShape={draftShape}
            size="xl"
            className="border border-black/10 dark:border-white/15 shadow-sm ring-2 mx-auto sm:mx-0"
            style={{ boxShadow: `0 0 0 2px ${primaryColor}` }}
          />

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg hover:border-indigo-400 transition shadow-2xs ${
                  isReadOnly || busy ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                {savedLogoUrl || draftLogoUrl ? (
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                )}
                <span>{savedLogoUrl || draftLogoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileSelect}
                  disabled={isReadOnly || busy}
                  className="hidden"
                />
              </label>

              {(savedLogoUrl || draftLogoUrl) && !isReadOnly && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  disabled={busy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{!savedLogoUrl && draftLogoUrl ? 'Discard' : 'Remove Logo'}</span>
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCompress}
                disabled={isReadOnly}
                onChange={(e) => setAutoCompress(e.target.checked)}
                className="rounded border-[#CBD5E1] text-indigo-600"
              />
              <span>Auto-compress larger images to under 50 KB</span>
            </label>

            {savedMeta && !hasPendingLogo && (
              <p className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                Saved: {savedMeta.sizeKb} KB · {savedMeta.width}×{savedMeta.height}px ·{' '}
                {String(savedMeta.mimeType || '').replace('image/', '').toUpperCase()}
              </p>
            )}
          </div>
        </div>

        {compressionInfo && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {compressionInfo.compressed
                ? `Auto-compressed from ${compressionInfo.originalSizeKb} KB → ${compressionInfo.sizeKb} KB (within 50 KB limit).`
                : `Logo ready (${compressionInfo.sizeKb} KB — within 50 KB limit).`}{' '}
              Click <strong>Save Logo</strong> below to publish.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-[11px]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Two Logo Display Options: Square vs Circle */}
        <div className="space-y-2">
          <p className="font-semibold text-xs text-[#1E1B2E] dark:text-[#F3F4F6]">
            Logo Display Style (Applied Everywhere)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                id: 'square',
                title: 'Square Logo',
                desc: 'Rounded square · keeps full proportions',
                Icon: Square,
              },
              {
                id: 'circle',
                title: 'Circle Logo',
                desc: 'Circular frame · centered cover crop',
                Icon: Circle,
              },
            ].map((opt) => {
              const selected = draftShape === opt.id;
              const Icon = opt.Icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isReadOnly || busy}
                  onClick={() => setDraftShape(opt.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                    selected
                      ? 'border-indigo-600 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/15 shadow-xs'
                      : 'border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] hover:border-indigo-300'
                  }`}
                >
                  <SchoolLogo
                    school={school}
                    logoUrl={draftLogoUrl}
                    logoShape={opt.id}
                    size="sm"
                    className="border border-black/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[11.5px] text-[#1E1B2E] dark:text-[#F3F4F6] flex items-center gap-1">
                      <Icon className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span className="truncate">{opt.title}</span>
                    </p>
                    <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-tight mt-0.5">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {!isReadOnly && hasAnyChange && (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraftLogoUrl(savedLogoUrl);
                setDraftShape(savedShape);
                setCompressionInfo(null);
                setError('');
              }}
              className="h-8 px-3 rounded-lg text-[11px] font-semibold border border-[#E2E8F0] dark:border-[#2D2A45] text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveLogoAndShape}
              style={{ backgroundColor: primaryColor }}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-[11px] font-bold text-white shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>
                {busy ? 'Saving...' : hasPendingLogo ? 'Save Logo & Style' : 'Save Logo Style'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* SECTION B: Dedicated School Mobile App Branding (PWA) */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-slate-50 to-indigo-50/50 dark:from-[#1B2036] dark:to-[#181627] border border-[#E2E8F0] dark:border-[#262C47] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold flex items-center gap-1.5 text-[#1E1B2E] dark:text-[#F3F4F6]">
              <Smartphone className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              School Mobile App Branding (PWA)
            </p>
            <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
              Customize your installed Android/iOS home-screen app abbreviation and optional dedicated icon.
            </p>
          </div>
          {school?.id && (
            <span className="text-[9.5px] font-mono px-2 py-0.5 rounded bg-white/80 dark:bg-[#141729] text-[#475569] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#262C47]">
              192×192 &amp; 512×512 PNG
            </span>
          )}
        </div>

        {/* Abbreviation Input + Separate Mobile Logo Upload */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block font-semibold text-[11px] text-[#1E1B2E] dark:text-[#F3F4F6]">
              Mobile App Name / Abbreviation
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={12}
                disabled={isReadOnly || mobileBusy}
                value={draftShortName}
                onChange={(e) => setDraftShortName(e.target.value.toUpperCase())}
                placeholder={suggestedAbbreviation}
                className="flex-1 h-9 px-3 rounded-lg text-xs font-mono font-bold uppercase bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] disabled:opacity-60"
              />
              {!isReadOnly && normalizedDraftShort !== suggestedAbbreviation && (
                <button
                  type="button"
                  onClick={() => setDraftShortName(suggestedAbbreviation)}
                  className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-[10.5px] font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 cursor-pointer shrink-0"
                  title="Use auto-suggested abbreviation from school name"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{suggestedAbbreviation}</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
              Suggested: <strong>{suggestedAbbreviation}</strong> · Used as PWA <code>short_name</code> (max 12 chars)
            </p>
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-[11px] text-[#1E1B2E] dark:text-[#F3F4F6]">
              Separate Mobile App Logo (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <label
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] hover:border-indigo-400 transition ${
                  isReadOnly || mobileBusy ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  {savedMobileLogoUrl || draftMobileLogoUrl ? 'Replace App Icon' : 'Upload App Icon'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={handleMobileLogoSelect}
                  disabled={isReadOnly || mobileBusy}
                  className="hidden"
                />
              </label>

              {(savedMobileLogoUrl || draftMobileLogoUrl) && !isReadOnly && (
                <button
                  type="button"
                  disabled={mobileBusy}
                  onClick={() => handleResetMobileBranding(false)}
                  className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              )}

              {(savedMobileLogoUrl || draftMobileLogoUrl) && (
                <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden h-9 text-[10.5px] font-semibold">
                  <button
                    type="button"
                    disabled={isReadOnly || mobileBusy}
                    onClick={() => setDraftMobileShape('square')}
                    className={`px-2 h-full cursor-pointer ${draftMobileShape === 'square' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
                  >
                    Sq
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly || mobileBusy}
                    onClick={() => setDraftMobileShape('circle')}
                    className={`px-2 h-full cursor-pointer ${draftMobileShape === 'circle' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
                  >
                    Cir
                  </button>
                </div>
              )}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
              {draftMobileLogoUrl
                ? 'Unsaved separate mobile icon ready.'
                : effectiveMobile.source === 'mobile-custom'
                  ? 'Using dedicated mobile app icon.'
                  : effectiveMobile.source === 'school-logo-fallback'
                    ? 'Using main school logo as fallback.'
                    : 'No logo uploaded — showing default placeholder.'}
            </p>
          </div>
        </div>

        {mobileCompressionInfo && (
          <div className="flex items-start gap-2 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[10.5px]">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
            <span>
              {mobileCompressionInfo.compressed
                ? `Auto-compressed ${mobileCompressionInfo.originalSizeKb} KB → ${mobileCompressionInfo.sizeKb} KB.`
                : `Mobile app icon ready (${mobileCompressionInfo.sizeKb} KB).`}{' '}
              Click <strong>Save Mobile Branding</strong> below.
            </span>
          </div>
        )}

        {mobileError && (
          <div className="flex items-start gap-2 p-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-[10.5px]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{mobileError}</span>
          </div>
        )}

        {/* Live Android Icon + Splash Screen Preview (Single Source of Truth) */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 rounded-[14px] shadow-md flex items-center justify-center p-1.5 border border-black/10"
              style={{ backgroundColor: '#FFFFFF' }}
            >
              <SchoolLogo
                school={school}
                logoUrl={previewMobileLogoUrl}
                logoShape={previewMobileShape}
                size="sm"
                className="w-full h-full"
              />
            </div>
            <span className="text-[9.5px] font-bold text-[#334155] dark:text-[#CBD5E1] max-w-[68px] truncate">
              {previewShortLabel}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 rounded-full shadow-md flex items-center justify-center p-2 border border-black/10"
              style={{ backgroundColor: '#FFFFFF' }}
            >
              <SchoolLogo
                school={school}
                logoUrl={previewMobileLogoUrl}
                logoShape={previewMobileShape}
                size="sm"
                className="w-full h-full"
              />
            </div>
            <span className="text-[9.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Maskable
            </span>
          </div>
          {/* Live Mobile Splash Screen Preview */}
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-16 h-24 rounded-xl bg-white shadow-md border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col items-center justify-center relative px-1"
              title="Android & in-app splash screen uses the exact same mobile app logo"
            >
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-0 h-1"
                style={{ background: `linear-gradient(90deg, ${secondaryColor}, ${primaryColor})` }}
              />
              <div
                className={`w-8 h-8 bg-white shadow-xs border border-black/5 flex items-center justify-center overflow-hidden ${
                  previewMobileShape === 'circle' ? 'rounded-full p-0' : 'rounded-lg p-0.5'
                }`}
              >
                <SchoolLogo
                  school={school}
                  logoUrl={previewMobileLogoUrl}
                  logoShape={previewMobileShape}
                  size="xs"
                  className="w-full h-full"
                />
              </div>
              <span className="mt-1 text-[7px] font-extrabold text-[#0F172A] max-w-full truncate leading-tight">
                {previewShortLabel}
              </span>
              <span className="mt-1 w-6 h-0.5 rounded-full overflow-hidden bg-slate-200 block">
                <span
                  className="block h-full w-1/2 rounded-full"
                  style={{ backgroundColor: primaryColor }}
                />
              </span>
            </div>
            <span className="text-[9.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Splash
            </span>
          </div>
          <div className="flex-1 min-w-[180px] space-y-1.5">
            <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed flex items-start gap-1">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-500" />
              <span>
                The same logo powers your <strong>home-screen icon</strong>, <strong>Android splash screen</strong>, and <strong>in-app launch screen</strong>. Clicking <strong>Save Mobile Branding</strong> or <strong>Save Theme</strong> saves immediately.
              </span>
            </p>
            {school?.id && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyInstallLink}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] text-[#334155] dark:text-[#CBD5E1] hover:border-indigo-400 transition cursor-pointer"
                  title="Share this link so staff and parents install your school's branded app directly"
                >
                  {copiedLink ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-indigo-600" />
                  )}
                  <span>{copiedLink ? 'Install Link Copied!' : 'Copy School Install Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {!isReadOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]/80 dark:border-[#262C47]">
            <button
              type="button"
              disabled={mobileBusy}
              onClick={() => handleResetMobileBranding(true)}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[10.5px] font-semibold border border-[#E2E8F0] dark:border-[#2D2A45] bg-white dark:bg-[#141729] text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore Default Branding</span>
            </button>
            <div className="flex items-center gap-1.5">
              {mobileChanged && (
                <button
                  type="button"
                  disabled={mobileBusy}
                  onClick={() => {
                    setDraftShortName(savedShortName);
                    setDraftMobileLogoUrl('');
                    setDraftMobileShape(savedMobileShape);
                    setMobileCompressionInfo(null);
                    setMobileError('');
                  }}
                  className="h-8 px-2.5 rounded-lg text-[10.5px] font-semibold border border-[#E2E8F0] dark:border-[#2D2A45] text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={mobileBusy || !mobileChanged}
                onClick={handleSaveMobileBranding}
                style={mobileChanged ? { backgroundColor: primaryColor } : undefined}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold shadow-sm transition ${
                  mobileChanged
                    ? 'text-white hover:opacity-95 cursor-pointer'
                    : 'bg-slate-100 dark:bg-[#141729] text-slate-400 dark:text-slate-500 border border-[#E2E8F0] dark:border-[#262C47] cursor-not-allowed'
                } disabled:opacity-70`}
              >
                {mobileBusy ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : mobileChanged ? (
                  <Save className="w-3 h-3" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                )}
                <span>
                  {mobileBusy
                    ? 'Saving...'
                    : mobileChanged
                      ? 'Save Mobile Branding'
                      : 'Mobile Branding Saved'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default SchoolLogoStudio;
