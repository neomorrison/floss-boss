// The wordmark (text from brand.json): CSS lettering with the tooth mark, swapped for LOGO_URL art when it exists.
import { BRAND } from '../core/brand';
import { probeImage } from './img';
import { LOGO_URL } from '../data/assets';
import { h } from './dom';
import { toothMarkSvg } from './icons';

export function logo(size: 'lg' | 'md' | 'sm' = 'lg'): HTMLElement {
  const el = h('div.logo', { class: `logo-${size}`, role: 'img', 'aria-label': BRAND.name },
    h('div.logo-mark', { html: toothMarkSvg() }),
    h('div.logo-word', h('span.logo-floss', BRAND.wordmark[0] ?? BRAND.name), BRAND.wordmark[1] ? h('span.logo-boss', BRAND.wordmark[1]) : null),
  );
  if (size === 'lg') {
    probeImage(LOGO_URL).then((ok) => {
      if (!ok) return;
      const img = h('img.logo-img', { src: LOGO_URL, alt: BRAND.name, draggable: false });
      el.replaceChildren(img);
      el.classList.add('has-img');
    });
  }
  return el;
}
