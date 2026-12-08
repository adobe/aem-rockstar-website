export default function decorate(block) {
  const row = block.firstElementChild;
  if (!row) return;
  const cells = [...row.children];
  const copy = cells.find((cell) => cell.querySelector('h1')) || cells[0];
  const edition = cells.find((cell) => /^\d+$/.test(cell.textContent.trim()) && !cell.querySelector('img'));
  const feature = cells.find((cell) => cell !== copy && cell.querySelector('figure, picture, img'));
  const storyCells = cells.filter((cell) => cell !== copy && cell !== feature && cell !== edition);
  let story = storyCells.find((cell) => cell.querySelector('h2'))
    || storyCells.find((cell) => cell.textContent.trim());
  const storyHeading = copy?.querySelector('h1') && copy.querySelector('h2');
  if (storyHeading) {
    story = document.createElement('div');
    let node = storyHeading;
    while (node.parentElement !== copy) node = node.parentElement;
    while (node) {
      const next = node.nextSibling;
      story.append(node);
      node = next;
    }
  }
  copy?.classList.add('fanzine-masthead');
  const title = copy?.querySelector('h1, h2, h3');
  if (edition && title) {
    const stamp = document.createElement('span');
    stamp.className = 'fanzine-edition';
    stamp.textContent = edition.textContent.trim();
    stamp.setAttribute('aria-label', `Edition ${stamp.textContent}`);
    if (title.textContent.trim() === 'AEM Rockstar') {
      const lineBreak = document.createElement('br');
      lineBreak.className = 'fanzine-title-break';
      title.replaceChildren('AEM ', lineBreak, 'Rockstar ', stamp);
    } else {
      title.append(' ', stamp);
    }
  }
  edition?.remove();
  const spread = document.createElement('div');
  spread.className = 'fanzine-spread';
  if (story) {
    story.classList.add('fanzine-story');
    spread.append(story);
  }
  if (feature) {
    let figure = feature.querySelector('figure');
    if (!figure) {
      figure = document.createElement('figure');
      const picture = feature.querySelector('picture, img');
      const caption = document.createElement('figcaption');
      figure.append(picture.closest('a') || picture);
      [...feature.childNodes].filter((node) => node.textContent.trim() || node.children?.length)
        .forEach((node) => caption.append(node));
      if (caption.childNodes.length) figure.append(caption);
    }
    feature.replaceChildren(figure);
    feature.classList.add('fanzine-feature');
    spread.append(feature);
  }
  if (copy) block.replaceChildren(copy, spread);
}
