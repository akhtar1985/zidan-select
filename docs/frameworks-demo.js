/* Framework integration demo for docs/frameworks.html.
   The live form uses the real full build. Each tab only swaps the example
   code and notes; it does not load React, Next.js, Vue, Svelte or Angular. */
(function () {
  'use strict';

  var root = document.querySelector('[data-fw-demo]');
  if (!root) return;

  var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-fw]'));
  var panel = root.querySelector('#fw-panel');
  var title = root.querySelector('[data-fw-title]');
  var version = root.querySelector('[data-fw-version]');
  var code = root.querySelector('[data-fw-code]');
  var points = root.querySelector('[data-fw-points]');
  var docsLink = root.querySelector('[data-fw-docs]');
  var status = root.querySelector('[data-fw-status]');
  var form = root.querySelector('[data-fw-form]');
  var eventOut = root.querySelector('[data-fw-event]');
  var formStatus = root.querySelector('[data-fw-form-status]');

  var EXAMPLES = {
    react: {
      label: 'React 19',
      version: 'useEffect + ref',
      docs: '#react',
      code: [
        "import { useEffect, useRef, useState } from 'react';",
        "import { ZidanForm, initZidanForms, initZidanSelects } from 'zidan-select';",
        "import 'zidan-select/css/core';",
        "import 'zidan-select/css/theme';",
        '',
        'export function AccountForm() {',
        '  const host = useRef(null);',
        "  const [plan, setPlan] = useState('pro');",
        '',
        '  useEffect(() => {',
        '    const root = host.current;',
        '    initZidanSelects(root);',
        '    initZidanForms(root, {',
        '      onChange: ({ instance, value }) => {',
        "        if (instance.el.name === 'plan') setPlan(value);",
        '      }',
        '    });',
        '    return () => ZidanForm.destroy(root);',
        '  }, []);',
        '',
        '  return (',
        '    <form ref={host}>',
        '      <input name="name" defaultValue="Ada Lovelace"',
        '        data-zidan="input" data-zidan-icon="user" />',
        '      <select name="plan" defaultValue="pro"',
        '        data-zidan-select="combobox" data-zidan-searchable="true">',
        '        <option value="starter">Starter</option>',
        '        <option value="pro">Pro</option>',
        '        <option value="scale">Scale</option>',
        '      </select>',
        '      <p>Selected plan: {plan}</p>',
        '    </form>',
        '  );',
        '}'
      ].join('\n'),
      points: [
        'Initialise in useEffect after the native markup exists; return a cleanup that calls ZidanForm.destroy(root).',
        'Use defaultValue and defaultChecked for enhanced controls, then push external changes with setValue(value, { silent: true }).',
        'StrictMode runs setup and cleanup twice in development; scoped destroy plus a fresh init keeps the second mount safe.'
      ]
    },
    next: {
      label: 'Next.js 15',
      version: 'client component + effect',
      docs: '#nextjs',
      code: [
        "'use client';",
        '',
        "import { useEffect, useRef } from 'react';",
        "import { ZidanForm, initZidanForms, initZidanSelects } from 'zidan-select';",
        '',
        'export default function AccountForm() {',
        '  const host = useRef(null);',
        '',
        '  useEffect(() => {',
        '    const root = host.current;',
        '    if (!root) return undefined;',
        '    initZidanSelects(root);',
        '    initZidanForms(root);',
        '    return () => ZidanForm.destroy(root);',
        '  }, []);',
        '',
        '  return <form ref={host}>{/* native controls */}</form>;',
        '}'
      ].join('\n'),
      points: [
        'Keep the component a client component; the plugin touches the DOM in an effect, after hydration.',
        'Import the CSS once in app/layout.js or pages/_app.js, not inside every form component.',
        'Do not branch the server markup on typeof window. Use an effect, or next/dynamic with ssr: false when the form must be client-only.'
      ]
    },
    vue: {
      label: 'Vue 3',
      version: 'onMounted + onBeforeUnmount',
      docs: '#vue-3',
      code: [
        '<script setup>',
        "import { onBeforeUnmount, onMounted, ref } from 'vue';",
        "import { ZidanForm, initZidanForms, initZidanSelects } from 'zidan-select';",
        '',
        'const host = ref(null);',
        "const plan = ref('pro');",
        'let root;',
        '',
        'onMounted(() => {',
        '  root = host.value;',
        '  initZidanSelects(root);',
        '  initZidanForms(root, {',
        '    onChange: ({ instance, value }) => {',
        "      if (instance.el.name === 'plan') plan.value = value;",
        '    }',
        '  });',
        '});',
        '',
        'onBeforeUnmount(() => ZidanForm.destroy(root));',
        '</script>',
        '',
        '<template>',
        '  <form ref="host">',
        '    <input name="name" value="Ada Lovelace" data-zidan="input" />',
        '    <select name="plan" data-zidan-select="combobox">',
        '      <option value="pro" selected>Pro</option>',
        '    </select>',
        '  </form>',
        '</template>'
      ].join('\n'),
      points: [
        'Use onMounted for initialisation and onBeforeUnmount for teardown; Nuxt follows the same client-only lifecycle.',
        'Do not put v-model directly on an enhanced select. Read zidan:change into your ref, and push external changes back with select.setValue(value, { silent: true }).',
        'Keep the native select in the template so its name and value still participate in normal form submission.'
      ]
    },
    svelte: {
      label: 'Svelte 5',
      version: 'onMount / action',
      docs: '#svelte',
      code: [
        '<script>',
        "  import { onDestroy, onMount } from 'svelte';",
        "  import { ZidanForm, initZidanForms, initZidanSelects } from 'zidan-select';",
        '',
        '  let host;',
        '',
        '  onMount(() => {',
        '    initZidanSelects(host);',
        '    initZidanForms(host);',
        '  });',
        '',
        '  onDestroy(() => ZidanForm.destroy(host));',
        '</script>',
        '',
        '<form bind:this={host}>',
        '  <input name="name" value="Ada Lovelace" data-zidan="input" />',
        '  <select name="plan" data-zidan-select="combobox">',
        '    <option value="pro" selected>Pro</option>',
        '  </select>',
        '</form>'
      ].join('\n'),
      points: [
        'Use onMount when the native markup is already in the DOM, and onDestroy or an action cleanup to destroy the instance.',
        'In Svelte 5, an action can initialise on mount and return its own destroy function; $effect cleanup works too.',
        'Do not key the form on every field change. Re-key only when the native markup itself is replaced.'
      ]
    },
    angular: {
      label: 'Angular 17+',
      version: 'AfterViewInit + ViewChild',
      docs: '#angular',
      code: [
        'import {',
        '  AfterViewInit, Component, ElementRef, OnDestroy, ViewChild',
        "} from '@angular/core';",
        "import { ZidanForm, initZidanForms, initZidanSelects } from 'zidan-select';",
        '',
        '@Component({',
        "  selector: 'app-account-form',",
        '  template: `',
        '    <form #host>',
        '      <input name="name" value="Ada Lovelace" data-zidan="input">',
        '      <select name="plan" data-zidan-select="combobox">',
        '        <option value="pro" selected>Pro</option>',
        '      </select>',
        '    </form>',
        '  `',
        '})',
        'export class AccountFormComponent implements AfterViewInit, OnDestroy {',
        "  @ViewChild('host', { static: true }) host!: ElementRef<HTMLElement>;",
        '',
        '  ngAfterViewInit() {',
        '    initZidanSelects(this.host.nativeElement);',
        '    initZidanForms(this.host.nativeElement);',
        '  }',
        '',
        '  ngOnDestroy() {',
        '    ZidanForm.destroy(this.host.nativeElement);',
        '  }',
        '}'
      ].join('\n'),
      points: [
        'Initialise in ngAfterViewInit, after Angular has rendered the native controls; tear down in ngOnDestroy.',
        'Use ViewChild with { static: true } when the host is always present, or false when it is inside an *ngIf branch.',
        'For SSR, guard the DOM calls with isPlatformBrowser(platformId) and run the init outside change detection when the form is large.'
      ]
    }
  };

  function render(name, focusTab) {
    var example = EXAMPLES[name];
    if (!example) return;
    tabs.forEach(function (tab) {
      var selected = tab.getAttribute('data-fw') === name;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });
    title.textContent = example.label;
    version.textContent = example.version;
    code.textContent = example.code;
    docsLink.setAttribute('href', example.docs);
    panel.setAttribute('aria-labelledby', 'fw-tab-' + name);
    points.textContent = '';
    example.points.forEach(function (text) {
      var item = document.createElement('li');
      item.textContent = text;
      points.appendChild(item);
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      render(tab.getAttribute('data-fw'), false);
    });
    tab.addEventListener('keydown', function (event) {
      var next = null;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      render(tabs[next].getAttribute('data-fw'), true);
    });
  });

  render('react', false);

  if (typeof window.initZidanForms === 'function' && typeof window.initZidanSelects === 'function') {
    window.initZidanSelects(form);
    window.initZidanForms(form);
    status.textContent = 'Live · full build';
  } else {
    status.textContent = 'Static demo · script unavailable';
    status.setAttribute('data-state', 'offline');
  }

  form.addEventListener('zidan:change', function (event) {
    var detail = event.detail || {};
    var instance = detail.instance || {};
    var element = instance.el || {};
    var field = element.name || element.id || instance.kind || 'field';
    var value = detail.checked !== undefined ? detail.checked : detail.value;
    eventOut.textContent = field + ': ' + JSON.stringify(value);
  });

  form.addEventListener('zidan:validation', function (event) {
    var detail = event.detail || {};
    var instance = detail.instance || {};
    var element = instance.el || {};
    var field = element.name || element.id || 'field';
    var state = detail.state || (detail.valid ? 'valid' : 'invalid');
    eventOut.textContent = field + ' validation: ' + state;
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var valid = form.checkValidity();
    formStatus.textContent = valid
      ? 'Valid form — demo only, nothing was sent.'
      : 'Native validation blocked the save.';
    formStatus.setAttribute('data-state', valid ? 'ok' : 'error');
    if (!valid) form.reportValidity();
  });
})();