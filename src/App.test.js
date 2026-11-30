import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

const originalCanvasContext = HTMLCanvasElement.prototype.getContext;
const originalRequestAnimationFrame = window.requestAnimationFrame;
const originalCancelAnimationFrame = window.cancelAnimationFrame;

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn()
  }));
  window.requestAnimationFrame = jest.fn(() => 1);
  window.cancelAnimationFrame = jest.fn();
});

afterAll(() => {
  HTMLCanvasElement.prototype.getContext = originalCanvasContext;
  window.requestAnimationFrame = originalRequestAnimationFrame;
  window.cancelAnimationFrame = originalCancelAnimationFrame;
});

test('guest landing and free chart form render without member credentials', () => {
  render(<App />);
  expect(screen.getByRole('heading', {name: 'Soular'})).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('link', {name: /view your free chart/i})[0]);
  expect(screen.getByRole('heading', {name: 'Your free Soular preview'})).toBeInTheDocument();
});

test('member sign-in shows an explanatory message without member credentials', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', {name: /member sign-in/i}));
  expect(screen.getByRole('status')).toHaveTextContent(
    'Member accounts are unavailable in this testing preview'
  );
  expect(screen.getByRole('button', {name: /create my account/i})).toBeDisabled();
});
