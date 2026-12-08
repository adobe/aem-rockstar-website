/* global describe, it */
import { expect } from '@esm-bundle/chai';
import preparePageMetadata from '../scripts/page-metadata.js';
import { getMetadata } from '../scripts/aem.js';

function fixture(head, main) {
  return new DOMParser().parseFromString(`<head>${head}</head><body><main>${main}</main></body>`, 'text/html');
}

describe('Canvas page metadata', () => {
  it('promotes authored metadata to the head and removes the metadata-only section', () => {
    const doc = fixture('<meta name="theme" content="old"><title>Old title</title>', `
      <div><div class="metadata">
        <div><div>Title</div><div>Home | AEM Rockstar</div></div>
        <div><div>Theme</div><div><p>home</p></div></div>
        <div><div>og:url</div><div>https://rockstar.adobeevents.com/en/</div></div>
      </div></div>
      <div><h1 data-prose-index="12">AEM Rockstar</h1></div>`);
    doc.body.classList.add('old');
    const heading = doc.querySelector('h1');
    preparePageMetadata(doc);
    preparePageMetadata(doc);
    expect(getMetadata('theme', doc)).to.equal('home');
    expect(getMetadata('og:url', doc)).to.equal('https://rockstar.adobeevents.com/en/');
    expect(doc.title).to.equal('Home | AEM Rockstar');
    expect(doc.head.querySelectorAll('meta[name="theme"]')).to.have.lengthOf(1);
    expect(doc.body.classList.contains('old')).to.equal(false);
    expect(doc.querySelector('main').children).to.have.lengthOf(1);
    expect(doc.querySelector('h1')).to.equal(heading);
    expect(doc.querySelector('.metadata')).to.equal(null);
  });

  it('keeps content alongside metadata and ignores incomplete rows', () => {
    const doc = fixture('<meta name="description" content="Published description">', `
      <div><h1>Author headline</h1><div class="metadata">
        <div><div>Theme</div><div>home</div></div>
        <div><div></div><div>Ignore this</div></div>
        <div><div>Missing value</div></div>
      </div></div>`);
    preparePageMetadata(doc);
    expect(doc.querySelector('main h1').textContent).to.equal('Author headline');
    expect(getMetadata('description', doc)).to.equal('Published description');
    expect(doc.querySelectorAll('meta')).to.have.lengthOf(2);
    expect(doc.querySelector('.metadata')).to.equal(null);
  });
});
