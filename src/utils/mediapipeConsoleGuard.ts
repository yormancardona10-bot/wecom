const TFLITE_STDERR_PATTERNS = [
  /Created TensorFlow Lite XNNPACK delegate for CPU/i,
  /^INFO:\s+Created TensorFlow Lite/i,
  /^W\d{4}\s+\d{2}:\d{2}:\d{2}.*gl_context/i,
];

let isInstalled = false;

export function isHarmlessMediaPipeInfoMessage(args: unknown[]): boolean {
  const joined = args
    .map((arg) => (typeof arg === 'string' ? arg : String(arg)))
    .join(' ');
  return TFLITE_STDERR_PATTERNS.some((pattern) => pattern.test(joined));
}

export function installMediaPipeConsoleGuard(): void {
  if (isInstalled || typeof console === 'undefined') return;
  isInstalled = true;

  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (isHarmlessMediaPipeInfoMessage(args)) {
      console.info(...args);
      return;
    }
    originalError(...args);
  };
}
