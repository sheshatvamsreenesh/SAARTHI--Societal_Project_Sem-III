'use client';

import React, { useEffect, useRef, useState } from 'react';
import { User } from 'lucide-react';

/** The saved full name, or a neutral label when none has been saved yet. Never derived from the email. */
export function displayStudentName(fullName: string | undefined | null): string {
  return fullName?.trim() || 'Student';
}

/** Up to two initials from the saved full name; the first email character only when no name is saved. */
export function studentInitials(fullName: string | undefined | null, email?: string | null): string {
  const words = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean);
  if (words.length > 0) {
    const first = Array.from(words[0])[0] ?? '';
    const last = words.length > 1 ? Array.from(words[words.length - 1])[0] ?? '' : '';
    return (first + last).toUpperCase();
  }
  const fromEmail = (email ?? '').match(/[\p{L}\p{N}]/u)?.[0];
  return fromEmail ? fromEmail.toUpperCase() : '';
}

/** Only http(s), same-origin paths and inline images are attempted; anything else shows initials. */
function isUsableImageUrl(url: string | undefined | null): url is string {
  const value = url?.trim();
  if (!value) return false;
  return /^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value) || /^data:image\//i.test(value);
}

interface StudentAvatarProps {
  src?: string | null;
  fullName: string;
  email?: string;
  /** Classes of the existing circular container (size, border, background). */
  className: string;
  /** Classes for the initials text. */
  initialsClassName: string;
  /** Classes for the icon shown when neither a name nor an email is available. */
  iconClassName: string;
}

/**
 * Circular student avatar. Shows the image only when the URL is usable and has
 * loaded without error; otherwise shows the student's initials, so a broken
 * image is never displayed.
 */
export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  src,
  fullName,
  email,
  className,
  initialsClassName,
  iconClassName,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const showImage = isUsableImageUrl(src) && failedSrc !== src;

  // An image that failed before hydration never fires onError in React, so check once mounted.
  useEffect(() => {
    const img = imgRef.current;
    if (showImage && img && img.complete && img.naturalWidth === 0) setFailedSrc(src);
  }, [showImage, src]);
  const initials = studentInitials(fullName, email);

  return (
    <div className={className}>
      {showImage ? (
        <img
          ref={imgRef}
          src={src}
          alt={displayStudentName(fullName)}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="w-full h-full object-cover"
        />
      ) : initials ? (
        <span className={initialsClassName} aria-label={displayStudentName(fullName)} role="img">
          {initials}
        </span>
      ) : (
        <User className={iconClassName} aria-hidden="true" />
      )}
    </div>
  );
};
