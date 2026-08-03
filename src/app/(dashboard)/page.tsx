'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { StatCard, PageHeader, Btn, Table, StatusBadge, Card, DataText } from '@/components/ui'

const ROUTE: Record<string, string> = {
  bookings: '/bookings',
  'front-desk': '/front-desk',
  payments: '/payments',
  inventory: '/inventory',
}

const bookingTrendData = [
  { day: 'Mon', bookings: 4 }, { day: 'Tue', bookings: 7 }, { day: 'Wed', bookings: 5 },
  { day: 'Thu', bookings: 9 }, { day: 'Fri', bookings: 13 }, { day: 'Sat', bookings: 18 },
  { day: 'Sun', bookings: 11 },
]

const recentBookings = [
  ['BK-2024-0891', 'Maria Santos', 'Aug 3, 2024', 'Fully Paid', 'Cottage A-3'],
  ['BK-2024-0890', 'James Reyes', 'Aug 3, 2024', 'Partially Paid', 'Beach Villa 2'],
  ['BK-2024-0889', 'Anna Lim', 'Aug 2, 2024', 'Fully Paid', 'Deluxe Room 5'],
  ['BK-2024-0888', 'Carlos Cruz', 'Aug 2, 2024', 'Pending', 'Glamping Tent 1'],
  ['BK-2024-0887', 'Sofia Mendoza', 'Aug 1, 2024', 'Fully Paid', 'Cottage A-1'],
]

const lowStockItems = [
  ['Housekeeping', 'Bed Linens (King)', '12', '20', 'Low Stock'],
  ['F&B', 'Mineral Water (Case)', '8', '15', 'Low Stock'],
  ['Pool', 'Chlorine Tablets', '3', '10', 'Low Stock'],
  ['Toiletries', 'Shampoo Sachets', '45', '100', 'Low Stock'],
]

const todaySchedule = [
  { time: '8:00 AM', guest: 'James Reyes', booking: 'BK-2024-0890', accommodation: 'Beach Villa 2', activity: 'Check-in', status: 'Pending' },
  { time: '10:00 AM', guest: 'The Cruz Family', booking: 'BK-2024-0875', accommodation: 'Cottage A-2', activity: 'Check-out', status: 'Pending' },
  { time: '11:00 AM', guest: 'Anna Lim', booking: 'BK-2024-0889', accommodation: 'Deluxe Room 5', activity: 'Check-in', status: 'Completed' },
  { time: '2:00 PM', guest: 'Day Tour Group', booking: 'DT-2024-0214', accommodation: 'Day Area', activity: 'Day Tour Arrival', status: 'Pending' },
  { time: '4:00 PM', guest: 'Maria Santos', booking: 'BK-2024-0891', accommodation: 'Cottage A-3', activity: 'Check-in', status: 'Pending' },
]

const accommodationStatus = [
  ['Cottage A-1', 'Cottage', 'Occupied', 'Sofia Mendoza', 'Aug 5'],
  ['Cottage A-2', 'Cottage', 'Cleaning', '—', '—'],
  ['Cottage A-3', 'Cottage', 'Reserved', 'Maria Santos', 'Aug 3 (today)'],
  ['Beach Villa 1', 'Villa', 'Available', '—', '—'],
  ['Beach Villa 2', 'Villa', 'Reserved', 'James Reyes', 'Aug 3 (today)'],
  ['Deluxe Room 5', 'Room', 'Occupied', 'Anna Lim', 'Aug 6'],
  ['Glamping Tent 1', 'Tent', 'Maintenance', '—', '—'],
  ['Deluxe Room 3', 'Room', 'Available', '—', '—'],
]

export default function Dashboard() {
  const router = useRouter()
  const [trendFilter, setTrendFilter] = useState('Weekly')
  const go = (page: string) => {
    const href = ROUTE[page]
    if (href) router.push(href)
  }

  return (
    <div>
      <PageHeader
        title="Operations overview"
        subtitle="Live snapshot of arrivals, units, and stock for Muni-Muni Beach Resort"
      >
        <Btn variant="secondary" onClick={() => go('front-desk')}>Walk-in</Btn>
        <Btn variant="secondary" onClick={() => go('front-desk')}>Check out</Btn>
        <Btn onClick={() => go('front-desk')}>Check in</Btn>
      </PageHeader>

      {/* Quick stats */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 12,
          marginBottom: 22,
        }}
      >
        <StatCard label="New bookings" value="7" sub="This week" accent onClick={() => go('bookings')} />
        <StatCard label="Revenue (month)" value="₱284,500" sub="Aug 2024" onClick={() => go('payments')} />
        <StatCard label="Occupancy" value="73%" sub="8 of 11 units" />
        <StatCard label="Check-ins today" value="3" sub="2 remaining" />
        <StatCard label="Check-outs today" value="2" sub="1 completed" />
      </div>

      {/* Main two-column */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 0.95fr)',
          gap: 16,
          marginBottom: 16,
        }}
      >
        <Card
          title="Recent bookings"
          action={
            <Btn size="sm" variant="ghost" onClick={() => go('bookings')}>
              View all →
            </Btn>
          }
        >
          <Table
            headers={['Booking', 'Guest', 'Date', 'Payment', 'Unit']}
            rows={recentBookings.map((r) => [
              <DataText key={r[0]}>{r[0]}</DataText>,
              r[1],
              r[2],
              <StatusBadge key={`${r[0]}-s`} status={r[3]} />,
              r[4],
            ])}
          />
        </Card>

        <Card title="Today's schedule">
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {todaySchedule.map((s, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '11px 2px',
                  borderBottom:
                    i < todaySchedule.length - 1 ? '1px solid #f0f0f0' : 'none',
                }}
              >
                <span
                  className="mm-data"
                  style={{
                    fontSize: 11.5,
                    color: '#737373',
                    minWidth: 68,
                    fontWeight: 500,
                  }}
                >
                  {s.time}
                </span>
                <div
                  style={{
                    width: 3,
                    height: 28,
                    borderRadius: 2,
                    background:
                      s.activity.includes('Check-in')
                        ? '#1470af'
                        : s.activity.includes('Check-out')
                          ? '#0a0a0a'
                          : '#a3a3a3',
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: '#0a0a0a',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {s.guest}
                  </p>
                  <p style={{ margin: 0, fontSize: 12, color: '#737373', fontWeight: 500 }}>
                    {s.accommodation} · {s.activity}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Trends + units */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
          gap: 16,
          marginBottom: 16,
        }}
      >
        <Card
          title="Booking trends"
          action={
            <div style={{ display: 'flex', gap: 4 }}>
              {['Daily', 'Weekly', 'Monthly'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTrendFilter(f)}
                  style={{
                    fontSize: 11.5,
                    padding: '4px 10px',
                    borderRadius: 7,
                    border: '1px solid #e5e5e5',
                    background: trendFilter === f ? '#0a0a0a' : 'transparent',
                    color: trendFilter === f ? '#FFF' : '#737373',
                    cursor: 'pointer',
                    fontFamily: 'Figtree, system-ui, sans-serif',
                    fontWeight: 600,
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={bookingTrendData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="bkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1470af" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#1470af" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: '#737373', fontFamily: 'Figtree, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373', fontFamily: 'Figtree, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  fontFamily: 'Figtree, sans-serif',
                  fontSize: 12,
                  border: '1px solid #e5e5e5',
                  borderRadius: 9,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
                }}
              />
              <Area
                type="monotone"
                dataKey="bookings"
                stroke="#1470af"
                strokeWidth={2}
                fill="url(#bkGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Accommodation status">
          <Table
            headers={['Unit', 'Type', 'Status', 'Guest', 'Checkout']}
            rows={accommodationStatus.map((r) => [
              r[0],
              r[1],
              <StatusBadge key={r[0]} status={r[2]} />,
              r[3],
              r[4],
            ])}
          />
        </Card>
      </div>

      <Card
        title="Low stock alert"
        action={
          <Btn size="sm" variant="ghost" onClick={() => go('inventory')}>
            View inventory →
          </Btn>
        }
      >
        <Table
          headers={['Category', 'Item', 'Remaining', 'Min. qty', 'Status', 'Action']}
          rows={lowStockItems.map((r) => [
            r[0],
            r[1],
            <DataText key={r[1]} style={{ color: '#b91c1c', fontWeight: 600 }}>
              {r[2]}
            </DataText>,
            r[3],
            <StatusBadge key={`${r[1]}-s`} status={r[4]} />,
            <Btn key={`${r[1]}-b`} size="sm" variant="secondary">
              Restock
            </Btn>,
          ])}
        />
      </Card>
    </div>
  )
}
