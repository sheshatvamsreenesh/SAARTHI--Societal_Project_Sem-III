/** Who is viewing the dashboard (shared by server and client code). */
export type DashboardViewer =
  | { kind: 'account'; userId: string; email: string; fullName: string }
  | { kind: 'demo' };
