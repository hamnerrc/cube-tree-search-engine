/**
 * The Help dialog behind a page's Help button; its words are in captions.js.
 */
'use strict';

function installInfoDialog() {
    const button = document.getElementById('info-btn');
    if (!button || typeof document.createElement('dialog').showModal !== 'function') {
        if (button) button.hidden = true;
        return;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'info-dialog popup';
    dialog.setAttribute('aria-label', 'about');
    const keys = typeof INFO_SECTION_KEYS !== 'undefined' ? INFO_SECTION_KEYS : [];
    dialog.innerHTML = `<div class="popup-head"><h2>Help</h2><button type="button" class="close-x close-btn" aria-label="close">&times;</button></div><div class="info-body"></div>`;
    const body = dialog.querySelector('.info-body');
    for (const k of keys) {
        const h = document.createElement('h3');
        h.textContent = caption(`info.${k}.title`);
        const p = document.createElement('p');
        p.textContent = caption(`info.${k}.text`);
        p.dataset.caption = `info.${k}.text`;
        body.append(h, p);
    }
    document.body.appendChild(dialog);
    button.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('.close-btn').addEventListener('click', () => dialog.close());
    // A click on the backdrop (outside the dialog box) closes it.
    dialog.addEventListener('click', (e) => {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installInfoDialog); else installInfoDialog();
