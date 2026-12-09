(() => {
  const toolbar = document.querySelector('[data-reference-toolbar]');
  if (!toolbar) return;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'da-reference-toggle';
  toggle.textContent = 'Mostrar referencias';
  toggle.setAttribute('aria-pressed', 'false');

  const status = document.createElement('span');
  status.className = 'da-reference-status';
  status.setAttribute('role', 'status');
  toolbar.append(toggle, status);

  const labels = Array.from(document.querySelectorAll('[data-reference]'), heading => {
    const reference = heading.dataset.reference;
    const button = document.createElement('button');
    const code = document.createElement('code');
    code.textContent = reference;
    button.type = 'button';
    button.className = 'da-reference-code';
    button.hidden = true;
    button.title = 'Copiar referencia';
    button.setAttribute('aria-label', 'Copiar referencia ' + reference);
    button.append(code);
    heading.insertAdjacentElement('afterend', button);

    let reset;
    button.addEventListener('click', async () => {
      clearTimeout(reset);
      button.removeAttribute('data-feedback');
      try {
        await navigator.clipboard.writeText(reference);
        button.dataset.feedback = 'Copiada';
        status.textContent = 'Referencia copiada: ' + reference;
        reset = setTimeout(() => button.removeAttribute('data-feedback'), 2200);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.dataset.feedback = 'Copia el código seleccionado';
        status.textContent = 'Referencia seleccionada. Usa el comando de copiar de tu teclado.';
      }
    });
    return button;
  });

  toggle.addEventListener('click', () => {
    const showing = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(showing));
    toggle.textContent = showing ? 'Ocultar referencias' : 'Mostrar referencias';
    for (const label of labels) label.hidden = !showing;
    status.textContent = showing ? 'Referencias visibles. Pulsa un código para copiarlo.' : 'Referencias ocultas.';
  });
})();
