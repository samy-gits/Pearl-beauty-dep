const sanitizeHtml = require('sanitize-html');

function cleanText(input, { maxLength = 5000 } = {}) {
  if (input === null || input === undefined) return input;
  if (typeof input !== 'string') return input;
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} })
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.slice(0, maxLength);
}

function sanitizeBody(body) {
  if (!body || typeof body !== 'object') return body;
  const result = Array.isArray(body) ? [] : {};
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string') {
      result[key] = cleanText(value);
    } else if (value && typeof value === 'object') {
      result[key] = sanitizeBody(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

module.exports = {
  cleanText,
  sanitizeBody,
};
