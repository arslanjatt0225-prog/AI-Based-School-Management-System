import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building,
  Upload,
  Save,
  RotateCcw,
  Sparkles,
  Palette,
  Calendar,
  Phone,
  Mail,
  Globe,
  MapPin,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Check,
  AlertCircle,
  Eye,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { useSchoolData } from '../../context/SchoolDataContext';
import { School, RoleType } from '../../types';
import { ThemeSettingsPanel } from './ThemeSettingsPanel';

interface SchoolSettingsViewProps {
  currentRole?: RoleType;
  initialTab?: 'general' | 'branding' | 'academic' | 'communication';
}

export const SchoolSettingsView: React.FC<SchoolSettingsViewProps> = ({
  currentRole = 'school-admin',
  initialTab = 'general',
}) => {
  const { activeSchool, updateSchoolSettings, resetSchoolSettings, showToast } = useSchoolData();

  // Active form state initialized from activeSchool
  const [formData, setFormData] = useState<Partial<School>>({
    name: activeSchool.name,
    code: activeSchool.code,
    board: activeSchool.board,
    campusName: activeSchool.campusName,
    principalName: activeSchool.principalName,
    contactEmail: activeSchool.contactEmail,
    contactPhone: activeSchool.contactPhone,
    address: activeSchool.address,
    district: activeSchool.district,
    slogan: activeSchool.slogan || 'Excellence in Holistic Education & AI-Driven Learning',
    description: activeSchool.description || 'Premier academic institution affiliated with Federal Board.',
    website: activeSchool.website || 'https://beaconhouse-isb.edu.pk',
    primaryColor: activeSchool.primaryColor || '#2563EB',
    secondaryColor: activeSchool.secondaryColor || '#0F172A',
    whatsappGroupName: activeSchool.whatsappGroupName || 'Beaconhouse Official Community',
    whatsappGroupLink: activeSchool.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-ISB-Main-2026',
    academicSession: activeSchool.academicSession || '2026–2027',
    sessionStartDate: activeSchool.sessionStartDate || '2026-08-15',
    sessionEndDate: activeSchool.sessionEndDate || '2027-06-30',
    defaultAttendanceRules: activeSchool.defaultAttendanceRules || 'Minimum 80% attendance required for FBISE registration.',
    defaultFeeSettings: activeSchool.defaultFeeSettings || 'Due date 10th of every month. Rs. 500 late surcharge applies.',
    logoUrl: activeSchool.logoUrl || '/logo/schoolpro-logo.svg',
  });

  // Sync if active school changes externally
  useEffect(() => {
    setFormData({
      name: activeSchool.name,
      code: activeSchool.code,
      board: activeSchool.board,
      campusName: activeSchool.campusName,
      principalName: activeSchool.principalName,
      contactEmail: activeSchool.contactEmail,
      contactPhone: activeSchool.contactPhone,
      address: activeSchool.address,
      district: activeSchool.district,
      slogan: activeSchool.slogan || 'Excellence in Holistic Education & AI-Driven Learning',
      description: activeSchool.description || 'Premier academic institution affiliated with Federal Board.',
      website: activeSchool.website || 'https://beaconhouse-isb.edu.pk',
      primaryColor: activeSchool.primaryColor || '#2563EB',
      secondaryColor: activeSchool.secondaryColor || '#0F172A',
      whatsappGroupName: activeSchool.whatsappGroupName || 'Beaconhouse Official Community',
      whatsappGroupLink: activeSchool.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-ISB-Main-2026',
      academicSession: activeSchool.academicSession || '2026–2027',
      sessionStartDate: activeSchool.sessionStartDate || '2026-08-15',
      sessionEndDate: activeSchool.sessionEndDate || '2027-06-30',
      defaultAttendanceRules: activeSchool.defaultAttendanceRules || 'Minimum 80% attendance required for FBISE registration.',
      defaultFeeSettings: activeSchool.defaultFeeSettings || 'Due date 10th of every month. Rs. 500 late surcharge applies.',
      logoUrl: activeSchool.logoUrl || '/logo/schoolpro-logo.svg',
    });
  }, [activeSchool]);

  const [activeTab, setActiveTab] = useState<'general' | 'branding' | 'academic' | 'communication'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [isSaving, setIsSaving] = useState(false);
  const [whatsappError, setWhatsappError] = useState<string | null>(null);

  const validateWhatsappLink = (url: string) => {
    if (!url || url.trim() === '') return true;
    if (!url.includes('chat.whatsapp.com') && !url.includes('wa.me')) {
      setWhatsappError('URL must be a valid WhatsApp invite link (https://chat.whatsapp.com/...)');
      return false;
    }
    setWhatsappError(null);
    return true;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.whatsappGroupLink && !validateWhatsappLink(formData.whatsappGroupLink)) {
      showToast({ type: 'error', message: 'Invalid WhatsApp Group Link format.' });
      return;
    }

    setIsSaving(true);
    setTimeout(() => {
      updateSchoolSettings(activeSchool.id, formData);
      setIsSaving(false);
    }, 300);
  };

  const handleReset = () => {
    resetSchoolSettings(activeSchool.id);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 200 * 1024) {
        showToast({ type: 'warning', message: 'Logo image exceeds 200 KB. Please upload a lightweight SVG or PNG.' });
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setFormData((prev) => ({
          ...prev,
          logoUrl: event.target?.result as string,
        }));
        showToast({ type: 'info', message: 'Logo preview loaded. Click "Save Changes" to apply across the app.' });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="indigo"
        title="School Settings & Branding Administration"
        subtitle="Manage Institutional Identity, Affiliation Profiles, Academic Calendar & WhatsApp Community Channels"
        action={
          activeTab !== 'branding' ? (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={handleReset}
              >
                Reset to Defaults
              </Button>
              <Button
                size="sm"
                icon={<Save className="w-3.5 h-3.5" />}
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? 'Saving Changes...' : 'Save Settings'}
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Tabs Switcher */}
      <Tabs
        tabs={[
          { id: 'general', label: 'General Information', icon: <Building className="w-3.5 h-3.5" /> },
          { id: 'branding', label: 'Appearance / Theme Settings', icon: <Palette className="w-3.5 h-3.5" /> },
          { id: 'academic', label: 'Academic & Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
          { id: 'communication', label: 'Communication & WhatsApp', icon: <MessageCircle className="w-3.5 h-3.5" /> },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'general' | 'branding' | 'academic' | 'communication')}
      />

      <form onSubmit={handleSave} className="space-y-4">
        {/* TAB 1: GENERAL INFORMATION */}
        {activeTab === 'general' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#1E1B2E] dark:text-[#F3F4F6]">General School Profile</CardTitle>
              <CardDescription>
                Primary demographic, registration, and administrative records for this school tenant
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Official School Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                    Appears across all student reports, header banners, admission forms, and fee challans.
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Campus Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.campusName || ''}
                    onChange={(e) => setFormData({ ...formData, campusName: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">School Code</label>
                  <input
                    type="text"
                    value={formData.code || ''}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Board Affiliation</label>
                  <select
                    value={formData.board || 'Federal Board (FBISE)'}
                    onChange={(e) => setFormData({ ...formData, board: e.target.value as any })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="Federal Board (FBISE)">Federal Board (FBISE)</option>
                    <option value="Punjab Board">Punjab Board</option>
                    <option value="Cambridge (CAIE)">Cambridge (CAIE)</option>
                    <option value="Sindh Board">Sindh Board</option>
                    <option value="KPK Board">KPK Board</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Principal / Director Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.principalName || ''}
                    onChange={(e) => setFormData({ ...formData, principalName: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">School Slogan / Tagline</label>
                <input
                  type="text"
                  value={formData.slogan || ''}
                  onChange={(e) => setFormData({ ...formData, slogan: e.target.value })}
                  placeholder="e.g. Nurturing Leaders Through Academic Rigor & AI Excellence"
                  className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">School Description</label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Physical Campus Address</label>
                  <input
                    type="text"
                    value={formData.address || ''}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Official Website</label>
                  <input
                    type="url"
                    value={formData.website || ''}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://your-school.edu.pk"
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 2: APPEARANCE / THEME SETTINGS & LIVE PREVIEW */}
        {activeTab === 'branding' && (
          <ThemeSettingsPanel
            school={activeSchool}
            currentRole={currentRole}
            logoUrl={formData.logoUrl || '/logo/schoolpro-logo.svg'}
            onLogoUpload={handleLogoUpload}
          />
        )}

        {/* TAB 3: ACADEMIC & CALENDAR SETTINGS */}
        {activeTab === 'academic' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#1E1B2E] dark:text-[#F3F4F6]">Academic Year & Evaluation Rules</CardTitle>
              <CardDescription>
                Define operational sessions, attendance thresholds, and billing timelines
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Current Academic Session *</label>
                  <input
                    type="text"
                    required
                    value={formData.academicSession || '2026–2027'}
                    onChange={(e) => setFormData({ ...formData, academicSession: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono font-bold text-[#4F46E5] dark:text-[#818CF8] focus:outline-none focus:border-[#4F46E5]"
                  />
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">Default session assigned to new admissions and rosters.</p>
                </div>

                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Session Start Date</label>
                  <input
                    type="date"
                    value={formData.sessionStartDate || '2026-08-15'}
                    onChange={(e) => setFormData({ ...formData, sessionStartDate: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Session End Date</label>
                  <input
                    type="date"
                    value={formData.sessionEndDate || '2027-06-30'}
                    onChange={(e) => setFormData({ ...formData, sessionEndDate: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Default Attendance Policy</label>
                <textarea
                  rows={2}
                  value={formData.defaultAttendanceRules || ''}
                  onChange={(e) => setFormData({ ...formData, defaultAttendanceRules: e.target.value })}
                  placeholder="e.g. 80% minimum attendance threshold for FBISE board exam registration."
                  className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Default Tuition Fee & Billing Policy</label>
                <textarea
                  rows={2}
                  value={formData.defaultFeeSettings || ''}
                  onChange={(e) => setFormData({ ...formData, defaultFeeSettings: e.target.value })}
                  placeholder="e.g. Due date 10th of every month. Rs. 500 late surcharge applies thereafter."
                  className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 4: COMMUNICATION & WHATSAPP */}
        {activeTab === 'communication' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#1E1B2E] dark:text-[#F3F4F6]">Communication & Community Channels</CardTitle>
              <CardDescription>
                Configure the central school WhatsApp community, official phone numbers, and parent channels
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">School WhatsApp Group Community Name</label>
                  <input
                    type="text"
                    value={formData.whatsappGroupName || ''}
                    onChange={(e) => setFormData({ ...formData, whatsappGroupName: e.target.value })}
                    placeholder="e.g. Beaconhouse Official Parents & Staff Community"
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">School WhatsApp Group Invite Link *</label>
                  <div className="relative">
                    <input
                      type="url"
                      value={formData.whatsappGroupLink || ''}
                      onChange={(e) => {
                        setFormData({ ...formData, whatsappGroupLink: e.target.value });
                        validateWhatsappLink(e.target.value);
                      }}
                      placeholder="https://chat.whatsapp.com/..."
                      className={`w-full p-2.5 pl-9 bg-[#F8F9FC] dark:bg-[#221F35] border rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none ${
                        whatsappError ? 'border-rose-400 focus:ring-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:border-[#4F46E5]'
                      }`}
                    />
                    <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                  {whatsappError ? (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{whatsappError}</p>
                  ) : (
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                      Students & parents with authorized access will see a "Join School Community" button in their profile.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Central Admissions / Reception Phone</label>
                  <input
                    type="text"
                    value={formData.contactPhone || ''}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Admissions / Support Email</label>
                  <input
                    type="email"
                    value={formData.contactEmail || ''}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Bottom Save Bar (shown for general/academic/communication; Theme tab has dedicated Save Theme) */}
        {activeTab !== 'branding' && (
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
            >
              Reset Changes
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              icon={<Save className="w-3.5 h-3.5" />}
            >
              {isSaving ? 'Saving Changes...' : 'Save Settings'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
};
