/* global describe, it, afterEach */
import { expect } from '@esm-bundle/chai';
import { setViewport } from '@web/test-runner-commands';
import decorate from '../../blocks/header/header.js';

const originalFetch = window.fetch;
const originalClasses = document.body.className;
let header;

async function fixture(links = '') {
  window.fetch = async (url) => {
    expect(url).to.equal('/nav.plain.html');
    return {
      ok: true,
      text: async () => `
        <div><p><a href="/en/">Home</a></p></div>
        <div><ul>${links || `
          <li><p>Summit 2027</p><ul>
            <li><a href="https://summit.adobe.com/na/pricing/">Worldwide Register</a></li>
          </ul></li>
          <li><p>Submission</p><ul>
            <li><a href="${window.location.pathname}">AEM ROCKSTAR</a></li>
          </ul></li>
        `}</ul></div><div></div>`,
    };
  };
  header = document.createElement('header');
  document.body.append(header);
  await decorate(header);
  return header.querySelector('nav');
}

afterEach(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
  header?.remove();
  window.fetch = originalFetch;
  document.body.className = originalClasses;
  document.body.style.overflowY = '';
});

describe('Shared navigation', () => {
  [false, true].forEach((home) => {
    it(`preserves authored dropdowns and keyboard access on ${home ? 'the Rockstar homepage' : 'standard pages'}`, async () => {
      await setViewport({ width: 1200, height: 900 });
      if (home) document.body.classList.add('rockstar-site', 'rockstar-grunge', 'rockstar-home');
      const nav = await fixture();
      const sections = [...nav.querySelectorAll('.nav-sections > ul > li')];
      expect(sections.map((section) => section.querySelector('p').textContent))
        .to.deep.equal(['Summit 2027', 'Submission']);
      expect(sections.every((section) => section.getAttribute('aria-expanded') === 'false'))
        .to.equal(true);
      const registration = nav.querySelector('a[href="https://summit.adobe.com/na/pricing/"]');
      expect(registration.textContent).to.equal('Worldwide Register');
      expect(registration.target).to.equal('_blank');
      expect(nav.querySelector('.nav-sections a[aria-current="page"]').textContent)
        .to.equal('AEM ROCKSTAR');
      sections[0].focus();
      expect(document.activeElement, 'focused dropdown').to.equal(sections[0]);
      sections[0].dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
      expect(sections[0].getAttribute('aria-expanded')).to.equal('true');
      registration.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));
      expect(sections[0].getAttribute('aria-expanded')).to.equal('true');
      sections[1].click();
      expect(sections[0].getAttribute('aria-expanded')).to.equal('false');
      expect(sections[1].getAttribute('aria-expanded')).to.equal('true');
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      expect(sections[1].getAttribute('aria-expanded')).to.equal('false');
      expect(document.activeElement).to.equal(sections[1]);
    });
  });

  [375, 768].forEach((width) => {
    it(`opens authored submenus and restores scrolling when dismissed at ${width}px`, async () => {
      await setViewport({ width, height: 900 });
      const nav = await fixture();
      const button = nav.querySelector('button[aria-label="Open navigation"]');
      button.click();
      expect(nav.getAttribute('aria-expanded')).to.equal('true');
      expect(button.getAttribute('aria-label')).to.equal('Close navigation');
      expect([...nav.querySelectorAll('.nav-drop')]
        .every((section) => section.getAttribute('aria-expanded') === 'true')).to.equal(true);
      expect(document.body.style.overflowY).to.equal('hidden');
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      expect(nav.getAttribute('aria-expanded')).to.equal('false');
      expect(button.getAttribute('aria-label')).to.equal('Open navigation');
      expect(document.body.style.overflowY).to.equal('');
      expect(document.activeElement).to.equal(button);
    });
  });

  it('closes the mobile menu and restores scrolling when a homepage anchor is selected', async () => {
    await setViewport({ width: 375, height: 900 });
    const href = `${window.location.pathname}#the-show`;
    const nav = await fixture(`<li><a href="${href}"><strong>The Show</strong></a></li>`);
    const button = nav.querySelector('.nav-hamburger button');
    const link = nav.querySelector('.nav-sections a');
    link.addEventListener('click', (event) => event.preventDefault());
    button.click();
    expect(nav.getAttribute('aria-expanded')).to.equal('true');
    expect(document.body.style.overflowY).to.equal('hidden');
    link.querySelector('strong').click();
    expect(nav.getAttribute('aria-expanded')).to.equal('false');
    expect(button.getAttribute('aria-label')).to.equal('Open navigation');
    expect(document.body.style.overflowY).to.equal('');
    expect(link.getAttribute('href')).to.equal(href);
  });
});
