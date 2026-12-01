export const sizes = ['XS', 'S', 'M', 'L', 'XL'];
export const catalog = [
    { id: 'vector', name: 'Vector Anorak', category: 'Outerwear', color: 'Graphite', price: 14800, sheet: 'collection', position: '0%', material: 'Ripstop nylon', description: 'A lightweight shell with a high collar, a roomy cut and an angled zip pocket that stays within reach.' },
    { id: 'thermal', name: 'Thermal Hoodie', category: 'Fleece', color: 'Ember', price: 9600, sheet: 'collection', position: '50%', material: 'Heavyweight cotton fleece', description: 'A dense cotton pullover with a generous hood, dropped shoulders and a softly brushed interior.' },
    { id: 'drift', name: 'Drift Tee', category: 'Jersey', color: 'Dust violet', price: 5400, sheet: 'collection', position: '100%', material: 'Washed cotton jersey', description: 'A boxy heavyweight tee, garment washed for a softer hand and a subtle variation in tone.' },
    { id: 'relay', name: 'Relay Overshirt', category: 'Outerwear', color: 'Slate blue', price: 13200, sheet: 'collection-02', position: '0%', material: 'Technical nylon twill', description: 'A modular overshirt with two generous chest pockets and a stand collar for days that start cool and end warm.' },
    { id: 'terrain', name: 'Terrain Zip Fleece', category: 'Fleece', color: 'Fern', price: 10800, sheet: 'collection-02', position: '50%', material: 'Brushed cotton fleece', description: 'A substantial zip fleece with a high collar and soft interior, cut generously through the body for layering.' },
    { id: 'silt', name: 'Silt Pocket Tee', category: 'Jersey', color: 'Chalk', price: 5800, sheet: 'collection-02', position: '100%', material: 'Textured cotton jersey', description: 'A dense textured tee with a low chest pocket and a relaxed shoulder for an easy, structured fit.' }
];
export const findProduct = (id) => catalog.find(product => product.id === id);
export const money = (cents) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
