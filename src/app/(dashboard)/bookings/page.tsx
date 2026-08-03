'use client'

import { useState } from 'react'
import { StatCard, PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn } from '@/components/ui'

const guestList = [
  { id: 'BK-2024-0891', name: 'Maria Santos', date: 'Aug 3–5, 2024', status: 'Fully Paid', paid: '₱12,400', unit: 'Cottage A-3' },
  { id: 'BK-2024-0890', name: 'James Reyes', date: 'Aug 3–7, 2024', status: 'Partially Paid', paid: '₱8,000', unit: 'Beach Villa 2' },
  { id: 'BK-2024-0889', name: 'Anna Lim', date: 'Aug 3–6, 2024', status: 'Fully Paid', paid: '₱9,600', unit: 'Deluxe Room 5' },
  { id: 'BK-2024-0888', name: 'Carlos Cruz', date: 'Aug 4–6, 2024', status: 'Pending', paid: '₱0', unit: 'Glamping Tent 1' },
  { id: 'BK-2024-0887', name: 'Sofia Mendoza', date: 'Aug 1–5, 2024', status: 'Fully Paid', paid: '₱21,000', unit: 'Cottage A-1' },
  { id: 'BK-2024-0886', name: 'Ricardo Bautista', date: 'Aug 2–4, 2024', status: 'Fully Paid', paid: '₱7,200', unit: 'Deluxe Room 3' },
  { id: 'BK-2024-0885', name: 'Elena Ramos', date: 'Jul 30–Aug 2, 2024', status: 'Fully Paid', paid: '₱14,800', unit: 'Beach Villa 1' },
  { id: 'BK-2024-0884', name: 'Patrick Tan', date: 'Aug 8–10, 2024', status: 'Pending', paid: '₱3,000', unit: 'Cottage A-2' },
]

const accommodations = [
  { name: 'Cottage A-1', type: 'Cottage', maxPeople: 6, price: '₱6,500/night', priceModel: 'Fixed', units: 1, status: 'Occupied' },
  { name: 'Cottage A-2', type: 'Cottage', maxPeople: 6, price: '₱6,500/night', priceModel: 'Fixed', units: 1, status: 'Cleaning' },
  { name: 'Cottage A-3', type: 'Cottage', maxPeople: 6, price: '₱6,500/night', priceModel: 'Fixed', units: 1, status: 'Reserved' },
  { name: 'Beach Villa 1', type: 'Villa', maxPeople: 12, price: '₱14,000/night', priceModel: 'Fixed', units: 1, status: 'Available' },
  { name: 'Beach Villa 2', type: 'Villa', maxPeople: 12, price: '₱14,000/night', priceModel: 'Fixed', units: 1, status: 'Occupied' },
  { name: 'Deluxe Room 3', type: 'Room', maxPeople: 4, price: '₱3,200/night', priceModel: 'Flexible', units: 1, status: 'Available' },
  { name: 'Deluxe Room 5', type: 'Room', maxPeople: 4, price: '₱3,200/night', priceModel: 'Flexible', units: 1, status: 'Occupied' },
  { name: 'Glamping Tent 1', type: 'Tent', maxPeople: 3, price: '₱2,800/night', priceModel: 'Fixed', units: 2, status: 'Maintenance' },
]

const extrasList = [
  { name: 'Island Breakfast Package', price: '₱450/person', qty: 'Per Guest', type: 'Optional' },
  { name: 'Bonfire Setup', price: '₱800', qty: 'Per Booking', type: 'Optional' },
  { name: 'Airport Transfer', price: '₱1,200', qty: 'Per Booking', type: 'Optional' },
  { name: 'Kayak Rental (Day)', price: '₱500/day', qty: 'Per Booking', type: 'Optional' },
  { name: 'Complimentary Welcome Fruit', price: '₱0', qty: 'Per Booking', type: 'Mandatory' },
]

const promotions = [
  { code: 'SUMMER30', type: 'Percentage', discount: '30%', expires: 'Aug 31, 2024', limit: '50 uses', used: '23' },
  { code: 'LONGSTAY', type: 'Long Stay', discount: '15% (min 5 nights)', expires: 'Dec 31, 2024', limit: '—', used: '—' },
  { code: 'LASTMIN20', type: 'Last Minute', discount: '20% (7 days ahead)', expires: 'Sep 30, 2024', limit: '—', used: '—' },
  { code: 'WELCOME500', type: 'Fixed Amount', discount: '₱500 off', expires: 'Oct 1, 2024', limit: '100 uses', used: '67' },
]

const sortOptions = ['All Bookings', 'Checking In Today', 'Checking Out Today', 'Upcoming Guests', 'Past Guests']
const calendarDays = Array.from({ length: 31 }, (_, i) => i + 1)
const calendarBookings: Record<number, string[]> = { 3: ['Maria Santos', 'James Reyes', 'Anna Lim'], 4: ['Carlos Cruz'], 5: ['Sofia Mendoza'], 8: ['Patrick Tan'], 12: ['—'], 15: ['—'], 20: ['—'] }

export default function Bookings() {
  const [tab, setTab] = useState('Bookings')
  const [subTab, setSubTab] = useState('Guest List')
  const [sort, setSort] = useState('All Bookings')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showAccomModal, setShowAccomModal] = useState(false)
  const [selectedBooking, setSelectedBooking] = useState<number | null>(null)

  return (
    <div>
      <PageHeader title="Reservations" subtitle="Overnight stays, day tours, and packages">
        <Btn variant="secondary" onClick={() => setShowAddModal(true)}>+ Add Booking</Btn>
      </PageHeader>

      <TabBar tabs={['Bookings', 'Accommodations', 'Booking Forms', 'Extras', 'Promotions', 'Communications']} active={tab} onChange={setTab} />

      {/* ── BOOKINGS TAB ── */}
      {tab === 'Bookings' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="New Bookings" value="7" sub="This week" accent />
            <StatCard label="Check-ins Today" value="3" sub="3 arriving" />
            <StatCard label="Check-outs Today" value="2" sub="1 completed" />
          </div>

          <TabBar tabs={['Guest List', 'Calendar']} active={subTab} onChange={setSubTab} />

          {subTab === 'Guest List' && (
            <Card title="Guest Bookings" action={
              <div style={{ display: 'flex', gap: 8 }}>
                <Select options={sortOptions} value={sort} onChange={setSort} />
              </div>
            }>
              <Table
                headers={['Booking ID', 'Guest Name', 'Stay Dates', 'Payment Status', 'Amount Paid', 'Unit', 'Actions']}
                rows={guestList.map((g, i) => [
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{g.id}</span>,
                  <span style={{ fontWeight: 500 }}>{g.name}</span>,
                  g.date,
                  <StatusBadge status={g.status} />,
                  g.paid,
                  g.unit,
                  <div style={{ display: 'flex', gap: 10 }}>
                    <ActionBtn label="View" onClick={() => setSelectedBooking(i)} />
                    <ActionBtn label="Edit" color="#737373" />
                  </div>
                ])}
                onRowClick={setSelectedBooking}
              />
            </Card>
          )}

          {subTab === 'Calendar' && (
            <Card title="August 2024 — Booking Calendar">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                  <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: '#737373', padding: '6px 0', fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}>{d}</div>
                ))}
                {[...Array(3)].map((_, i) => <div key={`e${i}`} />)}
                {calendarDays.map(d => (
                  <div key={d} style={{ border: '1px solid #e5e5e5', borderRadius: 8, padding: '8px 6px', minHeight: 72, background: calendarBookings[d] ? '#e8f2f9' : '#ffffff', cursor: calendarBookings[d] ? 'pointer' : 'default' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#0a0a0a', marginBottom: 4 }}>{d}</div>
                    {(calendarBookings[d] || []).map((g, i) => (
                      <div key={i} style={{ fontSize: 10.5, background: '#0a0a0a', color: '#FFF', borderRadius: 3, padding: '1px 5px', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g}</div>
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* ── ACCOMMODATIONS TAB ── */}
      {tab === 'Accommodations' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <Btn onClick={() => setShowAccomModal(true)}>+ Create New Accommodation</Btn>
          </div>
          <Card title="All Accommodations">
            <Table
              headers={['Name', 'Type', 'Max People', 'Price', 'Price Model', 'Status', 'Actions']}
              rows={accommodations.map(a => [
                <span style={{ fontWeight: 600 }}>{a.name}</span>,
                a.type, a.maxPeople.toString(), a.price, a.priceModel,
                <StatusBadge status={a.status} />,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="Edit" />
                  <ActionBtn label="Delete" color="#b91c1c" />
                </div>
              ])}
            />
          </Card>
          <SectionDivider label="Seasonal Pricing" />
          <Card>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 12, alignItems: 'end' }}>
              <FormRow label="Season Name"><Input placeholder="e.g. Holy Week 2025" /></FormRow>
              <FormRow label="Start Date"><Input type="date" /></FormRow>
              <FormRow label="End Date"><Input type="date" /></FormRow>
              <FormRow label="Rate Adjustment"><Input placeholder="e.g. +25%" /></FormRow>
              <Btn>Save</Btn>
            </div>
          </Card>
        </>
      )}

      {/* ── EXTRAS TAB ── */}
      {tab === 'Extras' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <Btn>+ Create Extra</Btn>
          </div>
          <Card title="Extras List">
            <Table
              headers={['Name', 'Price', 'Quantity Type', 'Inclusion', 'Actions']}
              rows={extrasList.map(e => [
                <span style={{ fontWeight: 500 }}>{e.name}</span>,
                e.price, e.qty,
                <StatusBadge status={e.type === 'Mandatory' ? 'Occupied' : 'Available'} />,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="Edit" />
                  <ActionBtn label="Delete" color="#b91c1c" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {/* ── PROMOTIONS TAB ── */}
      {tab === 'Promotions' && (
        <>
          <TabBar tabs={['Coupon Codes', 'Long Stay Discounts', 'Last Minute Rates']} active="Coupon Codes" onChange={() => {}} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <Btn>+ Create Coupon</Btn>
          </div>
          <Card title="Active Promotions">
            <Table
              headers={['Code', 'Type', 'Discount', 'Expires', 'Limit', 'Used', 'Actions']}
              rows={promotions.map(p => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, background: '#efebe4', padding: '2px 8px', borderRadius: 4 }}>{p.code}</span>,
                p.type, p.discount, p.expires, p.limit, p.used,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="Edit" />
                  <ActionBtn label="Delete" color="#b91c1c" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {/* ── BOOKING FORMS TAB ── */}
      {tab === 'Booking Forms' && (
        <Card title="Booking Forms">
          <div style={{ padding: '20px 0', textAlign: 'center', color: '#737373' }}>
            <p style={{ fontSize: 16, marginBottom: 16 }}>Manage embeddable booking forms for your website</p>
            <Btn>+ Create New Form</Btn>
          </div>
          <SectionDivider label="Existing Forms" />
          <Table
            headers={['Form Name', 'Accommodations', 'Extras', 'Type', 'Actions']}
            rows={[
              ['Main Resort Booking', 'All Units', 'All Extras', 'Embeddable', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Get Link" /><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
              ['Day Tour Form', 'Day Area', 'Breakfast', 'Redirect', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Get Link" /><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
            ]}
          />
        </Card>
      )}

      {/* ── COMMUNICATIONS TAB ── */}
      {tab === 'Communications' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <Btn>+ Create Email Template</Btn>
          </div>
          <Card title="Automated Communications">
            <Table
              headers={['Name', 'Event', 'Schedule', 'Subject', 'Actions']}
              rows={[
                ['Booking Confirmation', 'On booking confirmed', 'Immediately', 'Your reservation at Muni-Muni is confirmed!', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
                ['Check-in Reminder', 'On check-in', '1 day before', 'Your stay begins tomorrow — here\'s what to expect', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
                ['Payment Reminder', 'On booking request', '3 days before', 'Complete your payment to confirm your reservation', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
                ['Check-out Reminder', 'On checkout', '1 day before', 'Tomorrow is check-out day — review your details', <div style={{ display: 'flex', gap: 10 }}><ActionBtn label="Edit" /><ActionBtn label="Delete" color="#b91c1c" /></div>],
              ]}
            />
          </Card>
        </>
      )}

      {/* Add Booking Modal */}
      {showAddModal && (
        <Modal title="Add New Booking" onClose={() => setShowAddModal(false)}>
          <FormRow label="Guest Name" required><Input placeholder="Full name" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Check-in Date" required><Input type="date" /></FormRow>
            <FormRow label="Check-out Date" required><Input type="date" /></FormRow>
          </div>
          <FormRow label="Accommodation" required>
            <Select options={accommodations.map(a => a.name)} placeholder="Select unit" />
          </FormRow>
          <FormRow label="Number of Guests" required><Input type="number" placeholder="2" /></FormRow>
          <FormRow label="Extras"><Select options={extrasList.map(e => e.name)} placeholder="Select extras (optional)" /></FormRow>
          <FormRow label="Payment Method" required>
            <Select options={['Cash', 'GCash', 'BPI', 'Other']} placeholder="Select method" />
          </FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAddModal(false)}>Add Booking</Btn>
          </div>
        </Modal>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking !== null && (
        <Modal title={`Booking Details — ${guestList[selectedBooking].id}`} onClose={() => setSelectedBooking(null)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            {[
              ['Guest', guestList[selectedBooking].name],
              ['Unit', guestList[selectedBooking].unit],
              ['Dates', guestList[selectedBooking].date],
              ['Payment Status', guestList[selectedBooking].status],
              ['Amount Paid', guestList[selectedBooking].paid],
              ['Booking ID', guestList[selectedBooking].id],
            ].map(([label, val]) => (
              <div key={label}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>{label}</p>
                <p style={{ margin: '4px 0 0', fontSize: 14, color: '#142428' }}>{val}</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Btn variant="secondary">Record Payment</Btn>
            <Btn>Check In</Btn>
          </div>
        </Modal>
      )}

      {/* New Accommodation Modal */}
      {showAccomModal && (
        <Modal title="Create New Accommodation" onClose={() => setShowAccomModal(false)}>
          <FormRow label="Name" required><Input placeholder="e.g. Beachfront Cottage C" /></FormRow>
          <FormRow label="Description"><Input placeholder="Brief description" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Max People" required><Input type="number" placeholder="6" /></FormRow>
            <FormRow label="Units" required><Input type="number" placeholder="1" /></FormRow>
          </div>
          <FormRow label="Price Model" required>
            <Select options={['Fixed - Same no matter guest number', 'Flexible - Depends on guest number']} placeholder="Select model" />
          </FormRow>
          <FormRow label="Base Price" required><Input placeholder="₱0.00 per night" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAccomModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAccomModal(false)}>Save Accommodation</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
