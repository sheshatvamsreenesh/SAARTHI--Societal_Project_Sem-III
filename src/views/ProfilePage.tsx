'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Plus,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { FormInput } from '../components/ui/FormInput';
import { ProgressBar } from '../components/ui/ProgressBar';
import { displayStudentName, StudentAvatar } from '../components/ui/StudentAvatar';
import { ResumeFileDetails, StudentProfile } from '../types/saarthi';

/** Joins the filled-in parts, or says that nothing was added. */
function orNotAdded(...parts: string[]): string {
  return parts.filter((p) => p?.trim()).join(', ') || 'Not added';
}

interface ProfilePageProps {
  profile: StudentProfile;
  profileCompletion: number;
  resumeFile: ResumeFileDetails | null;
  /** May return an error message (account mode saves to the database). */
  onSaveProfile: (updated: StudentProfile) => void | Promise<string | null>;
  onNavigate: (path: string) => void;
  savedMessage?: string;
  /** Account email comes from the login and cannot be changed here. */
  lockEmail?: boolean;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  profileCompletion,
  resumeFile,
  onSaveProfile,
  onNavigate,
  savedMessage = 'Profile details updated in this demonstration session.',
  lockEmail = false,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudentProfile>(profile);
  const [newSkill, setNewSkill] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.fullName.trim().length < 2 || !draft.email.trim()) {
      setErrorMsg('Full name (at least 2 characters) and email address are required.');
      return;
    }
    setErrorMsg('');
    const saveError = await onSaveProfile(draft);
    if (saveError) {
      setErrorMsg(saveError);
      return;
    }
    setEditing(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!draft.skills.includes(trimmed)) {
      setDraft((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    }
    setNewSkill('');
  };

  const removeSkill = (skill: string) => {
    setDraft((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">Student Profile</h1>
          <p className="text-sm text-[#65717D]">
            Manage your personal details, academic background, listed skills, and active resume.
          </p>
        </div>

        {!editing && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setDraft(profile);
              setEditing(true);
              setSavedNotice(false);
            }}
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            <span>Edit Profile</span>
          </Button>
        )}
      </div>

      {savedNotice && (
        <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-[#15803D]">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Top Profile Header + Completion Bar */}
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <StudentAvatar
            src={profile.avatarUrl}
            fullName={profile.fullName}
            email={profile.email}
            className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#D8ECFF] bg-[#EFF8FF] flex items-center justify-center shrink-0"
            initialsClassName="text-xl font-bold text-[#0788F9] leading-none select-none"
            iconClassName="w-7 h-7 text-[#0788F9]"
          />
          <div>
            <h2 className="text-lg font-bold text-[#101820]">{displayStudentName(profile.fullName)}</h2>
            {!profile.fullName.trim() && (
              <p className="text-xs text-[#D97706] font-medium">Add your full name using Edit Profile.</p>
            )}
            {(profile.degree || profile.branch || profile.graduationYear) && (
              <p className="text-sm text-[#65717D]">
                {[
                  [profile.degree, profile.branch].filter(Boolean).join(' in '),
                  profile.graduationYear ? `Class of ${profile.graduationYear}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            {profile.careerGoal && (
              <p className="text-xs text-[#0788F9] font-medium mt-0.5">
                Career Goal: {profile.careerGoal}
              </p>
            )}
          </div>
        </div>

        <div className="w-full lg:w-72 shrink-0">
          <ProgressBar
            value={profileCompletion}
            label="Profile Completion"
            tone={profileCompletion >= 85 ? 'green' : 'blue'}
          />
        </div>
      </section>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-base font-semibold text-[#101820]">Edit Student Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Full Name"
              value={draft.fullName}
              required
              maxLength={120}
              autoComplete="name"
              onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
            />
            <FormInput
              label="Email Address"
              type="email"
              value={draft.email}
              readOnly={lockEmail}
              title={lockEmail ? 'Your login email cannot be changed here.' : undefined}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            />
            <FormInput
              label="Phone Number"
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
            />
            <FormInput
              label="City"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
            />
            <FormInput
              label="Degree"
              value={draft.degree}
              onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
            />
            <FormInput
              label="Branch / Specialization"
              value={draft.branch}
              onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
            />
            <FormInput
              label="Institution"
              value={draft.institution}
              onChange={(e) => setDraft({ ...draft, institution: e.target.value })}
            />
            <FormInput
              label="Graduation Year"
              value={draft.graduationYear}
              onChange={(e) => setDraft({ ...draft, graduationYear: e.target.value })}
            />
            <FormInput
              label="CGPA / Grade"
              value={draft.cgpa}
              onChange={(e) => setDraft({ ...draft, cgpa: e.target.value })}
            />
            <FormInput
              label="Career Goal"
              value={draft.careerGoal}
              onChange={(e) => setDraft({ ...draft, careerGoal: e.target.value })}
            />
          </div>

          {/* Editable Skills */}
          <div className="space-y-3 pt-2 border-t border-[#E6EDF4]">
            <label className="block text-sm font-medium text-[#101820]">Skills</label>
            <div className="flex flex-wrap gap-2">
              {draft.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F1F9FF] border border-[#D8ECFF] rounded text-xs font-medium text-[#101820]"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="text-[#65717D] hover:text-[#DC2626] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-sm">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add a skill (e.g. TypeScript)"
                className="flex-1 border border-[#E6EDF4] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#0788F9]"
              />
              <Button type="button" variant="secondary" size="sm" onClick={addSkill}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add</span>
              </Button>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#DC2626] font-medium">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E6EDF4]">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(false);
                setErrorMsg('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit">Save Profile Changes</Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Contact & Personal Info */}
          <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">
              Personal &amp; Contact Information
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-[#65717D]">
                <Mail className="w-4 h-4 text-[#0788F9] shrink-0" aria-hidden="true" />
                <span>{orNotAdded(profile.email)}</span>
              </div>
              <div className="flex items-center gap-3 text-[#65717D]">
                <Phone className="w-4 h-4 text-[#0788F9] shrink-0" aria-hidden="true" />
                <span>{orNotAdded(profile.phone)}</span>
              </div>
              <div className="flex items-center gap-3 text-[#65717D]">
                <MapPin className="w-4 h-4 text-[#0788F9] shrink-0" aria-hidden="true" />
                <span>
                  {orNotAdded(profile.city, profile.state)}
                </span>
              </div>
            </div>
          </section>

          {/* Educational Details */}
          <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">
              Educational Details
            </h2>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-[#101820]">
                  {[profile.degree, profile.branch].filter((v) => v.trim()).join(' — ') || 'Not added'}
                </p>
                <p className="text-[#65717D]">Institution: {orNotAdded(profile.institution)}</p>
                <p className="text-xs font-[family-name:var(--font-mono)] text-[#0788F9] tabular-nums">
                  Graduation: {orNotAdded(profile.graduationYear)} · CGPA: {orNotAdded(profile.cgpa)}
                </p>
              </div>
            </div>
          </section>

          {/* Listed Skills */}
          <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">Profile Skills</h2>
            {profile.skills.length === 0 && <p className="text-sm text-[#65717D]">Not added</p>}
            <div className="flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="px-3 py-1.5 bg-[#F1F9FF] border border-[#D8ECFF] rounded text-xs font-medium text-[#101820]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>

          {/* Resume Information */}
          <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">Resume Information</h2>
            {resumeFile ? (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF]">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-[#0788F9] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#101820] truncate">
                      {resumeFile.fileName}
                    </p>
                    <p className="text-xs text-[#65717D]">
                      {resumeFile.fileSizeLabel} · {resumeFile.uploadedAt}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate('/dashboard/resume')}
                >
                  Manage
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E6EDF4]">
                <p className="text-sm text-[#65717D]">No custom resume file uploaded yet.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('/dashboard/resume')}
                >
                  Upload Resume
                </Button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
