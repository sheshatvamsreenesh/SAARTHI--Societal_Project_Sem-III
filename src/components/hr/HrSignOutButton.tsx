'use client';

import { useState } from 'react';
import { Button } from '../ui/Buttons';
import { signOut } from '../../app/auth/actions';

export function HrSignOutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" size="sm" loading={busy} onClick={async () => {
      setBusy(true);
      try { await signOut(); } finally { window.location.assign('/hr/login/'); }
    }}>
      Logout
    </Button>
  );
}
