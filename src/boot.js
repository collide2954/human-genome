const failed = () => {
  const main = document.querySelector('main');
  const note = document.createElement('p');
  note.className = 'failed wrap';
  note.setAttribute('role', 'alert');
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = 'Reload';
  again.addEventListener('click', () => location.reload());
  note.append('The data did not load. ', again);
  main.replaceChildren(note);
  main.removeAttribute('aria-busy');
};

import('./app.js').catch((error) => {
  failed();
  throw error;
});
