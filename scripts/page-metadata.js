import { toClassName } from './aem.js';

export default function preparePageMetadata(main) {
  const doc = main.ownerDocument;
  main.querySelectorAll('.metadata').forEach((block) => {
    [...block.children].forEach((row) => {
      const [key, value] = row.children;
      const name = key?.textContent.trim().toLowerCase().replace(/\s+/g, '-');
      if (!name || !value) return;
      const attribute = name.includes(':') ? 'property' : 'name';
      let meta = [...doc.head.querySelectorAll(`meta[${attribute}]`)]
        .find((element) => element.getAttribute(attribute) === name);
      if (meta && (name === 'theme' || name === 'template')) {
        meta.content.split(',').forEach((theme) => {
          const className = toClassName(theme.trim());
          if (className) doc.body.classList.remove(className);
        });
      }
      if (!meta) {
        meta = doc.createElement('meta');
        meta.setAttribute(attribute, name);
        doc.head.append(meta);
      }
      meta.content = value.querySelector('img')?.src
        || value.querySelector('a')?.href
        || value.textContent.trim();
      if (name === 'title') doc.title = meta.content;
    });
    const section = block.closest('main > div');
    block.remove();
    if (section && !section.children.length && !section.textContent.trim()) section.remove();
  });
}
