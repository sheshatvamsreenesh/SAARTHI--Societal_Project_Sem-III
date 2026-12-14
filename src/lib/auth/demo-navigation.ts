/**
 * Client-side helpers for the Demo Student Workspace buttons.
 *
 * Public pages link to '/dashboard' only from demo entry points ("Open Demo
 * Student Workspace", "Preview Student Workspace", "Student Workspace
 * (Demo)"). Those now go through /auth/demo/, which sets the demo cookie the
 * dashboard proxy accepts. A full page load is used so the cookie is applied.
 */
export const DEMO_ENTRY_PATH = '/auth/demo/';

export function enterDemoWorkspace(): void {
  const next = new URLSearchParams(window.location.search).get('next');
  const target = next ? `${DEMO_ENTRY_PATH}?next=${encodeURIComponent(next)}` : DEMO_ENTRY_PATH;
  window.location.assign(target);
}

/** Wraps a router push so the demo entry points open the demo workspace. */
export function withDemoEntry(push: (path: string) => void): (path: string) => void {
  return (path: string) => {
    if (path === '/dashboard' || path === '/dashboard/') {
      enterDemoWorkspace();
      return;
    }
    push(path);
  };
}
