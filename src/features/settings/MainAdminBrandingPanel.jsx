'use client';

import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Smartphone,
  Upload,
  Trash2,
  RotateCcw,
  Save,
  Square,
  Circle,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  Info,
  RefreshCw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { SchoolLogo } from '../../components/shared/SchoolLogo';
import { processAndCompressLogo } from '../../lib/imageCompressor';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  DEFAULT_MAIN_ADMIN_BRANDING,
  normalizeMainAdminBranding,
  generateSchoolAbbreviation,
  normalizeSchoolAbbreviation,
  getEffectiveSchoolMobileLogo,
} from '../../lib/schoolBranding';

function SchoolBrandingRow({ school, onUpload, onPatch, onReset }) {
  const suggested = generateSchoolAbbreviation(school.name);
  const savedShort = normalizeSchoolAbbreviation(school.appShortName, school.name);
  const effective = getEffectiveSchoolMobileLogo(school);
  const hasSeparate = Boolean(school.mobileAppLogoUrl);
  const savedShape = hasSeparate
    ? school.mobileAppLogoShape === 'circle'
      ? 'circle'
      : 'square'
    : school.logoShape === 'circle'
      ? 'circle'
      : 'square';

  const [shortName, setShortName] = useState(savedShort);
  const [shape, setShape] = useState(savedShape);
  const [draftLogoUrl, setDraftLogoUrl] = useState('');
  const [compressionNote, setCompressionNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShortName(savedShort);
    setShape(savedShape);
    setDraftLogoUrl('');
    setCompressionNote('');
    setError('');
  }, [school.id, savedShort, savedShape, school.mobileAppLogoUrl, school.logoUrl]);

  const previewUrl = draftLogoUrl || effective.url;
  const dirty =
    Boolean(draftLogoUrl) ||
    shortName.trim().toUpperCase() !== savedShort ||
    shape !== savedShape;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setCompressionNote('');
    const res = await processAndCompressLogo(file, { autoCompress: true });
    if (!res.success) {
      setError(res.error || 'Logo must be PNG, JPG, JPEG, or WebP under 50 KB.');
      return;
    }
    setDraftLogoUrl(res.dataUrl);
    setCompressionNote(
      res.compressed
        ? `Compressed ${res.originalSizeKb} KB → ${res.sizeKb} KB`
        : `Ready (${res.sizeKb} KB)`
    );
  };

  const handleSave = async () => {
    setError('');
    setBusy(true);
    const cleanedShort = shortName.trim();
    const res = draftLogoUrl
      ? await onUpload(school.id, {
          logoDataUrl: draftLogoUrl,
          mobileAppLogoShape: shape,
          appShortName: cleanedShort,
        })
      : await onPatch(school.id, {
          appShortName: cleanedShort,
          mobileAppLogoShape: shape,
        });
    if (!res.success) {
      setError(res.error || 'Failed to update school mobile branding.');
    } else {
      setDraftLogoUrl('');
      setCompressionNote('');
    }
    setBusy(false);
  };

  const handleReset = async (resetAll) => {
    setError('');
    setBusy(true);
    const res = await onReset(school.id, { resetAll });
    if (!res.success) {
      setError(res.error || 'Could not reset school branding.');
    } else {
      setDraftLogoUrl('');
      setCompressionNote('');
    }
    setBusy(false);
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-3">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-12 h-12 rounded-[14px] bg-white shadow-sm border border-black/10 p-1 flex items-center justify-center">
              <SchoolLogo
                school={school}
                logoUrl={previewUrl}
                logoShape={shape}
                size="sm"
                className="w-full h-full"
              />
            </div>
            <span className="text-[9.5px] font-bold text-[#334155] dark:text-[#CBD5E1] max-w-[58px] truncate">
              {(shortName || suggested).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-bold text-xs text-[#14182E] dark:text-[#F1F5F9] truncate">
              {school.name}
            </p>
            <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] font-mono truncate">
              {school.code} · /api/pwa/manifest/{school.id}
            </p>
            <span
              className={`inline-block mt-1 text-[9.5px] font-semibold px-1.5 py-0.5 rounded ${
                draftLogoUrl
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : effective.source === 'mobile-custom'
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : effective.source === 'school-logo-fallback'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              {draftLogoUrl
                ? `Unsaved mobile logo · ${compressionNote}`
                : effective.source === 'mobile-custom'
                  ? 'Custom Mobile App Logo'
                  : effective.source === 'school-logo-fallback'
                    ? 'Using Main School Logo (Fallback)'
                    : 'Default Placeholder'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-0.5">
              App Name / Abbr.
            </label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                maxLength={12}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                placeholder={suggested}
                className="w-24 h-8 px-2 rounded-lg text-xs font-mono font-bold uppercase bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
              />
              {shortName !== suggested && (
                <button
                  type="button"
                  title={`Use suggested: ${suggested}`}
                  onClick={() => setShortName(suggested)}
                  className="h-8 px-2 rounded-lg text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 cursor-pointer"
                >
                  {suggested}
                </button>
              )}
            </div>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden h-8 text-[10.5px] font-semibold">
            <button
              type="button"
              onClick={() => setShape('square')}
              className={`px-2 h-full cursor-pointer ${shape === 'square' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
            >
              Square
            </button>
            <button
              type="button"
              onClick={() => setShape('circle')}
              className={`px-2 h-full cursor-pointer ${shape === 'circle' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
            >
              Circle
            </button>
          </div>

          <label className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] hover:border-indigo-400 cursor-pointer">
            <Upload className="w-3 h-3 text-indigo-600" />
            <span>{hasSeparate || draftLogoUrl ? 'Replace Icon' : 'Upload Icon'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={handleFile}
              disabled={busy}
              className="hidden"
            />
          </label>

          {hasSeparate && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleReset(false)}
              title="Remove separate mobile logo and fall back to main school logo"
              className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove Icon</span>
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => handleReset(true)}
            title="Restore default mobile app logo & auto-suggested abbreviation"
            className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-[10.5px] font-semibold text-[#475569] dark:text-[#CBD5E1] bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Default</span>
          </button>

          {dirty && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
              <span>Save</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export function MainAdminBrandingPanel() {
  const {
    platformSettings,
    schools,
    saveMainAdminBranding,
    resetMainAdminBranding,
    uploadSchoolMobileBranding,
    updateSchoolMobileBranding,
    resetSchoolMobileBranding,
  } = useSchoolData();

  const saved = normalizeMainAdminBranding(platformSettings?.mainAdminBranding);

  const [appName, setAppName] = useState(saved.appName);
  const [appShortName, setAppShortName] = useState(saved.appShortName);
  const [logoShape, setLogoShape] = useState(saved.logoShape);
  const [themeColor, setThemeColor] = useState(saved.themeColor);
  const [draftLogoUrl, setDraftLogoUrl] = useState('');
  const [autoCompress, setAutoCompress] = useState(true);
  const [compressionInfo, setCompressionInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAppName(saved.appName);
    setAppShortName(saved.appShortName);
    setLogoShape(saved.logoShape);
    setThemeColor(saved.themeColor);
    setDraftLogoUrl('');
    setCompressionInfo(null);
    setError('');
  }, [saved.appName, saved.appShortName, saved.logoShape, saved.themeColor, saved.logoUrl]);

  const previewLogoUrl = draftLogoUrl || saved.logoUrl;
  const hasChanges =
    Boolean(draftLogoUrl) ||
    appName.trim() !== saved.appName ||
    appShortName.trim() !== saved.appShortName ||
    logoShape !== saved.logoShape ||
    themeColor !== saved.themeColor;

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
    });
  };

  const handleSaveMainAdmin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await saveMainAdminBranding({
      appName: appName.trim() || DEFAULT_MAIN_ADMIN_BRANDING.appName,
      appShortName: appShortName.trim() || DEFAULT_MAIN_ADMIN_BRANDING.appShortName,
      logoDataUrl: draftLogoUrl || undefined,
      logoShape,
      themeColor,
    });
    if (!res.success) {
      setError(res.error || 'Failed to save Main Admin mobile app branding.');
    } else {
      setDraftLogoUrl('');
      setCompressionInfo(null);
    }
    setBusy(false);
  };

  const handleRemoveLogo = async () => {
    setError('');
    if (draftLogoUrl && !saved.logoUrl) {
      setDraftLogoUrl('');
      setCompressionInfo(null);
      return;
    }
    setBusy(true);
    const res = await resetMainAdminBranding({ resetAll: false });
    if (!res.success) setError(res.error || 'Failed to remove logo.');
    else {
      setDraftLogoUrl('');
      setCompressionInfo(null);
    }
    setBusy(false);
  };

  const handleRestoreDefaults = async () => {
    setError('');
    setBusy(true);
    const res = await resetMainAdminBranding({ resetAll: true });
    if (!res.success) setError(res.error || 'Failed to restore default branding.');
    else {
      setDraftLogoUrl('');
      setCompressionInfo(null);
    }
    setBusy(false);
  };

  const activeSchools = (schools || []).filter((s) => s.status !== 'deleted');

  return (
    <div className="space-y-5">
      {/* A. Independent Main Admin Mobile App Branding */}
      <Card>
        <CardHeader className="border-b border-[#E5E7EB] dark:border-[#2D2A45]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                Main Admin Mobile App Branding
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Configure an independent PWA name, logo, manifest, and icon strictly for the Main Admin portal. Never affects any school portal.
              </CardDescription>
            </div>
            <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
              /api/pwa/manifest/main-admin
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-5">
          <form onSubmit={handleSaveMainAdmin} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Left 2 cols: Form + Logo Upload */}
              <div className="lg:col-span-2 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                      Full Main Admin App Name
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
                      placeholder="SchoolPro Main Admin"
                      className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                      Mobile App Short Name (Max 12 chars)
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      value={appShortName}
                      onChange={(e) => setAppShortName(e.target.value)}
                      placeholder="Admin"
                      className="w-full h-9 px-3 rounded-xl font-semibold bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                </div>

                {/* Upload Box */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                  <SchoolLogo
                    logoUrl={previewLogoUrl}
                    logoShape={logoShape}
                    schoolName={appName}
                    size="xl"
                    className="border border-black/10 dark:border-white/15 shadow-sm mx-auto sm:mx-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                        Main Admin Mobile App Logo
                      </p>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                        MAX 50 KB
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      PNG, JPG, JPEG, or WebP. Generates 192×192, 512×512, maskable 512×512, and 180×180 PNG icons.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] hover:border-indigo-400 font-semibold cursor-pointer">
                        {previewLogoUrl ? (
                          <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-indigo-600" />
                        )}
                        <span>{previewLogoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                          onChange={handleFileSelect}
                          disabled={busy}
                          className="hidden"
                        />
                      </label>
                      {previewLogoUrl && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleRemoveLogo}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{draftLogoUrl && !saved.logoUrl ? 'Discard' : 'Remove Logo'}</span>
                        </button>
                      )}
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#CBD5E1] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoCompress}
                        onChange={(e) => setAutoCompress(e.target.checked)}
                        className="rounded border-[#CBD5E1] text-indigo-600"
                      />
                      <span>Auto-compress larger images to under 50 KB</span>
                    </label>
                    {saved.logoMeta && !draftLogoUrl && (
                      <p className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                        Saved: {saved.logoMeta.sizeKb} KB · {saved.logoMeta.width}×{saved.logoMeta.height}px ·{' '}
                        {String(saved.logoMeta.mimeType || '').replace('image/', '').toUpperCase()}
                      </p>
                    )}
                  </div>
                </div>

                {/* Shape + Theme Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                      Icon Display Shape
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'square', label: 'Square', Icon: Square },
                        { id: 'circle', label: 'Circle', Icon: Circle },
                      ].map((opt) => {
                        const Icon = opt.Icon;
                        const active = logoShape === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setLogoShape(opt.id)}
                            className={`flex items-center justify-center gap-1.5 h-9 rounded-xl border font-semibold cursor-pointer transition ${
                              active
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                : 'border-[#E2E8F0] dark:border-[#262C47] bg-white dark:bg-[#141729] text-[#64748B]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                      PWA Theme Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        className="w-10 h-9 rounded-lg border border-[#E2E8F0] dark:border-[#262C47] cursor-pointer p-0.5 bg-white"
                      />
                      <input
                        type="text"
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        maxLength={7}
                        className="flex-1 h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right col: Live Android Launcher Preview */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-slate-50 to-indigo-50/70 dark:from-[#1B2036] dark:to-[#141729] border border-[#E2E8F0] dark:border-[#262C47] flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="font-bold flex items-center gap-1.5 text-[#14182E] dark:text-[#F1F5F9]">
                    <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Main Admin PWA Preview
                  </p>
                  <div className="flex items-center justify-around py-4 px-2 rounded-xl bg-white/80 dark:bg-[#0F1222]/80 border border-black/5 dark:border-white/10">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-14 h-14 rounded-[16px] bg-white shadow-md border border-black/10 p-1.5 flex items-center justify-center">
                        <SchoolLogo
                          logoUrl={previewLogoUrl}
                          logoShape={logoShape}
                          schoolName={appName}
                          size="sm"
                          className="w-full h-full"
                        />
                      </div>
                      <span className="text-[10.5px] font-semibold text-[#1E293B] dark:text-[#E2E8F0] max-w-[76px] truncate">
                        {appShortName || 'Admin'}
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <div
                        className="w-14 h-14 rounded-full shadow-md border border-black/10 p-2.5 flex items-center justify-center"
                        style={{ backgroundColor: themeColor }}
                      >
                        <SchoolLogo
                          logoUrl={previewLogoUrl}
                          logoShape={logoShape}
                          schoolName={appName}
                          size="sm"
                          className="w-full h-full"
                        />
                      </div>
                      <span className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        Maskable
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-500" />
                  <span>
                    Android caches installed PWA icons &amp; labels inside the OS launcher. If already installed on a phone, remove and reinstall the shortcut from Chrome after saving to refresh immediately.
                  </span>
                </p>
              </div>
            </div>

            {compressionInfo && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px]">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  {compressionInfo.compressed
                    ? `Auto-compressed ${compressionInfo.originalSizeKb} KB → ${compressionInfo.sizeKb} KB (within 50 KB limit).`
                    : `Logo ready (${compressionInfo.sizeKb} KB).`}{' '}
                  Click <strong>Save Main Admin Branding</strong> to publish.
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-[11px]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <button
                type="button"
                disabled={busy}
                onClick={handleRestoreDefaults}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold border border-[#E2E8F0] dark:border-[#262C47] text-[#475569] dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Default Branding</span>
              </button>

              <button
                type="submit"
                disabled={busy || !hasChanges}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{busy ? 'Saving...' : 'Save Main Admin Branding'}</span>
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* B. All Schools Mobile App Branding Manager */}
      <Card>
        <CardHeader className="border-b border-[#E5E7EB] dark:border-[#2D2A45]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                All Schools Mobile App Branding
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                View, edit, or restore the mobile app abbreviation and dedicated PWA icon for every registered school tenant.
              </CardDescription>
            </div>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1]">
              <Sparkles className="w-3 h-3 text-indigo-500" />
              {activeSchools.length} {activeSchools.length === 1 ? 'School' : 'Schools'}
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-3">
          {activeSchools.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#64748B] dark:text-[#94A3B8]">
              No schools created yet. Create a school from the Schools tab to manage its mobile app branding.
            </div>
          ) : (
            activeSchools.map((school) => (
              <SchoolBrandingRow
                key={school.id}
                school={school}
                onUpload={uploadSchoolMobileBranding}
                onPatch={updateSchoolMobileBranding}
                onReset={resetSchoolMobileBranding}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default MainAdminBrandingPanel;
