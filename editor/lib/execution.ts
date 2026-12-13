export type Stage =
  | 'idle'
  | 'loading'
  | 'compiling'
  | 'linking'
  | 'ready'
  | 'running'
  | 'done'
  | 'error'
  | 'stopped';
export type BuildStep = 'loading' | 'compiling' | 'linking' | 'ready';
export type BuildInfo = {
  buildId: number;
  buildElapsed: number;
  cacheHit: boolean;
  wasmBytes: number;
};
export type RunResult = {
  exitCode: number;
  elapsed: number;
  runElapsed: number;
  wasmBytes: number;
  cacheHit?: boolean;
};
export type BuildEvent = { text: string; at: number };
export const labels: Record<Stage, string> = {
  idle: '実行待ち',
  loading: 'コンパイラを読み込み中',
  compiling: 'C++をコンパイル中',
  linking: 'WASMを生成中',
  ready: 'ビルド完了・実行できます',
  running: 'ブラウザ内で実行中',
  done: '実行完了',
  error: 'エラー',
  stopped: '停止しました',
};
