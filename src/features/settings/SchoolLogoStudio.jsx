'use client';

import { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { SchoolLogo, hasCustomSchoolLogo } from '../../components/shared/SchoolLogo';
import { processAndCompressLogo } from '../../lib/imageCompressor';
import { useSchoolData } from '../../context/SchoolDataContext';

function buildShortAppName(name) {
  const cleaned = String(name || 'School').trim();
  if (cleaned.length <= 12) return cleaned;
  const firstWord = cleaned.split(/\s+/)[0] || 'School';
  if (firstWord.length >= 3 && firstWord.length <= 12) return firstWord;
  return cleaned.slice(0, 12).trim();
}

export function SchoolLogoStudio({
  school,
  isReadOnly = false,
  primaryColor = '#4F46E5',
  secondaryColor = '#141A3B',
  onDraftChange,
}) {
  const { uploadSchoolLogo, updateSchoolLogoShape, removeSchoolLogo } = useSchoolData();
  const fileInputRef = useRef(null);

  const savedLogoUrl = hasCustomSchoolLogo(school?.logoUrl) ? school.logoUrl : '';
  const savedShape = school?.logoShape === 'circle' ? 'circle' : 'square';

  const [draftLogoUrl, setDraftLogoUrl] = useState(savedLogoUrl);
  const [draftShape, setDraftShape] = useState(savedShape);
  const [autoCompress, setAutoCompress] = useState(true);
  const [compressionInfo, setCompressionInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const nextUrl = hasCustomSchoolLogo(school?.logoUrl) ? school.logoUrl : '';
    const nextShape = school?.logoShape === 'circle' ? 'circle' : 'square';
    setDraftLogoUrl(nextUrl);
    setDraftShape(nextShape);
    setCompressionInfo(null);
    setError('');
  }, [school?.id, school?.logoUrl, school?.logoShape]);

  useEffect(() => {
    onDraftChange?.({ logoUrl: draftLogoUrl, logoShape: draftShape });
  }, [draftLogoUrl, draftShape, onDraftChange]);

  const logoChanged = draftLogoUrl !== savedLogoUrl;
  const shapeChanged = draftShape !== savedShape;
  const hasPendingLogo = Boolean(draftLogoUrl && logoChanged);
  const hasAnyChange = hasPendingLogo || shapeChanged;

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
      // Only discard unsaved draft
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

  const savedMeta = school?.logoMeta || null;
  const shortAppName = buildShortAppName(school?.name);

  return (
    <div className="pb-5 border-b border-[#E5E7EB] dark:border-[#2D2A45] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs">
            School Logo &amp; Mobile App Icon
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
              Saved in MongoDB: {savedMeta.sizeKb} KB · {savedMeta.width}×{savedMeta.height}px ·{' '}
              {String(savedMeta.mimeType || '').replace('image/', '').toUpperCase()}
            </p>
          )}
        </div>
      </div>

      {/* Compression / Validation Feedback */}
      {compressionInfo && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          <span>
            {compressionInfo.compressed
              ? `Auto-compressed from ${compressionInfo.originalSizeKb} KB → ${compressionInfo.sizeKb} KB (within 50 KB limit).`
              : `Logo ready (${compressionInfo.sizeKb} KB — within 50 KB limit).`}{' '}
            Click <strong>Save Logo</strong> below to publish across your portal and mobile app icon.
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

      {/* Android PWA App Icon Mini Preview */}
      <div className="p-3 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/50 dark:from-[#1B2036] dark:to-[#181627] border border-[#E2E8F0] dark:border-[#262C47] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold flex items-center gap-1.5 text-[#1E1B2E] dark:text-[#F3F4F6]">
            <Smartphone className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Android / Mobile PWA App Icon Preview
          </p>
          <span className="text-[9.5px] font-mono text-[#64748B] dark:text-[#94A3B8]">
            192×192 &amp; 512×512 PNG
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 rounded-[14px] shadow-md flex items-center justify-center p-1.5 border border-black/10"
              style={{ backgroundColor: '#FFFFFF' }}
            >
              <SchoolLogo
                school={school}
                logoUrl={draftLogoUrl}
                logoShape={draftShape}
                size="sm"
                className="w-full h-full"
              />
            </div>
            <span className="text-[9.5px] font-medium text-[#334155] dark:text-[#CBD5E1] max-w-[60px] truncate">
              {shortAppName}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 h-12 rounded-full shadow-md flex items-center justify-center p-2 border border-black/10"
              style={{ backgroundColor: secondaryColor }}
            >
              <SchoolLogo
                school={school}
                logoUrl={draftLogoUrl}
                logoShape={draftShape}
                size="sm"
                className="w-full h-full"
              />
            </div>
            <span className="text-[9.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Maskable
            </span>
          </div>
          <p className="flex-1 text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed flex items-start gap-1">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-500" />
            <span>
              Installed mobile apps automatically receive this school&apos;s own PNG app icon. If a device already installed the app before a logo change, Android may require a manifest refresh or reinstalling the shortcut to update the launcher icon.
            </span>
          </p>
        </div>
      </div>

      {/* Explicit Save Button when draft changed */}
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
  );
}

export default SchoolLogoStudio;
