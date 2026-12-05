import React, { useState, useRef } from 'react';
import {
  Upload,
  User,
  CheckCircle2,
  AlertCircle,
  Camera,
  X,
  FileText,
  DollarSign,
  MapPin,
  Calendar,
  Phone,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { processAndCompressPhoto, MAX_PHOTO_SIZE_BYTES } from '../../lib/imageCompressor';
import { Student, School } from '../../types';

interface StudentAdmissionFormProps {
  school: School;
  onSave: (student: Student, addAnother?: boolean) => void;
  onCancel: () => void;
  initialData?: Student | null;
}

export const StudentAdmissionForm: React.FC<StudentAdmissionFormProps> = ({
  school,
  onSave,
  onCancel,
  initialData,
}) => {
  // Navigation / active section
  const [activeSection, setActiveSection] = useState<'all' | 'student' | 'guardian' | 'address' | 'fees'>('all');

  // Form State
  const [formData, setFormData] = useState<Partial<Student>>({
    admissionNo: initialData?.admissionNo || `BMS-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    rollNo: initialData?.rollNo || `${Math.floor(1050 + Math.random() * 50)}`,
    academicSession: initialData?.academicSession || '2025-2026',
    admissionDate: initialData?.admissionDate || new Date().toISOString().split('T')[0],
    status: initialData?.status || 'Active',
    class: initialData?.class || 'Grade 10',
    section: initialData?.section || 'Section A',
    campus: initialData?.campus || '',
    gender: initialData?.gender || 'Male',
    name: initialData?.name || '',
    dob: initialData?.dob || '2010-01-15',
    bForm: initialData?.bForm || '',
    religion: initialData?.religion || 'Islam',
    bloodGroup: initialData?.bloodGroup || 'O+',
    previousSchool: initialData?.previousSchool || '',
    previousClass: initialData?.previousClass || 'Grade 9',
    previousPerformance: initialData?.previousPerformance || '',

    // Guardian
    fatherName: initialData?.fatherName || '',
    fatherCnic: initialData?.fatherCnic || '',
    fatherOccupation: initialData?.fatherOccupation || '',
    fatherPhone: initialData?.fatherPhone || '',
    fatherWhatsapp: initialData?.fatherWhatsapp || '',
    fatherEmail: initialData?.fatherEmail || '',
    motherName: initialData?.motherName || '',
    motherPhone: initialData?.motherPhone || '',
    motherOccupation: initialData?.motherOccupation || '',

    // Address
    permanentAddress: initialData?.permanentAddress || '',
    currentAddress: initialData?.currentAddress || '',
    city: initialData?.city || 'Islamabad',
    emergencyContact: initialData?.emergencyContact || '',

    // Fees
    admissionFee: initialData?.admissionFee || 25000,
    monthlyTuitionFee: initialData?.monthlyTuitionFee || 16500,
    otherCharges: initialData?.otherCharges || 1500,
    feeConcessionPercent: initialData?.feeConcessionPercent || 0,
    feeStatus: initialData?.feeStatus || 'due',

    // Photo
    photoUrl: initialData?.photoUrl || '',
  });

  // Photo processing state
  const [photoInfo, setPhotoInfo] = useState<{
    sizeKb?: number;
    originalSizeKb?: number;
    error?: string;
  }>({});
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Handle Photo selection with 50 KB enforcement
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPhoto(true);
    setPhotoInfo({});

    const result = await processAndCompressPhoto(file);
    setIsProcessingPhoto(false);

    if (result.success && result.dataUrl) {
      setFormData((prev) => ({ ...prev, photoUrl: result.dataUrl }));
      setPhotoInfo({
        sizeKb: result.sizeKb,
        originalSizeKb: result.originalSizeKb,
      });
      // Clear photo error if any
      setErrors((prev) => {
        const next = { ...prev };
        delete next.photo;
        return next;
      });
    } else {
      setPhotoInfo({
        error: result.error || 'Photo could not be processed under 50 KB.',
        originalSizeKb: result.originalSizeKb,
      });
      setErrors((prev) => ({
        ...prev,
        photo: result.error || 'Photo exceeds 50 KB limit.',
      }));
    }
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, photoUrl: '' }));
    setPhotoInfo({});
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Validation
  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!formData.name?.trim()) errs.name = 'Student full name is required';
    if (!formData.bForm?.trim()) errs.bForm = 'B-Form / NADRA ID is required';
    if (!formData.dob) errs.dob = 'Date of birth is required';
    if (!formData.class) errs.class = 'Class is required';
    if (!formData.section) errs.section = 'Section is required';
    if (!formData.rollNo?.trim()) errs.rollNo = 'Roll number is required';

    if (!formData.fatherName?.trim()) errs.fatherName = "Father's name is required";
    if (!formData.fatherCnic?.trim()) errs.fatherCnic = "Father's CNIC is required";
    if (!formData.fatherPhone?.trim()) errs.fatherPhone = 'Father contact number is required';
    if (!formData.fatherWhatsapp?.trim()) errs.fatherWhatsapp = 'WhatsApp number is required';

    if (!formData.permanentAddress?.trim()) errs.permanentAddress = 'Permanent address is required';
    if (!formData.currentAddress?.trim()) errs.currentAddress = 'Current address is required';
    if (!formData.city?.trim()) errs.city = 'City is required';
    if (!formData.emergencyContact?.trim()) errs.emergencyContact = 'Emergency contact is required';

    if (formData.admissionFee === undefined || formData.admissionFee < 0) {
      errs.admissionFee = 'Valid admission fee is required';
    }
    if (formData.monthlyTuitionFee === undefined || formData.monthlyTuitionFee < 0) {
      errs.monthlyTuitionFee = 'Valid monthly tuition fee is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (addAnother = false) => {
    if (!validate()) {
      // Jump to first error
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const netTuition =
      (formData.monthlyTuitionFee || 0) * (1 - (formData.feeConcessionPercent || 0) / 100);
    const balance = formData.feeStatus === 'paid' ? 0 : netTuition;

    const completeStudent: Student = {
      id: initialData?.id || `std-${Date.now()}`,
      schoolId: school.id,
      admissionNo: formData.admissionNo || `BMS-${Date.now()}`,
      rollNo: formData.rollNo || '1050',
      name: formData.name || '',
      photoUrl: formData.photoUrl || '',
      gender: formData.gender as any || 'Male',
      dob: formData.dob || '2010-01-01',
      bForm: formData.bForm || '',
      religion: formData.religion || 'Islam',
      bloodGroup: formData.bloodGroup || 'A+',
      admissionDate: formData.admissionDate || new Date().toISOString().split('T')[0],
      academicSession: formData.academicSession || '2025-2026',
      class: formData.class || 'Grade 10',
      section: formData.section || 'Section A',
      campus: formData.campus || undefined,
      status: formData.status as any || 'Active',
      previousSchool: formData.previousSchool || '',
      previousClass: formData.previousClass || '',
      previousPerformance: formData.previousPerformance || '',

      fatherName: formData.fatherName || '',
      fatherCnic: formData.fatherCnic || '',
      fatherOccupation: formData.fatherOccupation || '',
      fatherPhone: formData.fatherPhone || '',
      fatherWhatsapp: formData.fatherWhatsapp || '',
      fatherEmail: formData.fatherEmail || '',
      motherName: formData.motherName || '',
      motherPhone: formData.motherPhone || '',
      motherOccupation: formData.motherOccupation || '',

      permanentAddress: formData.permanentAddress || '',
      currentAddress: formData.currentAddress || '',
      city: formData.city || 'Islamabad',
      emergencyContact: formData.emergencyContact || '',

      admissionFee: formData.admissionFee || 25000,
      monthlyTuitionFee: formData.monthlyTuitionFee || 16500,
      otherCharges: formData.otherCharges || 0,
      feeConcessionPercent: formData.feeConcessionPercent || 0,
      feeStatus: formData.feeStatus as any || 'due',
      outstandingBalance: balance,

      attendanceRate: initialData?.attendanceRate || 100,
      academicGrade: initialData?.academicGrade || 'A',
      documents: initialData?.documents || [
        { id: `doc-${Date.now()}-1`, title: 'Student B-Form Verified', type: 'Official NADRA Document', date: new Date().toISOString().split('T')[0], status: 'verified' },
      ],
    };

    onSave(completeStudent, addAnother);

    if (addAnother) {
      // Reset form for next entry
      setFormData({
        admissionNo: `BMS-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        rollNo: `${Math.floor(1050 + Math.random() * 50)}`,
        academicSession: '2025-2026',
        admissionDate: new Date().toISOString().split('T')[0],
        status: 'Active',
        class: formData.class,
        section: formData.section,
        gender: 'Male',
        name: '',
        bForm: '',
        fatherName: '',
        fatherCnic: '',
        fatherPhone: '',
        fatherWhatsapp: '',
        permanentAddress: '',
        currentAddress: '',
        city: 'Islamabad',
        emergencyContact: '',
        admissionFee: 25000,
        monthlyTuitionFee: 16500,
        photoUrl: '',
      });
      setPhotoInfo({});
      setErrors({});
    }
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Official Form Header */}
      <div className="bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7EB] dark:border-[#2D2A45] pb-3.5">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl bg-[#1E1B4B] p-2 flex items-center justify-center shrink-0 border border-indigo-400/20">
              <img
                src={school.logoUrl || '/logo/schoolpro-logo.svg'}
                alt={school.name}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
                {school.board} Affiliated Institution
              </p>
              <h1 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">{school.name}</h1>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{school.campusName} · {school.address}</p>
            </div>
          </div>

          <div className="text-left sm:text-right bg-[#F8F9FC] dark:bg-[#221F35] sm:bg-transparent sm:dark:bg-transparent p-3 sm:p-0 rounded-lg border sm:border-0 border-[#E5E7EB] dark:border-[#2D2A45]">
            <span className="inline-block px-2.5 py-0.5 rounded text-xs font-bold bg-[#1E1B4B] text-white font-mono uppercase tracking-wide">
              STUDENT ADMISSION FORM
            </span>
            <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono space-y-0.5">
              <p>Registration No: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{formData.admissionNo}</strong></p>
              <p>Academic Session: <strong className="text-[#4F46E5] dark:text-indigo-400">{formData.academicSession}</strong></p>
            </div>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex items-center gap-1.5 pt-4 overflow-x-auto text-xs">
          {[
            { id: 'all', label: 'Complete Form' },
            { id: 'student', label: '1. Student Details' },
            { id: 'guardian', label: '2. Guardian Info' },
            { id: 'address', label: '3. Address' },
            { id: 'fees', label: '4. Fee Structure' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] bg-[#F8F9FC] dark:bg-[#221F35] hover:bg-[#EEF2FF] dark:hover:bg-[#2D2A45]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Validation Summary Warning if errors exist */}
      {Object.keys(errors).length > 0 && (
        <div className="p-4 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl flex items-start gap-3 text-xs text-rose-900 dark:text-rose-200">
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Please resolve the following required fields:</p>
            <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11px] text-rose-800 dark:text-rose-300">
              {Object.values(errors).map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* SECTION A: Student Information & Photo Upload (≤50 KB) */}
      {(activeSection === 'all' || activeSection === 'student') && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm">Section A: Student Information</CardTitle>
                <CardDescription>Primary academic identification and biographic details</CardDescription>
              </div>
              <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF]">Fields marked * are mandatory</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {/* Top row: Photo Upload Box + Core Names */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Photo Upload Zone (4 cols) with strict 50 KB enforcement */}
              <div className="md:col-span-4 p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl flex flex-col items-center text-center">
                <span className="text-[11px] font-bold text-[#1E1B2E] dark:text-[#F3F4F6] uppercase tracking-wider mb-2">
                  Student Photograph (Max 50 KB) *
                </span>

                <div className="w-28 h-32 rounded-lg border-2 border-dashed border-[#CBD5E1] dark:border-[#3D395C] bg-white dark:bg-[#181627] flex items-center justify-center relative overflow-hidden group shadow-2xs">
                  {formData.photoUrl ? (
                    <>
                      <img
                        src={formData.photoUrl}
                        alt="Student"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full opacity-90 hover:opacity-100 transition shadow-xs cursor-pointer"
                        title="Remove photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-2 text-[#9CA3AF]">
                      <User className="w-10 h-10 mb-1" />
                      <span className="text-[10px] text-center">Passport Photo</span>
                    </div>
                  )}
                </div>

                {/* Upload action triggers */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handlePhotoChange}
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                />

                <div className="mt-3 flex flex-col gap-1.5 w-full">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<Camera className="w-3.5 h-3.5" />}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessingPhoto}
                    className="w-full text-xs"
                  >
                    {isProcessingPhoto ? 'Compressing...' : formData.photoUrl ? 'Replace Photo' : 'Upload Photo'}
                  </Button>

                  {/* Size metadata & feedback */}
                  {photoInfo.sizeKb !== undefined && (
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-1 rounded border border-emerald-200 dark:border-emerald-500/30">
                      ✓ Valid: <strong>{photoInfo.sizeKb} KB</strong> (Max 50 KB)
                      {photoInfo.originalSizeKb && photoInfo.originalSizeKb > 50 && (
                        <span className="block text-[9px] text-[#6B7280] dark:text-[#9CA3AF]">Auto-compressed from {photoInfo.originalSizeKb} KB</span>
                      )}
                    </div>
                  )}

                  {photoInfo.error && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium leading-tight mt-1">
                      {photoInfo.error}
                    </p>
                  )}
                </div>
              </div>

              {/* Core Student Fields (8 cols) */}
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    Student Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Zayan Ahmed Khan"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] border rounded-lg text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-1 ${
                      errors.name ? 'border-rose-500 focus:ring-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:ring-[#4F46E5]'
                    }`}
                  />
                  {errors.name && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">{errors.name}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    B-Form / NADRA ID <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="61101-XXXXXXX-X"
                    value={formData.bForm}
                    onChange={(e) => setFormData({ ...formData, bForm: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] border rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-1 ${
                      errors.bForm ? 'border-rose-500 focus:ring-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:ring-[#4F46E5]'
                    }`}
                  />
                  {errors.bForm && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">{errors.bForm}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    Date of Birth <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] border rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-1 ${
                      errors.dob ? 'border-rose-500 focus:ring-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:ring-[#4F46E5]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Gender *</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-medium"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Blood Group</label>
                  <select
                    value={formData.bloodGroup}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-medium"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Class, Section, Roll No & Session Assignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Admission Class *</label>
                <select
                  value={formData.class}
                  onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                  className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-medium"
                >
                  <option value="Grade 6">Grade 6</option>
                  <option value="Grade 7">Grade 7</option>
                  <option value="Grade 8">Grade 8</option>
                  <option value="Grade 9">Grade 9 (SSC-I)</option>
                  <option value="Grade 10">Grade 10 (SSC-II)</option>
                  <option value="Grade 11">Grade 11 (HSSC-I)</option>
                  <option value="Grade 12">Grade 12 (HSSC-II)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Section *</label>
                <select
                  value={formData.section}
                  onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                  className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-medium"
                >
                  <option value="Section A">Section A</option>
                  <option value="Section B">Section B</option>
                  <option value="Section C">Section C</option>
                  <option value="Pre-Engineering">Pre-Engineering</option>
                  <option value="Computer Science">Computer Science</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Class Roll Number *</label>
                <input
                  type="text"
                  placeholder="e.g. 1042"
                  value={formData.rollNo}
                  onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Student Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                  className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <option value="Active">Active Student</option>
                  <option value="Inactive">Inactive / Pending</option>
                  <option value="Left">Left / Withdrawn</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Alumni">Alumni</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Campus Wing</label>
                <select
                  value={formData.campus || ''}
                  onChange={(e) => setFormData({ ...formData, campus: e.target.value })}
                  className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-medium"
                >
                  <option value="">Auto (from Gender)</option>
                  <option value="Boys Campus">Boys Campus</option>
                  <option value="Girls Campus">Girls Campus</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SECTION B & C: Guardian & Parent Information */}
      {(activeSection === 'all' || activeSection === 'guardian') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Section B & C: Father & Mother / Guardian Details</CardTitle>
            <CardDescription>Primary emergency contacts and WhatsApp alert recipient details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {/* Father / Guardian */}
            <div>
              <p className="font-bold mb-2 text-xs uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
                Father / Primary Guardian Information
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    Father Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Tariq Ahmed Khan"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-lg text-xs ${
                      errors.fatherName ? 'border-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    Father CNIC Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="61101-XXXXXXX-X"
                    value={formData.fatherCnic}
                    onChange={(e) => setFormData({ ...formData, fatherCnic: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-lg text-xs font-mono ${
                      errors.fatherCnic ? 'border-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Father Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Civil Engineer / Businessman"
                    value={formData.fatherOccupation}
                    onChange={(e) => setFormData({ ...formData, fatherOccupation: e.target.value })}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    Father Mobile Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+92 300 1234567"
                    value={formData.fatherPhone}
                    onChange={(e) => setFormData({ ...formData, fatherPhone: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-lg text-xs font-mono ${
                      errors.fatherPhone ? 'border-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                    WhatsApp Number (Alerts) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+92 300 1234567"
                    value={formData.fatherWhatsapp}
                    onChange={(e) => setFormData({ ...formData, fatherWhatsapp: e.target.value })}
                    className={`w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-lg text-xs font-mono ${
                      errors.fatherWhatsapp ? 'border-rose-500' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="parent@domain.com"
                    value={formData.fatherEmail}
                    onChange={(e) => setFormData({ ...formData, fatherEmail: e.target.value })}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Mother Information */}
            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <p className="font-bold mb-2 text-xs uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                Mother Information
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Mother Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Sadia Tariq"
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Mother Mobile Number</label>
                  <input
                    type="text"
                    placeholder="+92 321 0000000"
                    value={formData.motherPhone}
                    onChange={(e) => setFormData({ ...formData, motherPhone: e.target.value })}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Mother Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Doctor / Homemaker"
                    value={formData.motherOccupation}
                    onChange={(e) => setFormData({ ...formData, motherOccupation: e.target.value })}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SECTION D & E: Address & Previous Academic Records */}
      {(activeSection === 'all' || activeSection === 'address') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Section D & E: Address & Academic Background</CardTitle>
            <CardDescription>Residential address details and prior institutional schooling</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Permanent Address <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Street address, sector, city"
                  value={formData.permanentAddress}
                  onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                  className="w-full p-2.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Current Residential Address <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Street address, sector, city"
                  value={formData.currentAddress}
                  onChange={(e) => setFormData({ ...formData, currentAddress: e.target.value })}
                  className="w-full p-2.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">City *</label>
                <input
                  type="text"
                  placeholder="Islamabad"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Emergency Contact & Relation <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="+92 300 5192841 (Uncle / Father)"
                  value={formData.emergencyContact}
                  onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45] grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Previous School Attended</label>
                <input
                  type="text"
                  placeholder="e.g. Army Public School (Junior Wing)"
                  value={formData.previousSchool}
                  onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Previous Class Passed</label>
                <input
                  type="text"
                  placeholder="Grade 9"
                  value={formData.previousClass}
                  onChange={(e) => setFormData({ ...formData, previousClass: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Previous Percentage / Grade</label>
                <input
                  type="text"
                  placeholder="e.g. 88.5% (Grade A)"
                  value={formData.previousPerformance}
                  onChange={(e) => setFormData({ ...formData, previousPerformance: e.target.value })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SECTION F: Fee Information & Concessions */}
      {(activeSection === 'all' || activeSection === 'fees') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Section F: Fee Structure & Concessions</CardTitle>
            <CardDescription>Official institution tuition rates and monthly dues setup</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  One-Time Admission Fee (Rs.) *
                </label>
                <input
                  type="number"
                  value={formData.admissionFee}
                  onChange={(e) => setFormData({ ...formData, admissionFee: Number(e.target.value) })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Monthly Tuition (Rs.) *
                </label>
                <input
                  type="number"
                  value={formData.monthlyTuitionFee}
                  onChange={(e) => setFormData({ ...formData, monthlyTuitionFee: Number(e.target.value) })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono font-bold text-[#4F46E5] dark:text-indigo-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Other Annual Charges (Rs.)</label>
                <input
                  type="number"
                  value={formData.otherCharges}
                  onChange={(e) => setFormData({ ...formData, otherCharges: Number(e.target.value) })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Fee Scholarship (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={formData.feeConcessionPercent}
                  onChange={(e) => setFormData({ ...formData, feeConcessionPercent: Number(e.target.value) })}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono text-center text-[#059669] dark:text-emerald-400 font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Admission Fee Status</label>
                <select
                  value={formData.feeStatus}
                  onChange={(e) => setFormData({ ...formData, feeStatus: e.target.value as any })}
                  className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] text-xs font-semibold"
                >
                  <option value="paid">Paid (Receipt Generated)</option>
                  <option value="partial">Partial</option>
                  <option value="due">Due / Unpaid</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Form Action Controls Bar */}
      <div className="sticky bottom-4 z-20 bg-white/95 dark:bg-[#181627]/95 backdrop-blur-xs border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl p-4 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
          <span>Tenant Scoped: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{school.name}</strong> database</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (formData.name?.trim()) {
                setShowDiscardConfirm(true);
              } else {
                onCancel();
              }
            }}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleSubmit(true)}
            icon={<CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />}
          >
            Save & Add Another
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => handleSubmit(false)}
            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          >
            Complete Admission
          </Button>
        </div>
      </div>

      {/* Confirmation Modal before discarding entered information */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs sp-modal-backdrop">
          <div className="w-full max-w-sm bg-white dark:bg-[#181627] rounded-xl shadow-xl border border-[#E5E7EB] dark:border-[#2D2A45] p-5 space-y-3 sp-modal-panel">
            <h3 className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">Discard Admission Information?</h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
              You have unsaved information for <strong>{formData.name || 'this student'}</strong>. If you leave now, these details will not be recorded in the school registry.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button size="sm" variant="outline" onClick={() => setShowDiscardConfirm(false)}>
                Continue Editing
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onCancel();
                }}
              >
                Discard & Leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
