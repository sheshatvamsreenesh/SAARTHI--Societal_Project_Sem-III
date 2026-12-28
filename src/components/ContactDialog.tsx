'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/Buttons';

interface ContactDialogProps {
  open: boolean;
  onClose: () => void;
}

/** "Contact SAARTHI Support" dialog, shared by the homepage and /about. */
export const ContactDialog: React.FC<ContactDialogProps> = ({ open, onClose }) => {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactNotice, setContactNotice] = useState('');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      setContactNotice('Please fill in your name, email, and message.');
      return;
    }
    setContactNotice(
      'SAARTHI cannot send messages from this form yet, so your message was not delivered. Please use the contact email in the footer.'
    );
  };

  const close = () => {
    onClose();
    setContactNotice('');
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001626]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="bg-white border border-[#E6EDF4] rounded-xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 id="contact-modal-title" className="text-lg font-semibold text-[#101820]">
            Contact SAARTHI Support
          </h3>
          <button
            type="button"
            onClick={close}
            aria-label="Close contact dialog"
            className="p-1.5 rounded-md text-[#65717D] hover:text-[#101820] hover:bg-[#F1F9FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleContactSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#101820] mb-1">
              Your Name
            </label>
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Aarav Kulkarni"
              className="w-full border border-[#E6EDF4] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0788F9]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101820] mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="student@college.edu.in"
              className="w-full border border-[#E6EDF4] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0788F9]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101820] mb-1">
              Inquiry
            </label>
            <textarea
              rows={3}
              value={contactMessage}
              onChange={(e) => setContactMessage(e.target.value)}
              placeholder="Ask about skill assessments, resume matching, or institutional support..."
              className="w-full border border-[#E6EDF4] rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0788F9]"
            />
          </div>
          {contactNotice && (
            <p className="text-xs text-[#0788F9] bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-3">
              {contactNotice}
            </p>
          )}
          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={close}
            >
              Close
            </Button>
            <Button type="submit" size="sm">
              Send Inquiry
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
