'use client'

import { type ReactNode, type FC, type CSSProperties } from 'react'

/* Monochrome status chips; accent blue only for live/in-progress states */
const g = { bg: '#f5f5f5', text: '#171717', dot: '#171717' }
const m = { bg: '#f5f5f5', text: '#525252', dot: '#737373' }
const a = { bg: '#e8f2f9', text: '#1470af', dot: '#1470af' }
const e = { bg: '#fef2f2', text: '#b91c1c', dot: '#b91c1c' }

const statusMap: Record<string, { bg: string; text: string; dot: string }> = {
  'Available': g, 'In Stock': g, 'Active': g, 'Confirmed': g, 'Fully Paid': g,
  'Completed': g, 'Returned': g, 'Present': g, 'Resolved': g, 'Checked Out': g, 'Ready': g,
  'Occupied': a, 'In-House': a, 'In Progress': a, 'Check-in': a, 'Working': a, 'Upcoming': a, 'On Leave': a,
  'Partially Paid': m, 'Pending': m, 'Low Stock': m, 'Cleaning': m, 'Late': m, 'Reserved': m, 'Check-out': m,
  'Overdue': e, 'Out of Stock': e, 'Cancelled': e, 'Maintenance': e, 'Absent': e, 'Damaged': e, 'Urgent': e,
}

export const StatusBadge: FC<{ status: string }> = ({ status }) => {
  const style = statusMap[status] ?? { bg: '#f0f0f0', text: '#737373', dot: '#737373' }
  return (
    <span
      style={{
        background: style.bg,
        color: style.text,
        fontSize: 12,
        fontWeight: 600,
        padding: '3px 9px 3px 7px',
        borderRadius: 999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        whiteSpace: 'nowrap',
        letterSpacing: '-0.01em',
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: style.dot, flexShrink: 0 }} />
      {status}
    </span>
  )
}

export const StatCard: FC<{
  label: string
  value: string | number
  sub?: string
  accent?: boolean
  onClick?: () => void
}> = ({ label, value, sub, accent, onClick }) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') onClick() } : undefined}
    style={{
      background: accent ? '#0a0a0a' : '#ffffff',
      border: `1px solid ${accent ? '#0a0a0a' : '#e5e5e5'}`,
      borderRadius: 12,
      padding: '18px 20px',
      cursor: onClick ? 'pointer' : 'default',
      transition: 'box-shadow 0.15s, transform 0.15s, border-color 0.15s',
      boxShadow: accent ? '0 4px 16px rgba(0,0,0,0.08)' : '0 1px 2px rgba(0,0,0,0.04)',
      minHeight: 96,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}
    onMouseEnter={(e) => {
      if (onClick) {
        e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.08)'
        e.currentTarget.style.transform = 'translateY(-1px)'
      }
    }}
    onMouseLeave={(e) => {
      if (onClick) {
        e.currentTarget.style.boxShadow = accent ? '0 4px 16px rgba(0,0,0,0.08)' : '0 1px 2px rgba(0,0,0,0.04)'
        e.currentTarget.style.transform = 'none'
      }
    }}
  >
    <p
      style={{
        color: accent ? 'rgba(255,255,255,0.65)' : '#737373',
        fontSize: 12,
        fontWeight: 600,
        margin: 0,
        letterSpacing: '0.01em',
      }}
    >
      {label}
    </p>
    <p
      style={{
        color: accent ? '#FFFFFF' : '#0a0a0a',
        fontSize: 26,
        fontWeight: 700,
        margin: '6px 0 2px',
        lineHeight: 1.1,
        letterSpacing: '-0.03em',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {value}
    </p>
    {sub && (
      <p
        style={{
          color: accent ? 'rgba(255,255,255,0.5)' : '#737373',
          fontSize: 12,
          margin: 0,
          fontWeight: 500,
        }}
      >
        {sub}
      </p>
    )}
  </div>
)

export const PageHeader: FC<{ title: string; subtitle?: string; children?: ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 24,
      flexWrap: 'wrap',
      gap: 14,
    }}
  >
    <div style={{ minWidth: 0 }}>
      <h1
        style={{
          fontFamily: 'var(--font-body)',
          fontSize: 22,
          fontWeight: 700,
          color: '#0a0a0a',
          margin: 0,
          lineHeight: 1.25,
          letterSpacing: '-0.025em',
        }}
      >
        {title}
      </h1>
      {subtitle && (
        <p style={{ color: '#737373', margin: '4px 0 0', fontSize: 13.5, fontWeight: 500 }}>
          {subtitle}
        </p>
      )}
    </div>
    {children && (
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {children}
      </div>
    )}
  </div>
)

export const Btn: FC<{
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  onClick?: () => void
  icon?: ReactNode
}> = ({ children, variant = 'primary', size = 'md', onClick, icon }) => {
  const styles: Record<string, CSSProperties> = {
    primary: {
      background: '#1470af',
      color: '#FFF',
      border: '1px solid #1470af',
    },
    secondary: {
      background: '#ffffff',
      color: '#0a0a0a',
      border: '1px solid #e5e5e5',
    },
    ghost: {
      background: 'transparent',
      color: '#737373',
      border: '1px solid transparent',
    },
    danger: {
      background: '#fef2f2',
      color: '#b91c1c',
      border: '1px solid #fef2f2',
    },
  }
  const pad = size === 'sm' ? '6px 12px' : '8px 16px'
  const fs = size === 'sm' ? 12.5 : 13.5
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...styles[variant],
        padding: pad,
        fontSize: fs,
        fontWeight: 600,
        borderRadius: 9,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontFamily: 'Figtree, system-ui, sans-serif',
        transition: 'background 0.12s, border-color 0.12s, color 0.12s, box-shadow 0.12s',
        whiteSpace: 'nowrap',
        letterSpacing: '-0.01em',
        boxShadow: variant === 'primary' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
      }}
      onMouseEnter={(e) => {
        if (variant === 'primary') e.currentTarget.style.background = '#0f5a8c'
        if (variant === 'secondary') e.currentTarget.style.borderColor = '#1470af'
        if (variant === 'ghost') e.currentTarget.style.background = '#f0f0f0'
      }}
      onMouseLeave={(e) => {
        if (variant === 'primary') e.currentTarget.style.background = '#1470af'
        if (variant === 'secondary') e.currentTarget.style.borderColor = '#e5e5e5'
        if (variant === 'ghost') e.currentTarget.style.background = 'transparent'
      }}
    >
      {icon}
      {children}
    </button>
  )
}

export const Table: FC<{
  headers: string[]
  rows: ReactNode[][]
  onRowClick?: (i: number) => void
}> = ({ headers, rows, onRowClick }) => (
  <div style={{ overflowX: 'auto', margin: '-4px -4px 0' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
      <thead>
        <tr style={{ borderBottom: '1px solid #e5e5e5' }}>
          {headers.map((h) => (
            <th
              key={h}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                fontWeight: 600,
                fontSize: 11.5,
                color: '#737373',
                whiteSpace: 'nowrap',
                letterSpacing: '0.01em',
              }}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr
            key={i}
            onClick={() => onRowClick?.(i)}
            style={{
              borderBottom: i < rows.length - 1 ? '1px solid #f0f0f0' : 'none',
              background: 'transparent',
              cursor: onRowClick ? 'pointer' : 'default',
              transition: 'background 0.1s',
            }}
            onMouseEnter={(e) => {
              if (onRowClick) e.currentTarget.style.background = '#f5f5f5'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent'
            }}
          >
            {row.map((cell, j) => (
              <td
                key={j}
                style={{
                  padding: '12px 14px',
                  color: j === 0 ? '#0a0a0a' : '#3d3d3d',
                  verticalAlign: 'middle',
                  fontWeight: j === 0 ? 500 : 400,
                }}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    {rows.length === 0 && (
      <div style={{ textAlign: 'center', padding: '48px 24px', color: '#737373', fontSize: 14 }}>
        No records found
      </div>
    )}
  </div>
)

export const Card: FC<{
  children: ReactNode
  title?: string
  action?: ReactNode
  style?: CSSProperties
}> = ({ children, title, action, style }) => (
  <div
    style={{
      background: '#ffffff',
      border: '1px solid #e5e5e5',
      borderRadius: 12,
      overflow: 'hidden',
      boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
      ...style,
    }}
  >
    {(title || action) && (
      <div
        style={{
          padding: '14px 18px',
          borderBottom: '1px solid #f0f0f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        {title && (
          <h3
            style={{
              margin: 0,
              fontSize: 14,
              fontWeight: 600,
              color: '#0a0a0a',
              letterSpacing: '-0.01em',
            }}
          >
            {title}
          </h3>
        )}
        {action}
      </div>
    )}
    <div style={{ padding: title || action ? 16 : 18 }}>{children}</div>
  </div>
)

export const TabBar: FC<{ tabs: string[]; active: string; onChange: (t: string) => void }> = ({
  tabs,
  active,
  onChange,
}) => (
  <div
    role="tablist"
    style={{
      display: 'flex',
      gap: 2,
      background: '#f5f5f5',
      borderRadius: 10,
      padding: 3,
      marginBottom: 22,
      width: 'fit-content',
      flexWrap: 'wrap',
      border: '1px solid #e5e5e5',
    }}
  >
    {tabs.map((t) => {
      const isActive = active === t
      return (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={isActive}
          onClick={() => onChange(t)}
          style={{
            padding: '7px 14px',
            fontSize: 13,
            fontWeight: isActive ? 600 : 500,
            borderRadius: 8,
            border: 'none',
            background: isActive ? '#ffffff' : 'transparent',
            color: isActive ? '#0a0a0a' : '#737373',
            cursor: 'pointer',
            boxShadow: isActive ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
            fontFamily: 'Figtree, system-ui, sans-serif',
            transition: 'all 0.12s',
            letterSpacing: '-0.01em',
          }}
        >
          {t}
        </button>
      )
    })}
  </div>
)

export const SectionDivider: FC<{ label: string }> = ({ label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '28px 0 18px' }}>
    <span
      style={{
        fontSize: 12,
        fontWeight: 600,
        color: '#737373',
        whiteSpace: 'nowrap',
        letterSpacing: '0.01em',
      }}
    >
      {label}
    </span>
    <div style={{ flex: 1, height: 1, background: '#e5e5e5' }} />
  </div>
)

export const FormRow: FC<{ label: string; children: ReactNode; required?: boolean }> = ({
  label,
  children,
  required,
}) => (
  <div style={{ marginBottom: 16 }}>
    <label
      style={{
        display: 'block',
        fontSize: 12.5,
        fontWeight: 600,
        color: '#3d3d3d',
        marginBottom: 6,
      }}
    >
      {label}
      {required && <span style={{ color: '#b91c1c', marginLeft: 3 }}>*</span>}
    </label>
    {children}
  </div>
)

export const Input: FC<{
  placeholder?: string
  value?: string
  onChange?: (v: string) => void
  type?: string
  style?: CSSProperties
}> = ({ placeholder, value, onChange, type = 'text', style }) => (
  <input
    type={type}
    placeholder={placeholder}
    value={value}
    onChange={(e) => onChange?.(e.target.value)}
    style={{
      width: '100%',
      padding: '9px 12px',
      border: '1px solid #e5e5e5',
      borderRadius: 9,
      fontSize: 13.5,
      fontFamily: 'Figtree, system-ui, sans-serif',
      color: '#0a0a0a',
      background: '#ffffff',
      outline: 'none',
      transition: 'border-color 0.15s, box-shadow 0.15s',
      ...style,
    }}
    onFocus={(e) => {
      e.target.style.borderColor = '#1470af'
      e.target.style.boxShadow = '0 0 0 3px rgba(20, 112, 175, 0.28)'
    }}
    onBlur={(e) => {
      e.target.style.borderColor = '#e5e5e5'
      e.target.style.boxShadow = 'none'
    }}
  />
)

export const Select: FC<{
  options: string[]
  value?: string
  onChange?: (v: string) => void
  placeholder?: string
}> = ({ options, value, onChange, placeholder }) => (
  <select
    value={value}
    onChange={(e) => onChange?.(e.target.value)}
    style={{
      width: '100%',
      padding: '9px 12px',
      border: '1px solid #e5e5e5',
      borderRadius: 9,
      fontSize: 13.5,
      fontFamily: 'Figtree, system-ui, sans-serif',
      color: '#0a0a0a',
      background: '#ffffff',
      outline: 'none',
      cursor: 'pointer',
    }}
  >
    {placeholder && <option value="">{placeholder}</option>}
    {options.map((o) => (
      <option key={o} value={o}>
        {o}
      </option>
    ))}
  </select>
)

export const ActionBtn: FC<{ label: string; onClick?: () => void; color?: string }> = ({
  label,
  onClick,
  color = '#1470af',
}) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      fontSize: 12.5,
      color,
      fontWeight: 600,
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      padding: '2px 0',
      fontFamily: 'Figtree, system-ui, sans-serif',
      letterSpacing: '-0.01em',
    }}
  >
    {label}
  </button>
)

export const Modal: FC<{ title: string; onClose: () => void; children: ReactNode }> = ({
  title,
  onClose,
  children,
}) => (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: 24,
      backdropFilter: 'blur(2px)',
    }}
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      style={{
        background: '#ffffff',
        borderRadius: 16,
        width: '100%',
        maxWidth: 560,
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 16px 40px rgba(0,0,0,0.12)',
        border: '1px solid #e5e5e5',
      }}
    >
      <div
        style={{
          padding: '18px 22px',
          borderBottom: '1px solid #e5e5e5',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 17,
            fontFamily: 'Figtree, system-ui, sans-serif',
            fontWeight: 700,
            color: '#0a0a0a',
            letterSpacing: '-0.02em',
          }}
        >
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            background: '#f5f5f5',
            border: '1px solid #e5e5e5',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 18,
            color: '#737373',
            lineHeight: 1,
            width: 32,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ×
        </button>
      </div>
      <div style={{ padding: 22, overflowY: 'auto' }}>{children}</div>
    </div>
  </div>
)

/** Compact mono-style data chip for IDs */
export const DataText: FC<{ children: ReactNode; style?: CSSProperties }> = ({ children, style }) => (
  <span
    className="mm-data"
    style={{
      fontSize: 12,
      color: '#3d3d3d',
      fontWeight: 500,
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {children}
  </span>
)
