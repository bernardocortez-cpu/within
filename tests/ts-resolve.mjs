// Node's TS stripping does not resolve Metro-style extensionless relative imports or the `@/` alias.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const src = new URL('../src/', import.meta.url);
// Tests run without a phone: the app speaks Portuguese there.
const localization = `data:text/javascript,export const getLocales = () => [{ languageCode: 'pt' }];`;

const constants = `data:text/javascript,export default { expoConfig: { version: 'test' } };`;
const secureStore = `data:text/javascript,export const getItem = () => null;`;

registerHooks({
  // Metro imports JSON without the `type: json` attribute that Node asks for.
  load(url, context, nextLoad) {
    return nextLoad(url, url.startsWith('file:') && url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context);
  },
});

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === 'expo-secure-store') return { url: secureStore, shortCircuit: true };
  if (specifier === 'expo-constants') return { url: constants, shortCircuit: true };
  if (specifier === 'expo-localization') return { url: localization, shortCircuit: true };
  if (specifier.startsWith('@/')) {
    const path = fileURLToPath(new URL(specifier.slice(2), src));
    const found = [path, `${path}.ts`, `${path}/index.ts`].find(candidate => /\.[a-z]+$/i.test(candidate) && existsSync(candidate));
    if (found) return nextResolve(new URL(`file://${found}`).href, context);
  }
  try { return nextResolve(specifier, context); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && /^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) return nextResolve(`${specifier}.ts`, context);
    if (error.code === 'ERR_UNSUPPORTED_DIR_IMPORT') return nextResolve(`${specifier}/index.ts`, context);
    throw error;
  }
} });
