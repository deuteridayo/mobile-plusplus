'use client';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

type Props = { bytes: number | null; onRespond: (accepted: boolean) => void };
export default function DownloadConsent({ bytes, onRespond }: Props) {
  return (
    <Dialog.Root
      open={bytes !== null}
      onOpenChange={(open) => {
        if (!open) onRespond(false);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="workspace-menu-backdrop" />
        <Dialog.Popup className="download-consent-panel">
          <Dialog.Title>コンパイル前のダウンロードについて</Dialog.Title>
          <Dialog.Description>
            未取得の資材を約{((bytes ?? 0) / 1048576).toFixed(1)} MiBダウンロードします。Wi-Fiまたは通信量無制限プランの利用を推奨します。キャッシュの削除・消失や、使用するヘッダーの変更により、再びダウンロードが必要になる場合があります。
          </Dialog.Description>
          <div className="download-consent-actions">
            <Button
              variant="secondary"
              className="run-button"
              onClick={() => onRespond(false)}
            >
              キャンセル
            </Button>
            <Button className="run-button" onClick={() => onRespond(true)}>
              同意
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
