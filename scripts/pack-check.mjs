#!/usr/bin/env node
/**
 * Verify what npm would publish, from the outside:
 *
 *   1. the packed tarball stays small and free of generated HTML/screenshots;
 *   2. every export subpath resolves for CJS and ESM consumers;
 *   3. the shipped declarations compile under bundler and node16 resolution.
 *
 * Run with `npm run pack:check`; the Package workflow runs the same command.
 */
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'zidan-pack-check-'));
const packDir = path.join(work, 'pack');
const consumer = path.join(work, 'consumer');
let failures = 0;

function step(name, fn) {
  try {
    const detail = fn();
    console.log('ok   ' + name + (detail ? ' — ' + detail : ''));
  } catch (error) {
    failures += 1;
    console.log('FAIL ' + name + ' — ' + error.message);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function pack() {
  fs.mkdirSync(packDir, { recursive: true });
  const out = execSync('npm pack --json --pack-destination ' + packDir, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const parsed = JSON.parse(out.slice(out.indexOf('[')));
  return parsed[0];
}

try {
  const info = pack();
  step('package contents stay lean', () => {
    const names = info.files.map((entry) => entry.path);
    const heavy = names.filter((name) => /\.(?:png|html)$/.test(name));
    assert(heavy.length === 0, 'generated HTML or screenshots shipped: ' + heavy.join(', '));
    for (const required of ['CHANGELOG.md', 'README.md', 'LICENSE', 'zidan-form.d.ts', 'zidan-form.mjs', 'docs/options.md']) {
      assert(names.includes(required), 'required package file missing: ' + required);
    }
    // every subset and the full entry now ship readable classic + static ESM
    // builds, so the budget covers both formats instead of a tiny ESM wrapper
    assert(info.size < 720 * 1024, 'tarball grew to ' + Math.round(info.size / 1024) + ' kB (budget 720 kB)');
    return names.length + ' files, ' + Math.round(info.size / 1024) + ' kB packed, ' + Math.round(info.unpackedSize / 1024) + ' kB unpacked';
  });

  step('every export subpath resolves for CJS and ESM', () => {
    fs.mkdirSync(consumer, { recursive: true });
    fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ name: 'zidan-consumer', private: true, version: '1.0.0' }, null, 2));
    const tarball = path.join(packDir, info.filename);
    const localTarball = path.join(consumer, info.filename);
    fs.copyFileSync(tarball, localTarball);
    let installedBy = 'npm install';
    try {
      execSync('npm install ./' + info.filename + ' --no-audit --no-fund', { cwd: consumer, stdio: 'pipe' });
    } catch (error) {
      const output = String(error.stderr || error.stdout || error.message);
      // Sandboxed npm builds can forbid changing the lifecycle-script policy.
      // Unpacking the tarball into node_modules is what npm would install.
      if (!/allow-scripts/i.test(output)) throw new Error('npm install failed: ' + output.slice(0, 600));
      const target = path.join(consumer, 'node_modules', 'zidan-select');
      fs.mkdirSync(target, { recursive: true });
      const tarPath = path.relative(target, localTarball).split(path.sep).join('/');
      execFileSync('tar', ['-xzf', tarPath, '--strip-components=1'], { cwd: target, stdio: 'pipe' });
      installedBy = 'tarball extraction';
    }
    const probe = [
      "const fs = require('fs');",
      "const pkg = require('zidan-select/package.json');",
      "const rootApi = require('zidan-select');",
      "const pure = require('zidan-select/pure');",
      "const select = require('zidan-select/select');",
      "const file = require('zidan-select/file');",
      "const checkbox = require('zidan-select/checkbox');",
      "const radio = require('zidan-select/radio');",
      "const text = require('zidan-select/text');",
      "const phone = require('zidan-select/phone');",
      "const min = require('zidan-select/min');",
      "for (const [name, fn] of [['root', rootApi.zidanSelect], ['pure', pure.zidanSelect], ['select', select.zidanSelect], ['file', file.zidanField], ['checkbox', checkbox.zidanField], ['radio', radio.zidanField], ['text', text.zidanField], ['phone', phone.formatPhone], ['min', min.zidanSelect]]) if (typeof fn !== 'function') throw new Error('missing ' + name + ' export');",
      "if (phone.formatPhone('2025550123', 'US') !== '(202) 555-0123') throw new Error('phone formatting changed');",
      "for (const sub of ['css/core', 'css/theme', 'css/core.min', 'css/theme.min', 'select/css/core', 'select/css/theme.min', 'file/css/core', 'file/css/theme.min', 'checkbox/css/core', 'checkbox/css/theme.min', 'radio/css/core', 'radio/css/theme.min', 'text/css/core', 'text/css/theme.min']) { if (!fs.existsSync(require.resolve('zidan-select/' + sub))) throw new Error('missing subpath ' + sub); }",
      "console.log(pkg.version);"
    ].join('\n');
    fs.writeFileSync(path.join(consumer, 'probe.cjs'), probe);
    const version = execFileSync(process.execPath, ['probe.cjs'], { cwd: consumer, encoding: 'utf8' }).trim();
    const esm = [
      "import ZidanForm from 'zidan-select';",
      "import { zidanSelect as pureSelect } from 'zidan-select/pure';",
      "import { ZidanSelect, zidanSelect } from 'zidan-select/select';",
      "import { ZidanFileUpload } from 'zidan-select/file';",
      "import { ZidanCheckbox } from 'zidan-select/checkbox';",
      "import { ZidanRadioGroup } from 'zidan-select/radio';",
      "import { ZidanTextField, formatPhone as textFormatPhone } from 'zidan-select/text';",
      "import { formatPhone } from 'zidan-select/phone';",
      "if (typeof ZidanForm !== 'object' || typeof pureSelect !== 'function' || typeof ZidanSelect !== 'function' || typeof zidanSelect !== 'function' || typeof ZidanFileUpload !== 'function' || typeof ZidanCheckbox !== 'function' || typeof ZidanRadioGroup !== 'function' || typeof ZidanTextField !== 'function' || typeof textFormatPhone !== 'function') throw new Error('bad ESM exports');",
      "if (formatPhone('2025550123', 'US') !== '(202) 555-0123') throw new Error('phone formatting changed');",
      "console.log('ok');"
    ].join('\n');
    fs.writeFileSync(path.join(consumer, 'probe.mjs'), esm);
    execFileSync(process.execPath, ['probe.mjs'], { cwd: consumer, stdio: 'pipe' });
    return 'version ' + version + ', CSS subpaths, CJS + ESM (' + installedBy + ')';
  });

  step('shipped declarations compile for bundler and node16 consumers', () => {
    const usage = [
      "import ZidanFormDefault, { ZidanForm, ZidanSelect, ZidanTextField, ZidanFileUpload, initZidanForms, zidanField, zidanSelect, type SelectOptions, type FieldRule } from 'zidan-select';",
      "import { ZidanForm as PureZidanForm } from 'zidan-select/pure';",
      "import { ZidanSelect as SelectOnly, zidanSelect as selectOnlyFactory, type SelectOptions as SelectOnlyOptions } from 'zidan-select/select';",
      "import { ZidanFileUpload as FileOnly, zidanField as fileOnlyFactory, type FileFieldOptions } from 'zidan-select/file';",
      "import { ZidanCheckbox, zidanField as checkboxFactory, type FieldOptions as CheckboxOptions } from 'zidan-select/checkbox';",
      "import { ZidanRadioGroup, zidanField as radioFactory } from 'zidan-select/radio';",
      "import { ZidanTextField as TextOnlyField, zidanField as textFactory, type TextFieldOptions } from 'zidan-select/text';",
      "import { formatPhone, type PhoneFormat } from 'zidan-select/phone';",
      "const phoneFormat: PhoneFormat = 'national';",
      "const formattedPhone: string = formatPhone('2025550123', 'US', phoneFormat);",
      "const options: SelectOptions = { mode: 'combobox', onChange: ({ value }) => void value };",
      "const single = zidanSelect('#a', options) as ZidanSelect;",
      "single.setValue(['a']);",
      "single.open();",
      "const rule: FieldRule = async () => 'Taken';",
      "const field = zidanField('#email', { validate: rule }) as ZidanTextField;",
      "field.setPhoneFormat('e164');",
      "const files = zidanField('#files', { uploadHandler: (file, { onProgress }) => { void file; onProgress(50); } }) as ZidanFileUpload;",
      "files.uploadAll();",
      "const fileOptions: FileFieldOptions = { maxFiles: 5, accept: 'image/*' };",
      "const fileOnly = fileOnlyFactory('#upload', fileOptions) as FileOnly;",
      "void fileOnly.getUploadState();",
      "const checkboxOnly = checkboxFactory('#accept', { showValidState: true } as CheckboxOptions) as ZidanCheckbox;",
      "checkboxOnly.setValidation('valid');",
      "const radioOnly = radioFactory('#choice') as ZidanRadioGroup;",
      "void radioOnly.getValue();",
      "const textOnly = textFactory('#name', { mask: '###-###' } as TextFieldOptions) as TextOnlyField;",
      "void textOnly.getUnmaskedValue();",
      "const selectOnly = selectOnlyFactory('#pick', { fetchPageSize: 10 } as SelectOnlyOptions) as SelectOnly;",
      "void selectOnly.hasMoreResults();",
      "initZidanForms(document, { showValidState: true });",
      "ZidanForm.get('#email');",
      "ZidanFormDefault.version;",
      "PureZidanForm.version;",
      "void [single, field, files];"
    ].join('\n');
    fs.writeFileSync(path.join(consumer, 'usage.ts'), usage);
    for (const [name, moduleResolution] of [['bundler', 'bundler'], ['node16', 'node16']]) {
      fs.writeFileSync(path.join(consumer, 'tsconfig.' + name + '.json'), JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          target: 'ES2020',
          module: moduleResolution === 'node16' ? 'node16' : 'esnext',
          moduleResolution: moduleResolution,
          lib: ['ES2020', 'DOM']
        },
        files: ['usage.ts']
      }, null, 2));
      const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
      assert(fs.existsSync(tsc), 'typescript is required: npm ci');
      try {
        execFileSync(process.execPath, [tsc, '-p', 'tsconfig.' + name + '.json'], { cwd: consumer, stdio: 'pipe' });
      } catch (error) {
        throw new Error(name + ' resolution failed: ' + String(error.stdout || error.stderr || error.message).slice(0, 800));
      }
    }
    return 'bundler + node16';
  });
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

console.log(failures ? '\n' + failures + ' package check(s) failed' : '\npackage checks passed');
process.exit(failures ? 1 : 0);