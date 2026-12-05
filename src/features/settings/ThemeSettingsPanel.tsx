import React, { useState, useEffect } from 'react';
import {
  Palette,
  RotateCcw,
  Save,
  Eye,
  LayoutDashboard,
  GraduationCap,
  CalendarDays,
  Settings,
  Upload,
  Check,
  AlertCircle,
  Sparkles,
  LogOut,
  TrendingUp,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { School, RoleType } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  DEFAULT_SCHOOL_THEME,
  SCHOOL_THEME_PRESETS,
  SchoolThemeColors,
  getContrastText,
  hexWithAlpha,
  isValidHex,
  mixHex,
  normalizeHex,
} from '../../lib/theme';

interface ThemeSettingsPanelProps {
  school: School;
  currentRole: RoleType;
  logoUrl: string;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const ThemeSettingsPanel: React.FC<ThemeSettingsPanelProps> = ({
  school,
  currentRole,
  logoUrl,
  onLogoUpload,
}) => {
  const { updateSchoolTheme, resetSchoolTheme, updateSchoolSettings, showToast } = useSchoolData();

  const savedTheme: SchoolThemeColors = {
    primaryColor: normalizeHex(school.primaryColor || '', DEFAULT_SCHOOL_THEME.primaryColor),
    secondaryColor: normalizeHex(school.secondaryColor || '', DEFAULT_SCHOOL_THEME.secondaryColor),
    accentColor: normalizeHex(school.accentColor || '', DEFAULT_SCHOOL_THEME.accentColor),
  };

  const [draftTheme, setDraftTheme] = useState<SchoolThemeColors>(savedTheme);
  const [hexInputs, setHexInputs] = useState<SchoolThemeColors>(savedTheme);
  const [previewNavId, setPreviewNavId] = useState<string>('examinations');
  const [isSaving, setIsSaving] = useState(false);

  // Sync draft when switching schools or resetting
  useEffect(() => {
    const next: SchoolThemeColors = {
      primaryColor: normalizeHex(school.primaryColor || '', DEFAULT_SCHOOL_THEME.primaryColor),
      secondaryColor: normalizeHex(school.secondaryColor || '', DEFAULT_SCHOOL_THEME.secondaryColor),
      accentColor: normalizeHex(school.accentColor || '', DEFAULT_SCHOOL_THEME.accentColor),
    };
    setDraftTheme(next);
    setHexInputs(next);
  }, [school.id, school.primaryColor, school.secondaryColor, school.accentColor]);

  const hasUnsavedChanges =
    draftTheme.primaryColor !== savedTheme.primaryColor ||
    draftTheme.secondaryColor !== savedTheme.secondaryColor ||
    draftTheme.accentColor !== savedTheme.accentColor ||
    logoUrl !== (school.logoUrl || '/logo/schoolpro-logo.svg');

  const isReadOnly = currentRole !== 'school-admin';

  const handleColorPickerChange = (key: keyof SchoolThemeColors, value: string) => {
    const normalized = normalizeHex(value, draftTheme[key]);
    setDraftTheme((prev) => ({ ...prev, [key]: normalized }));
    setHexInputs((prev) => ({ ...prev, [key]: normalized }));
  };

  const handleHexInputChange = (key: keyof SchoolThemeColors, raw: string) => {
    const formatted = raw.startsWith('#') ? raw.toUpperCase() : `#${raw.toUpperCase()}`;
    setHexInputs((prev) => ({ ...prev, [key]: formatted }));
    if (isValidHex(formatted)) {
      setDraftTheme((prev) => ({ ...prev, [key]: formatted }));
    }
  };

  const handleApplyPreset = (preset: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
  }) => {
    const next = {
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
    };
    setDraftTheme(next);
    setHexInputs(next);
  };

  const handleResetToDefault = () => {
    resetSchoolTheme(school.id);
  };

  const handleSaveTheme = () => {
    if (
      !isValidHex(hexInputs.primaryColor) ||
      !isValidHex(hexInputs.secondaryColor) ||
      !isValidHex(hexInputs.accentColor)
    ) {
      showToast({
        type: 'error',
        message: 'Invalid HEX color code.',
        description: 'Please provide valid 6-digit HEX codes (e.g. #2563EB) for all three theme colors.',
      });
      return;
    }

    setIsSaving(true);
    setTimeout(() => {
      if (logoUrl !== school.logoUrl) {
        updateSchoolSettings(school.id, { logoUrl });
      }
      updateSchoolTheme(school.id, draftTheme);
      setIsSaving(false);
    }, 200);
  };

  const primaryFg = getContrastText(draftTheme.primaryColor);
  const secondaryFg = getContrastText(draftTheme.secondaryColor);
  const accentFg = getContrastText(draftTheme.accentColor);

  const previewNavItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'examinations', label: 'Examinations', icon: CalendarDays },
    { id: 'settings', label: 'Theme Settings', icon: Settings },
  ];

  return (
    <div className="space-y-4">
      {isReadOnly && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Read-only view: Only a <strong>School Admin</strong> can permanently modify{' '}
            <strong>{school.name}</strong>&apos;s saved theme settings.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Column: 3-Color Controls, Presets & School Logo */}
        <div className="xl:col-span-5 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base text-[#1E1B2E] dark:text-[#F3F4F6] flex items-center gap-2">
                    <Palette className="w-4 h-4" style={{ color: draftTheme.primaryColor }} />
                    <span>School Theme Customization</span>
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    Configure exactly 3 isolated colors for {school.name}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 text-xs">
              {/* School Logo Upload */}
              <div className="pb-4 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-2">
                  School Insignia / Logo
                </label>
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-14 h-14 rounded-full p-2 flex items-center justify-center shrink-0 border border-black/10 shadow-xs bg-white ring-2"
                    style={{ boxShadow: `0 0 0 2px ${draftTheme.primaryColor}` }}
                  >
                    <img
                      src={logoUrl || '/logo/schoolpro-logo.svg'}
                      alt={school.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg hover:bg-[#F8F9FC] dark:hover:bg-[#2A2640] cursor-pointer shadow-2xs transition">
                      <Upload className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                      <span>Upload Custom Logo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={onLogoUpload}
                        disabled={isReadOnly}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                      Displayed inside the sidebar header and official PDFs.
                    </p>
                  </div>
                </div>
              </div>

              {/* Exactly 3 Theme Colors */}
              {[
                {
                  key: 'primaryColor' as const,
                  title: 'Color 1 — Primary Color',
                  usage:
                    'Active sidebar navigation, primary buttons, main accents & selected states.',
                },
                {
                  key: 'secondaryColor' as const,
                  title: 'Color 2 — Secondary Color',
                  usage:
                    'Sidebar backdrop, dark frame, supporting UI elements & secondary buttons.',
                },
                {
                  key: 'accentColor' as const,
                  title: 'Color 3 — Accent Color',
                  usage:
                    'Highlights, active menu indicators, selected icons & visual accents.',
                },
              ].map((item) => {
                const hexVal = hexInputs[item.key];
                const isValid = isValidHex(hexVal);

                return (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs">{item.title}</p>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">{item.usage}</p>
                      </div>
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 dark:border-white/15 shrink-0 mt-0.5"
                        style={{ backgroundColor: draftTheme[item.key] }}
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        aria-label={`${item.title} color picker`}
                        value={draftTheme[item.key]}
                        disabled={isReadOnly}
                        onChange={(e) => handleColorPickerChange(item.key, e.target.value)}
                        className="w-10 h-9 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] cursor-pointer p-0.5 shrink-0 disabled:opacity-60"
                      />
                      <div className="flex-1 relative">
                        <input
                          type="text"
                          aria-label={`${item.title} HEX value`}
                          value={hexVal}
                          maxLength={7}
                          disabled={isReadOnly}
                          onChange={(e) => handleHexInputChange(item.key, e.target.value)}
                          placeholder="#4F46E5"
                          className={`w-full h-9 px-3 bg-white dark:bg-[#181627] border rounded-lg text-xs font-mono font-semibold uppercase tracking-wide focus:outline-none focus:ring-2 ${
                            isValid
                              ? 'border-[#E5E7EB] dark:border-[#2D2A45] focus:ring-[#4F46E5] text-[#1E1B2E] dark:text-[#F3F4F6]'
                              : 'border-rose-400 focus:ring-rose-400 text-rose-700 dark:text-rose-400'
                          }`}
                        />
                        {!isValid && (
                          <span className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 block">
                            Enter valid 6-digit HEX (e.g. #4F46E5)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Preset Color Palettes */}
              <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] mb-2.5">
                  Preset Color Palettes
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SCHOOL_THEME_PRESETS.map((preset) => {
                    const isSelected =
                      draftTheme.primaryColor === preset.primaryColor &&
                      draftTheme.secondaryColor === preset.secondaryColor &&
                      draftTheme.accentColor === preset.accentColor;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => handleApplyPreset(preset)}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                          isSelected
                            ? 'border-[#4F46E5] dark:border-[#818CF8] bg-white dark:bg-[#181627] shadow-xs'
                            : 'border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] hover:bg-white dark:hover:bg-[#181627] hover:border-[#4F46E5]/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-[#1E1B2E] dark:text-[#F3F4F6] truncate flex items-center gap-1">
                            {preset.name}
                            {isSelected && <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          </p>
                          <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] truncate">{preset.description}</p>
                        </div>
                        <div className="flex items-center -space-x-1 shrink-0">
                          <span
                            className="w-4 h-4 rounded-full border border-white shadow-2xs"
                            style={{ backgroundColor: preset.primaryColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-white shadow-2xs"
                            style={{ backgroundColor: preset.secondaryColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-white shadow-2xs"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              {!isReadOnly && (
                <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45] flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetToDefault}
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Reset to Default
                  </Button>
                  <button
                    type="button"
                    onClick={handleSaveTheme}
                    disabled={isSaving}
                    style={{
                      backgroundColor: draftTheme.primaryColor,
                      color: primaryFg,
                    }}
                    className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving Theme...' : 'Save Theme'}</span>
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Theme Preview */}
        <div className="xl:col-span-7 space-y-4">
          <Card className="overflow-hidden border-[#E5E7EB] dark:border-[#2D2A45]">
            <CardHeader className="bg-white dark:bg-[#181627] border-b border-[#E5E7EB] dark:border-[#2D2A45]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] flex items-center gap-2">
                    <Eye className="w-4 h-4" style={{ color: draftTheme.primaryColor }} />
                    <span>Live Theme Preview</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Interactive preview of curved sidebar, buttons, accent indicators & dashboard cards.
                    {hasUnsavedChanges && ' Click "Save Theme" to apply permanently.'}
                  </CardDescription>
                </div>
                <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                  {hasUnsavedChanges ? 'Preview Mode (Unsaved)' : 'Active Saved Theme'}
                </span>
              </div>
            </CardHeader>

            {/* Simulated Shell Canvas */}
            <CardContent className="p-4 sm:p-5 bg-[#E5E7EB]/60 dark:bg-[#0F0E1A]">
              <div
                className="rounded-2xl p-2 shadow-lg overflow-hidden transition-colors duration-200"
                style={{ backgroundColor: draftTheme.secondaryColor }}
              >
                <div className="flex flex-col sm:flex-row min-h-[390px]">
                  {/* Simulated Reference Curved Sidebar */}
                  <div
                    className="sm:w-52 shrink-0 flex flex-col justify-between py-4 pl-3 pr-0 transition-colors duration-200"
                    style={{ color: secondaryFg }}
                  >
                    <div className="space-y-4">
                      {/* School Header */}
                      <div className="flex items-center gap-2.5 pr-3 pl-1">
                        <div className="w-8 h-8 rounded-full bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
                          <img
                            src={logoUrl || '/logo/schoolpro-logo.svg'}
                            alt={school.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate leading-tight">
                            {school.name}
                          </p>
                          <p className="text-[10px] opacity-70 truncate">
                            {school.campusName}
                          </p>
                        </div>
                      </div>

                      {/* Curved Navigation List */}
                      <div className="space-y-1.5 pt-2">
                        {previewNavItems.map((nav) => {
                          const Icon = nav.icon;
                          const isActive = previewNavId === nav.id;
                          return (
                            <div key={nav.id} className={`relative ${isActive ? 'z-20' : ''}`}>
                              <button
                                type="button"
                                onClick={() => setPreviewNavId(nav.id)}
                                className={`relative w-full flex items-center gap-2.5 py-2 pl-3 pr-3 rounded-l-full text-xs transition-all cursor-pointer text-left ${
                                  isActive
                                    ? 'bg-[#F4F6FA] font-bold'
                                    : 'opacity-80 hover:opacity-100 hover:bg-white/10 mr-2'
                                }`}
                              >
                                {isActive && (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      className="sidebar-curve-top"
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="sidebar-curve-bottom"
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="absolute left-1 top-1/2 -translate-y-1/2 w-1 h-4 rounded-full"
                                      style={{ backgroundColor: draftTheme.accentColor }}
                                    />
                                  </>
                                )}
                                <span
                                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                                  style={
                                    isActive
                                      ? {
                                          backgroundColor: draftTheme.primaryColor,
                                          color: primaryFg,
                                        }
                                      : undefined
                                  }
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                </span>
                                <span
                                  className="truncate"
                                  style={
                                    isActive ? { color: draftTheme.primaryColor } : undefined
                                  }
                                >
                                  {nav.label}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Simulated Bottom Profile & Logout */}
                    <div className="mt-6 pr-3 pl-1 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                          style={{
                            backgroundColor: draftTheme.primaryColor,
                            color: primaryFg,
                            boxShadow: `0 0 0 2px ${draftTheme.accentColor}`,
                          }}
                        >
                          SA
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold truncate">School Admin</p>
                          <p className="text-[9px] opacity-70 truncate">{school.code}</p>
                        </div>
                      </div>
                      <LogOut className="w-3.5 h-3.5 opacity-75 shrink-0" />
                    </div>
                  </div>

                  {/* Simulated Main Light Content Surface */}
                  <div className="flex-1 bg-[#F4F6FA] rounded-2xl p-4 space-y-4 text-[#0F172A]">
                    {/* Simulated Top Bar */}
                    <div className="bg-white rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">
                          {previewNavItems.find((n) => n.id === previewNavId)?.label}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {school.name} · Academic Preview
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor: draftTheme.secondaryColor,
                            color: secondaryFg,
                          }}
                        >
                          Secondary Button
                        </span>
                        <span
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor: draftTheme.primaryColor,
                            color: primaryFg,
                          }}
                        >
                          Primary Action
                        </span>
                      </div>
                    </div>

                    {/* Simulated Dashboard KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[#64748B]">
                            Active Examinations
                          </span>
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center"
                            style={{
                              backgroundColor: hexWithAlpha(draftTheme.primaryColor, 0.12),
                              color: draftTheme.primaryColor,
                            }}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold tabular-nums text-[#0F172A]">
                            14
                          </span>
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: draftTheme.accentColor }}
                          >
                            +3 scheduled
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: '72%',
                              backgroundColor: draftTheme.primaryColor,
                            }}
                          />
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[#64748B]">
                            Student Attendance
                          </span>
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center"
                            style={{
                              backgroundColor: hexWithAlpha(draftTheme.accentColor, 0.15),
                              color: draftTheme.accentColor,
                            }}
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold tabular-nums text-[#0F172A]">
                            96.4%
                          </span>
                          <span className="text-[11px] text-[#64748B]">Accent Highlight</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: '96%',
                              backgroundColor: draftTheme.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Active Indicator Showcase */}
                    <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: draftTheme.accentColor }}
                        />
                        <div>
                          <p className="text-xs font-semibold text-[#0F172A]">
                            Multi-Tenant Color Isolation Active
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Primary {draftTheme.primaryColor} · Secondary {draftTheme.secondaryColor} · Accent{' '}
                            {draftTheme.accentColor}
                          </p>
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-1 rounded-md shrink-0"
                        style={{
                          backgroundColor: mixHex(draftTheme.accentColor, '#FFFFFF', 0.82),
                          color: '#0F172A',
                        }}
                      >
                        {school.code}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
