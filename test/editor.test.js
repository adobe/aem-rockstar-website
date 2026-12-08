/* global describe, it, afterEach */
import { expect } from '@esm-bundle/chai';

let frame;

async function fixture(earlyReload = false) {
  frame = document.createElement('iframe');
  frame.srcdoc = `<!doctype html><html><head>
    <meta name="theme" content="home">
    <link rel="stylesheet" href="/styles/styles.css">
    <script>
      const originalFetch = window.fetch;
      window.fetch = (url, options) => {
        if (url === '/nav.plain.html') {
          return Promise.resolve(new Response('<div><p><a href="/en/">Home</a></p></div><div><ul><li>Menu</li></ul></div><div></div>'));
        }
        if (url === '/footer.plain.html') return Promise.resolve(new Response('<div>Footer</div>'));
        return originalFetch(url, options);
      };
    </script>
  </head><body><header></header><main>
    <div><h1>AEM Rockstar</h1></div>
    <div><h2>Recap</h2><div class="cards" data-block-index="16"><div><div>
      <p><a href="/sessions/recording">Recording</a></p><p>Recording description.</p>
    </div></div></div></div>
  </main><footer></footer>
    <script type="module">
      try {
        window.pageAPI = await import('/scripts/scripts.js');
        if (${earlyReload}) {
          document.querySelector('main').innerHTML = '<div><h1>Early Canvas update</h1></div><div><h2>Recap</h2><div class="cards"><div><div><p><a href="/sessions/early">Recording</a></p></div></div></div></div>';
          await window.pageAPI.reloadEditable(document.querySelector('main'));
        }
        await new Promise((resolve) => {
          const ready = () => {
            if (!document.querySelector('.rockstar-fanzine[data-block-status="loaded"]')
              || !document.querySelector('header .header[data-block-status="loaded"]')
              || !document.querySelector('footer .footer[data-block-status="loaded"]')) return;
            observer.disconnect();
            resolve();
          };
          const observer = new MutationObserver(ready);
          observer.observe(document.body, { childList: true, subtree: true, attributes: true });
          ready();
        });
        parent.postMessage({ type: 'editor-ready' }, parent.location.origin);
      } catch (error) {
        parent.postMessage({ type: 'editor-ready', error: error.message }, parent.location.origin);
      }
    </script>
  </body></html>`;
  await new Promise((resolve, reject) => {
    const ready = (event) => {
      if (event.source !== frame.contentWindow || event.data?.type !== 'editor-ready') return;
      window.removeEventListener('message', ready);
      if (event.data.error) reject(new Error(event.data.error));
      else resolve();
    };
    window.addEventListener('message', ready);
    document.body.append(frame);
  });
  return frame.contentDocument;
}

function expectNoFakeBlocks(doc) {
  expect(doc.querySelector('main .metadata, main [data-block-name$="-wrapper"]')).to.equal(null);
  const requests = frame.contentWindow.performance.getEntriesByType('resource')
    .map(({ name }) => new URL(name).pathname);
  expect(requests.filter((name) => /\/blocks\/(?:metadata|[^/]*-wrapper)\//.test(name)))
    .to.deep.equal([]);
}

afterEach(() => frame?.remove());

describe('Canvas reloadEditable hook', () => {
  it('lets an early Canvas update supersede initial async page preparation', async () => {
    const doc = await fixture(true);
    expect(doc.querySelectorAll('.rockstar-fanzine')).to.have.lengthOf(1);
    expect(doc.querySelector('.rockstar-fanzine h1').textContent).to.include('Early Canvas update');
    expect(doc.body.classList.contains('appear')).to.equal(true);
    expectNoFakeBlocks(doc);
  });

  it('rebuilds the homepage from fresh Canvas markup without reloading the header or footer', async () => {
    const doc = await fixture();
    const main = doc.querySelector('main');
    const nav = doc.querySelector('header nav');
    const footer = doc.querySelector('.footer-inner');
    main.innerHTML = `<div><div class="metadata">
      <div><div>Theme</div><div>home</div></div>
      <div><div>Title</div><div>Edited home</div></div>
    </div></div><div><h1 data-prose-index="42">Edited AEM Rockstar</h1></div>
    <div><h2>Recap</h2><div class="cards" data-block-index="16"><div><div>
      <p><a href="/sessions/updated">Updated recording</a></p><p>Updated description.</p>
    </div></div></div></div>`;
    const heading = main.querySelector('h1');
    await frame.contentWindow.pageAPI.reloadEditable(main);
    expect(main.querySelectorAll('.rockstar-fanzine[data-block-status="loaded"]')).to.have.lengthOf(1);
    expect(main.querySelector('.rockstar-fanzine h1')).to.equal(heading);
    expect(heading.textContent).to.include('Edited AEM Rockstar');
    expect(heading.dataset.proseIndex).to.equal('42');
    expect(main.querySelector('.rockstar-fanzine a').pathname).to.equal('/sessions/updated');
    expect(doc.title).to.equal('Edited home');
    expect(doc.querySelector('header nav')).to.equal(nav);
    expect(doc.querySelector('.footer-inner')).to.equal(footer);
    expectNoFakeBlocks(doc);
  });

  it('prepares a detached homepage heading using the live page replay context', async () => {
    const doc = await fixture();
    const liveHero = doc.querySelector('.rockstar-fanzine');
    const main = doc.createElement('main');
    main.innerHTML = '<div><h1 data-prose-index="42">Updated headline</h1></div>';
    const heading = main.querySelector('h1');
    await frame.contentWindow.pageAPI.reloadEditable(main);
    expect(main.querySelector('.rockstar-fanzine h1')).to.equal(heading);
    expect(heading.textContent).to.include('Updated headline');
    expect(main.querySelector('.rockstar-fanzine a').pathname).to.equal('/sessions/recording');
    expect(main.querySelector('.fanzine-story h2').textContent).to.include('Missed the show?');
    expect(doc.querySelector('.rockstar-fanzine')).to.equal(liveHero);
    expectNoFakeBlocks(doc);
  });

  it('decorates a detached authored block without touching the rest of the live page', async () => {
    const doc = await fixture();
    const liveHero = doc.querySelector('.rockstar-fanzine');
    const main = doc.createElement('main');
    main.innerHTML = `<div><div class="cards" data-block-index="16"><div><div>
      <p><a href="/sessions/updated">Updated recording</a></p><p>Updated description.</p>
    </div></div></div></div>`;
    const block = main.querySelector('.cards');
    await frame.contentWindow.pageAPI.reloadEditable(main);
    expect(main.querySelector('.cards')).to.equal(block);
    expect(block.dataset.blockIndex).to.equal('16');
    expect(block.dataset.blockStatus).to.equal('loaded');
    expect(block.querySelector('li').textContent).to.include('Updated description.');
    expect(doc.querySelector('.rockstar-fanzine')).to.equal(liveHero);
    expectNoFakeBlocks(doc);
  });

  it('styles ID-less Focus Areas from section metadata during page and scoped Canvas reloads', async () => {
    const doc = await fixture();
    const source = `<div>
      <h2 data-prose-index="42">Focus Areas for <strong>2027</strong> submissions:</h2>
      <ul data-prose-index="43"><li>Extensions/UI Extensibility</li><li>OpenAPI integrations</li></ul>
      <div class="section-metadata"><div><div><p>Style</p></div><div><p>hot-topics</p></div></div></div>
    </div>`;
    const main = doc.querySelector('main');
    main.innerHTML = `<div><div class="rockstar-fanzine"><div>
      <div><h1>AEM Rockstar 11</h1></div><div><h2>Authored story</h2></div>
    </div></div></div>${source}`;
    const heading = main.querySelector('[data-prose-index="42"]');
    const list = main.querySelector('ul');
    const titleHTML = heading.innerHTML;
    await frame.contentWindow.pageAPI.reloadEditable(main);
    expect(main.querySelector('.gig-topics h2')).to.equal(heading);
    expect(main.querySelector('.gig-topics ul')).to.equal(list);
    expect(heading.innerHTML).to.equal(titleHTML);
    expect(main.querySelector('.hot-topics')).to.equal(null);
    const scoped = doc.createElement('main');
    scoped.innerHTML = source;
    const editedHeading = scoped.querySelector('h2');
    const editedList = scoped.querySelector('ul');
    await frame.contentWindow.pageAPI.reloadEditable(scoped);
    expect(scoped.querySelector('.gig-topics h2')).to.equal(editedHeading);
    expect(scoped.querySelector('.gig-topics ul')).to.equal(editedList);
    expect(editedHeading.innerHTML).to.equal(titleHTML);
    expect(editedHeading.dataset.proseIndex).to.equal('42');
    expect(editedList.dataset.proseIndex).to.equal('43');
    expect(scoped.querySelector('.rockstar-fanzine, .hot-topics')).to.equal(null);
    expect(main.querySelector('.gig-topics h2')).to.equal(heading);
    expectNoFakeBlocks(doc);
  });

  it('preserves authored fanzine content and editor indices through page, block and inline refreshes', async () => {
    const doc = await fixture();
    const source = await fetch('/content/docs/library/blocks/rockstar-fanzine.html').then((response) => response.text());
    const content = new DOMParser().parseFromString(source, 'text/html');
    const sourceBlock = content.querySelector('.rockstar-fanzine');
    sourceBlock.dataset.blockIndex = '0';
    const title = sourceBlock.querySelector('h1');
    const heading = sourceBlock.querySelector('h2');
    title.dataset.proseIndex = '0';
    heading.dataset.proseIndex = '2';
    const image = sourceBlock.querySelector('img');
    image.dataset.imageIndex = '0';
    image.dataset.imageVersion = '1';
    const main = doc.querySelector('main');
    main.innerHTML = `<div>${sourceBlock.outerHTML}</div>
      <div><h2>Recap</h2><div class="cards"><div><div>
        <p><a href="/sessions/recording">Recording</a></p>
      </div></div></div></div>`;
    await frame.contentWindow.pageAPI.reloadEditable(main);
    expect(main.querySelectorAll('.rockstar-fanzine')).to.have.lengthOf(1);
    expect(main.querySelector('.fanzine-story h2').textContent).to.equal(heading.textContent);
    expect(main.querySelector('.fanzine-story a').getAttribute('href'))
      .to.equal(sourceBlock.querySelector('a').getAttribute('href'));
    expect(main.querySelector('#the-show')).not.to.equal(null);
    const scoped = doc.createElement('main');
    heading.textContent = 'Missed the show? Hit play.';
    scoped.innerHTML = `<div>${sourceBlock.outerHTML}</div>`;
    const block = scoped.querySelector('.rockstar-fanzine');
    const editedHeading = block.querySelector('h2');
    await frame.contentWindow.pageAPI.reloadEditable(scoped);
    expect(scoped.querySelector('.rockstar-fanzine')).to.equal(block);
    expect(block.dataset.blockIndex).to.equal('0');
    expect(block.dataset.blockStatus).to.equal('loaded');
    expect(block.querySelector('.fanzine-story h2')).to.equal(editedHeading);
    expect(editedHeading.innerHTML).to.equal(heading.innerHTML);
    expect(block.querySelector('img').dataset.imageIndex).to.equal('0');
    expect(block.querySelector('img').dataset.imageVersion).to.equal('1');
    main.querySelector('.rockstar-fanzine').replaceWith(block);
    const inline = doc.createElement('main');
    inline.innerHTML = `<div>${title.outerHTML}</div>`;
    const editedTitle = inline.querySelector('h1');
    await frame.contentWindow.pageAPI.reloadEditable(inline);
    expect(inline.querySelector('h1')).to.equal(editedTitle);
    expect(editedTitle.innerHTML).to.equal(title.innerHTML);
    expect(editedTitle.dataset.proseIndex).to.equal('0');
    expect(inline.querySelector('.rockstar-fanzine')).to.equal(null);
    expectNoFakeBlocks(doc);
  });
});
