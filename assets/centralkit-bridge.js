/* CentralKit 4dbeca7a: adapter for the inspected embed (2026-12-02).
 * No public open API exists in that version. Keep DOM assumptions here only.
 * Never submit a form, create a lead, fire a conversion or open WhatsApp here.
 */
(() => {
  'use strict';
  const SLUG = '4dbeca7a';
  const API = 'https://gomtatqyudeoorkuofiv.supabase.co/functions/v1';
  const TIMEOUT = 8000;
  const CTA = 'button[data-centralkit-open]';
  const FAILURE = 'Não foi possível carregar o formulário de atendimento. Aguarde um momento e tente novamente pelo botão de contato.';
  let pending = null;
  let status = null;

  function configured() {
    const embeds = document.querySelectorAll('script[data-centralkit]');
    return embeds.length === 1 && embeds[0].dataset.centralkit === SLUG &&
      embeds[0].dataset.api === API &&
      embeds[0].src === 'https://centralkit.com.br/embed.js';
  }

  // Exact structural fingerprint of this embed; never click a generic button.
  function widget() {
    if (!configured()) return null;
    const matches = [...document.body.children].filter(root =>
      root.tagName === 'DIV' && root.style.position === 'fixed' &&
      root.style.zIndex === '2147483000' &&
      [...root.children].some(child => child.tagName === 'BUTTON' &&
        child.type === 'button' && child.querySelector('svg > path[d^="M17.47 14.38"]')));
    if (matches.length !== 1) return null;
    const root = matches[0];
    const toggle = [...root.children].find(child => child.tagName === 'BUTTON' &&
      child.type === 'button' && child.querySelector('svg > path[d^="M17.47 14.38"]'));
    const forms = root.querySelectorAll('form');
    const form = forms.length === 1 ? forms[0] : null;
    const name = form?.querySelector('input#ck_name[name="ck_name"][type="text"][required]');
    const phone = form?.querySelector('input[name="ck_phone"][type="tel"][required]');
    const card = form?.parentElement;
    const ready = !!(name && phone && card?.parentElement === root &&
      toggle.hasAttribute('aria-expanded') && !name.disabled && !phone.disabled);
    return { root, toggle, form, name, phone, card, ready };
  }

  function message(text) {
    if (!status) {
      status = document.createElement('p');
      status.className = 'ck-contact-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.setAttribute('aria-atomic', 'true');
      document.body.appendChild(status);
    }
    status.textContent = text;
    status.hidden = !text;
  }

  function waitForWidget() {
    return new Promise((resolve, reject) => {
      let observer;
      let timer;
      const finish = (value, error) => {
        observer?.disconnect();
        clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      const check = () => {
        if (!configured()) return finish(null, new Error('embed-identity'));
        const found = widget();
        if (found?.ready) finish(found);
      };
      observer = new MutationObserver(check);
      observer.observe(document.body, { childList: true, subtree: true });
      timer = setTimeout(() => finish(null, new Error('widget-timeout')), TIMEOUT);
      check();
    });
  }

  function closeMenu() {
    const menu = document.getElementById('menuBtn');
    if (menu?.getAttribute('aria-expanded') === 'true') menu.click();
  }

  function focusForm(found) {
    if (!found.ready || !found.root.isConnected) throw new Error('widget-unavailable');
    if (found.toggle.getAttribute('aria-expanded') !== 'true') found.toggle.click();
    if (found.toggle.getAttribute('aria-expanded') !== 'true' ||
        getComputedStyle(found.card).display === 'none') throw new Error('widget-did-not-open');
    found.name.focus({ preventScroll: true });
    message('');
  }

  async function openForm() {
    closeMenu();
    const found = widget();
    if (found?.ready) {
      try { focusForm(found); } catch { message(FAILURE); }
      return;
    }
    if (pending) return pending;
    message('Carregando formulário de atendimento…');
    pending = waitForWidget().then(focusForm).catch(() => message(FAILURE))
      .finally(() => { pending = null; });
    return pending;
  }

  // The embed closes on outside pointerdown. Preserve an already-open form
  // when the user activates another page CTA (including touch).
  document.addEventListener('pointerdown', event => {
    if (event.target instanceof Element && event.target.closest(CTA) && widget()?.ready)
      event.stopPropagation();
  }, true);

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest(CTA);
    if (trigger) {
      event.preventDefault();
      event.stopPropagation();
      // Existing click event only; CentralKit owns submission/conversion.
      (window.dataLayer = window.dataLayer || []).push({
        event: 'whatsapp_click', origem: trigger.dataset.wa || 'contato'
      });
      void openForm();
      return;
    }
    const found = widget();
    // Fail closed if the remote config falls back to a widget without a form.
    if (found && event.target.closest('button') === found.toggle && !found.ready) {
      event.preventDefault();
      event.stopImmediatePropagation();
      message(FAILURE);
    }
  }, true);
})();
