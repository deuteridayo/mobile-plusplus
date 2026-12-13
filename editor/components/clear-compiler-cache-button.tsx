'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

type Props = {
  busy: boolean;
  onClear: () => Promise<boolean>;
  className?: string;
};

type Phase = 'confirm' | 'clearing' | 'done' | 'failed' | null;

export default function ClearCompilerCacheButton({
  busy,
  onClear,
  className = '',
}: Props) {
  const [phase, setPhase] = useState<Phase>(null);
  // Keep the dialog open while deleting so its result can replace the question.
  function changeOpen(open: boolean) {
    if (!open && phase !== 'clearing') setPhase(null);
  }
  async function clear() {
    setPhase('clearing');
    setPhase((await onClear()) ? 'done' : 'failed');
  }
  return (
    <>
      <Button
        variant="ghost"
        className={`clear-cache-button ${className}`}
        disabled={busy}
        onClick={() => setPhase('confirm')}
      >
        <Trash2 size={15} />
        コンパイラのキャッシュを削除
      </Button>
      <Dialog.Root open={phase !== null} onOpenChange={changeOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="workspace-menu-backdrop" />
          <Dialog.Popup className="download-consent-panel">
            {phase === 'confirm' ? (
              <>
                <Dialog.Title>
                  コンパイラのキャッシュを削除しますか？
                </Dialog.Title>
                <Dialog.Description>
                  削除すると、次回のコンパイル時にコンパイラ資材の再ダウンロードが必要になります。
                  通信量が発生するため、Wi-Fi
                  または通信量無制限プランの利用を推奨します。
                </Dialog.Description>
                <div className="download-consent-actions">
                  <Button variant="secondary" onClick={() => setPhase(null)}>
                    キャンセル
                  </Button>
                  <Button
                    className="confirm-clear-cache-button"
                    onClick={clear}
                  >
                    削除する
                  </Button>
                </div>
              </>
            ) : phase === 'clearing' ? (
              <>
                <Dialog.Title>
                  コンパイラのキャッシュを削除しています…
                </Dialog.Title>
                <Dialog.Description>
                  このままお待ちください。
                </Dialog.Description>
              </>
            ) : phase === 'done' ? (
              <>
                <Dialog.Title>
                  コンパイラのキャッシュを削除しました
                </Dialog.Title>
                <Dialog.Description>
                  次回のビルドにはコンパイラ資材の再ダウンロードが必要です。
                </Dialog.Description>
                <div className="download-consent-actions">
                  <Button variant="secondary" onClick={() => setPhase(null)}>
                    OK
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Dialog.Title>
                  コンパイラのキャッシュを削除できませんでした
                </Dialog.Title>
                <Dialog.Description>
                  ブラウザの設定を確認して、もう一度お試しください。
                </Dialog.Description>
                <div className="download-consent-actions">
                  <Button variant="secondary" onClick={() => setPhase(null)}>
                    OK
                  </Button>
                </div>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
