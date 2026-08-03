'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const guestDirectory = [
  { id: 'G-0391', name: 'Maria Santos', contact: '+63 917 234 5678', email: 'maria.santos@email.com', nationality: 'Filipino', bookings: 4, status: 'In-House' },
  { id: 'G-0390', name: 'James Reyes', contact: '+63 908 876 5432', email: 'james.reyes@email.com', nationality: 'Filipino', bookings: 2, status: 'In-House' },
  { id: 'G-0389', name: 'Anna Lim', contact: '+63 922 456 7890', email: 'anna.lim@email.com', nationality: 'Filipino', bookings: 1, status: 'In-House' },
  { id: 'G-0388', name: 'Carlos Cruz', contact: '+63 915 321 6547', email: 'carlos.cruz@email.com', nationality: 'Filipino', bookings: 3, status: 'Upcoming' },
  { id: 'G-0387', name: 'David Kim', contact: '+82 10 1234 5678', email: 'david.kim@email.com', nationality: 'Korean', bookings: 1, status: 'Checked Out' },
  { id: 'G-0386', name: 'Sarah Johnson', contact: '+1 555 234 5678', email: 's.johnson@email.com', nationality: 'American', bookings: 2, status: 'Checked Out' },
]

const recentActivity = [
  { guest: 'James Reyes', bookingId: 'BK-2024-0890', activity: 'Check-in', datetime: 'Aug 3, 2024 · 8:23 AM' },
  { guest: 'Anna Lim', bookingId: 'BK-2024-0889', activity: 'Check-in', datetime: 'Aug 3, 2024 · 11:04 AM' },
  { guest: 'The Cruz Family', bookingId: 'BK-2024-0875', activity: 'Check-out', datetime: 'Aug 3, 2024 · 10:47 AM' },
  { guest: 'Carlos Cruz', bookingId: 'BK-2024-0888', activity: 'New Booking', datetime: 'Aug 2, 2024 · 3:15 PM' },
  { guest: 'Patrick Tan', bookingId: 'BK-2024-0884', activity: 'New Booking', datetime: 'Aug 1, 2024 · 9:00 AM' },
]

const feedbackList = [
  { guest: 'Maria Santos', bookingId: 'BK-2024-0870', rating: 5, comments: 'Exceptional service! The staff went above and beyond for our anniversary stay.', date: 'Aug 2, 2024' },
  { guest: 'James Reyes', bookingId: 'BK-2024-0860', rating: 4, comments: 'Beautiful property, very clean. Breakfast could have more variety.', date: 'Jul 28, 2024' },
  { guest: 'Sarah Johnson', bookingId: 'BK-2024-0845', rating: 5, comments: 'We loved every moment. Will definitely come back!', date: 'Jul 20, 2024' },
  { guest: 'David Kim', bookingId: 'BK-2024-0832', rating: 3, comments: 'Good location but AC was noisy at night.', date: 'Jul 15, 2024' },
]

const loyaltyGuests = [
  { name: 'Maria Santos', visits: 4, nights: 14, totalSpent: '₱52,400' },
  { name: 'Carlos Cruz', visits: 3, nights: 9, totalSpent: '₱34,200' },
  { name: 'Sarah Johnson', visits: 2, nights: 6, totalSpent: '₱28,000' },
  { name: 'James Reyes', visits: 2, nights: 8, totalSpent: '₱22,800' },
]

const statsChart = [
  { label: 'New Guests', value: 34 },
  { label: 'Returning', value: 18 },
  { label: 'Walk-ins', value: 7 },
  { label: 'Online', value: 52 },
]

export default function Guests() {
  const [tab, setTab] = useState('Summary')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showWalkinModal, setShowWalkinModal] = useState(false)
  const [selectedGuest, setSelectedGuest] = useState<number | null>(null)

  const StarRating = ({ n }: { n: number }) => (
    <span style={{ color: '#0a0a0a', fontSize: 14 }}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>
  )

  return (
    <div>
      <PageHeader title="Guest directory" subtitle="Profiles, feedback, and stay history">
        <Btn variant="secondary" onClick={() => setShowWalkinModal(true)}>Register Walk-in</Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Guest</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Guest Directory', 'Walk-in Guests', 'Communications', 'Feedback & Reviews', 'Loyalty']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Total Guests" value="1,247" sub="All time" accent />
            <StatCard label="In-House" value="18" sub="Right now" />
            <StatCard label="Arrivals Today" value="3" sub="Scheduled" />
            <StatCard label="Departures Today" value="2" sub="Scheduled" />
            <StatCard label="Returning Guests" value="34%" sub="Last 30 days" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Recent Guest Activity" action={<Btn size="sm" variant="ghost">View all →</Btn>}>
              {recentActivity.map((a, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0', borderBottom: i < recentActivity.length - 1 ? '1px solid #f0f0f0' : 'none' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600, color: '#0a0a0a', flexShrink: 0 }}>
                    {a.guest.split(' ').map(w => w[0]).join('').slice(0, 2)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500 }}>{a.guest}</p>
                    <p style={{ margin: 0, fontSize: 12, color: '#737373' }}>{a.activity} · {a.bookingId}</p>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#737373', fontFamily: 'var(--font-mono)' }}>{a.datetime.split('·')[1]}</span>
                </div>
              ))}
            </Card>
            <Card title="Guest Statistics">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={statsChart} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="value" fill="#1470af" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </>
      )}

      {tab === 'Guest Directory' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
            <Input placeholder="Search by name, email, contact..." style={{ maxWidth: 300 }} />
            <Select options={['All Statuses', 'In-House', 'Upcoming', 'Checked Out', 'Cancelled']} />
            <Btn variant="secondary">Export Guest List</Btn>
          </div>
          <Card>
            <Table
              headers={['Guest ID', 'Full Name', 'Contact', 'Email', 'Nationality', 'Bookings', 'Status', 'Actions']}
              rows={guestDirectory.map((g, i) => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{g.id}</span>,
                <span style={{ fontWeight: 500 }}>{g.name}</span>,
                g.contact, g.email, g.nationality,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, background: '#efebe4', padding: '2px 8px', borderRadius: 4 }}>{g.bookings}</span>,
                <StatusBadge status={g.status} />,
                <div style={{ display: 'flex', gap: 8 }}>
                  <ActionBtn label="Profile" onClick={() => setSelectedGuest(i)} />
                  <ActionBtn label="Edit" color="#737373" />
                  <ActionBtn label="History" color="#737373" />
                </div>
              ])}
              onRowClick={setSelectedGuest}
            />
          </Card>
        </>
      )}

      {tab === 'Feedback & Reviews' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            {['5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star'].map((s, i) => (
              <StatCard key={s} label={s} value={[42, 18, 8, 3, 1][i].toString()} sub={['75%', '32%', '14%', '5%', '2%'][i]} />
            ))}
          </div>
          <Card title="Guest Feedback">
            <Table
              headers={['Guest', 'Booking ID', 'Rating', 'Comments', 'Date', 'Actions']}
              rows={feedbackList.map(f => [
                f.guest,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{f.bookingId}</span>,
                <StarRating n={f.rating} />,
                <span style={{ fontSize: 12, color: '#3d3d3d', maxWidth: 300, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.comments}</span>,
                f.date,
                <div style={{ display: 'flex', gap: 8 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Reply" color="#737373" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Loyalty' && (
        <Card title="Returning Guests — Loyalty Overview">
          <Table
            headers={['Guest Name', 'Total Visits', 'Nights Stayed', 'Total Spent', 'Preferred Unit', 'Actions']}
            rows={loyaltyGuests.map(g => [
              <span style={{ fontWeight: 500 }}>{g.name}</span>,
              <span style={{ fontFamily: 'var(--font-mono)' }}>{g.visits}</span>,
              <span style={{ fontFamily: 'var(--font-mono)' }}>{g.nights}</span>,
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{g.totalSpent}</span>,
              'Cottage',
              <ActionBtn label="View Profile" />
            ])}
          />
        </Card>
      )}

      {tab === 'Walk-in Guests' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn onClick={() => setShowWalkinModal(true)}>+ Register Walk-in Guest</Btn>
          </div>
          <Card title="Walk-in Guest List">
            <Table
              headers={['Guest Name', 'Booking ID', 'Arrival Date', 'Accommodation', 'Status', 'Actions']}
              rows={[
                ['Pedro Alvarez', 'WI-2024-0045', 'Aug 3, 2024', 'Deluxe Room 3', <StatusBadge status="In-House" />, <div style={{ display: 'flex', gap: 8 }}><ActionBtn label="View" /><ActionBtn label="Edit" color="#737373" /></div>],
                ['Tina Ocampo', 'WI-2024-0044', 'Aug 1, 2024', 'Glamping Tent 2', <StatusBadge status="Checked Out" />, <div style={{ display: 'flex', gap: 8 }}><ActionBtn label="View" /><ActionBtn label="Edit" color="#737373" /></div>],
              ]}
            />
          </Card>
        </>
      )}

      {tab === 'Communications' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card title="Send Message">
              <FormRow label="Select Guest"><Select options={guestDirectory.map(g => g.name)} placeholder="Choose guest" /></FormRow>
              <FormRow label="Email"><Input placeholder="Auto-filled from guest profile" /></FormRow>
              <FormRow label="Subject"><Input placeholder="Message subject" /></FormRow>
              <FormRow label="Message">
                <textarea style={{ width: '100%', padding: '9px 12px', border: '1px solid #e5e5e5', borderRadius: 7, fontSize: 13.5, fontFamily: 'var(--font-body)', resize: 'vertical', minHeight: 100 }} placeholder="Type your message..." />
              </FormRow>
              <Btn>Send Message</Btn>
            </Card>
            <Card title="Communication History">
              <Table
                headers={['Guest', 'Date', 'Type', 'Status']}
                rows={[
                  ['Maria Santos', 'Aug 2', 'Booking Confirmation', <StatusBadge status="Completed" />],
                  ['James Reyes', 'Aug 2', 'Check-in Reminder', <StatusBadge status="Completed" />],
                  ['Carlos Cruz', 'Aug 1', 'Payment Reminder', <StatusBadge status="Pending" />],
                  ['Patrick Tan', 'Aug 1', 'Booking Confirmation', <StatusBadge status="Completed" />],
                ]}
              />
            </Card>
          </div>
        </>
      )}

      {/* Add Guest Modal */}
      {showAddModal && (
        <Modal title="Add New Guest" onClose={() => setShowAddModal(false)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="First Name" required><Input placeholder="First name" /></FormRow>
            <FormRow label="Last Name" required><Input placeholder="Last name" /></FormRow>
          </div>
          <FormRow label="Date of Birth"><Input type="date" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Gender"><Select options={['Male', 'Female', 'Other']} /></FormRow>
            <FormRow label="Nationality"><Input placeholder="e.g. Filipino" /></FormRow>
          </div>
          <FormRow label="Contact Number" required><Input placeholder="+63 9xx xxx xxxx" /></FormRow>
          <FormRow label="Email" required><Input type="email" placeholder="email@example.com" /></FormRow>
          <FormRow label="Emergency Contact"><Input placeholder="Name and number" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAddModal(false)}>Save Guest</Btn>
          </div>
        </Modal>
      )}

      {/* Walk-in Modal */}
      {showWalkinModal && (
        <Modal title="Register Walk-in Guest" onClose={() => setShowWalkinModal(false)}>
          <FormRow label="Guest Name" required><Input placeholder="Full name" /></FormRow>
          <FormRow label="Contact Number"><Input placeholder="+63 9xx xxx xxxx" /></FormRow>
          <FormRow label="Accommodation" required>
            <Select options={['Cottage A-1', 'Beach Villa 1', 'Deluxe Room 3', 'Glamping Tent 1']} placeholder="Select available unit" />
          </FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Check-in Date" required><Input type="date" /></FormRow>
            <FormRow label="Check-out Date" required><Input type="date" /></FormRow>
          </div>
          <FormRow label="Number of Guests"><Input type="number" placeholder="2" /></FormRow>
          <FormRow label="Payment Method" required>
            <Select options={['Cash', 'GCash', 'BPI']} placeholder="Select method" />
          </FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowWalkinModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowWalkinModal(false)}>Confirm Booking</Btn>
          </div>
        </Modal>
      )}

      {/* Guest Profile Modal */}
      {selectedGuest !== null && (
        <Modal title={`Guest Profile — ${guestDirectory[selectedGuest].name}`} onClose={() => setSelectedGuest(null)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            {[
              ['Guest ID', guestDirectory[selectedGuest].id],
              ['Nationality', guestDirectory[selectedGuest].nationality],
              ['Contact', guestDirectory[selectedGuest].contact],
              ['Email', guestDirectory[selectedGuest].email],
              ['Total Bookings', guestDirectory[selectedGuest].bookings.toString()],
              ['Current Status', guestDirectory[selectedGuest].status],
            ].map(([label, val]) => (
              <div key={label}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>{label}</p>
                <p style={{ margin: '4px 0 0', fontSize: 14, color: '#142428' }}>{val}</p>
              </div>
            ))}
          </div>
          <SectionDivider label="Guest Notes" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ background: 'var(--bg)', borderRadius: 8, padding: 12 }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>Preferences</p>
              <p style={{ margin: 0, fontSize: 13 }}>Quiet room, high floor preferred</p>
            </div>
            <div style={{ background: 'var(--bg)', borderRadius: 8, padding: 12 }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>Special Requests</p>
              <p style={{ margin: 0, fontSize: 13 }}>Extra towels, no turndown service</p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
