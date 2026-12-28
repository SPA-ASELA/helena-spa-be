const sanitizeHtml = require('sanitize-html');

const ALLOWED_TAGS = [
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'hr',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'code',
  'pre',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'figure',
  'figcaption',
];

const sanitizeBlogHtml = (html, { isUserPost = true } = {}) => {
  if (!html || typeof html !== 'string') return '';

  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'loading'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['https', 'http'],
    },
    allowProtocolRelative: false,
    transformTags: {
      // Never allow extra H1s inside article body (preserves single H1 per page for SEO)
      h1: 'h2',
      a: (tagName, attribs) => {
        const nextAttribs = { ...attribs };
        if (nextAttribs.href && /^https?:\/\//i.test(nextAttribs.href)) {
          nextAttribs.target = '_blank';
        }
        if (isUserPost) {
          nextAttribs.rel = 'ugc nofollow noopener noreferrer';
        } else if (nextAttribs.target === '_blank') {
          nextAttribs.rel = 'noopener noreferrer';
        }
        return { tagName, attribs: nextAttribs };
      },
      img: (tagName, attribs) => {
        return {
          tagName,
          attribs: {
            ...attribs,
            loading: 'lazy',
            alt: attribs.alt || 'Helena Spa blog image',
          },
        };
      },
    },
    disallowedTagsMode: 'discard',
  });
};

const stripHtmlToText = (html = '') => {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
};

module.exports = {
  sanitizeBlogHtml,
  stripHtmlToText,
};
