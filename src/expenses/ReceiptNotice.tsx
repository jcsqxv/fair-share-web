import { useState } from 'react'

import { Notice } from '@/components/ui/notice'
import { PhotoProblem } from './PhotoProblem'
import { useSendPhoto, useSentPhoto, type PhotoOf } from './usePhotos'

type ReceiptNoticeProps = { of: PhotoOf; onReload: () => void }

/** Tells how the receipt is doing that was chosen while saving an expense. */
export function ReceiptNotice({ of, onReload }: ReceiptNoticeProps) {
  const last = useSentPhoto(of)
  const send = useSendPhoto()
  const [refusal, setRefusal] = useState('')
  if (!last?.sent?.withExpense || last.status === 'success') return null

  const { status, error, sent } = last
  if (status !== 'error') {
    return <Notice role="status">Adding the receipt…</Notice>
  }
  const again = (photo: File) => {
    setRefusal('')
    send.mutate({ ...of, photo, withExpense: true })
  }
  return (
    <PhotoProblem
      error={error}
      retryLabel="Add the receipt again"
      onRetry={() => again(sent.photo)}
      onReload={onReload}
      onChoose={again}
      onRefuse={setRefusal}
    >
      {(reason) => (
        <>
          <b className="block">The expense is saved, but the receipt isn’t</b>
          {refusal || reason} The expense already counts.
        </>
      )}
    </PhotoProblem>
  )
}
