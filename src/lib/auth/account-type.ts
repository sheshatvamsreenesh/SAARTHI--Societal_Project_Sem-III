import 'server-only';
import type { SupabaseClient, User } from '@supabase/supabase-js';

export interface AccountType {
  isHr: boolean;
  isAdmin: boolean;
}

/** Account type of a user who has just signed in, read under their own session. */
export async function getAccountType(supabase: SupabaseClient, user: User): Promise<AccountType> {
  const [membership, admin] = await Promise.all([
    supabase.from('company_recruiters').select('user_id').eq('user_id', user.id).maybeSingle(),
    supabase.rpc('is_platform_admin'),
  ]);
  return {
    // Recruiters without a membership yet (first login) are recognised by their registration type.
    isHr: Boolean(membership.data) || user.user_metadata?.account_type === 'hr',
    isAdmin: admin.data === true,
  };
}
