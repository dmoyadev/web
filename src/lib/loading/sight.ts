/** The root is explicit because inside an iframe browsers ignore the margin without it. */
export const sight = (run: IntersectionObserverCallback, rootMargin = '0px') =>
	new IntersectionObserver(run, { root: document, rootMargin });
