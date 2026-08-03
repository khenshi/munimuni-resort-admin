'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'

const guestList = [
  { name: 'James Reyes', checkIn: '✓', checkOut: '—', room: 'Beach Villa 2', bookingId: 'BK-2024-0890' },
  { name: 'Maria Santos', checkIn: '✓', checkOut: '—', room: 'Cottage A-3', bookingId: 'BK-2024-0891' },
  { name: 'Anna Lim', checkIn: '✓', checkOut: '—', room: 'Deluxe Room 5', bookingId: 'BK-2024-0889' },
  { name: 'The Cruz Family', checkIn: '✓', checkOut: '✓', room: 'Cottage A-2', bookingId: 'BK-2024-0875' },
  { name: 'Sofia Mendoza', checkIn: '✓', checkOut: '—', room: 'Cottage A-1', bookingId: 'BK-2024-0887' },
]

const checkInForms = [
  { id: 'CIF-001', name: 'Standard Check-in Form', fields: 6, lastModified: 'Jul 15, 2024' },
  { id: 'CIF-002', name: 'Group Check-in Form', fields: 9, lastModified: 'Jun 28, 2024' },
]

const checkOutForms = [
  { id: 'COF-001', name: 'Standard Check-out Form', fields: 5, lastModified: 'Jul 15, 2024' },
]

export default function FrontDesk() {
  const [tab, setTab] = useState('Summary')
  const [showCheckinModal, setShowCheckinModal] = useState(false)
  const [showCheckoutModal, setShowCheckoutModal] = useState(false)

  return (
    <div>
      <PageHeader title="Arrivals & departures" subtitle="Guest movements for today">
        <Btn variant="secondary" onClick={() => setShowCheckinModal(true)}>New Check-in</Btn>
        <Btn onClick={() => setShowCheckoutModal(true)}>New Check-out</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Check In', 'Check Out']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Arrivals Today" value="3" sub="2 pending check-in" />
            <StatCard label="Departures Today" value="2" sub="1 checked out" accent />
            <StatCard label="In-House Guests" value="8" sub="Across 5 units" />
            <StatCard label="Available Units" value="3" sub="Ready for guests" />
          </div>

          <Card title="Today's Guest List">
            <Table
              headers={['Guest Name', 'Check-in', 'Check-out', 'Accommodation', 'Booking ID', 'Actions']}
              rows={guestList.map(g => [
                <span style={{ fontWeight: 500 }}>{g.name}</span>,
                <span style={{ color: g.checkIn === '✓' ? '#171717' : '#737373', fontWeight: 600 }}>{g.checkIn}</span>,
                <span style={{ color: g.checkOut === '✓' ? '#171717' : '#737373', fontWeight: 600 }}>{g.checkOut}</span>,
                g.room,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{g.bookingId}</span>,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="View Booking" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Check In' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn onClick={() => setShowCheckinModal(true)}>+ New Check-in Form</Btn>
          </div>
          <Card title="Check-in Forms">
            <Table
              headers={['Form ID', 'Name', 'Fields', 'Last Modified', 'Actions']}
              rows={checkInForms.map(f => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{f.id}</span>,
                f.name, f.fields.toString(), f.lastModified,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="View Forms" />
                  <ActionBtn label="Edit" color="#737373" />
                </div>
              ])}
            />
          </Card>
          <SectionDivider label="Check-in Submissions Today" />
          <Card>
            <Table
              headers={['Guest', 'Accommodation', 'Submitted At', 'Status', 'Actions']}
              rows={[
                ['James Reyes', 'Beach Villa 2', '8:23 AM', <StatusBadge status="Completed" />, <ActionBtn label="View" />],
                ['Anna Lim', 'Deluxe Room 5', '11:04 AM', <StatusBadge status="Completed" />, <ActionBtn label="View" />],
                ['Maria Santos', 'Cottage A-3', '—', <StatusBadge status="Pending" />, <ActionBtn label="Send Form" />],
              ]}
            />
          </Card>
        </>
      )}

      {tab === 'Check Out' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn onClick={() => setShowCheckoutModal(true)}>+ New Check-out Form</Btn>
          </div>
          <Card title="Check-out Forms">
            <Table
              headers={['Form ID', 'Name', 'Fields', 'Last Modified', 'Actions']}
              rows={checkOutForms.map(f => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{f.id}</span>,
                f.name, f.fields.toString(), f.lastModified,
                <div style={{ display: 'flex', gap: 10 }}>
                  <ActionBtn label="View Forms" />
                  <ActionBtn label="Edit" color="#737373" />
                </div>
              ])}
            />
          </Card>
          <SectionDivider label="Check-out Submissions Today" />
          <Card>
            <Table
              headers={['Guest', 'Accommodation', 'Submitted At', 'Status', 'Actions']}
              rows={[
                ['The Cruz Family', 'Cottage A-2', '10:47 AM', <StatusBadge status="Completed" />, <ActionBtn label="View" />],
                ['Ricardo Bautista', 'Deluxe Room 3', '—', <StatusBadge status="Pending" />, <ActionBtn label="Send Form" />],
              ]}
            />
          </Card>
        </>
      )}

      {/* Check-in Modal */}
      {showCheckinModal && (
        <Modal title="Process Check-in" onClose={() => setShowCheckinModal(false)}>
          <FormRow label="Booking ID or Guest Name" required>
            <Input placeholder="Search booking..." />
          </FormRow>
          <div style={{ background: '#e8f2f9', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#1470af', fontWeight: 500 }}>BK-2024-0891 — Maria Santos · Cottage A-3 · Aug 3–5</p>
          </div>
          <FormRow label="Number of Guests Present"><Input type="number" placeholder="2" /></FormRow>
          <FormRow label="ID Verified"><Select options={['Yes', 'No']} /></FormRow>
          <FormRow label="Notes"><Input placeholder="Any special notes..." /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowCheckinModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowCheckinModal(false)}>Confirm Check-in</Btn>
          </div>
        </Modal>
      )}

      {/* Check-out Modal */}
      {showCheckoutModal && (
        <Modal title="Process Check-out" onClose={() => setShowCheckoutModal(false)}>
          <FormRow label="Booking ID or Guest Name" required>
            <Input placeholder="Search booking..." />
          </FormRow>
          <div style={{ background: '#fef6e4', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#525252', fontWeight: 500 }}>BK-2024-0875 — The Cruz Family · Cottage A-2 · Checking out today</p>
          </div>
          <FormRow label="Room Condition"><Select options={['Clean — No Issues', 'Requires Cleaning', 'Damage Reported']} /></FormRow>
          <FormRow label="Outstanding Balance"><Input placeholder="₱0.00" /></FormRow>
          <FormRow label="Notes"><Input placeholder="Any notes for housekeeping..." /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowCheckoutModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowCheckoutModal(false)}>Confirm Check-out</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
