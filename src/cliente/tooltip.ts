// Tooltip propio para los elementos con atributo title: aparece a los 300 ms y desaparece al instante.
// El título se guarda en data-titulo mientras el cursor está encima para que el navegador no muestre el suyo.
const RETARDO = 300;

export function instalarTooltips() {
  if (typeof document === 'undefined') return;
  const globo = document.createElement('div');
  globo.className = 'tooltip';
  globo.setAttribute('role', 'tooltip');
  globo.hidden = true;
  document.body.appendChild(globo);
  let temporizador = 0;
  let actual: HTMLElement | null = null;

  const ocultar = () => {
    window.clearTimeout(temporizador);
    globo.hidden = true;
    if (actual?.dataset['titulo'] != null) {
      actual.setAttribute('title', actual.dataset['titulo']);
      delete actual.dataset['titulo'];
    }
    actual = null;
  };

  const mostrar = (el: HTMLElement) => {
    const texto = el.dataset['titulo'];
    if (!texto) return;
    globo.textContent = texto;
    globo.hidden = false;
    const r = el.getBoundingClientRect();
    const g = globo.getBoundingClientRect();
    const x = Math.min(window.innerWidth - g.width - 8, Math.max(8, r.left + r.width / 2 - g.width / 2));
    const arriba = r.top - g.height - 8;
    globo.style.left = `${x}px`;
    globo.style.top = `${arriba > 8 ? arriba : r.bottom + 8}px`;
  };

  const entrar = (ev: Event) => {
    const el = (ev.target as Element | null)?.closest?.('[title]') as HTMLElement | null;
    if (!el || el === actual) return;
    ocultar();
    const texto = el.getAttribute('title');
    if (!texto) return;
    actual = el;
    el.dataset['titulo'] = texto;
    el.removeAttribute('title');
    temporizador = window.setTimeout(() => mostrar(el), RETARDO);
  };
  const salir = (ev: Event) => {
    if (!actual) return;
    const destino = (ev as PointerEvent).relatedTarget as Node | null;
    if (destino && actual.contains(destino)) return;
    ocultar();
  };

  document.addEventListener('pointerover', entrar);
  document.addEventListener('pointerout', salir);
  document.addEventListener('focusin', entrar);
  document.addEventListener('focusout', ocultar);
  document.addEventListener('pointerdown', ocultar);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ocultar(); });
  window.addEventListener('scroll', ocultar, true);
}
