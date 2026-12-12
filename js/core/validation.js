export function newListId() {
    const words = crypto.getRandomValues(new Uint32Array(4));
    return 'list-' + Array.from(words, word => word.toString(16).padStart(8, '0')).join('');
}

export function steamId(value) {
    const id = String(value);
    return /^\d{1,10}$/.test(id) ? String(Number(id)) : id;
}

export function allocateId(value, seen, prefix) {
    const raw = String(value ?? '').trim();
    const base = /^[A-Za-z0-9_-]{1,100}$/.test(raw) ? raw : prefix;
    let id = base;
    let suffix = 1;
    while (seen.has(id)) {
        const tail = `_dup_${suffix++}`;
        id = base.slice(0, 100 - tail.length) + tail;
    }
    seen.add(id);
    return id;
}

export function tierTextColor(color) {
    let hex = color.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const rgb = hex.match(/../g).map(c => parseInt(c, 16) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    return luminance > 0.179 ? '#05060b' : '#ffffff';
}

export function sanitizeImageUrl(value) {
    const image = value ? String(value).trim() : '';
    if (!image) return '';
    const safeDataImage = /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(image) && image.length <= 2000000;
    const safeWebImage = /^(https?:\/\/|\/)/i.test(image) && image.length <= 2048;
    return safeDataImage || safeWebImage ? image : '';
}
