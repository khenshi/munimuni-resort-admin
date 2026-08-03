'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, Legend } from 'recharts'

const revenueData = [
  { month: 'Mar', revenue: 142000 }, { month: 'Apr', revenue: 198000 }, { month: 'May', revenue: 231000 },
  { month: 'Jun', revenue: 312000 }, { month: 'Jul', revenue: 274000 }, { month: 'Aug', revenue: 284500 },
]

const breakdownData = [
  { name: 'Accommodation', value: 198400 },
  { name: 'Extras', value: 54200 },
  { name: 'Equipment Rentals', value: 31900 },
]

const paymentMethodData = [
  { name: 'GCash', value: 142200 },
  { name: 'Cash', value: 89400 },
  { name: 'BPI', value: 52900 },
]

const COLORS = ['#0a0a0a', '#1470af', '#a3a3a3']

const paymentList = [
  { id: 'PAY-2024-1201', guest: 'Maria Santos', bookingId: 'BK-2024-0891', type: 'Accommodation', amount: '₱12,400', method: 'GCash', status: 'Fully Paid', date: 'Aug 3, 2024' },
  { id: 'PAY-2024-1200', guest: 'James Reyes', bookingId: 'BK-2024-0890', type: 'Mixed', amount: '₱8,000', method: 'Cash', status: 'Partially Paid', date: 'Aug 3, 2024' },
  { id: 'PAY-2024-1199', guest: 'Anna Lim', bookingId: 'BK-2024-0889', type: 'Accommodation', amount: '₱9,600', method: 'GCash', status: 'Fully Paid', date: 'Aug 3, 2024' },
  { id: 'PAY-2024-1198', guest: 'Sofia Mendoza', bookingId: 'BK-2024-0887', type: 'Mixed', amount: '₱21,000', method: 'BPI', status: 'Fully Paid', date: 'Aug 1, 2024' },
  { id: 'PAY-2024-1197', guest: 'Ricardo Bautista', bookingId: 'BK-2024-0886', type: 'Accommodation', amount: '₱7,200', method: 'Cash', status: 'Fully Paid', date: 'Aug 2, 2024' },
]

const refundList = [
  { id: 'REF-2024-0034', guest: 'Elena Ramos', bookingId: 'BK-2024-0880', type: 'Accommodation', amount: '₱6,500', reason: 'Booking cancellation', status: 'Completed' },
  { id: 'REF-2024-0033', guest: 'Patrick Tan', bookingId: 'BK-2024-0879', type: 'Extras', amount: '₱900', reason: 'Service not rendered', status: 'Pending' },
]

const outstandingBalances = [
  { guest: 'James Reyes', bookingId: 'BK-2024-0890', remaining: '₱6,000', dueDate: 'Aug 7, 2024' },
  { guest: 'Carlos Cruz', bookingId: 'BK-2024-0888', remaining: '₱5,600', dueDate: 'Aug 4, 2024' },
]

export default function Payments() {
  const [tab, setTab] = useState('Summary')
  const [subTab, setSubTab] = useState('Monthly')
  const [showPayModal, setShowPayModal] = useState(false)
  const [showRefundModal, setShowRefundModal] = useState(false)

  return (
    <div>
      <PageHeader title="Revenue & collections" subtitle="Payments, outstanding balances, and trends">
        <Btn variant="secondary" onClick={() => setShowRefundModal(true)}>Issue Refund</Btn>
        <Btn variant="secondary">Generate Report</Btn>
        <Btn variant="secondary">Export Reports</Btn>
        <Btn onClick={() => setShowPayModal(true)}>Record Payment</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Payments', 'Refunds', 'Financial Reports', 'Analytics', 'Export']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 14 }}>
            <StatCard label="Revenue Today" value="₱31,000" sub="Aug 3, 2024" accent />
            <StatCard label="Revenue This Month" value="₱284,500" sub="Aug 2024" />
            <StatCard label="Outstanding Payments" value="₱11,600" sub="2 pending bookings" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Accommodation Revenue" value="₱198,400" sub="This month" />
            <StatCard label="Extras Revenue" value="₱54,200" sub="This month" />
            <StatCard label="Equipment Rental Revenue" value="₱31,900" sub="This month" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Revenue Overview" action={
              <div style={{ display: 'flex', gap: 6 }}>
                {['Daily', 'Weekly', 'Monthly'].map(f => (
                  <button key={f} onClick={() => setSubTab(f)} style={{ fontSize: 11.5, padding: '3px 10px', borderRadius: 5, border: '1px solid #e5e5e5', background: subTab === f ? '#0a0a0a' : 'transparent', color: subTab === f ? '#FFF' : '#737373', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>{f}</button>
                ))}
              </div>
            }>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={revenueData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1470af" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#1470af" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} tickFormatter={v => `₱${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => [`₱${v.toLocaleString()}`, 'Revenue']} contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Area type="monotone" dataKey="revenue" stroke="#1470af" strokeWidth={2} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Card title="Revenue Breakdown">
              <PieChart width={200} height={200} style={{ margin: '0 auto' }}>
                <Pie data={breakdownData} cx={100} cy={90} innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {breakdownData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => [`₱${v.toLocaleString()}`, '']} contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
              </PieChart>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {breakdownData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[i], flexShrink: 0 }} />
                    <span style={{ flex: 1, color: '#737373' }}>{d.name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#142428' }}>₱{d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card title="Recent Payments">
              <Table
                headers={['Guest', 'Amount', 'Method', 'Status', 'Date']}
                rows={paymentList.slice(0, 4).map(p => [
                  p.guest, p.amount,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{p.method}</span>,
                  <StatusBadge status={p.status} />, p.date
                ])}
              />
            </Card>
            <Card title="Outstanding Balances">
              <Table
                headers={['Guest', 'Booking ID', 'Balance', 'Due Date', 'Action']}
                rows={outstandingBalances.map(o => [
                  o.guest,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{o.bookingId}</span>,
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#b91c1c' }}>{o.remaining}</span>,
                  o.dueDate,
                  <Btn size="sm" onClick={() => setShowPayModal(true)}>Record Payment</Btn>
                ])}
              />
            </Card>
          </div>
        </>
      )}

      {tab === 'Payments' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Fully Paid" value="38" sub="Bookings" />
            <StatCard label="Partially Paid" value="4" sub="Bookings" accent />
            <StatCard label="Pending Payments" value="2" sub="Bookings" />
            <StatCard label="Refunded" value="2" sub="This month" />
          </div>
          <Card title="Payment List" action={<Btn size="sm" onClick={() => setShowPayModal(true)}>+ Record Payment</Btn>}>
            <Table
              headers={['Payment ID', 'Guest', 'Booking ID', 'Type', 'Amount', 'Method', 'Status', 'Date', 'Actions']}
              rows={paymentList.map(p => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{p.id}</span>,
                <span style={{ fontWeight: 500 }}>{p.guest}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{p.bookingId}</span>,
                p.type, p.amount,
                p.method,
                <StatusBadge status={p.status} />,
                p.date,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Receipt" color="#737373" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Refunds' && (
        <Card title="Refund List" action={<Btn size="sm" onClick={() => setShowRefundModal(true)}>+ Issue Refund</Btn>}>
          <Table
            headers={['Refund ID', 'Guest', 'Booking ID', 'Type', 'Amount', 'Reason', 'Status', 'Actions']}
            rows={refundList.map(r => [
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{r.id}</span>,
              r.guest,
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{r.bookingId}</span>,
              r.type, r.amount, r.reason,
              <StatusBadge status={r.status} />,
              <div style={{ display: 'flex', gap: 6 }}>
                <ActionBtn label="View" />
                <ActionBtn label="Process Refund" color="#b91c1c" />
              </div>
            ])}
          />
        </Card>
      )}

      {tab === 'Financial Reports' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
            <Select options={['Daily', 'Weekly', 'Monthly', 'Yearly', 'Custom Date Range']} />
            <Input type="date" style={{ maxWidth: 160 }} />
            <Input type="date" style={{ maxWidth: 160 }} />
            <Btn variant="secondary">Apply Filter</Btn>
            <Btn>Generate Report</Btn>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card title="Revenue by Accommodation">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={[
                  { name: 'Cottage A', rev: 32500 }, { name: 'Beach Villa', rev: 84000 }, { name: 'Deluxe Rm', rev: 19200 }, { name: 'Tent', rev: 8400 }
                ]} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} tickFormatter={v => `₱${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => [`₱${v.toLocaleString()}`, 'Revenue']} contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="rev" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Payment Method Breakdown">
              <PieChart width={200} height={200} style={{ margin: '0 auto' }}>
                <Pie data={paymentMethodData} cx={100} cy={90} outerRadius={80} paddingAngle={3} dataKey="value">
                  {paymentMethodData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => [`₱${v.toLocaleString()}`, '']} contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
              </PieChart>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {paymentMethodData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[i], flexShrink: 0 }} />
                    <span style={{ flex: 1, color: '#737373' }}>{d.name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>₱{d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {tab === 'Analytics' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Occupancy Analytics">
              <TabBar tabs={['Daily', 'Weekly', 'Monthly']} active="Monthly" onChange={() => {}} />
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={revenueData.map(d => ({ ...d, occ: Math.round(Math.random() * 30 + 60) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Area type="monotone" dataKey="occ" stroke="#1470af" strokeWidth={2} fill="#e8f2f9" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Booking Trends">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={[
                  { m: 'Mar', bk: 38 }, { m: 'Apr', bk: 52 }, { m: 'May', bk: 61 },
                  { m: 'Jun', bk: 84 }, { m: 'Jul', bk: 74 }, { m: 'Aug', bk: 67 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="m" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="bk" fill="#1470af" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </>
      )}

      {tab === 'Export' && (
        <Card title="Generate & Export Reports">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <FormRow label="Report Type">
                <Select options={['Revenue Report', 'Payment Report', 'Occupancy Report', 'Booking Report', 'Extras Revenue Report', 'Equipment Rental Revenue Report', 'Guest Statistics']} />
              </FormRow>
              <FormRow label="Date Range"><Select options={['Daily', 'Weekly', 'Monthly', 'Yearly', 'Custom Date Range']} /></FormRow>
              <FormRow label="Accommodation Filter"><Select options={['All Accommodations', 'Cottages', 'Beach Villas', 'Deluxe Rooms', 'Glamping Tents']} /></FormRow>
              <FormRow label="Payment Method"><Select options={['All Methods', 'GCash', 'BPI', 'Cash', 'Other']} /></FormRow>
              <FormRow label="Export Format">
                <div style={{ display: 'flex', gap: 10 }}>
                  {['PDF', 'Excel', 'CSV'].map(f => (
                    <label key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, cursor: 'pointer' }}>
                      <input type="radio" name="format" value={f} /> {f}
                    </label>
                  ))}
                </div>
              </FormRow>
            </div>
            <div>
              <SectionDivider label="Email Report (Optional)" />
              <FormRow label="Recipient Email"><Input type="email" placeholder="admin@majikbeds.com" /></FormRow>
              <FormRow label="Subject"><Input placeholder="Monthly Revenue Report — August 2024" /></FormRow>
              <FormRow label="Schedule"><Select options={['One-time (now)', 'Daily', 'Weekly', 'Monthly']} /></FormRow>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <Btn>Generate Report</Btn>
          </div>
        </Card>
      )}

      {showPayModal && (
        <Modal title="Record Payment" onClose={() => setShowPayModal(false)}>
          <FormRow label="Select Booking" required>
            <Input placeholder="Search booking ID or guest name..." />
          </FormRow>
          <div style={{ background: 'var(--bg)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <p style={{ margin: '0 0 8px', fontWeight: 600, fontSize: 13.5 }}>Payment Breakdown</p>
            {[['Accommodation', '₱6,000'], ['Extras (Breakfast Package)', '₱900'], ['Equipment Rental', '₱0']].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <span style={{ color: '#737373' }}>{l}</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{v}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid #e5e5e5', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14 }}>
              <span>Total Amount Due</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>₱6,900</span>
            </div>
          </div>
          <FormRow label="Amount Paid" required><Input placeholder="₱0.00" /></FormRow>
          <FormRow label="Payment Method" required>
            <Select options={['GCash', 'BPI', 'Cash', 'Other']} placeholder="Select method" />
          </FormRow>
          <FormRow label="Reference Number"><Input placeholder="e.g. GCash ref #" /></FormRow>
          <FormRow label="Payment Date" required><Input type="date" /></FormRow>
          <FormRow label="Notes"><Input placeholder="Optional notes" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowPayModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowPayModal(false)}>Confirm Payment</Btn>
          </div>
        </Modal>
      )}

      {showRefundModal && (
        <Modal title="Issue Refund" onClose={() => setShowRefundModal(false)}>
          <FormRow label="Select Booking" required><Input placeholder="Search booking..." /></FormRow>
          <FormRow label="Refund Type"><Select options={['Accommodation', 'Extras', 'Equipment Rental']} /></FormRow>
          <FormRow label="Refund Amount" required><Input placeholder="₱0.00" /></FormRow>
          <FormRow label="Reason" required><Input placeholder="Reason for refund" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowRefundModal(false)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => setShowRefundModal(false)}>Process Refund</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
