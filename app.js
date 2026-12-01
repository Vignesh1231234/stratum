import { catalog, findProduct, sizes, money } from './catalog.js';
const get = (id) => document.getElementById(id);
const rail = get('rail');
const bag = get('bag-dialog');
const productDialog = get('product');
const searchDialog = get('search-dialog');
const query = get('query');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'stratum-bag-v1';
const categories = ['All pieces', ...new Set(catalog.map(product => product.category))];
let category = categories[0];
let cart = loadCart();
let quoteRequest;
function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        if (!Array.isArray(saved))
            return [];
        return saved.filter((line) => Boolean(line && findProduct(line.id) &&
            sizes.includes(line.size) && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 10));
    }
    catch {
        return [];
    }
}
function changeLine(id, size, delta) {
    const current = cart.find(line => line.id === id && line.size === size);
    if (current)
        current.quantity = Math.min(10, current.quantity + delta);
    else if (delta > 0)
        cart.push({ id, size, quantity: delta });
    cart = cart.filter(line => line.quantity > 0);
    try {
        localStorage.setItem(storageKey, JSON.stringify(cart));
    }
    catch { /* Session bag still works. */ }
    syncCount();
}
function syncCount() {
    const total = cart.reduce((sum, line) => sum + line.quantity, 0);
    get('bag-count').textContent = String(total);
    get('bag').setAttribute('aria-label', 'Bag, ' + total + (total === 1 ? ' item' : ' items'));
}
function makeButton(name, css = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = css;
    button.textContent = name;
    return button;
}
function garmentStyle(product) {
    return '--position:' + product.position + ';--art:url(./' + product.sheet + '.webp)';
}
function renderRail() {
    get('filters').replaceChildren(...categories.map(name => {
        const button = makeButton(name);
        button.setAttribute('aria-pressed', String(name === category));
        button.onclick = () => { category = name; renderRail(); get('filters').querySelector('[aria-pressed=true]')?.focus(); };
        return button;
    }));
    const products = catalog.filter(product => category === categories[0] || product.category === category);
    get('rail-count').textContent = products.length + (products.length === 1 ? ' GARMENT' : ' GARMENTS');
    rail.replaceChildren(...products.map(product => {
        const card = makeButton('', 'card');
        card.innerHTML = '<span class="garment" style="' + garmentStyle(product) + '"></span>' +
            '<span class="card-copy"><strong>' + product.name + '</strong><span class="price">' + money(product.price) +
            '</span><small>' + product.color + ' · ' + product.category + '</small></span>';
        card.onclick = () => showProduct(product);
        card.onpointermove = event => {
            if (event.pointerType !== 'mouse' || motion.matches)
                return;
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--rx', String((0.5 - (event.clientY - rect.top) / rect.height) * 9) + 'deg');
            card.style.setProperty('--ry', String(((event.clientX - rect.left) / rect.width - 0.5) * 11) + 'deg');
        };
        card.onpointerleave = () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); };
        return card;
    }));
    rail.scrollLeft = 0;
    requestAnimationFrame(updateRailButtons);
}
function updateRailButtons() {
    get('prev').disabled = rail.scrollLeft < 2;
    get('next').disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
}
function slide(direction) {
    const width = rail.firstElementChild?.getBoundingClientRect().width ?? 0;
    rail.scrollBy({ left: direction * (width + 18), behavior: motion.matches ? 'instant' : 'smooth' });
}
function show(dialog) {
    document.querySelector('dialog[open]')?.close();
    dialog.showModal();
}
function showProduct(product) {
    const body = productDialog.querySelector('.modal-body');
    body.className = 'modal-body product-panel';
    body.innerHTML = '<div class="product-art"><div class="garment" role="img" aria-label="' + product.name + ' in ' + product.color +
        '" style="' + garmentStyle(product) + '"></div></div><div class="product-info"><header><small>' + product.category +
        ' / ' + product.color + '</small><button class="close" data-close aria-label="Close product">×</button></header>' +
        '<h2 id="product-title">' + product.name + '</h2><p>' + product.description + '</p><p>' + product.material + '</p>' +
        '<fieldset><legend>Select size</legend><div class="sizes"></div></fieldset><button class="button primary add" disabled>Add to bag · ' +
        money(product.price) + '</button></div>';
    const art = body.querySelector('.product-art');
    art.onpointermove = event => {
        if (motion.matches || event.pointerType !== 'mouse')
            return;
        const rect = art.getBoundingClientRect();
        art.style.setProperty('--detail-x', ((0.5 - (event.clientY - rect.top) / rect.height) * 13) + 'deg');
        art.style.setProperty('--detail-y', (((event.clientX - rect.left) / rect.width - 0.5) * 17) + 'deg');
    };
    art.onpointerleave = () => { art.style.removeProperty('--detail-x'); art.style.removeProperty('--detail-y'); };
    let selected;
    const add = body.querySelector('.add');
    const choices = sizes.map(size => {
        const button = makeButton(size);
        button.setAttribute('aria-pressed', 'false');
        button.onclick = () => {
            selected = size;
            choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
            add.disabled = false;
        };
        return button;
    });
    body.querySelector('.sizes')?.replaceChildren(...choices);
    add.onclick = () => {
        if (!selected)
            return;
        changeLine(product.id, selected, 1);
        showBag();
    };
    show(productDialog);
}
function renderSearch() {
    const term = query.value.trim().toLowerCase();
    const matches = catalog.filter(product => [product.name, product.color, product.category, product.material].join(' ').toLowerCase().includes(term));
    const results = get('search-results');
    results.replaceChildren(...matches.map(product => {
        const button = makeButton(product.name + ' · ' + product.color, 'result');
        button.onclick = () => showProduct(product);
        return button;
    }));
    if (!matches.length) {
        const empty = document.createElement('p');
        empty.textContent = 'No garments match your search.';
        results.append(empty);
    }
}
function renderBag(focus) {
    quoteRequest?.abort();
    const body = bag.querySelector('.modal-body');
    body.innerHTML = '<header><h2 id="bag-title">Your bag</h2><button class="close" data-close aria-label="Close bag">×</button></header>';
    if (cart.length === 0) {
        body.insertAdjacentHTML('beforeend', '<p>Your bag is empty.</p>');
        if (focus)
            body.querySelector('[data-close]')?.focus();
        return;
    }
    for (const line of cart) {
        const product = findProduct(line.id);
        const row = document.createElement('div');
        row.className = 'bag-row';
        row.innerHTML = '<span class="garment" style="' + garmentStyle(product) + '"></span><div><strong>' +
            product.name + '</strong><br><small>Size ' + line.size + ' · ' + money(product.price) +
            '</small></div><div class="quantity"><span aria-label="Quantity">' + line.quantity + '</span></div>';
        const quantity = row.querySelector('.quantity');
        for (const delta of [-1, 1]) {
            const button = makeButton(delta < 0 ? '−' : '+');
            button.setAttribute('aria-label', (delta < 0 ? 'Decrease ' : 'Increase ') + product.name + ', size ' + line.size);
            button.disabled = delta > 0 && line.quantity >= 10;
            button.onclick = () => { changeLine(line.id, line.size, delta); renderBag({ id: line.id, size: line.size, delta }); };
            if (delta < 0)
                quantity.prepend(button);
            else
                quantity.append(button);
            if (focus?.id === line.id && focus.size === line.size && focus.delta === delta)
                requestAnimationFrame(() => button.focus());
        }
        body.append(row);
    }
    const subtotal = cart.reduce((sum, line) => sum + findProduct(line.id).price * line.quantity, 0);
    body.insertAdjacentHTML('beforeend', '<div class="bag-summary"><output><span>Subtotal</span><strong>' + money(subtotal) +
        '</strong></output><button id="quote" class="button primary">Calculate order total</button><p id="quote-message" role="status">Demo checkout. No payment is collected.</p></div>');
    get('quote').onclick = () => void requestQuote();
}
async function requestQuote() {
    const button = get('quote');
    const message = get('quote-message');
    button.disabled = true;
    message.textContent = 'Calculating…';
    quoteRequest?.abort();
    const controller = new AbortController();
    quoteRequest = controller;
    try {
        const apiOrigin = document.querySelector('meta[name="stratum-api-origin"]')?.content;
        const quoteUrl = apiOrigin ? new URL('/api/v1/quote', apiOrigin).href : './api/v1/quote';
        const response = await fetch(quoteUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lines: cart }), signal: controller.signal,
        });
        if (!response.ok)
            throw new Error('Quote unavailable');
        const quote = await response.json();
        message.textContent = 'Shipping ' + money(quote.shipping) + ' · Estimated total ' + money(quote.total) + '. No payment was taken.';
    }
    catch {
        if (!controller.signal.aborted)
            message.textContent = 'Could not calculate the total. Try again.';
    }
    finally {
        button.disabled = false;
    }
}
function showBag() { renderBag(); show(bag); }
get('search').onclick = () => { renderSearch(); show(searchDialog); query.focus(); };
get('bag').onclick = showBag;
get('prev').onclick = () => slide(-1);
get('next').onclick = () => slide(1);
rail.addEventListener('scroll', updateRailButtons, { passive: true });
addEventListener('resize', updateRailButtons);
query.addEventListener('input', renderSearch);
bag.addEventListener('close', () => quoteRequest?.abort());
document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
        const target = event.target;
        if (target === dialog || target.closest('[data-close]'))
            dialog.close();
    });
});
const hero = document.querySelector('.hero');
hero.onpointermove = event => {
    if (motion.matches || event.pointerType !== 'mouse')
        return;
    const { left, top, width, height } = hero.getBoundingClientRect();
    hero.style.setProperty('--dx', String((0.5 - (event.clientX - left) / width) * 15) + 'px');
    hero.style.setProperty('--dy', String((0.5 - (event.clientY - top) / height) * 11) + 'px');
};
hero.onpointerleave = () => { hero.style.removeProperty('--dx'); hero.style.removeProperty('--dy'); };
document.querySelectorAll('[data-product]').forEach(button => {
    button.onclick = () => {
        const product = findProduct(button.dataset.product ?? '');
        if (product)
            showProduct(product);
    };
});
renderRail();
syncCount();
