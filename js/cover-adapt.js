import { Solitude } from "./core/api.js";
import { lifecycle } from "./core/lifecycle.js";

const CONTAINER_SELECTOR = "[data-cover-adapt]";
const COVER_SELECTOR = ".post_bg, .post-cover-aside-img";
const SQUARE_TOLERANCE = 0.08;
const orientationCache = new Map();

const normalizeUrl = (value) => {
  if (!value) return "";
  try {
    return new URL(value, document.baseURI).href;
  } catch (error) {
    return value;
  }
};

export const classifyCover = (width, height) => {
  if (!width || !height) return null;
  const ratio = width / height;
  if (Math.abs(ratio - 1) <= SQUARE_TOLERANCE) return "square";
  return ratio < 1 ? "portrait" : "landscape";
};

const getDisplayRatio = (orientation, ratio) => {
  if (orientation === "portrait") return Math.min(Math.max(ratio, 0.55), 0.85);
  if (orientation === "square") return 1;
  return Math.min(Math.max(ratio, 1), 2.4);
};

const getCoverImage = (container) =>
  container.querySelector(COVER_SELECTOR) || container.querySelector("img");

const getImageSources = (image) =>
  [image.currentSrc || image.src, image.dataset?.lazySrc]
    .map(normalizeUrl)
    .filter(Boolean);

const isPlaceholder = (image) => {
  const placeholder = Solitude.config?.lazyload?.placeholder;
  if (!placeholder) return false;
  return normalizeUrl(image.currentSrc || image.src) === normalizeUrl(placeholder);
};

const applyOrientation = (container, orientation, ratio) => {
  container.dataset.coverOrientation = orientation;
  container.style.setProperty(
    "--cover-ratio",
    getDisplayRatio(orientation, ratio).toFixed(4)
  );
};

const updateContainer = (container, image = getCoverImage(container)) => {
  if (!container || !image) return;
  if (!image.naturalWidth || !image.naturalHeight || isPlaceholder(image)) return;

  const orientation = classifyCover(image.naturalWidth, image.naturalHeight);
  if (!orientation) return;

  const ratio = image.naturalWidth / image.naturalHeight;
  applyOrientation(container, orientation, ratio);

  getImageSources(image).forEach((source) => {
    orientationCache.set(source, { orientation, ratio });
  });
};

const applyCachedOrientation = (container, image) => {
  const cached = getImageSources(image)
    .map((source) => orientationCache.get(source))
    .find(Boolean);
  if (!cached) return false;
  applyOrientation(container, cached.orientation, cached.ratio);
  return true;
};

export const initCoverAdapt = () => {
  const containers = document.querySelectorAll(CONTAINER_SELECTOR);
  if (!containers.length) return;

  containers.forEach((container) => {
    const image = getCoverImage(container);
    if (!image) return;

    applyCachedOrientation(container, image);
    if (image.complete) updateContainer(container, image);
  });

  lifecycle.listen(
    document,
    "load",
    (event) => {
      const image = event.target;
      if (image?.tagName !== "IMG") return;
      const container = image.closest?.(CONTAINER_SELECTOR);
      if (container) updateContainer(container, image);
    },
    true
  );
};
