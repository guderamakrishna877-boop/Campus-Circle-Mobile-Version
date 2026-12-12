import React from 'react';

import { RequireAdmin } from '@/features/auth/RequireAuth';
import { AdminReportsScreen } from '@/features/admin/AdminReportsScreen';

export default function AdminReports() {
  return (
    <RequireAdmin>
      <AdminReportsScreen />
    </RequireAdmin>
  );
}
