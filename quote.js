import {findProduct,sizes} from './catalog.js';
class BodyError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
export function priceQuote(body) {
    if (!body || typeof body !== 'object' || !('lines' in body) ||
        !Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 15) {
        throw new BodyError(400, 'Send between 1 and 15 bag lines.');
    }
    let subtotal = 0;
    const seen = new Set();
    for (const line of body.lines) {
        if (!line || !sizes.includes(line.size) ||
            !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 10) {
            throw new BodyError(400, 'Each line needs a valid size and quantity from 1 to 10.');
        }
        const product = findProduct(line.id);
        if (!product)
            throw new BodyError(400, 'Unknown product.');
        const key = product.id + ':' + line.size;
        if (seen.has(key))
            throw new BodyError(400, 'Merge duplicate product and size combinations.');
        seen.add(key);
        subtotal += product.price * line.quantity;
    }
    const shipping = subtotal >= 15000 ? 0 : 850;
    return { currency: 'USD', subtotal, shipping, total: subtotal + shipping };
}
