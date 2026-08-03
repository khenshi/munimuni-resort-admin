'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const recentRentals = [
  { id: 'RNT-2024-0234', guest: 'James Reyes', equipment: 'Kayak (2-person)', qty: 1, rentalDate: 'Aug 3, 2024', returnDue: 'Aug 3, 2024 5PM', status: 'Active' },
  { id: 'RNT-2024-0233', guest: 'Sofia Mendoza', equipment: 'Snorkeling Gear Set', qty: 3, rentalDate: 'Aug 2, 2024', returnDue: 'Aug 2, 2024 6PM', status: 'Returned' },
  { id: 'RNT-2024-0232', guest: 'The Cruz Family', equipment: 'Paddle Board', qty: 2, rentalDate: 'Aug 1, 2024', returnDue: 'Aug 1, 2024 5PM', status: 'Returned' },
  { id: 'RNT-2024-0231', guest: 'Day Tour Group', equipment: 'Beach Umbrella', qty: 5, rentalDate: 'Aug 3, 2024', returnDue: 'Aug 3, 2024 4PM', status: 'Active' },
  { id: 'RNT-2024-0230', guest: 'Anonymous Guest', equipment: 'Life Jacket', qty: 4, rentalDate: 'Jul 30, 2024', returnDue: 'Jul 30, 2024', status: 'Overdue' },
]

const equipmentList = [
  { name: 'Kayak (2-person)', category: 'Kayaks', total: 4, available: 2, rented: 2, maintenance: 0, status: 'Available' },
  { name: 'Paddle Board', category: 'Paddle Boards', total: 3, available: 1, rented: 2, maintenance: 0, status: 'Available' },
  { name: 'Life Jacket (Adult)', category: 'Life Jackets', total: 15, available: 11, rented: 4, maintenance: 0, status: 'Available' },
  { name: 'Snorkeling Gear Set', category: 'Snorkeling Gear', total: 8, available: 5, rented: 3, maintenance: 0, status: 'Available' },
  { name: 'Beach Umbrella', category: 'Beach Umbrellas', total: 10, available: 3, rented: 5, maintenance: 2, status: 'Available' },
  { name: 'Folding Table', category: 'Tables & Chairs', total: 6, available: 6, rented: 0, maintenance: 0, status: 'Available' },
  { name: 'Camping Tent (4-person)', category: 'Tents', total: 3, available: 1, rented: 1, maintenance: 1, status: 'Maintenance' },
]

const maintenanceList = [
  { equipment: 'Camping Tent (4-person)', issue: 'Zipper damaged', reported: 'Aug 1, 2024', status: 'In Progress', expectedCompletion: 'Aug 5, 2024' },
  { equipment: 'Beach Umbrella', issue: 'Pole bent', reported: 'Jul 30, 2024', status: 'Completed', expectedCompletion: 'Aug 2, 2024' },
  { equipment: 'Kayak (2-person)', issue: 'Hull crack — minor', reported: 'Aug 2, 2024', status: 'Pending', expectedCompletion: 'Aug 6, 2024' },
]

const revenueChart = [
  { name: 'Kayaks', revenue: 12400 },
  { name: 'Paddle Boards', revenue: 8200 },
  { name: 'Snorkeling', revenue: 6800 },
  { name: 'Umbrellas', revenue: 3200 },
  { name: 'Life Jackets', revenue: 1300 },
]

export default function EquipmentRental() {
  const [tab, setTab] = useState('Summary')
  const [showRentalModal, setShowRentalModal] = useState(false)
  const [showReturnModal, setShowReturnModal] = useState(false)
  const [showAddEquipModal, setShowAddEquipModal] = useState(false)

  return (
    <div>
      <PageHeader title="Rentals & fleet" subtitle="Kayaks, gear, and other guest equipment">
        <Btn variant="secondary" onClick={() => setShowAddEquipModal(true)}>+ Add Equipment</Btn>
        <Btn variant="secondary" onClick={() => setShowReturnModal(true)}>Return Equipment</Btn>
        <Btn onClick={() => setShowRentalModal(true)}>+ New Rental</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Rentals', 'Equipment', 'Maintenance', 'Reports']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Currently Rented" value="14" sub="items out" accent />
            <StatCard label="Available" value="29" sub="items ready" />
            <StatCard label="Under Maintenance" value="3" sub="items" />
            <StatCard label="Overdue Returns" value="1" sub="needs attention" />
            <StatCard label="Revenue Today" value="₱4,200" sub="Aug 3, 2024" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Recent Rentals">
              <Table
                headers={['Guest', 'Equipment', 'Return Due', 'Status', 'Action']}
                rows={recentRentals.map(r => [
                  r.guest, r.equipment, r.returnDue,
                  <StatusBadge status={r.status} />,
                  <ActionBtn label="View Rental" />
                ])}
              />
            </Card>
            <Card title="Revenue by Equipment">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueChart} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} tickFormatter={v => `₱${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} width={80} />
                  <Tooltip formatter={(v: any) => [`₱${v.toLocaleString()}`, 'Revenue']} contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="revenue" fill="#1470af" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </>
      )}

      {tab === 'Rentals' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Active Rentals" value="7" />
            <StatCard label="Due Today" value="3" accent />
            <StatCard label="Overdue" value="1" />
            <StatCard label="Completed Today" value="5" />
          </div>
          <Card title="Rental List" action={<Btn size="sm" onClick={() => setShowRentalModal(true)}>+ New Rental</Btn>}>
            <Table
              headers={['Rental ID', 'Guest', 'Equipment', 'Qty', 'Rental Date', 'Expected Return', 'Fee', 'Status', 'Actions']}
              rows={recentRentals.map(r => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{r.id}</span>,
                r.guest, r.equipment,
                r.qty.toString(),
                r.rentalDate, r.returnDue,
                '₱500',
                <StatusBadge status={r.status} />,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Edit" color="#737373" />
                  <ActionBtn label="Return" color="#171717" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Equipment' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <Input placeholder="Search equipment..." style={{ maxWidth: 300 }} />
            <Select options={['All Categories', 'Kayaks', 'Paddle Boards', 'Life Jackets', 'Snorkeling Gear', 'Beach Umbrellas', 'Tables & Chairs', 'Tents', 'Other']} />
            <Btn onClick={() => setShowAddEquipModal(true)}>+ Add Equipment</Btn>
          </div>
          <Card>
            <Table
              headers={['Equipment Name', 'Category', 'Total', 'Available', 'Rented', 'Maintenance', 'Status', 'Actions']}
              rows={equipmentList.map(e => [
                <span style={{ fontWeight: 500 }}>{e.name}</span>,
                e.category,
                <span style={{ fontFamily: 'var(--font-mono)' }}>{e.total}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', color: '#171717', fontWeight: 600 }}>{e.available}</span>,
                <span style={{ fontFamily: 'var(--font-mono)' }}>{e.rented}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', color: e.maintenance > 0 ? '#b91c1c' : '#737373' }}>{e.maintenance}</span>,
                <StatusBadge status={e.status} />,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Edit" color="#737373" />
                  <ActionBtn label="Delete" color="#b91c1c" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Maintenance' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn>+ Report Damage</Btn>
          </div>
          <Card title="Maintenance List">
            <Table
              headers={['Equipment', 'Issue', 'Reported Date', 'Status', 'Expected Completion', 'Actions']}
              rows={maintenanceList.map(m => [
                m.equipment, m.issue, m.reported,
                <StatusBadge status={m.status} />,
                m.expectedCompletion,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="Update" />
                  <ActionBtn label="Mark Complete" color="#171717" />
                </div>
              ])}
            />
          </Card>
          <SectionDivider label="Report Damage" />
          <Card>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <FormRow label="Equipment"><Select options={equipmentList.map(e => e.name)} placeholder="Select equipment" /></FormRow>
              <FormRow label="Reported By"><Input placeholder="Staff name" /></FormRow>
              <FormRow label="Damage Description" required><Input placeholder="Describe the damage" /></FormRow>
              <FormRow label="Estimated Repair Cost"><Input placeholder="₱0.00" /></FormRow>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <Btn>Send to Maintenance</Btn>
            </div>
          </Card>
        </>
      )}

      {tab === 'Reports' && (
        <Card title="Equipment Reports">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <SectionDivider label="Rental Revenue" />
              <Table
                headers={['Period', 'Revenue']}
                rows={[['Daily (Today)', '₱4,200'], ['Weekly', '₱28,400'], ['Monthly (Aug)', '₱31,900']]}
              />
              <SectionDivider label="Inventory Summary" />
              <Table
                headers={['Status', 'Count']}
                rows={[['Total Equipment', '49'], ['Available', '29'], ['Rented', '14'], ['Under Maintenance', '3'], ['Lost', '0']]}
              />
            </div>
            <div>
              <SectionDivider label="Most Rented Equipment" />
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={revenueChart}>
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="revenue" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      )}

      {showRentalModal && (
        <Modal title="Create New Rental" onClose={() => setShowRentalModal(false)}>
          <FormRow label="Select Guest" required><Input placeholder="Search guest or booking..." /></FormRow>
          <FormRow label="Link to Booking (Optional)"><Input placeholder="Booking ID" /></FormRow>
          <FormRow label="Equipment" required><Select options={equipmentList.map(e => e.name)} placeholder="Select equipment" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Quantity" required><Input type="number" placeholder="1" /></FormRow>
            <FormRow label="Rental Fee"><Input placeholder="₱0.00" /></FormRow>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Rental Date" required><Input type="date" /></FormRow>
            <FormRow label="Expected Return" required><Input type="datetime-local" /></FormRow>
          </div>
          <FormRow label="Deposit Amount"><Input placeholder="₱0.00" /></FormRow>
          <FormRow label="Notes"><Input placeholder="Optional notes" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowRentalModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowRentalModal(false)}>Confirm Rental</Btn>
          </div>
        </Modal>
      )}

      {showReturnModal && (
        <Modal title="Return Equipment" onClose={() => setShowReturnModal(false)}>
          <FormRow label="Rental ID" required><Input placeholder="e.g. RNT-2024-0234" /></FormRow>
          <div style={{ background: 'var(--bg)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 500 }}>Kayak (2-person) · James Reyes · Due: Aug 3, 5PM</p>
          </div>
          <FormRow label="Quantity Returned"><Input type="number" placeholder="1" /></FormRow>
          <FormRow label="Return Date" required><Input type="date" /></FormRow>
          <FormRow label="Condition" required>
            <Select options={['Excellent', 'Good', 'Damaged', 'Lost']} />
          </FormRow>
          <FormRow label="Damage Fee"><Input placeholder="₱0.00 (if damaged)" /></FormRow>
          <FormRow label="Refund Deposit?"><Select options={['Yes — Full Refund', 'Yes — Partial Refund', 'No — Retain Deposit']} /></FormRow>
          <FormRow label="Notes"><Input placeholder="Optional notes" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowReturnModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowReturnModal(false)}>Complete Return</Btn>
          </div>
        </Modal>
      )}

      {showAddEquipModal && (
        <Modal title="Add Equipment" onClose={() => setShowAddEquipModal(false)}>
          <FormRow label="Equipment Name" required><Input placeholder="e.g. Snorkeling Gear Set" /></FormRow>
          <FormRow label="Category" required>
            <Select options={['Kayaks', 'Paddle Boards', 'Life Jackets', 'Snorkeling Gear', 'Beach Umbrellas', 'Tables & Chairs', 'Tents', 'Other']} />
          </FormRow>
          <FormRow label="Description"><Input placeholder="Brief description" /></FormRow>
          <FormRow label="Total Quantity" required><Input type="number" placeholder="1" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Rental Price (Per Hour)"><Input placeholder="₱0.00" /></FormRow>
            <FormRow label="Rental Price (Per Day)"><Input placeholder="₱0.00" /></FormRow>
          </div>
          <FormRow label="Deposit Required"><Input placeholder="₱0.00 (0 = no deposit)" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAddEquipModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAddEquipModal(false)}>Save Equipment</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
