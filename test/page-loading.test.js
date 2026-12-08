/* global describe, it, afterEach */
import { expect } from '@esm-bundle/chai';

let frame;

async function fixture() {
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
    <div><h1 data-prose-index="12">AEM Rockstar</h1></div>
    <div><h2>Recap</h2><div class="cards"><div><div>
      <p><a href="/sessions/recording">Watch the recording</a></p><p>Recording description.</p>
    </div></div></div></div>
  </main><footer></footer>
    <script type="module">
      try {
        window.pageAPI = await import('/scripts/scripts.js');
        await window.pageAPI.loadPage();
        parent.postMessage({ type: 'page-loading-ready' }, parent.location.origin);
      } catch (error) {
        parent.postMessage({ type: 'page-loading-ready', error: error.message }, parent.location.origin);
      }
    </script>
  </body></html>`;
  await new Promise((resolve, reject) => {
    const ready = (event) => {
      if (event.source !== frame.contentWindow || event.data?.type !== 'page-loading-ready') return;
      window.removeEventListener('message', ready);
      if (event.data.error) reject(new Error(event.data.error));
      else resolve();
    };
    window.addEventListener('message', ready);
    document.body.append(frame);
  });
  return frame.contentDocument;
}

function expectRealBlocks(doc) {
  const main = doc.querySelector('main');
  expect(main.querySelectorAll('.rockstar-fanzine')).to.have.lengthOf(1);
  expect(main.querySelectorAll('.cards')).to.have.lengthOf(1);
  expect(main.querySelector('[data-block-name$="-wrapper"]')).to.equal(null);
  const requests = frame.contentWindow.performance.getEntriesByType('resource')
    .map(({ name }) => new URL(name).pathname);
  expect(requests.filter((name) => /\/blocks\/[^/]*-wrapper\//.test(name)))
    .to.deep.equal([]);
}

afterEach(() => frame?.remove());

describe('Canvas page loading', () => {
  it('does not re-wrap content when page loading overlaps or runs again on decorated DOM', async () => {
    const doc = await fixture();
    const main = doc.querySelector('main');
    const heading = main.querySelector('h1');
    const content = main.innerHTML;
    const { loadPage } = frame.contentWindow.pageAPI;
    await Promise.all([loadPage(), loadPage()]);
    expectRealBlocks(doc);
    expect(main.innerHTML).to.equal(content);
    expect(main.querySelector('h1')).to.equal(heading);
  });

  it('still prepares fresh Canvas content once when two reload callbacks overlap', async () => {
    const doc = await fixture();
    const main = doc.querySelector('main');
    main.innerHTML = `<div><div class="metadata">
      <div><div>Theme</div><div>home</div></div>
    </div></div><div><h1 data-prose-index="42">AEM Rockstar</h1></div>
    <div><h2>Recap</h2><div class="cards"><div><div>
      <p><a href="/sessions/updated">Updated recording</a></p><p>Updated description.</p>
    </div></div></div></div>`;
    const heading = main.querySelector('h1');
    const { loadPage } = frame.contentWindow.pageAPI;
    await Promise.all([loadPage(), loadPage()]);
    expectRealBlocks(doc);
    expect(main.querySelector('h1')).to.equal(heading);
    expect(heading.dataset.proseIndex).to.equal('42');
    expect(main.querySelector('.cards').textContent).to.include('Updated description.');
    expect(main.querySelector('.metadata')).to.equal(null);
  });
});
