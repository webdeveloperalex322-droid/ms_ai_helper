import React, { useState } from 'react'
import { ApiClient } from 'adminjs'

// «Подсказки» list: switch in the «Активна» column. Posts the wanted state to the
// hidden `toggleEnabled` record action (suggestions.resource.ts).

const api = new ApiClient()

const isOn = (v: unknown) => v === true || v === 'true'

const EnabledToggle = ({ record, resource, property }: any) => {
  const [enabled, setEnabled] = useState<boolean>(isOn(record?.params?.[property.path]))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggle = async (event: React.MouseEvent) => {
    // The row itself opens the record on click.
    event.stopPropagation()
    event.preventDefault()
    if (busy || !record?.id) return
    const next = !enabled
    setBusy(true)
    setError(null)
    setEnabled(next)
    try {
      const response = await api.recordAction({
        resourceId: resource.id,
        recordId: record.id,
        actionName: 'toggleEnabled',
        data: { enabled: String(next) },
      })
      const saved = response?.data?.record?.params?.[property.path]
      if (saved !== undefined) setEnabled(isOn(saved))
    } catch (err: any) {
      setEnabled(!next)
      setError(err?.response?.data?.message ?? err?.message ?? 'Не удалось сохранить')
    } finally {
      setBusy(false)
    }
  }

  const label = enabled ? 'Включена' : 'Выключена'

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={`${label}: ${record?.params?.title ?? ''}`}
        title={error ?? (enabled ? 'Выключить подсказку' : 'Включить подсказку')}
        disabled={busy}
        onClick={toggle}
        style={{
          position: 'relative',
          width: 40,
          height: 22,
          padding: 0,
          border: 'none',
          borderRadius: 11,
          background: error ? '#c20012' : enabled ? '#3040d6' : '#c4c4d4',
          cursor: busy ? 'progress' : 'pointer',
          opacity: busy ? 0.7 : 1,
          transition: 'background .15s',
          flex: '0 0 auto',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 3,
            left: enabled ? 21 : 3,
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 2px rgba(0,0,0,.25)',
            transition: 'left .15s',
            pointerEvents: 'none',
          }}
        />
      </button>
      <span style={{ fontSize: 13, color: error ? '#c20012' : '#6c6c8a' }}>
        {error ? 'Ошибка' : label}
      </span>
    </span>
  )
}

export default EnabledToggle
