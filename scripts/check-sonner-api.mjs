// Point this test at the extracted package's dist/index.d.ts. No upstream runtime import.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const temp = mkdtempSync(resolve('tests', 'api-'));
try {
  writeFileSync(resolve(temp, 'reference.d.ts'), readFileSync(process.argv[2]));
  writeFileSync(
    resolve(temp, 'check.ts'),
    `
import type * as Reference from './reference.js';
import type * as Local from 'sonner-ssr/sonner';
type Missing<A,B>=Exclude<keyof A,keyof B>;
type None<T extends never>=T;
type Surface = None<
  Missing<typeof Reference,typeof Local> |
  Missing<typeof Reference.toast,typeof Local.toast> |
  Missing<Reference.ToasterProps, Local.ToasterProps> |
  Missing<Reference.Action, Local.Action> |
  Missing<Reference.ToastClassnames, Local.ToastClassnames> |
  Missing<Reference.ExternalToast, Local.ExternalToast> |
  Missing<Reference.ToastT, Local.ToastT> |
  Missing<Reference.ToastToDismiss, Local.ToastToDismiss> |
  Missing<NonNullable<Reference.ToasterProps['icons']>,NonNullable<Local.ToasterProps['icons']>> |
  Missing<NonNullable<Reference.ToasterProps['toastOptions']>,NonNullable<Local.ToasterProps['toastOptions']>> |
  Missing<NonNullable<Parameters<typeof Reference.toast.promise>[1]>,NonNullable<Parameters<typeof Local.toast.promise>[1]>>
>;
`,
  );
  execFileSync(
    resolve('node_modules/.bin/tsc'),
    [
      '--ignoreConfig',
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--module',
      'NodeNext',
      '--target',
      'ES2022',
      resolve(temp, 'check.ts'),
    ],
    { stdio: 'inherit' },
  );
  console.log('All reference public API names present');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
