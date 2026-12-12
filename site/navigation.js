const moduleBar = document.querySelector('.module-bar');

moduleBar.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menu = event.target.closest('.module-menu[open]');
  if (!menu) return;
  menu.open = false;
  menu.querySelector('summary').focus();
  event.preventDefault();
});

document.addEventListener('click', event => {
  if (moduleBar.contains(event.target)) return;
  for (const menu of moduleBar.querySelectorAll('.module-menu[open]')) menu.open = false;
});

function openLinkedModule() {
  if (!/^#(?:modules|module-\d+)$/.test(location.hash)) return;
  if (document.querySelector('.primary-nav a[aria-current="page"]')?.textContent === 'Home') {
    location.replace('modules.html' + location.hash);
    return;
  }
  const module = document.getElementById(location.hash.slice(1));
  if (module instanceof HTMLDetailsElement) module.open = true;
}

openLinkedModule();
window.addEventListener('hashchange', openLinkedModule);
