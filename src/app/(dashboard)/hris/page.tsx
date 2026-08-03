'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const employees = [
  { id: 'EMP-0045', name: 'Rosa Dela Cruz', position: 'Housekeeping Staff', department: 'Housekeeping', contact: '+63 917 234 5678', status: 'Active', hireDate: 'Mar 12, 2022' },
  { id: 'EMP-0044', name: 'Ana Reyes', position: 'Housekeeping Staff', department: 'Housekeeping', contact: '+63 908 876 5432', status: 'Active', hireDate: 'Jun 1, 2023' },
  { id: 'EMP-0043', name: 'Jose Bautista', position: 'Maintenance Technician', department: 'Maintenance', contact: '+63 922 456 7890', status: 'Active', hireDate: 'Jan 5, 2021' },
  { id: 'EMP-0042', name: 'Carmen Santos', position: 'Front Desk Agent', department: 'Front Desk', contact: '+63 915 321 6547', status: 'On Leave', hireDate: 'Sep 20, 2022' },
  { id: 'EMP-0041', name: 'Mark Aquino', position: 'Inventory Officer', department: 'Administration', contact: '+63 919 876 5432', status: 'Active', hireDate: 'Apr 18, 2023' },
  { id: 'EMP-0040', name: 'Diana Torres', position: 'Receptionist', department: 'Front Desk', contact: '+63 907 654 3210', status: 'Active', hireDate: 'Feb 28, 2024' },
  { id: 'EMP-0039', name: 'Peter Gonzales', position: 'Security Guard', department: 'Security', contact: '+63 920 234 5678', status: 'Active', hireDate: 'Nov 10, 2020' },
]

const todaySchedule = [
  { employee: 'Rosa Dela Cruz', dept: 'Housekeeping', shift: 'Morning', timeIn: '7:00 AM', timeOut: '3:00 PM', status: 'Present' },
  { employee: 'Ana Reyes', dept: 'Housekeeping', shift: 'Morning', timeIn: '7:00 AM', timeOut: '3:00 PM', status: 'Present' },
  { employee: 'Jose Bautista', dept: 'Maintenance', shift: 'Morning', timeIn: '8:00 AM', timeOut: '5:00 PM', status: 'Present' },
  { employee: 'Carmen Santos', dept: 'Front Desk', shift: 'Morning', timeIn: '—', timeOut: '—', status: 'On Leave' },
  { employee: 'Mark Aquino', dept: 'Administration', shift: 'Morning', timeIn: '8:00 AM', timeOut: '5:00 PM', status: 'Present' },
  { employee: 'Diana Torres', dept: 'Front Desk', shift: 'Morning', timeIn: '7:00 AM', timeOut: '3:00 PM', status: 'Present' },
  { employee: 'Peter Gonzales', dept: 'Security', shift: 'Night', timeIn: '11:00 PM', timeOut: '7:00 AM', status: 'Absent' },
]

const attendanceList = [
  { employee: 'Rosa Dela Cruz', date: 'Aug 3, 2024', timeIn: '6:58 AM', timeOut: '3:02 PM', totalHours: '8h 4m', status: 'Present' },
  { employee: 'Ana Reyes', date: 'Aug 3, 2024', timeIn: '7:12 AM', timeOut: '3:00 PM', totalHours: '7h 48m', status: 'Late' },
  { employee: 'Jose Bautista', date: 'Aug 3, 2024', timeIn: '8:00 AM', timeOut: '—', totalHours: '—', status: 'Present' },
  { employee: 'Carmen Santos', date: 'Aug 3, 2024', timeIn: '—', timeOut: '—', totalHours: '—', status: 'On Leave' },
  { employee: 'Mark Aquino', date: 'Aug 3, 2024', timeIn: '7:55 AM', timeOut: '—', totalHours: '—', status: 'Present' },
]

const deptChart = [
  { dept: 'Front Desk', count: 4 },
  { dept: 'Housekeeping', count: 6 },
  { dept: 'Maintenance', count: 3 },
  { dept: 'Administration', count: 2 },
  { dept: 'Security', count: 3 },
  { dept: 'Others', count: 2 },
]

export default function HRIS() {
  const [tab, setTab] = useState('Summary')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showAttendanceModal, setShowAttendanceModal] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null)

  return (
    <div>
      <PageHeader title="Staff roster" subtitle="Attendance, leave, and payroll snapshot">
        <Btn variant="secondary" onClick={() => setShowAttendanceModal(true)}>Record Attendance</Btn>
        <Btn variant="secondary">Approve Leave</Btn>
        <Btn variant="secondary">Process Payroll</Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Employee</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Employees', 'Attendance', 'Work Schedule']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Total Employees" value="20" sub="Active staff" accent />
            <StatCard label="On Duty Today" value="17" sub="Scheduled" />
            <StatCard label="On Leave" value="2" sub="Approved" />
            <StatCard label="Attendance Today" value="16/17" sub="1 absent" />
            <StatCard label="Payroll (Month)" value="₱186,400" sub="Aug 2024" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Today's Schedule">
              <Table
                headers={['Employee', 'Department', 'Shift', 'Time In', 'Time Out', 'Status']}
                rows={todaySchedule.map(s => [
                  <span style={{ fontWeight: 500 }}>{s.employee}</span>,
                  s.dept, s.shift,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{s.timeIn}</span>,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{s.timeOut}</span>,
                  <StatusBadge status={s.status} />
                ])}
              />
            </Card>

            <Card title="Department Overview">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={deptChart} margin={{ left: -10 }}>
                  <XAxis dataKey="dept" tick={{ fontSize: 9, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="count" fill="#0a0a0a" radius={[4, 4, 0, 0]} name="Employees" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card title="Recent Employee Activity">
            <Table
              headers={['Employee', 'Activity', 'Date', 'Actions']}
              rows={[
                ['Diana Torres', 'New Employee Added', 'Feb 28, 2024', <ActionBtn label="View Profile" />],
                ['Carmen Santos', 'Leave Approved', 'Aug 1, 2024', <ActionBtn label="View Profile" />],
                ['Ana Reyes', 'Payroll Processed', 'Jul 31, 2024', <ActionBtn label="View Profile" />],
                ['Jose Bautista', 'Schedule Updated', 'Jul 29, 2024', <ActionBtn label="View Profile" />],
              ]}
            />
          </Card>
        </>
      )}

      {tab === 'Employees' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <Input placeholder="Search employees..." style={{ maxWidth: 300 }} />
            <Select options={['All Departments', 'Front Desk', 'Housekeeping', 'Maintenance', 'Administration', 'Security']} />
            <Select options={['All Statuses', 'Active', 'On Leave', 'Resigned']} />
            <Btn onClick={() => setShowAddModal(true)}>+ Add Employee</Btn>
          </div>
          <Card>
            <Table
              headers={['Employee ID', 'Full Name', 'Position', 'Department', 'Contact', 'Status', 'Hire Date', 'Actions']}
              rows={employees.map((e, i) => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{e.id}</span>,
                <span style={{ fontWeight: 500 }}>{e.name}</span>,
                e.position, e.department, e.contact,
                <StatusBadge status={e.status} />,
                e.hireDate,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="Profile" onClick={() => setSelectedEmployee(i)} />
                  <ActionBtn label="Edit" color="#737373" />
                  <ActionBtn label="Archive" color="#b91c1c" />
                </div>
              ])}
              onRowClick={setSelectedEmployee}
            />
          </Card>
        </>
      )}

      {tab === 'Attendance' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <Input type="date" style={{ maxWidth: 180 }} />
            <Select options={['All Departments', 'Front Desk', 'Housekeeping', 'Maintenance', 'Administration', 'Security']} />
            <Btn variant="secondary" onClick={() => setShowAttendanceModal(true)}>+ Record Attendance</Btn>
          </div>
          <Card title="Attendance List — August 3, 2024">
            <Table
              headers={['Employee', 'Date', 'Time In', 'Time Out', 'Total Hours', 'Status']}
              rows={attendanceList.map(a => [
                <span style={{ fontWeight: 500 }}>{a.employee}</span>,
                a.date,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{a.timeIn}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{a.timeOut}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{a.totalHours}</span>,
                <StatusBadge status={a.status} />
              ])}
            />
          </Card>
          <SectionDivider label="Attendance Summary — August 2024" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
            <StatCard label="Days Present" value="17" sub="Average" />
            <StatCard label="Days Late" value="3" sub="Total incidents" />
            <StatCard label="Days Absent" value="1" sub="Total" />
            <StatCard label="Overtime Hours" value="12h" sub="Total this month" />
          </div>
        </>
      )}

      {tab === 'Work Schedule' && (
        <>
          <Card title="Shift Schedule">
            <Table
              headers={['Employee', 'Department', 'Shift', 'Start Time', 'End Time', 'Rest Day', 'Actions']}
              rows={[
                ['Rosa Dela Cruz', 'Housekeeping', 'Morning', '7:00 AM', '3:00 PM', 'Sunday', <ActionBtn label="Edit" />],
                ['Ana Reyes', 'Housekeeping', 'Morning', '7:00 AM', '3:00 PM', 'Wednesday', <ActionBtn label="Edit" />],
                ['Jose Bautista', 'Maintenance', 'Morning', '8:00 AM', '5:00 PM', 'Sunday', <ActionBtn label="Edit" />],
                ['Carmen Santos', 'Front Desk', 'Morning', '7:00 AM', '3:00 PM', 'Tuesday', <ActionBtn label="Edit" />],
                ['Diana Torres', 'Front Desk', 'Morning', '7:00 AM', '3:00 PM', 'Monday', <ActionBtn label="Edit" />],
                ['Peter Gonzales', 'Security', 'Night', '11:00 PM', '7:00 AM', 'Saturday', <ActionBtn label="Edit" />],
              ]}
            />
          </Card>
          <SectionDivider label="Add / Update Schedule" />
          <Card>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr auto', gap: 12, alignItems: 'end' }}>
              <FormRow label="Employee"><Select options={employees.map(e => e.name)} placeholder="Select employee" /></FormRow>
              <FormRow label="Shift"><Select options={['Morning (7AM–3PM)', 'Afternoon (3PM–11PM)', 'Night (11PM–7AM)']} /></FormRow>
              <FormRow label="Start Time"><Input type="time" /></FormRow>
              <FormRow label="End Time"><Input type="time" /></FormRow>
              <FormRow label="Rest Day"><Select options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']} /></FormRow>
              <Btn>Save</Btn>
            </div>
          </Card>
        </>
      )}

      {showAddModal && (
        <Modal title="Add New Employee" onClose={() => setShowAddModal(false)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="First Name" required><Input placeholder="First name" /></FormRow>
            <FormRow label="Last Name" required><Input placeholder="Last name" /></FormRow>
            <FormRow label="Date of Birth"><Input type="date" /></FormRow>
            <FormRow label="Gender"><Select options={['Male', 'Female', 'Other']} /></FormRow>
          </div>
          <FormRow label="Address"><Input placeholder="Home address" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Contact Number" required><Input placeholder="+63 9xx xxx xxxx" /></FormRow>
            <FormRow label="Email"><Input type="email" placeholder="email@example.com" /></FormRow>
          </div>
          <FormRow label="Emergency Contact"><Input placeholder="Name and number" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Position" required><Input placeholder="e.g. Housekeeping Staff" /></FormRow>
            <FormRow label="Department" required>
              <Select options={['Front Desk', 'Housekeeping', 'Maintenance', 'Administration', 'Security', 'Others']} />
            </FormRow>
            <FormRow label="Hire Date" required><Input type="date" /></FormRow>
            <FormRow label="Salary"><Input placeholder="₱0.00 / month" /></FormRow>
          </div>
          <FormRow label="Employment Type">
            <Select options={['Full-Time', 'Part-Time', 'Contract']} />
          </FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAddModal(false)}>Save Employee</Btn>
          </div>
        </Modal>
      )}

      {showAttendanceModal && (
        <Modal title="Record Attendance" onClose={() => setShowAttendanceModal(false)}>
          <FormRow label="Employee" required>
            <Select options={employees.map(e => e.name)} placeholder="Select employee" />
          </FormRow>
          <FormRow label="Date" required><Input type="date" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Time In"><Input type="time" /></FormRow>
            <FormRow label="Time Out"><Input type="time" /></FormRow>
          </div>
          <FormRow label="Notes"><Input placeholder="Optional notes (late, early departure, etc.)" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAttendanceModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAttendanceModal(false)}>Save Attendance</Btn>
          </div>
        </Modal>
      )}

      {selectedEmployee !== null && (
        <Modal title={`Employee Profile — ${employees[selectedEmployee].name}`} onClose={() => setSelectedEmployee(null)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            {[
              ['Employee ID', employees[selectedEmployee].id],
              ['Position', employees[selectedEmployee].position],
              ['Department', employees[selectedEmployee].department],
              ['Contact', employees[selectedEmployee].contact],
              ['Status', employees[selectedEmployee].status],
              ['Hire Date', employees[selectedEmployee].hireDate],
            ].map(([label, val]) => (
              <div key={label}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>{label}</p>
                <p style={{ margin: '4px 0 0', fontSize: 14, color: '#142428' }}>{val}</p>
              </div>
            ))}
          </div>
          <SectionDivider label="Quick Info" />
          <div style={{ display: 'flex', gap: 10 }}>
            <Btn variant="secondary">View Attendance</Btn>
            <Btn variant="secondary">View Payroll History</Btn>
            <Btn variant="secondary">View Leave History</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
