// Lets `node --test` load the project's extensionless TypeScript imports
// compiled to .test-build by tsc (this hook only resolves "./file" to "./file.js").
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (error) {
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\\.[cm]?[jt]sx?$/.test(specifier)) {
      for (const suffix of ['.js', '.ts', '.tsx', '/index.js']) {
        try { return await next(specifier + suffix, context); } catch {}
      }
    }
    throw error;
  }
}`)
);
