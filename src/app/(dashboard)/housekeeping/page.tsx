'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const cleaningTasks = [
  { id: 'CT-2024-0312', accommodation: 'Cottage A-2', staff: 'Rosa Dela Cruz', type: 'Check-out Cleaning', priority: 'Urgent', dueTime: '11:00 AM', status: 'In Progress' },
  { id: 'CT-2024-0311', accommodation: 'Beach Villa 2', staff: 'Ana Reyes', type: 'Stayover Cleaning', priority: 'Medium', dueTime: '12:00 PM', status: 'Pending' },
  { id: 'CT-2024-0310', accommodation: 'Deluxe Room 3', staff: 'Jose Bautista', type: 'Deep Cleaning', priority: 'Low', dueTime: '2:00 PM', status: 'Pending' },
  { id: 'CT-2024-0309', accommodation: 'Cottage A-1', staff: 'Rosa Dela Cruz', type: 'Inspection', priority: 'High', dueTime: '9:00 AM', status: 'Completed' },
  { id: 'CT-2024-0308', accommodation: 'Glamping Tent 1', staff: 'Ana Reyes', type: 'Check-out Cleaning', priority: 'High', dueTime: '10:00 AM', status: 'Completed' },
]

const roomStatusList = [
  { accommodation: 'Cottage A-1', guest: 'Sofia Mendoza', bookingId: 'BK-2024-0887', status: 'Occupied', lastCleaned: 'Aug 2, 2024', nextCheckin: 'Aug 5, 2024' },
  { accommodation: 'Cottage A-2', guest: '—', bookingId: '—', status: 'Cleaning', lastCleaned: 'Aug 1, 2024', nextCheckin: 'Aug 4, 2024' },
  { accommodation: 'Cottage A-3', guest: 'Maria Santos', bookingId: 'BK-2024-0891', status: 'Reserved', lastCleaned: 'Aug 2, 2024', nextCheckin: 'Aug 3, 2024' },
  { accommodation: 'Beach Villa 1', guest: '—', bookingId: '—', status: 'Available', lastCleaned: 'Aug 2, 2024', nextCheckin: '—' },
  { accommodation: 'Beach Villa 2', guest: 'James Reyes', bookingId: 'BK-2024-0890', status: 'Occupied', lastCleaned: 'Aug 2, 2024', nextCheckin: 'Aug 7, 2024' },
  { accommodation: 'Deluxe Room 3', guest: '—', bookingId: '—', status: 'Available', lastCleaned: 'Aug 3, 2024', nextCheckin: '—' },
  { accommodation: 'Deluxe Room 5', guest: 'Anna Lim', bookingId: 'BK-2024-0889', status: 'Occupied', lastCleaned: 'Aug 2, 2024', nextCheckin: 'Aug 6, 2024' },
  { accommodation: 'Glamping Tent 1', guest: '—', bookingId: '—', status: 'Maintenance', lastCleaned: '—', nextCheckin: '—' },
]

const staffList = [
  { name: 'Rosa Dela Cruz', assigned: 3, completed: 2, status: 'Working' },
  { name: 'Ana Reyes', assigned: 2, completed: 1, status: 'Working' },
  { name: 'Jose Bautista', assigned: 2, completed: 0, status: 'Available' },
  { name: 'Carmen Santos', assigned: 0, completed: 0, status: 'Off Duty' },
]

const maintenanceRequests = [
  { id: 'MR-2024-0089', accommodation: 'Glamping Tent 1', issue: 'Zipper on main entrance broken', reported: 'Aug 1, 2024', status: 'In Progress' },
  { id: 'MR-2024-0088', accommodation: 'Deluxe Room 5', issue: 'Air conditioning unit making loud noise', reported: 'Aug 2, 2024', status: 'Pending' },
  { id: 'MR-2024-0087', accommodation: 'Cottage A-1', issue: 'Leaking faucet in bathroom', reported: 'Jul 30, 2024', status: 'Resolved' },
]

const perfData = [
  { label: 'Mon', completed: 8, pending: 2 },
  { label: 'Tue', completed: 6, pending: 4 },
  { label: 'Wed', completed: 9, pending: 1 },
  { label: 'Thu', completed: 7, pending: 3 },
  { label: 'Fri', completed: 11, pending: 0 },
  { label: 'Sat', completed: 10, pending: 2 },
  { label: 'Sun', completed: 5, pending: 4 },
]

export default function Housekeeping() {
  const [tab, setTab] = useState('Summary')
  const [showTaskModal, setShowTaskModal] = useState(false)
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false)

  return (
    <div>
      <PageHeader title="Rooms & tasks" subtitle="Cleaning status and maintenance">
        <Btn variant="secondary" onClick={() => setShowMaintenanceModal(true)}>Report Maintenance</Btn>
        <Btn variant="secondary">Assign Staff</Btn>
        <Btn variant="secondary">Mark Room Ready</Btn>
        <Btn onClick={() => setShowTaskModal(true)}>+ Create Cleaning Task</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Cleaning Tasks', 'Room Status', 'Staff Assignments', 'Maintenance Requests', 'Reports']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Rooms Ready" value="3" sub="Available now" />
            <StatCard label="Being Cleaned" value="1" sub="In progress" accent />
            <StatCard label="Pending Cleaning" value="2" sub="Awaiting staff" />
            <StatCard label="Under Maintenance" value="1" sub="Glamping Tent 1" />
            <StatCard label="Tasks Today" value="7" sub="5 completed" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Today's Housekeeping Schedule">
              <Table
                headers={['Accommodation', 'Staff', 'Task', 'Priority', 'Status']}
                rows={cleaningTasks.map(t => [
                  t.accommodation, t.staff, t.type,
                  <span style={{ fontSize: 12, fontWeight: 500, color: t.priority === 'Urgent' ? '#b91c1c' : t.priority === 'High' ? '#525252' : '#737373' }}>{t.priority}</span>,
                  <StatusBadge status={t.status} />
                ])}
              />
            </Card>

            <Card title="Housekeeping Performance">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={perfData} margin={{ left: -15 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="completed" name="Completed" fill="#171717" radius={[4, 4, 0, 0]} stackId="a" />
                  <Bar dataKey="pending" name="Pending" fill="#e5e5e5" radius={[4, 4, 0, 0]} stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card title="Accommodation Status Overview">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
              {['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'].map(s => {
                const count = roomStatusList.filter(r => r.status === s).length
                const colors: Record<string, string> = { Available: '#171717', Occupied: '#1470af', Reserved: '#525252', Cleaning: '#737373', Maintenance: '#b91c1c' }
                return (
                  <div key={s} style={{ background: 'var(--bg)', borderRadius: 10, padding: '16px 12px', textAlign: 'center', border: '1px solid var(--border)' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: colors[s], margin: '0 auto 8px' }} />
                    <p style={{ margin: 0, fontSize: 28, fontWeight: 700, color: colors[s], lineHeight: 1 }}>{count}</p>
                    <p style={{ margin: '6px 0 0', fontSize: 11, color: '#737373', fontWeight: 500 }}>{s}</p>
                  </div>
                )
              })}
            </div>
          </Card>
        </>
      )}

      {tab === 'Cleaning Tasks' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn onClick={() => setShowTaskModal(true)}>+ Create Cleaning Task</Btn>
          </div>
          <Card title="Task List">
            <Table
              headers={['Task ID', 'Accommodation', 'Staff', 'Task Type', 'Priority', 'Due Time', 'Status', 'Actions']}
              rows={cleaningTasks.map(t => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{t.id}</span>,
                t.accommodation, t.staff, t.type,
                <span style={{ fontSize: 12, fontWeight: 600, color: t.priority === 'Urgent' ? '#b91c1c' : t.priority === 'High' ? '#525252' : '#737373' }}>{t.priority}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{t.dueTime}</span>,
                <StatusBadge status={t.status} />,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Edit" color="#737373" />
                  <ActionBtn label="Complete" color="#171717" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Room Status' && (
        <Card title="Accommodation List">
          <Table
            headers={['Accommodation', 'Current Guest', 'Booking ID', 'Status', 'Last Cleaned', 'Next Check-in', 'Actions']}
            rows={roomStatusList.map(r => [
              <span style={{ fontWeight: 500 }}>{r.accommodation}</span>,
              r.guest,
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{r.bookingId}</span>,
              <StatusBadge status={r.status} />,
              r.lastCleaned, r.nextCheckin,
              <div style={{ display: 'flex', gap: 6 }}>
                <ActionBtn label="View Details" />
                <ActionBtn label="Update Status" color="#737373" />
              </div>
            ])}
          />
          <SectionDivider label="Cleaning History" />
          <Table
            headers={['Accommodation', 'Staff', 'Cleaning Date', 'Task Type', 'Status']}
            rows={[
              ['Cottage A-1', 'Rosa Dela Cruz', 'Aug 2, 2024', 'Stayover Cleaning', <StatusBadge status="Completed" />],
              ['Glamping Tent 1', 'Ana Reyes', 'Aug 2, 2024', 'Check-out Cleaning', <StatusBadge status="Completed" />],
              ['Deluxe Room 3', 'Jose Bautista', 'Aug 1, 2024', 'Deep Cleaning', <StatusBadge status="Completed" />],
            ]}
          />
        </Card>
      )}

      {tab === 'Staff Assignments' && (
        <>
          <Card title="Housekeeping Staff">
            <Table
              headers={['Staff Name', 'Assigned Tasks', 'Completed Today', 'Status', 'Actions']}
              rows={staffList.map(s => [
                <span style={{ fontWeight: 500 }}>{s.name}</span>,
                s.assigned.toString(), s.completed.toString(),
                <StatusBadge status={s.status} />,
                <Btn size="sm" variant="secondary">Assign Task</Btn>
              ])}
            />
          </Card>
          <SectionDivider label="Assign Staff" />
          <Card>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 12, alignItems: 'end' }}>
              <FormRow label="Select Staff"><Select options={staffList.map(s => s.name)} placeholder="Choose staff" /></FormRow>
              <FormRow label="Select Accommodation"><Select options={roomStatusList.map(r => r.accommodation)} placeholder="Choose unit" /></FormRow>
              <FormRow label="Task"><Select options={['Check-out Cleaning', 'Stayover Cleaning', 'Deep Cleaning', 'Inspection']} /></FormRow>
              <FormRow label="Priority"><Select options={['Low', 'Medium', 'High', 'Urgent']} /></FormRow>
              <Btn>Assign</Btn>
            </div>
          </Card>
          <SectionDivider label="Workload Overview" />
          <Card>
            <Table
              headers={['Staff Name', 'Assigned Rooms', 'Tasks Completed', 'Tasks Remaining']}
              rows={staffList.map(s => [s.name, s.assigned.toString(), s.completed.toString(), (s.assigned - s.completed).toString()])}
            />
          </Card>
        </>
      )}

      {tab === 'Maintenance Requests' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
            <Btn onClick={() => setShowMaintenanceModal(true)}>+ Report Maintenance Issue</Btn>
          </div>
          <Card title="Maintenance Request List">
            <Table
              headers={['Request ID', 'Accommodation', 'Issue', 'Reported Date', 'Status', 'Actions']}
              rows={maintenanceRequests.map(m => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{m.id}</span>,
                m.accommodation, m.issue, m.reported,
                <StatusBadge status={m.status} />,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="View" />
                  <ActionBtn label="Update Status" color="#737373" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Reports' && (
        <Card title="Housekeeping Reports">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <SectionDivider label="Cleaning Performance" />
              <Table
                headers={['Metric', 'Value']}
                rows={[['Rooms Cleaned Today', '5'], ['Average Cleaning Time', '42 min'], ['Completed Tasks', '5'], ['Pending Tasks', '2']]}
              />
              <SectionDivider label="Room Status Report" />
              <Table
                headers={['Status', 'Count']}
                rows={[['Available', '3'], ['Occupied', '3'], ['Cleaning', '1'], ['Maintenance', '1']]}
              />
              <SectionDivider label="Maintenance Report" />
              <Table
                headers={['Metric', 'Value']}
                rows={[['Open Requests', '2'], ['Completed Requests', '1'], ['Avg. Resolution Time', '1.5 days']]}
              />
            </div>
            <div>
              <SectionDivider label="Housekeeping Activity — This Week" />
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={perfData} margin={{ left: -15 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="completed" name="Completed" fill="#171717" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f0f0f0" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div style={{ marginTop: 24 }}>
                <FormRow label="Export Format">
                  <div style={{ display: 'flex', gap: 10 }}>
                    {['PDF', 'Excel', 'CSV'].map(f => (
                      <label key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, cursor: 'pointer' }}>
                        <input type="radio" name="format" value={f} /> {f}
                      </label>
                    ))}
                  </div>
                </FormRow>
                <Btn>Generate Report</Btn>
              </div>
            </div>
          </div>
        </Card>
      )}

      {showTaskModal && (
        <Modal title="Create Cleaning Task" onClose={() => setShowTaskModal(false)}>
          <FormRow label="Accommodation" required>
            <Select options={roomStatusList.map(r => r.accommodation)} placeholder="Select unit" />
          </FormRow>
          <FormRow label="Task Type" required>
            <Select options={['Check-out Cleaning', 'Stayover Cleaning', 'Deep Cleaning', 'Inspection']} />
          </FormRow>
          <FormRow label="Assign Staff" required>
            <Select options={staffList.filter(s => s.status !== 'Off Duty').map(s => s.name)} placeholder="Select staff" />
          </FormRow>
          <FormRow label="Priority" required>
            <Select options={['Low', 'Medium', 'High', 'Urgent']} />
          </FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Due Date"><Input type="date" /></FormRow>
            <FormRow label="Due Time"><Input type="time" /></FormRow>
          </div>
          <FormRow label="Notes"><Input placeholder="Optional notes or checklist" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowTaskModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowTaskModal(false)}>Save Task</Btn>
          </div>
        </Modal>
      )}

      {showMaintenanceModal && (
        <Modal title="Report Maintenance Issue" onClose={() => setShowMaintenanceModal(false)}>
          <FormRow label="Accommodation" required>
            <Select options={roomStatusList.map(r => r.accommodation)} placeholder="Select unit" />
          </FormRow>
          <FormRow label="Reported By" required><Input placeholder="Your name" /></FormRow>
          <FormRow label="Issue Category" required>
            <Select options={['Plumbing', 'Electrical', 'Furniture', 'Air Conditioning', 'Cleaning Equipment', 'Other']} />
          </FormRow>
          <FormRow label="Description" required><Input placeholder="Describe the issue in detail" /></FormRow>
          <FormRow label="Priority" required>
            <Select options={['Low', 'Medium', 'High', 'Urgent']} />
          </FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowMaintenanceModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowMaintenanceModal(false)}>Submit Request</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
