/**
 * Tells when things come into view, or close to it with a margin. The root is the document and not the default one because
 * inside another website browsers only pay attention to the margin if it is given.
 */
export const sight = (run: IntersectionObserverCallback, rootMargin = '0px') => new IntersectionObserver(run, { root: document, rootMargin });
