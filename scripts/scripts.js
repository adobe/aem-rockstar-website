import {
  buildBlock,
  loadHeader,
  loadFooter,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
  readBlockConfig,
  toCamelCase,
  toClassName,
} from './aem.js';

// LCP blocks can be added here when needed
// const LCP_BLOCKS = ['cards'];

/**
 * Builds hero block and prepends to main in a new section.
 * @param {Element} main The container element
 */
function buildHeroBlock(main) {
  const h1 = main.querySelector('h1');
  const picture = main.querySelector('img');
  // eslint-disable-next-line no-bitwise
  if (h1 && picture && (h1.compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_PRECEDING)) {
    const section = document.createElement('div');
    /*
    const video = document.createElement('video');
    video.id = 'hero-video';
    video.setAttribute('autoplay', '');
    video.setAttribute('muted', '');
    video.muted = true;
    video.setAttribute('loop', '');
    const source = document.createElement('source');
    source.setAttribute('src', '/styles/black-loop2.mp4');
    source.setAttribute('type', 'video/mp4');
    video.setAttribute('playsinline', '');
    video.append(source);
    section.append(video);
    */
    section.append(buildBlock('hero', { elems: [picture, h1] }));
    main.prepend(section);
  }
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks(main) {
  try {
    buildHeroBlock(main);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates paragraphs containing a single link as buttons.
 * @param {Element} element container element
 */
function decorateButtons(element) {
  element.querySelectorAll('a').forEach((a) => {
    a.title = a.title || a.textContent;
    if (a.href !== a.textContent) {
      const up = a.parentElement;
      const twoup = a.parentElement.parentElement;
      const isDisabled = a.href && a.href.includes('disabled');

      if (!a.querySelector('img')) {
        if (up.childNodes.length === 1 && (up.tagName === 'P' || up.tagName === 'DIV')) {
          a.className = 'button'; // default
          up.classList.add('button-container');
        }
        if (
          up.childNodes.length === 1
          && up.tagName === 'STRONG'
          && twoup.childNodes.length === 1
          && twoup.tagName === 'P'
        ) {
          a.className = 'button primary';
          twoup.classList.add('button-container');
        }
        if (
          up.childNodes.length === 1
          && up.tagName === 'EM'
          && twoup.childNodes.length === 1
          && twoup.tagName === 'P'
        ) {
          a.className = 'button secondary';
          twoup.classList.add('button-container');
        }

        // Handle disabled buttons
        if (isDisabled) {
          a.classList.add('disabled');
          a.removeAttribute('href');
          a.style.cursor = 'not-allowed';
          a.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            return false;
          });

          // Add locked icon next to the button
          const lockIcon = document.createElement('span');
          lockIcon.className = 'icon icon-locked button-lock';
          a.parentElement.classList.add('button-container-disabled');
          a.parentElement.appendChild(lockIcon);
        }
      }
    }
  });
}

/**
 * Applies section metadata as section classes and data attributes.
 * @param {Element} main The main element
 */
function decorateSectionMetadata(main) {
  main.querySelectorAll(':scope > div.section').forEach((section) => {
    const sectionMeta = section.querySelector('div.section-metadata');
    if (!sectionMeta) return;

    const meta = readBlockConfig(sectionMeta);
    Object.keys(meta).forEach((key) => {
      if (key === 'style') {
        meta.style
          .split(',')
          .filter((style) => style)
          .map((style) => toClassName(style.trim()))
          .forEach((style) => section.classList.add(style));
      } else {
        section.dataset[toCamelCase(key)] = meta[key];
      }
    });
    sectionMeta.parentNode.remove();
  });
}

function addVideo(main) {
  if (main.querySelector('div.section.blue-header.video')) {
    const videoSection = main.querySelector('div.section.blue-header.video');
    const video = document.createElement('video');
    video.id = 'hero-video';
    video.setAttribute('autoplay', '');
    video.setAttribute('muted', '');
    video.muted = true;
    video.setAttribute('loop', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('src', '/styles/Summit2026_Homepage_1_Desktop_1.mp4');
    video.setAttribute('type', 'video/mp4');
    videoSection.appendChild(video);
  }
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
export function decorateMain(main) {
  if (main.querySelector(':scope > .section[data-section-status]')) return;
  // hopefully forward compatible button decoration
  decorateButtons(main);
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateSectionMetadata(main);
  decorateBlocks(main);
  addVideo(main);
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  document.documentElement.lang = 'en';
  if (doc.querySelector('main .metadata')) {
    const { default: preparePageMetadata } = await import('./page-metadata.js');
    preparePageMetadata(doc);
  }
  decorateTemplateAndTheme();
  const main = doc.querySelector('main');
  if (main) {
    const rockstarPage = /^\/en\/(?:submission-(?:guide|2026)|masterclass(?:\/.*)?)\/?$/.test(window.location.pathname);
    if (doc.body.classList.contains('home') || rockstarPage) {
      const { prepareRockstarFanzine, prepareRockstarPage } = await import('./rockstar.js');
      doc.body.classList.add('rockstar-site', 'rockstar-grunge');
      const styles = ['rockstar'];
      if (doc.body.classList.contains('home')) {
        prepareRockstarFanzine(main);
      } else {
        doc.body.classList.add('rockstar-inner');
        prepareRockstarPage(main);
        styles.push('rockstar-pages');
      }
      styles.push('rockstar-grunge');
      await Promise.all(styles.map((style) => loadCSS(`${window.hlx.codeBasePath}/styles/${style}.css`)));
    }
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  const main = doc.querySelector('main');
  await loadSections(main);
  if (doc.body.classList.contains('rockstar-home')) {
    const { finishRockstarHome } = await import('./rockstar.js');
    finishRockstarHome(main);
  }

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadHeader(doc.querySelector('body > header'));
  loadFooter(doc.querySelector('body > footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();

  const loadQuickEdit = async (...args) => {
    // eslint-disable-next-line import-x/no-cycle
    const { default: initQuickEdit } = await import('../tools/quick-edit/quick-edit.js');
    initQuickEdit(...args);
  };

  const addSidekickListeners = (sk) => {
    sk.addEventListener('custom:quick-edit', loadQuickEdit);
  };

  const sk = document.querySelector('aem-sidekick');
  if (sk) {
    addSidekickListeners(sk);
  } else {
    // wait for sidekick to be loaded
    document.addEventListener('sidekick-ready', () => {
    // sidekick now loaded
      addSidekickListeners(document.querySelector('aem-sidekick'));
    }, { once: true });
  }
}

(() => {
  const hasQE = new URL(window.location.href).searchParams.has('quick-edit');
  if (hasQE) import('../tools/quick-edit/quick-edit.js').then((mod) => mod.default());
})();

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  import('./consent-check.js');
  // load anything that can be postponed to the latest here
}

export async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();

(async function loadDa() {
  if (!new URL(window.location.href).searchParams.get('dapreview')) return;
  // eslint-disable-next-line import-x/no-unresolved
  import('https://da.live/scripts/dapreview.js').then(({ default: daPreview }) => daPreview(loadPage));
}());
