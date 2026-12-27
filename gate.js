/* Password gate client — submits to server-side /api/unlock; never holds the password. */
(() => {
  const form = document.getElementById('gateForm');
  const input = document.getElementById('gatePassword');
  const button = document.getElementById('gateButton');
  const errorEl = document.getElementById('gateError');
  const card = document.querySelector('.gate__card');
  const ERROR_TEXT = 'كلمة السر غير صحيحة، حاول مرة أخرى ❤️';

  const showError = () => {
    errorEl.textContent = ERROR_TEXT;
    errorEl.classList.add('is-visible');
    card.classList.remove('is-shaking');
    void card.offsetWidth;
    card.classList.add('is-shaking');
    input.focus();
    input.select();
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = input.value;
    if (!password) {
      showError();
      return;
    }
    button.disabled = true;
    errorEl.classList.remove('is-visible');
    errorEl.textContent = '';
    try {
      const response = await fetch('/api/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        window.location.assign('/');
        return;
      }
    } catch {
      /* fall through to error message */
    }
    showError();
    button.disabled = false;
  });

  window.addEventListener('DOMContentLoaded', () => input.focus());
})();
