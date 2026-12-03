import "@testing-library/jest-dom";

// Polyfill ResizeObserver for Recharts / Radix in jsdom
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;
