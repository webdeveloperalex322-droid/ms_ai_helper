import React, { useEffect, useMemo, useState } from 'react'
import { flat } from 'adminjs'

// jsonb column (payload, availability_rules, ...): edit and show as formatted JSON.
// AdminJS flattens the value into `payload.slots.budget_max`, ... so `params.payload` itself is
// gone and a plain textarea stays empty. Here the value is gathered back with `flat.get`, and the
// form gets the whole JSON text under the column name; the `before` hook of the resource parses
// and checks it (resources/json-fields.ts).

const toText = (value: unknown): string =>
  value === undefined || value === null ? '' : JSON.stringify(value, null, 2)

const parseError = (text: string): string | null => {
  if (!text.trim()) return null
  try {
    JSON.parse(text)
    return null
  } catch (error: any) {
    return error?.message ?? 'Неверный JSON'
  }
}

const currentValue = (record: any, path: string): unknown => {
  const params = record?.params ?? {}
  const raw = params[path]
  // After a refused save the form keeps the text that was sent.
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  }
  return flat.get(params, path)
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 8,
  fontSize: 12,
  lineHeight: '16px',
  color: '#454655',
}

const JsonField = ({ property, record, onChange, where }: any) => {
  const path: string = property.path
  const initial = useMemo(() => {
    const value = currentValue(record, path)
    return typeof value === 'string' ? value : toText(value)
    // Only the record that was opened: later params come from this field itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.id])
  const [text, setText] = useState(initial)

  const isEdit = where === 'edit' && typeof onChange === 'function'

  // Hand the form the text right away: otherwise it sends the flat keys with every number as
  // a string, and the hook leaves the column alone.
  useEffect(() => {
    if (isEdit) onChange(path, initial)
    setText(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial])

  const label = property.label ?? path

  if (!isEdit) {
    return (
      <div style={{ marginBottom: 24 }}>
        <span style={labelStyle}>{label}</span>
        {text ? (
          <pre
            style={{
              margin: 0,
              padding: 12,
              background: '#f6f7fb',
              border: '1px solid #e3e4ef',
              borderRadius: 4,
              fontSize: 12,
              lineHeight: '18px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {text}
          </pre>
        ) : (
          <span style={{ color: '#999' }}>—</span>
        )}
      </div>
    )
  }

  const localError = parseError(text)
  const serverError = record?.errors?.[path]?.message
  const error = localError ? `Неверный JSON: ${localError}` : serverError
  const rows = Math.min(Math.max(text.split('\n').length + 1, 4), 40)

  return (
    <div style={{ marginBottom: 24 }}>
      <label htmlFor={path} style={labelStyle}>
        {label}
      </label>
      <textarea
        id={path}
        name={path}
        value={text}
        rows={rows}
        spellCheck={false}
        disabled={property.isDisabled}
        onChange={(event) => {
          setText(event.target.value)
          onChange(path, event.target.value)
        }}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: 12,
          fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
          fontSize: 12,
          lineHeight: '18px',
          border: `1px solid ${error ? '#c20012' : '#c0c0ca'}`,
          borderRadius: 4,
          resize: 'vertical',
        }}
      />
      {error ? (
        <div style={{ marginTop: 4, fontSize: 12, color: '#c20012' }}>{error}</div>
      ) : null}
    </div>
  )
}

export default JsonField
