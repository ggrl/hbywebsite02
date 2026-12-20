// Small enhancements. The page works without this file.

// Close the mobile menu after choosing a section.
const menu = document.getElementById('menu');
if (menu) {
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a') && menu.matches(':popover-open')) menu.hidePopover();
  });
}

// Lightbox for the gallery. Without JavaScript the links open the large image.
const dialog = document.querySelector('.lightbox');
const links = [...document.querySelectorAll('.gallery-link')];
if (dialog && links.length) {
  const img = dialog.querySelector('.lightbox-img');
  const caption = dialog.querySelector('.lightbox-caption');
  let index = 0;
  let opener = null;

  const show = (i) => {
    index = (i + links.length) % links.length;
    const link = links[index];
    img.srcset = link.dataset.srcset;
    img.sizes = '100vw';
    img.src = link.href;
    img.alt = link.dataset.alt;
    caption.textContent = `${link.dataset.alt ? link.dataset.alt + ' · ' : ''}Bild ${index + 1} von ${links.length}`;
  };

  links.forEach((link, i) =>
    link.addEventListener('click', (event) => {
      event.preventDefault();
      opener = link;
      show(i);
      dialog.showModal();
    }),
  );
  dialog.querySelector('.lightbox-prev').addEventListener('click', () => show(index - 1));
  dialog.querySelector('.lightbox-next').addEventListener('click', () => show(index + 1));
  dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  // A click on the dark area around the image closes the view.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    img.removeAttribute('src');
    img.removeAttribute('srcset');
    opener?.focus();
  });

  // Swipe left or right on touch screens.
  let startX = null;
  dialog.addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true });
  dialog.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    startX = null;
  });
}
